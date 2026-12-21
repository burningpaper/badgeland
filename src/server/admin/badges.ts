/**
 * Creating, editing and archiving badges. The rules that protect history:
 * a badge's level is fixed once it has been earned (it would rewrite what
 * old awards meant), level-up badges stay where their category put them, and
 * nothing is ever deleted — archived badges vanish from admin and the award
 * screen but stay in the child's collection.
 */
import { and, count, eq, gt, isNull, max } from "drizzle-orm";
import type { Db, DbOrTx } from "@/db/client";
import { animations, awardEvents, awards, badges, categories, rewards } from "@/db/schema";
import { ValidationError } from "@/server/errors";
import { safeIcon } from "./icon";
import { bumpVersion } from "@/server/version";
import { BadgeInput, parseInput } from "./schemas";

export async function saveBadge(db: Db, raw: unknown): Promise<string> {
  const input = parseInput(BadgeInput, raw);
  return db.transaction(async (tx) => {
    const [category] = await tx.select().from(categories).where(eq(categories.id, input.categoryId));
    if (!category || category.archivedAt) throw new ValidationError("Choose a category for this badge.");
    if (input.animationId) {
      const [animation] = await tx.select({ id: animations.id }).from(animations).where(eq(animations.id, input.animationId));
      if (!animation) throw new ValidationError("Choose a celebration for this badge.");
    }

    const fields = {
      name: input.name,
      description: input.description,
      iconSvg: safeIcon(input.iconSvg),
      iconPrompt: input.iconPrompt,
      colour: input.colour ?? category.colour,
      animationId: input.animationId,
    };

    let badgeId: string;
    if (input.id) {
      const [existing] = await tx.select().from(badges).where(eq(badges.id, input.id));
      if (!existing || existing.archivedAt) throw new ValidationError("That badge could not be found.");
      if (existing.isRollup) {
        const moved =
          existing.categoryId !== input.categoryId || existing.level !== input.level || input.kind !== "perennial";
        if (moved) throw new ValidationError("Level-up badges keep their category, level and type. You can change how they look.");
        await tx.update(badges).set(fields).where(eq(badges.id, existing.id));
      } else {
        const changingLevel = existing.level !== input.level || existing.categoryId !== input.categoryId;
        if (changingLevel && (await timesAwarded(tx, existing.id)) > 0) {
          throw new ValidationError(
            existing.level !== input.level
              ? "Level can't change once a badge has been earned"
              : "Category can't change once a badge has been earned",
          );
        }
        if (input.kind === "once" && existing.kind !== "once") await refuseIfRewardsNeedMore(tx, existing.id);
        await tx
          .update(badges)
          .set({ ...fields, categoryId: input.categoryId, level: input.level, kind: input.kind, dailyLimit: input.dailyLimit })
          .where(eq(badges.id, existing.id));
      }
      badgeId = existing.id;
    } else {
      const [{ highest }] = await tx
        .select({ highest: max(badges.sortOrder) })
        .from(badges)
        .where(and(eq(badges.categoryId, category.id), eq(badges.isRollup, false)));
      const [created] = await tx
        .insert(badges)
        .values({
          ...fields,
          categoryId: category.id,
          level: input.level,
          kind: input.kind,
          dailyLimit: input.dailyLimit,
          sortOrder: (highest ?? -1) + 1,
        })
        .returning({ id: badges.id });
      badgeId = created.id;
    }
    await bumpVersion(tx);
    return badgeId;
  });
}

/** A one-time-only badge can be earned once, so no live reward may need more than 1 of it. */
async function refuseIfRewardsNeedMore(tx: DbOrTx, badgeId: string): Promise<void> {
  const [greedy] = await tx
    .select({ name: rewards.name, requiredCount: rewards.requiredCount })
    .from(rewards)
    .where(and(eq(rewards.targetBadgeId, badgeId), isNull(rewards.archivedAt), gt(rewards.requiredCount, 1)))
    .limit(1);
  if (greedy) {
    throw new ValidationError(
      `${greedy.name} needs ${greedy.requiredCount} of this badge. Change it to 1 first, then make the badge one time only.`,
    );
  }
}

async function timesAwarded(tx: DbOrTx, badgeId: string): Promise<number> {
  const [{ n }] = await tx
    .select({ n: count() })
    .from(awards)
    .innerJoin(awardEvents, eq(awards.eventId, awardEvents.id))
    .where(and(eq(awards.badgeId, badgeId), isNull(awardEvents.undoneAt)));
  return Number(n);
}

export async function archiveBadge(db: Db, badgeId: string, now: Date = new Date()): Promise<void> {
  await db.transaction(async (tx) => {
    const [badge] = await tx.select().from(badges).where(eq(badges.id, badgeId));
    if (!badge) throw new ValidationError("That badge could not be found.");
    if (badge.isRollup) {
      throw new ValidationError("Level-up badges belong to their category. Delete the category to remove them.");
    }
    if (badge.archivedAt) return;
    await tx.update(badges).set({ archivedAt: now }).where(eq(badges.id, badgeId));
    // A reward that needs this exact badge could never be reached again.
    await tx
      .update(rewards)
      .set({ archivedAt: now })
      .where(and(eq(rewards.targetBadgeId, badgeId), isNull(rewards.archivedAt)));
    await bumpVersion(tx);
  });
}
