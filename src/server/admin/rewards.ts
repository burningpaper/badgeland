/**
 * Rewards. A reward counts either one specific badge or a whole category
 * (optionally one level of it). Saving runs reconcile, so making a reward
 * cheaper unlocks it at once; making it dearer never takes an unlock back.
 * A new reward counts only badges earned from the moment it's saved; editing
 * it later keeps that starting point. A reward for a one-time-only badge
 * needs exactly 1 of it: there will never be a second.
 */
import { and, eq, isNull, max } from "drizzle-orm";
import type { Db } from "@/db/client";
import { badges, categories, rewards } from "@/db/schema";
import { PLASTIC } from "@/domain/colour";
import { ValidationError } from "@/server/errors";
import { safeIcon } from "./icon";
import { reconcile } from "@/server/reconcile";
import { bumpVersion } from "@/server/version";
import { parseInput, RewardInput } from "./schemas";

export async function saveReward(db: Db, raw: unknown, now: Date = new Date()): Promise<string> {
  const input = parseInput(RewardInput, raw);
  const target = input.target;
  if (target.type === "badge") {
    const [badge] = await db.select().from(badges).where(and(eq(badges.id, target.badgeId), isNull(badges.archivedAt)));
    if (!badge) throw new ValidationError("Choose a badge for this reward.");
    if (badge.kind === "once" && input.requiredCount !== 1) {
      throw new ValidationError(`${badge.name} is one time only, so a reward for it needs exactly 1.`);
    }
  } else {
    const [category] = await db
      .select()
      .from(categories)
      .where(and(eq(categories.id, target.categoryId), isNull(categories.archivedAt)));
    if (!category) throw new ValidationError("Choose a category for this reward.");
  }

  const fields = {
    name: input.name,
    description: input.description,
    iconSvg: safeIcon(input.iconSvg),
    iconPrompt: input.iconPrompt,
    requiredCount: input.requiredCount,
    repeatable: input.repeatable,
    targetType: target.type,
    targetBadgeId: target.type === "badge" ? target.badgeId : null,
    targetCategoryId: target.type === "category" ? target.categoryId : null,
    levelFilter: target.type === "category" ? target.level : null,
  };

  let rewardId: string;
  if (input.id) {
    const [existing] = await db.select().from(rewards).where(eq(rewards.id, input.id));
    if (!existing || existing.archivedAt) throw new ValidationError("That reward could not be found.");
    await db
      .update(rewards)
      .set({ ...fields, colour: input.colour ?? existing.colour })
      .where(eq(rewards.id, existing.id));
    rewardId = existing.id;
  } else {
    const [{ highest }] = await db.select({ highest: max(rewards.sortOrder) }).from(rewards);
    const [created] = await db
      .insert(rewards)
      .values({ ...fields, colour: input.colour ?? PLASTIC.digger.base, sortOrder: (highest ?? -1) + 1, countsFrom: now })
      .returning({ id: rewards.id });
    rewardId = created.id;
  }
  await bumpVersion(db);
  await reconcile(db, now);
  return rewardId;
}

export async function archiveReward(db: Db, rewardId: string, now: Date = new Date()): Promise<void> {
  const [reward] = await db.select().from(rewards).where(eq(rewards.id, rewardId));
  if (!reward) throw new ValidationError("That reward could not be found.");
  if (reward.archivedAt) return;
  await db.update(rewards).set({ archivedAt: now }).where(eq(rewards.id, rewardId));
  await bumpVersion(db);
}
