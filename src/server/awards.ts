/**
 * The award engine.
 *
 * One tap on "Award badge" becomes one database transaction that:
 *   1. takes a lock on the settings row, so two devices can never race past a
 *      daily limit or a level-up threshold at the same moment;
 *   2. checks the badge is awardable (not archived, under its daily limit);
 *   3. records the award inside a new award event;
 *   4. runs the level-up cascade (L1 → L2 → L3) for the badge's category;
 *   5. tops up reward unlocks for anything that has now been earned;
 *   6. bumps the state version so the child's iPad notices.
 * Everything that tap caused shares the event, which is what Undo works on.
 */
import { and, count, eq, gte, isNull, lt } from "drizzle-orm";
import type { Db, Tx } from "@/db/client";
import { awardEvents, awards, badges, categories, rewards, rewardUnlocks, settings } from "@/db/schema";
import { localDayRange } from "@/domain/daily";
import { planRollup } from "@/domain/rollup";
import { countMatching, unlocksOwed } from "@/domain/rewards";
import type { Level, RewardTarget } from "@/domain/types";
import { BadgeArchivedError, DailyLimitReachedError, NotFoundError } from "./errors";
import { bumpVersion } from "./version";

export type AwardSummary = { id: string; badgeId: string; origin: "manual" | "rollup" };
export type UnlockSummary = { id: string; rewardId: string; sequenceNo: number };
export type AwardResult = { eventId: string; awards: AwardSummary[]; unlocks: UnlockSummary[] };

export async function awardBadge(
  db: Db,
  input: { badgeId: string; note?: string; now?: Date },
): Promise<AwardResult> {
  const now = input.now ?? new Date();
  return db.transaction(async (tx) => {
    const household = await lockSettings(tx);
    const badge = await loadAwardableBadge(tx, input.badgeId);
    if (badge.kind === "daily" && badge.dailyLimit !== null) {
      const today = await countToday(tx, badge.id, localDayRange(now, household.timezone));
      if (today >= badge.dailyLimit) throw new DailyLimitReachedError(badge.name);
    }

    const [event] = await tx
      .insert(awardEvents)
      .values({ note: input.note?.trim() || null, createdAt: now })
      .returning({ id: awardEvents.id });
    const [manual] = await tx
      .insert(awards)
      .values({ eventId: event.id, badgeId: badge.id, awardedAt: now, origin: "manual" })
      .returning({ id: awards.id, badgeId: awards.badgeId, origin: awards.origin });

    const rolledUp = await runRollups(tx, badge.categoryId, event.id, now);
    const unlocks = await topUpUnlocks(tx, event.id, now);
    await bumpVersion(tx);
    return { eventId: event.id, awards: [manual, ...rolledUp], unlocks };
  });
}

/** Serialise every write that depends on counts. One household, one lock. */
export async function lockSettings(tx: Tx) {
  await tx.insert(settings).values({ id: 1 }).onConflictDoNothing();
  const [row] = await tx.select().from(settings).where(eq(settings.id, 1)).for("update");
  return row;
}

async function loadAwardableBadge(tx: Tx, badgeId: string) {
  const [badge] = await tx.select().from(badges).where(eq(badges.id, badgeId));
  if (!badge) throw new NotFoundError("That badge");
  if (badge.archivedAt) throw new BadgeArchivedError();
  return badge;
}

async function countToday(tx: Tx, badgeId: string, range: { start: Date; end: Date }): Promise<number> {
  const [row] = await tx
    .select({ n: count() })
    .from(awards)
    .innerJoin(awardEvents, eq(awards.eventId, awardEvents.id))
    .where(
      and(
        eq(awards.badgeId, badgeId),
        eq(awards.origin, "manual"),
        isNull(awardEvents.undoneAt),
        gte(awards.awardedAt, range.start),
        lt(awards.awardedAt, range.end),
      ),
    );
  return row.n;
}

/**
 * Level up as many times as the waiting badges allow — first L1 → L2, then
 * L2 → L3 (so a fresh L2 can immediately help make an L3).
 */
export async function runRollups(tx: Tx, categoryId: string, eventId: string, now: Date): Promise<AwardSummary[]> {
  const [category] = await tx.select().from(categories).where(eq(categories.id, categoryId));
  if (!category || category.archivedAt) return [];

  const created: AwardSummary[] = [];
  const steps: [from: Level, to: 2 | 3, threshold: number | null][] = [
    [1, 2, category.l1ToL2Count],
    [2, 3, category.l2ToL3Count],
  ];
  for (const [from, to, threshold] of steps) {
    const target = await rollupBadgeId(tx, categoryId, to);
    if (!target) continue;
    for (;;) {
      const plan = planRollup(await unconsumedAwards(tx, categoryId, from), threshold);
      if (!plan) break;
      const [rollup] = await tx
        .insert(awards)
        .values({ eventId, badgeId: target, awardedAt: now, origin: "rollup" })
        .returning({ id: awards.id, badgeId: awards.badgeId, origin: awards.origin });
      for (const id of plan) {
        await tx.update(awards).set({ consumedByAwardId: rollup.id }).where(eq(awards.id, id));
      }
      created.push(rollup);
    }
  }
  return created;
}

async function rollupBadgeId(tx: Tx, categoryId: string, level: 2 | 3): Promise<string | null> {
  const [row] = await tx
    .select({ id: badges.id })
    .from(badges)
    .where(and(eq(badges.categoryId, categoryId), eq(badges.level, level), eq(badges.isRollup, true)));
  return row?.id ?? null;
}

async function unconsumedAwards(tx: Tx, categoryId: string, level: Level) {
  return tx
    .select({ id: awards.id, awardedAt: awards.awardedAt })
    .from(awards)
    .innerJoin(badges, eq(awards.badgeId, badges.id))
    .innerJoin(awardEvents, eq(awards.eventId, awardEvents.id))
    .where(
      and(
        eq(badges.categoryId, categoryId),
        eq(badges.level, level),
        isNull(awards.consumedByAwardId),
        isNull(awardEvents.undoneAt),
      ),
    );
}

/** Create any reward unlocks that the current lifetime counts say are owed. */
export async function topUpUnlocks(tx: Tx, eventId: string, now: Date): Promise<UnlockSummary[]> {
  const activeRewards = await tx.select().from(rewards).where(isNull(rewards.archivedAt));
  if (activeRewards.length === 0) return [];

  const earned = await tx
    .select({ badgeId: awards.badgeId, categoryId: badges.categoryId, level: badges.level })
    .from(awards)
    .innerJoin(badges, eq(awards.badgeId, badges.id))
    .innerJoin(awardEvents, eq(awards.eventId, awardEvents.id))
    .where(isNull(awardEvents.undoneAt));

  const created: UnlockSummary[] = [];
  for (const reward of activeRewards) {
    const owed = unlocksOwed(countMatching(earned, targetOf(reward)), reward.requiredCount, reward.repeatable);
    const [{ n: existing }] = await tx
      .select({ n: count() })
      .from(rewardUnlocks)
      .where(eq(rewardUnlocks.rewardId, reward.id));
    for (let seq = existing + 1; seq <= owed; seq++) {
      const [unlock] = await tx
        .insert(rewardUnlocks)
        .values({ rewardId: reward.id, eventId, sequenceNo: seq, unlockedAt: now })
        .returning({ id: rewardUnlocks.id, rewardId: rewardUnlocks.rewardId, sequenceNo: rewardUnlocks.sequenceNo });
      created.push(unlock);
    }
  }
  return created;
}

export function targetOf(reward: typeof rewards.$inferSelect): RewardTarget {
  if (reward.targetType === "badge") return { type: "badge", badgeId: reward.targetBadgeId! };
  return { type: "category", categoryId: reward.targetCategoryId!, level: reward.levelFilter };
}
