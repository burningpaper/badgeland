/**
 * Read models for the child's screens.
 *
 * The rule that shapes all of them: the child sees only what they have
 * collected. An award the parent just made is invisible here until the child
 * taps Collect, so the progress bar moves *at* the reveal. The one exception
 * is getPendingCelebrations, which is exactly the list of things waiting to
 * be revealed, in the order they happened.
 *
 * A household has at most a few thousand awards, so each query loads them
 * once and does the arithmetic in memory — simpler than clever SQL.
 */
import { asc, eq, isNotNull, isNull } from "drizzle-orm";
import { ensureSettings, type Db } from "@/db/client";
import {
  animations,
  awardEvents,
  awards,
  badges,
  categories,
  levelCelebrations,
  rewards,
  rewardUnlocks,
  type Category,
  type Reward,
} from "@/db/schema";
import { DEFAULT_FOR_LEVEL, PREBUILT } from "@/celebration/prebuilt";
import { RecipeSchema, type Recipe } from "@/celebration/recipe";
import { badgeCount, type BadgeCountSubject } from "@/domain/copy";
import { countMatching, rewardProgress, type RewardProgress } from "@/domain/rewards";
import type { CountableAward, Level } from "@/domain/types";
import { childWhen } from "@/domain/when";
import { targetOf } from "@/server/awards";

const LATEST_SHOWN = 4;
const REWARDS_PER_CARD = 3;
const DELIVERED_SHOWN = 6;

// ---------- Loading ----------

type AwardRow = {
  id: string;
  badgeId: string;
  categoryId: string;
  level: Level;
  origin: "manual" | "rollup";
  awardedAt: Date;
  collectedAt: Date | null;
  consumedByAwardId: string | null;
  eventId: string;
  eventAt: Date;
};

/** Every award that still stands (its event wasn't undone). */
async function standingAwards(db: Db): Promise<AwardRow[]> {
  const rows = await db
    .select({
      id: awards.id,
      badgeId: awards.badgeId,
      categoryId: badges.categoryId,
      level: badges.level,
      origin: awards.origin,
      awardedAt: awards.awardedAt,
      collectedAt: awards.collectedAt,
      consumedByAwardId: awards.consumedByAwardId,
      eventId: awards.eventId,
      eventAt: awardEvents.createdAt,
    })
    .from(awards)
    .innerJoin(badges, eq(awards.badgeId, badges.id))
    .innerJoin(awardEvents, eq(awards.eventId, awardEvents.id))
    .where(isNull(awardEvents.undoneAt));
  return rows.map((r) => ({ ...r, level: r.level as Level }));
}

/**
 * What the child can see of the awards: the collected ones, and for each
 * (category, level) how many are still "waiting" to level up. A badge used
 * up by a level-up keeps waiting, from the child's point of view, until that
 * level-up has itself been collected.
 */
function childView(all: AwardRow[]) {
  const byId = new Map(all.map((a) => [a.id, a]));
  const collected = all.filter((a) => a.collectedAt !== null);
  const waiting = (categoryId: string, level: Level) =>
    collected.filter((a) => {
      if (a.categoryId !== categoryId || a.level !== level) return false;
      const consumer = a.consumedByAwardId ? byId.get(a.consumedByAwardId) : undefined;
      return !consumer || consumer.collectedAt === null;
    }).length;
  const countable: CountableAward[] = collected.map((a) => ({
    badgeId: a.badgeId,
    categoryId: a.categoryId,
    level: a.level,
    awardedAt: a.awardedAt,
  }));
  return { collected, countable, waiting };
}

async function liveCategories(db: Db): Promise<Category[]> {
  return db.select().from(categories).where(isNull(categories.archivedAt)).orderBy(asc(categories.sortOrder), asc(categories.name));
}

/**
 * Rewards the child can still work toward. A one-off reward the child has
 * already celebrated is finished for good, even if a grown-up later raises
 * its count — otherwise it would reappear as a goal that can never pay out.
 */
async function liveRewards(db: Db): Promise<Reward[]> {
  const live = await db.select().from(rewards).where(isNull(rewards.archivedAt)).orderBy(asc(rewards.sortOrder), asc(rewards.name));
  const celebrated = await db
    .select({ rewardId: rewardUnlocks.rewardId })
    .from(rewardUnlocks)
    .where(isNotNull(rewardUnlocks.celebratedAt));
  const finished = new Set(celebrated.map((u) => u.rewardId));
  return live.filter((reward) => reward.repeatable || !finished.has(reward.id));
}

async function allBadges(db: Db) {
  return db.select().from(badges).orderBy(asc(badges.sortOrder), asc(badges.level), asc(badges.name));
}

// ---------- Progress board ----------

export type LevelTotal = { level: Level; count: number; next: string };
/** One reward bar on a category card: "Movie night · 3 of 4 Bedtime badges". */
export type CategoryReward = {
  rewardId: string;
  name: string;
  colour: string;
  iconSvg: string | null;
  progress: number;
  countLabel: string;
};
export type CategoryProgress = {
  id: string;
  name: string;
  colour: string;
  iconSvg: string | null;
  earned: number;
  /** Every reward that counts badges from this category, nearest first, at most REWARDS_PER_CARD. */
  rewards: CategoryReward[];
  /** How many more linked rewards there are beyond those shown. */
  moreRewards: number;
};
export type LatestBadge = { badgeId: string; name: string; colour: string; level: Level; iconSvg: string | null; when: string };
export type ChildProgress = { childName: string; levels: LevelTotal[]; categories: CategoryProgress[]; latest: LatestBadge[] };

export async function getChildProgress(db: Db, now: Date = new Date()): Promise<ChildProgress> {
  const settings = await ensureSettings(db);
  const view = childView(await standingAwards(db));
  const cats = await liveCategories(db);
  const badgeRows = await allBadges(db);
  const badgeById = new Map(badgeRows.map((b) => [b.id, b]));
  const rewardRows = await liveRewards(db);

  const levels: LevelTotal[] = ([1, 2, 3] as const).map((level) => ({
    level,
    count: view.collected.filter((a) => a.level === level).length,
    next: nextLevelCopy(level, cats, view.waiting, view.collected.some((a) => a.level === 3)),
  }));

  const categoryCards = cats.map((category) => {
    const firstBadge = badgeRows.find((b) => b.categoryId === category.id && !b.isRollup && !b.archivedAt);
    return {
      id: category.id,
      name: category.name,
      colour: category.colour,
      iconSvg: firstBadge?.iconSvg ?? null,
      earned: view.collected.filter((a) => a.categoryId === category.id).length,
      ...rewardsFor(category, rewardRows, badgeById, view.countable),
    };
  });

  const latest = [...view.collected]
    .sort((a, b) => b.awardedAt.getTime() - a.awardedAt.getTime())
    .slice(0, LATEST_SHOWN)
    .flatMap((a) => {
      const badge = badgeById.get(a.badgeId);
      if (!badge) return [];
      return [
        {
          badgeId: badge.id,
          name: badge.name,
          colour: badge.colour,
          level: a.level,
          iconSvg: badge.iconSvg,
          when: childWhen(a.awardedAt, now, settings.timezone),
        },
      ];
    });

  return { childName: settings.childName, levels, categories: categoryCards, latest };
}

/** "3 more for a Level 2" — from whichever category is closest to its next level-up. */
function nextLevelCopy(
  level: Level,
  cats: Category[],
  waiting: (categoryId: string, level: Level) => number,
  hasLevelThree: boolean,
): string {
  if (level === 3) return hasLevelThree ? "Top level reached!" : "The biggest of all";
  const gaps = cats.flatMap((c) => {
    const threshold = level === 1 ? c.l1ToL2Count : c.l2ToL3Count;
    return threshold === null ? [] : [Math.max(1, threshold - waiting(c.id, level))];
  });
  if (gaps.length === 0) return "Keep collecting!";
  return `${Math.min(...gaps)} more for a Level ${level + 1}`;
}

function rewardTouchesCategory(reward: Reward, categoryId: string, badgeCategory: (badgeId: string) => string | undefined) {
  const target = targetOf(reward);
  return target.type === "category" ? target.categoryId === categoryId : badgeCategory(target.badgeId) === categoryId;
}

/**
 * The reward bars for one category card. A reward belongs to a category when
 * it counts the whole category or one badge in it; each bar says exactly what
 * it counts, so a "5 Brush teeth badges" reward never passes for the category's.
 */
function rewardsFor(
  category: Category,
  rewardRows: Reward[],
  badgeById: Map<string, { categoryId: string; name: string }>,
  countable: CountableAward[],
): { rewards: CategoryReward[]; moreRewards: number } {
  const linked = rewardRows
    .filter((r) => rewardTouchesCategory(r, category.id, (id) => badgeById.get(id)?.categoryId))
    .map((reward) => ({ reward, progress: progressOf(reward, countable) }))
    .filter(({ progress }) => !progress.complete)
    .sort((a, b) => a.progress.toGo - b.progress.toGo || a.reward.name.localeCompare(b.reward.name));

  const rewards = linked.slice(0, REWARDS_PER_CARD).map(({ reward, progress }) => {
    const target = targetOf(reward);
    const subject: BadgeCountSubject =
      target.type === "badge"
        ? { badgeName: badgeById.get(target.badgeId)?.name ?? "badge" }
        : { categoryName: category.name, level: target.level };
    return {
      rewardId: reward.id,
      name: reward.name,
      colour: reward.colour,
      iconSvg: reward.iconSvg,
      progress: progress.current / progress.required,
      countLabel: badgeCount(progress.required, subject, progress.current),
    };
  });
  return { rewards, moreRewards: linked.length - rewards.length };
}

function progressOf(reward: Reward, countable: CountableAward[]): RewardProgress {
  return rewardProgress(countMatching(countable, targetOf(reward), reward.countsFrom), reward.requiredCount, reward.repeatable);
}

// ---------- My badges ----------

export type ChildBadge = {
  id: string;
  name: string;
  description: string | null;
  level: Level;
  colour: string;
  iconSvg: string | null;
  categoryId: string;
  categoryName: string;
  times: number;
  locked: boolean;
};

/**
 * Every badge there is to earn (locked until earned), plus level-up badges
 * once the child has one. Anything the child has earned stays in their
 * collection even after a grown-up archives the badge or its category.
 */
export async function getChildBadges(db: Db, categoryId?: string): Promise<ChildBadge[]> {
  const view = childView(await standingAwards(db));
  const cats = await db.select().from(categories).orderBy(asc(categories.sortOrder), asc(categories.name));
  const badgeRows = await allBadges(db);
  const times = (badgeId: string) => view.collected.filter((a) => a.badgeId === badgeId).length;
  const shown = (b: (typeof badgeRows)[number], category: Category) =>
    times(b.id) > 0 || (!b.isRollup && !b.archivedAt && !category.archivedAt);

  return cats
    .filter((c) => !categoryId || c.id === categoryId)
    .flatMap((category) =>
      badgeRows
        .filter((b) => b.categoryId === category.id && shown(b, category))
        .map((b) => ({
          id: b.id,
          name: b.name,
          description: b.description,
          level: b.level as Level,
          colour: b.colour,
          iconSvg: b.iconSvg,
          categoryId: category.id,
          categoryName: category.name,
          times: times(b.id),
          locked: times(b.id) === 0,
        })),
    );
}

// ---------- Rewards shelf ----------

export type TowardReward = RewardProgress & {
  rewardId: string;
  name: string;
  description: string | null;
  colour: string;
  iconSvg: string | null;
  /** The colour of what's being collected (the category's, or the badge's), for the progress bar. */
  barColour: string;
};
export type EarnedReward = {
  unlockId: string;
  name: string;
  colour: string;
  iconSvg: string | null;
  status: "due" | "delivered";
  when: string;
};

export async function getChildRewards(
  db: Db,
  now: Date = new Date(),
): Promise<{ toward: TowardReward[]; earned: EarnedReward[] }> {
  const settings = await ensureSettings(db);
  const view = childView(await standingAwards(db));
  const cats = await liveCategories(db);
  const badgeById = new Map((await allBadges(db)).map((b) => [b.id, b]));
  const colourOfCategory = new Map(cats.map((c) => [c.id, c.colour]));

  const toward = (await liveRewards(db)).flatMap((reward) => {
    const progress = progressOf(reward, view.countable);
    if (progress.complete) return [];
    const target = targetOf(reward);
    const barColour =
      target.type === "category"
        ? (colourOfCategory.get(target.categoryId) ?? reward.colour)
        : (badgeById.get(target.badgeId)?.colour ?? reward.colour);
    return [
      {
        ...progress,
        rewardId: reward.id,
        name: reward.name,
        description: reward.description,
        colour: reward.colour,
        iconSvg: reward.iconSvg,
        barColour,
      },
    ];
  });

  const unlocks = await db
    .select({ unlock: rewardUnlocks, reward: rewards })
    .from(rewardUnlocks)
    .innerJoin(rewards, eq(rewardUnlocks.rewardId, rewards.id));
  const celebrated = unlocks.filter(({ unlock }) => unlock.celebratedAt !== null);
  const newestFirst = (a: Date, b: Date) => b.getTime() - a.getTime();
  const due = celebrated
    .filter(({ unlock }) => !unlock.deliveredAt)
    .sort((a, b) => newestFirst(a.unlock.unlockedAt, b.unlock.unlockedAt));
  const delivered = celebrated
    .filter(({ unlock }) => unlock.deliveredAt)
    .sort((a, b) => newestFirst(a.unlock.deliveredAt!, b.unlock.deliveredAt!))
    .slice(0, DELIVERED_SHOWN);

  const earned = [...due, ...delivered].map(({ unlock, reward }) => ({
    unlockId: unlock.id,
    name: reward.name,
    colour: reward.colour,
    iconSvg: reward.iconSvg,
    status: unlock.deliveredAt ? ("delivered" as const) : ("due" as const),
    when: childWhen(unlock.deliveredAt ?? unlock.unlockedAt, now, settings.timezone),
  }));
  return { toward, earned };
}

// ---------- The collect queue ----------

export type PendingBadge = {
  kind: "badge";
  awardId: string;
  name: string;
  description: string | null;
  level: Level;
  colour: string;
  iconSvg: string | null;
  categoryName: string;
  recipe: Recipe;
  nextHint: string;
};
export type PendingReward = {
  kind: "reward";
  unlockId: string;
  name: string;
  description: string | null;
  colour: string;
  iconSvg: string | null;
  reasonLabel: string;
};
export type PendingCelebration = PendingBadge | PendingReward;

/**
 * Everything waiting to be revealed, in the order it happened: event by
 * event, and within an event the badge the parent gave, then the level-ups
 * it caused (Level 2 before Level 3), then any rewards it unlocked.
 */
export async function getPendingCelebrations(db: Db): Promise<PendingCelebration[]> {
  const all = await standingAwards(db);
  const view = childView(all);
  const cats = new Map((await db.select().from(categories)).map((c) => [c.id, c]));
  const badgeById = new Map((await allBadges(db)).map((b) => [b.id, b]));
  const recipeFor = await recipeResolver(db);

  type Queued = { at: Date; rank: number; item: PendingCelebration };
  const queue: Queued[] = [];
  const shownAhead = new Map<string, number>(); // "category:level" → pending items earlier in the queue

  const uncollected = all
    .filter((a) => a.collectedAt === null)
    .sort((a, b) => a.eventAt.getTime() - b.eventAt.getTime() || rankOf(a) - rankOf(b));
  for (const award of uncollected) {
    const badge = badgeById.get(award.badgeId);
    const category = cats.get(award.categoryId);
    if (!badge || !category) continue;
    const key = `${category.id}:${award.level}`;
    const waitingAfter = view.waiting(category.id, award.level) + (shownAhead.get(key) ?? 0) + 1;
    shownAhead.set(key, (shownAhead.get(key) ?? 0) + 1);
    queue.push({
      at: award.eventAt,
      rank: rankOf(award),
      item: {
        kind: "badge",
        awardId: award.id,
        name: badge.name,
        description: badge.description,
        level: award.level,
        colour: badge.colour,
        iconSvg: badge.iconSvg,
        categoryName: category.name,
        recipe: recipeFor(award, badge.animationId),
        nextHint: nextHint(award.level, category, waitingAfter),
      },
    });
  }

  const unlocks = await db
    .select({ unlock: rewardUnlocks, reward: rewards, eventAt: awardEvents.createdAt })
    .from(rewardUnlocks)
    .innerJoin(rewards, eq(rewardUnlocks.rewardId, rewards.id))
    .innerJoin(awardEvents, eq(rewardUnlocks.eventId, awardEvents.id))
    .where(isNull(rewardUnlocks.celebratedAt));
  for (const { unlock, reward, eventAt } of unlocks) {
    queue.push({
      at: eventAt,
      rank: 10 + unlock.sequenceNo,
      item: {
        kind: "reward",
        unlockId: unlock.id,
        name: reward.name,
        description: reward.description,
        colour: reward.colour,
        iconSvg: reward.iconSvg,
        reasonLabel: `You earned ${badgeCount(reward.requiredCount, subjectOf(reward, badgeById, cats))}`,
      },
    });
  }

  return queue.sort((a, b) => a.at.getTime() - b.at.getTime() || a.rank - b.rank).map((q) => q.item);
}

/** Manual first, then level-ups in level order. */
function rankOf(award: AwardRow): number {
  return award.origin === "manual" ? 0 : award.level;
}

function nextHint(level: Level, category: Category, waitingAfter: number): string {
  if (level === 3) return "You reached the top level!";
  const threshold = level === 1 ? category.l1ToL2Count : category.l2ToL3Count;
  if (threshold === null) return "";
  const toGo = threshold - waitingAfter;
  if (toGo <= 0) return `That's enough for a Level ${level + 1}!`;
  return `${toGo} more for a Level ${level + 1} badge`;
}

function subjectOf(
  reward: Reward,
  badgeById: Map<string, { name: string }>,
  cats: Map<string, Category>,
): BadgeCountSubject {
  const target = targetOf(reward);
  if (target.type === "badge") return { badgeName: badgeById.get(target.badgeId)?.name ?? "badge" };
  return { categoryName: cats.get(target.categoryId)?.name ?? "", level: target.level };
}

/**
 * Which celebration plays: a level-up uses the household's Level 2/3
 * celebration; any other badge uses its own; anything missing or malformed
 * falls back to the built-in default for the level.
 */
async function recipeResolver(db: Db) {
  const stored = new Map((await db.select().from(animations)).map((a) => [a.id, a.recipe]));
  const forLevel = new Map((await db.select().from(levelCelebrations)).map((l) => [l.level as Level, l.animationId]));
  const fallback = (level: Level) => PREBUILT.find((p) => p.key === DEFAULT_FOR_LEVEL[level])!.recipe;

  return (award: AwardRow, badgeAnimationId: string | null): Recipe => {
    const animationId = award.origin === "rollup" ? (forLevel.get(award.level) ?? badgeAnimationId) : badgeAnimationId;
    const parsed = RecipeSchema.safeParse(animationId ? stored.get(animationId) : undefined);
    return parsed.success ? parsed.data : fallback(award.level);
  };
}
