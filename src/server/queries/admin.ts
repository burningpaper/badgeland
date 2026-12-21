/**
 * Read models for the three admin screens. Archived rows are left out
 * entirely: admin is for what exists now; history lives in the log.
 */
import { and, asc, count, eq, gte, isNull } from "drizzle-orm";
import { ensureSettings, type Db } from "@/db/client";
import { BADGE_KIND_LABEL, rewardCounting } from "@/domain/copy";
import { animations, awardEvents, awards, badges, categories, levelCelebrations, rewards } from "@/db/schema";
import { listDevices } from "@/auth/device";
import type { BadgeKind, Level, RewardTarget } from "@/domain/types";
import { targetOf } from "@/server/awards";
import { RecipeSchema, type Recipe } from "@/celebration/recipe";

const DAY_MS = 86_400_000;
const PACE_WINDOW_DAYS = 14;

type Option = { id: string; name: string; colour: string };
export type AnimationOption = {
  id: string;
  name: string;
  levelHint: Level;
  source: "prebuilt" | "generated";
  recipe: Recipe;
};

async function liveCategoryOptions(db: Db): Promise<Option[]> {
  return db
    .select({ id: categories.id, name: categories.name, colour: categories.colour })
    .from(categories)
    .where(isNull(categories.archivedAt))
    .orderBy(asc(categories.sortOrder), asc(categories.name));
}

async function animationOptions(db: Db): Promise<AnimationOption[]> {
  const rows = await db
    .select({
      id: animations.id,
      name: animations.name,
      levelHint: animations.levelHint,
      source: animations.source,
      recipe: animations.recipe,
    })
    .from(animations)
    .orderBy(asc(animations.levelHint), asc(animations.createdAt));
  return rows.map((r) => ({ ...r, levelHint: r.levelHint as Level, recipe: RecipeSchema.parse(r.recipe) }));
}

// ---------- Badges ----------

export type AdminBadge = {
  id: string;
  name: string;
  description: string;
  categoryId: string;
  categoryName: string;
  level: Level;
  colour: string;
  iconSvg: string | null;
  iconPrompt: string | null;
  animationId: string | null;
  kind: BadgeKind;
  dailyLimit: number | null;
  isRollup: boolean;
  /** Earned at least once — its level is then fixed. */
  earned: boolean;
  summary: string;
};

export async function getAdminBadges(
  db: Db,
): Promise<{ badges: AdminBadge[]; categories: Option[]; animations: AnimationOption[] }> {
  const cats = await liveCategoryOptions(db);
  const rows = await db
    .select()
    .from(badges)
    .where(isNull(badges.archivedAt))
    .orderBy(asc(badges.isRollup), asc(badges.sortOrder), asc(badges.level), asc(badges.name));
  const earnedRows = await db.select({ badgeId: awards.badgeId, n: count() }).from(awards).groupBy(awards.badgeId);
  const earned = new Set(earnedRows.filter((r) => Number(r.n) > 0).map((r) => r.badgeId));
  const categoryOrder = new Map(cats.map((c, i) => [c.id, i]));

  const list = rows
    .filter((b) => categoryOrder.has(b.categoryId))
    .sort((a, b) => Number(a.isRollup) - Number(b.isRollup) || categoryOrder.get(a.categoryId)! - categoryOrder.get(b.categoryId)!)
    .map((b) => {
      const categoryName = cats.find((c) => c.id === b.categoryId)!.name;
      const type = b.isRollup ? "Level-up" : BADGE_KIND_LABEL[b.kind];
      return {
        id: b.id,
        name: b.name,
        description: b.description,
        categoryId: b.categoryId,
        categoryName,
        level: b.level as Level,
        colour: b.colour,
        iconSvg: b.iconSvg,
        iconPrompt: b.iconPrompt,
        animationId: b.animationId,
        kind: b.kind,
        dailyLimit: b.dailyLimit,
        isRollup: b.isRollup,
        earned: earned.has(b.id),
        summary: `${categoryName} · Level ${b.level} · ${type}`,
      };
    });
  return { badges: list, categories: cats, animations: await animationOptions(db) };
}

// ---------- Categories and levels ----------

export type AdminCategory = Option & {
  badgeCount: number;
  l1ToL2: number | null;
  l2ToL3: number | null;
  /** Level 1 badges earned per day lately — for the "first Level 2 lands in…" hint. */
  recentPerDay: number;
};
export type LevelCelebrationView = { level: 2 | 3; animationId: string | null; animationName: string | null; prompt: string | null };

export async function getAdminCategories(db: Db, now: Date = new Date()) {
  const cats = await db
    .select()
    .from(categories)
    .where(isNull(categories.archivedAt))
    .orderBy(asc(categories.sortOrder), asc(categories.name));
  const badgeCounts = await db
    .select({ categoryId: badges.categoryId, n: count() })
    .from(badges)
    .where(and(isNull(badges.archivedAt), eq(badges.isRollup, false)))
    .groupBy(badges.categoryId);
  const since = new Date(now.getTime() - PACE_WINDOW_DAYS * DAY_MS);
  const recent = await db
    .select({ categoryId: badges.categoryId, n: count() })
    .from(awards)
    .innerJoin(badges, eq(awards.badgeId, badges.id))
    .innerJoin(awardEvents, eq(awards.eventId, awardEvents.id))
    .where(and(isNull(awardEvents.undoneAt), eq(badges.level, 1), gte(awards.awardedAt, since)))
    .groupBy(badges.categoryId);

  const categoryViews: AdminCategory[] = cats.map((c) => ({
    id: c.id,
    name: c.name,
    colour: c.colour,
    badgeCount: Number(badgeCounts.find((b) => b.categoryId === c.id)?.n ?? 0),
    l1ToL2: c.l1ToL2Count,
    l2ToL3: c.l2ToL3Count,
    recentPerDay: Number(recent.find((r) => r.categoryId === c.id)?.n ?? 0) / PACE_WINDOW_DAYS,
  }));

  const celebrationRows = await db
    .select({ level: levelCelebrations.level, animationId: animations.id, name: animations.name, prompt: animations.prompt })
    .from(levelCelebrations)
    .innerJoin(animations, eq(levelCelebrations.animationId, animations.id));
  const celebrations: LevelCelebrationView[] = ([2, 3] as const).map((level) => {
    const row = celebrationRows.find((r) => r.level === level);
    return { level, animationId: row?.animationId ?? null, animationName: row?.name ?? null, prompt: row?.prompt ?? null };
  });

  return { categories: categoryViews, celebrations, animations: await animationOptions(db), devices: await listDevices(db) };
}

// ---------- Rewards ----------

export type AdminReward = {
  id: string;
  name: string;
  description: string;
  colour: string;
  iconSvg: string | null;
  iconPrompt: string | null;
  requiredCount: number;
  repeatable: boolean;
  target: RewardTarget;
  summary: string;
  /** Which badges it counts: "Counting badges earned since 1 Dec." */
  counting: string;
};

export async function getAdminRewards(db: Db, now: Date = new Date()) {
  const { timezone } = await ensureSettings(db);
  const cats = await liveCategoryOptions(db);
  const badgeRows = await db
    .select({
      id: badges.id,
      name: badges.name,
      categoryId: badges.categoryId,
      level: badges.level,
      isRollup: badges.isRollup,
      kind: badges.kind,
    })
    .from(badges)
    .where(isNull(badges.archivedAt))
    .orderBy(asc(badges.isRollup), asc(badges.sortOrder), asc(badges.name));
  const badgeOptions = badgeRows
    .filter((b) => cats.some((c) => c.id === b.categoryId))
    .map((b) => ({ ...b, level: b.level as Level, categoryName: cats.find((c) => c.id === b.categoryId)!.name }));
  const rows = await db
    .select()
    .from(rewards)
    .where(isNull(rewards.archivedAt))
    .orderBy(asc(rewards.sortOrder), asc(rewards.name));

  const list: AdminReward[] = rows.map((r) => {
    const target = targetOf(r);
    return {
      id: r.id,
      name: r.name,
      description: r.description,
      colour: r.colour,
      iconSvg: r.iconSvg,
      iconPrompt: r.iconPrompt,
      requiredCount: r.requiredCount,
      repeatable: r.repeatable,
      target,
      summary: rewardSummary(r.requiredCount, r.repeatable, target, badgeOptions, cats),
      counting: rewardCounting(r.countsFrom, now, timezone),
    };
  });
  return { rewards: list, categories: cats, badges: badgeOptions };
}

/** "5 badges of any level in Bedtime · repeats", "3 Teeth badges · once". */
function rewardSummary(
  required: number,
  repeatable: boolean,
  target: RewardTarget,
  badgeOptions: { id: string; name: string }[],
  cats: Option[],
): string {
  const noun = required === 1 ? "badge" : "badges";
  const what =
    target.type === "badge"
      ? `${required} ${badgeOptions.find((b) => b.id === target.badgeId)?.name ?? "(removed)"} ${noun}`
      : `${required} ${target.level === null ? `${noun} of any level` : `Level ${target.level} ${noun}`} in ${
          cats.find((c) => c.id === target.categoryId)?.name ?? "(removed)"
        }`;
  return `${what} · ${repeatable ? "repeats" : "once"}`;
}
