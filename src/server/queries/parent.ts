/**
 * Read models for the two parent screens. They gather everything a screen
 * needs in a handful of queries and shape it into plain objects, so the pages
 * stay dumb and the arithmetic stays testable.
 */
import { and, count, desc, eq, gte, inArray, isNotNull, isNull, lt } from "drizzle-orm";
import { ensureSettings, type Db } from "@/db/client";
import { awardEvents, awards, badges, categories, rewards, rewardUnlocks, type Reward } from "@/db/schema";
import { awardForecast, badgeCount, type BadgeCountSubject } from "@/domain/copy";
import { dailyStatus, localDayRange, type DailyStatus } from "@/domain/daily";
import { countMatching, rewardProgress, unlocksOwed } from "@/domain/rewards";
import type { CountableAward, Level } from "@/domain/types";
import { lifetimeAwards, targetOf, undoEligibility, type UndoCheck } from "@/server/awards";

const LOG_LENGTH = 30;
const DELIVERED_SHOWN = 10;

// ---------- Award a badge ----------

export type AwardableBadge = {
  id: string;
  name: string;
  description: string | null;
  level: Level;
  colour: string;
  iconSvg: string | null;
  categoryId: string;
  categoryName: string;
  status: DailyStatus;
  forecast: string;
};

export type AwardScreen = {
  childName: string;
  categories: { id: string; name: string; colour: string }[];
  badges: AwardableBadge[];
};

type CategoryRow = typeof categories.$inferSelect;

export async function getAwardScreen(db: Db, now: Date = new Date()): Promise<AwardScreen> {
  const settings = await ensureSettings(db);
  const liveCategories = await db
    .select()
    .from(categories)
    .where(isNull(categories.archivedAt))
    .orderBy(categories.sortOrder, categories.name);
  const awardable = await db
    .select()
    .from(badges)
    .where(and(isNull(badges.archivedAt), eq(badges.isRollup, false)))
    .orderBy(badges.sortOrder, badges.name);

  const todayCounts = await manualAwardsToday(db, now, settings.timezone);
  const alreadyEarned = await manualAwardsEver(db);
  const forecaster = await makeForecaster(db, settings.childName);
  const categoryById = new Map(liveCategories.map((c) => [c.id, c]));

  return {
    childName: settings.childName,
    categories: liveCategories.map((c) => ({ id: c.id, name: c.name, colour: c.colour })),
    badges: awardable.flatMap((badge) => {
      const category = categoryById.get(badge.categoryId);
      if (!category) return []; // its category was archived
      if (badge.kind === "once" && alreadyEarned.has(badge.id)) return []; // a special occasion, done
      const level = badge.level as Level;
      return [
        {
          id: badge.id,
          name: badge.name,
          description: badge.description,
          level,
          colour: badge.colour,
          iconSvg: badge.iconSvg,
          categoryId: category.id,
          categoryName: category.name,
          status: dailyStatus(badge.kind, badge.dailyLimit, todayCounts.get(badge.id) ?? 0),
          forecast: forecaster({ badgeId: badge.id, categoryId: category.id, level, awardedAt: now }, category),
        },
      ];
    }),
  };
}

/** Badges given by hand at least once, counting only awards that weren't undone. */
async function manualAwardsEver(db: Db): Promise<Set<string>> {
  const rows = await db
    .selectDistinct({ badgeId: awards.badgeId })
    .from(awards)
    .innerJoin(awardEvents, eq(awards.eventId, awardEvents.id))
    .where(and(eq(awards.origin, "manual"), isNull(awardEvents.undoneAt)));
  return new Set(rows.map((r) => r.badgeId));
}

async function manualAwardsToday(db: Db, now: Date, timezone: string): Promise<Map<string, number>> {
  const { start, end } = localDayRange(now, timezone);
  const rows = await db
    .select({ badgeId: awards.badgeId, n: count() })
    .from(awards)
    .innerJoin(awardEvents, eq(awards.eventId, awardEvents.id))
    .where(
      and(
        eq(awards.origin, "manual"),
        isNull(awardEvents.undoneAt),
        gte(awards.awardedAt, start),
        lt(awards.awardedAt, end),
      ),
    )
    .groupBy(awards.badgeId);
  return new Map(rows.map((r) => [r.badgeId, Number(r.n)]));
}

/**
 * Builds the "This will be Sam's 5th Bedtime badge. It unlocks …" line. It
 * imagines the award — plus any level-up it would trigger — on top of every
 * badge earned so far, and names each reward whose owed unlocks would rise.
 */
async function makeForecaster(db: Db, childName: string) {
  const lifetime = await lifetimeAwards(db);
  const waiting = await waitingByCategoryLevel(db);
  const rollupBadges = await db
    .select({ id: badges.id, categoryId: badges.categoryId, level: badges.level })
    .from(badges)
    .where(eq(badges.isRollup, true));
  const liveRewards = await db
    .select()
    .from(rewards)
    .where(isNull(rewards.archivedAt))
    .orderBy(rewards.sortOrder, rewards.name);

  return (award: CountableAward, category: CategoryRow): string => {
    const imagined = [award, ...imaginedLevelUps(award, category, waiting, rollupBadges)];
    const after = [...lifetime, ...imagined];
    const unlocked = liveRewards.filter((reward) => {
      const target = targetOf(reward);
      const before = unlocksOwed(countMatching(lifetime, target, reward.countsFrom), reward.requiredCount, reward.repeatable);
      return unlocksOwed(countMatching(after, target, reward.countsFrom), reward.requiredCount, reward.repeatable) > before;
    });
    const nth = lifetime.filter((a) => a.categoryId === category.id).length + 1;
    return awardForecast(
      childName,
      category.name,
      nth,
      unlocked.map((r) => r.name),
    );
  };
}

/** Unconsumed (not yet levelled-up) awards per "categoryId:level". */
async function waitingByCategoryLevel(db: Db): Promise<Map<string, number>> {
  const rows = await db
    .select({ categoryId: badges.categoryId, level: badges.level, n: count() })
    .from(awards)
    .innerJoin(badges, eq(awards.badgeId, badges.id))
    .innerJoin(awardEvents, eq(awards.eventId, awardEvents.id))
    .where(and(isNull(awardEvents.undoneAt), isNull(awards.consumedByAwardId)))
    .groupBy(badges.categoryId, badges.level);
  return new Map(rows.map((r) => [`${r.categoryId}:${r.level}`, Number(r.n)]));
}

function imaginedLevelUps(
  award: CountableAward,
  category: CategoryRow,
  waiting: Map<string, number>,
  rollupBadges: { id: string; categoryId: string; level: number }[],
): CountableAward[] {
  const rollupFor = (level: Level) => rollupBadges.find((b) => b.categoryId === category.id && b.level === level);
  const made: CountableAward[] = [];
  const l1 = (waiting.get(`${category.id}:1`) ?? 0) + (award.level === 1 ? 1 : 0);
  const l2Badge = rollupFor(2);
  if (category.l1ToL2Count !== null && l2Badge && l1 >= category.l1ToL2Count) {
    made.push({ badgeId: l2Badge.id, categoryId: category.id, level: 2, awardedAt: award.awardedAt });
  }
  const l2 = (waiting.get(`${category.id}:2`) ?? 0) + (award.level === 2 ? 1 : 0) + made.length;
  const l3Badge = rollupFor(3);
  if (category.l2ToL3Count !== null && l3Badge && l2 >= category.l2ToL3Count) {
    made.push({ badgeId: l3Badge.id, categoryId: category.id, level: 3, awardedAt: award.awardedAt });
  }
  return made;
}

// ---------- Rewards and log ----------

export type UnlockView = {
  id: string;
  rewardId: string;
  name: string;
  colour: string;
  iconSvg: string | null;
  unlockedAt: Date;
  deliveredAt: Date | null;
  /** What earned it, e.g. "3 Mornings badges". */
  targetLabel: string;
};

export type ComingUp = { rewardId: string; name: string; count: number; required: number; label: string };

export type LogRow = {
  eventId: string;
  badgeName: string;
  level: Level;
  categoryName: string;
  colour: string;
  iconSvg: string | null;
  at: Date;
  note: string | null;
  /** False when the row is a level-up that happened on its own (e.g. after a threshold change). */
  direct: boolean;
  /** Names of the level-up badges this award triggered. */
  levelUps: string[];
  undo: UndoCheck;
};

export type RewardsAndLog = { due: UnlockView[]; delivered: UnlockView[]; comingUp: ComingUp[]; log: LogRow[] };

export async function getRewardsAndLog(db: Db): Promise<RewardsAndLog> {
  const names = await nameLookups(db);
  const [due, delivered] = await Promise.all([unlockViews(db, names, false), unlockViews(db, names, true)]);
  return { due, delivered, comingUp: await comingUp(db, names), log: await awardLog(db) };
}

type NameLookups = { badgeName: Map<string, string>; categoryName: Map<string, string> };

async function nameLookups(db: Db): Promise<NameLookups> {
  const badgeRows = await db.select({ id: badges.id, name: badges.name }).from(badges);
  const categoryRows = await db.select({ id: categories.id, name: categories.name }).from(categories);
  return {
    badgeName: new Map(badgeRows.map((b) => [b.id, b.name])),
    categoryName: new Map(categoryRows.map((c) => [c.id, c.name])),
  };
}

function subjectOf(reward: Reward, names: NameLookups): BadgeCountSubject {
  const target = targetOf(reward);
  if (target.type === "badge") return { badgeName: names.badgeName.get(target.badgeId) ?? "badge" };
  return { categoryName: names.categoryName.get(target.categoryId) ?? "", level: target.level };
}

async function unlockViews(db: Db, names: NameLookups, deliveredOnes: boolean): Promise<UnlockView[]> {
  const rows = await db
    .select({ unlock: rewardUnlocks, reward: rewards })
    .from(rewardUnlocks)
    .innerJoin(rewards, eq(rewardUnlocks.rewardId, rewards.id))
    .where(deliveredOnes ? isNotNull(rewardUnlocks.deliveredAt) : isNull(rewardUnlocks.deliveredAt))
    .orderBy(deliveredOnes ? desc(rewardUnlocks.deliveredAt) : desc(rewardUnlocks.unlockedAt))
    .limit(deliveredOnes ? DELIVERED_SHOWN : 1000);
  return rows.map(({ unlock, reward }) => ({
    id: unlock.id,
    rewardId: reward.id,
    name: reward.name,
    colour: reward.colour,
    iconSvg: reward.iconSvg,
    unlockedAt: unlock.unlockedAt,
    deliveredAt: unlock.deliveredAt,
    targetLabel: badgeCount(reward.requiredCount, subjectOf(reward, names)),
  }));
}

/** Rewards still being worked toward, closest to done first. Finished one-offs drop out. */
async function comingUp(db: Db, names: NameLookups): Promise<ComingUp[]> {
  const lifetime = await lifetimeAwards(db);
  const liveRewards = await db.select().from(rewards).where(isNull(rewards.archivedAt)).orderBy(rewards.name);
  // A one-off that has unlocked is finished, even if its count was raised afterwards.
  const unlocked = new Set((await db.select({ rewardId: rewardUnlocks.rewardId }).from(rewardUnlocks)).map((u) => u.rewardId));
  return liveRewards
    .filter((reward) => reward.repeatable || !unlocked.has(reward.id))
    .map((reward) => ({ reward, progress: rewardProgress(countMatching(lifetime, targetOf(reward), reward.countsFrom), reward.requiredCount, reward.repeatable) }))
    .filter(({ progress }) => !progress.complete)
    .sort((a, b) => b.progress.current / b.progress.required - a.progress.current / a.progress.required)
    .map(({ reward, progress }) => ({
      rewardId: reward.id,
      name: reward.name,
      count: progress.current,
      required: progress.required,
      label: badgeCount(progress.required, subjectOf(reward, names), progress.current),
    }));
}

async function awardLog(db: Db): Promise<LogRow[]> {
  const events = await db
    .select()
    .from(awardEvents)
    .where(isNull(awardEvents.undoneAt))
    .orderBy(desc(awardEvents.createdAt))
    .limit(LOG_LENGTH);
  if (events.length === 0) return [];
  const eventIds = events.map((e) => e.id);
  const rows = await db
    .select({ award: awards, badge: badges, categoryName: categories.name })
    .from(awards)
    .innerJoin(badges, eq(awards.badgeId, badges.id))
    .innerJoin(categories, eq(badges.categoryId, categories.id))
    .where(inArray(awards.eventId, eventIds))
    .orderBy(badges.level);
  const undo = await undoEligibility(db, eventIds);

  return events.flatMap((event) => {
    const own = rows.filter((r) => r.award.eventId === event.id);
    const manual = own.find((r) => r.award.origin === "manual");
    const levelUps = own.filter((r) => r.award.origin === "rollup");
    const shown = manual ?? levelUps[levelUps.length - 1];
    if (!shown) return []; // an event that only topped up rewards
    return [
      {
        eventId: event.id,
        badgeName: shown.badge.name,
        level: shown.badge.level as Level,
        categoryName: shown.categoryName,
        colour: shown.badge.colour,
        iconSvg: shown.badge.iconSvg,
        at: event.createdAt,
        note: event.note,
        direct: !!manual,
        levelUps: manual ? levelUps.map((r) => r.badge.name) : [],
        undo: undo.get(event.id) ?? { ok: false, reason: "already-undone" },
      },
    ];
  });
}
