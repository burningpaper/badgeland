/**
 * Categories. Every category owns two automatic "level-up" badges — one Level 2
 * and one Level 3 — which are what roll-ups award. They're created with the
 * category so a parent never has to wire them up by hand.
 */
import { and, eq, inArray, isNull, max, or } from "drizzle-orm";
import type { Db, DbOrTx } from "@/db/client";
import { badges, categories, rewards, type Category } from "@/db/schema";
import { SEED_ICONS } from "@/components/badge/icons";
import { ValidationError } from "@/server/errors";
import { reconcile } from "@/server/reconcile";
import { bumpVersion } from "@/server/version";
import { CategoryInput, LevelsInput, parseInput } from "./schemas";

export type NewCategory = {
  name: string;
  colour: string;
  l1ToL2: number | null;
  l2ToL3: number | null;
  sortOrder?: number;
};

export async function createCategoryWithRollups(
  tx: DbOrTx,
  input: NewCategory,
): Promise<{ categoryId: string; l2BadgeId: string; l3BadgeId: string }> {
  const [category] = await tx
    .insert(categories)
    .values({
      name: input.name,
      colour: input.colour,
      l1ToL2Count: input.l1ToL2,
      l2ToL3Count: input.l2ToL3,
      sortOrder: input.sortOrder ?? 0,
    })
    .returning({ id: categories.id });

  const rollup = (level: 2 | 3) => ({
    categoryId: category.id,
    level,
    name: `${input.name} Level ${level}`,
    description:
      level === 2
        ? `Earned by collecting enough Level 1 ${input.name} badges.`
        : `Earned by collecting enough Level 2 ${input.name} badges.`,
    iconSvg: SEED_ICONS.star,
    colour: input.colour,
    kind: "perennial" as const,
    isRollup: true,
    sortOrder: 1000 + level,
  });

  const [l2, l3] = await tx.insert(badges).values([rollup(2), rollup(3)]).returning({ id: badges.id });
  return { categoryId: category.id, l2BadgeId: l2.id, l3BadgeId: l3.id };
}

const DEFAULT_COUNTS = { l1ToL2: 5, l2ToL3: 4 };

/** Create a category (with its level-up badges) or rename/recolour one. */
export async function saveCategory(db: Db, raw: unknown): Promise<string> {
  const input = parseInput(CategoryInput, raw);
  return db.transaction(async (tx) => {
    await refuseDuplicateName(tx, input.name, input.id);
    let categoryId: string;
    if (input.id) {
      const [existing] = await tx.select().from(categories).where(eq(categories.id, input.id));
      if (!existing || existing.archivedAt) throw new ValidationError("That category could not be found.");
      await tx.update(categories).set({ name: input.name, colour: input.colour }).where(eq(categories.id, existing.id));
      await restyleRollups(tx, existing, input);
      categoryId = existing.id;
    } else {
      const [{ highest }] = await tx.select({ highest: max(categories.sortOrder) }).from(categories);
      const created = await createCategoryWithRollups(tx, {
        name: input.name,
        colour: input.colour,
        ...DEFAULT_COUNTS,
        sortOrder: (highest ?? -1) + 1,
      });
      categoryId = created.categoryId;
    }
    await bumpVersion(tx);
    return categoryId;
  });
}

/** Two live categories with one name would make every category menu ambiguous. */
async function refuseDuplicateName(tx: DbOrTx, name: string, exceptId?: string) {
  const live = await tx.select({ id: categories.id, name: categories.name }).from(categories).where(isNull(categories.archivedAt));
  const clash = live.find((c) => c.id !== exceptId && c.name.trim().toLowerCase() === name.toLowerCase());
  if (clash) throw new ValidationError(`There's already a category called ${clash.name}.`);
}

/**
 * Keep the level-up badges in step with a renamed or recoloured category —
 * but only where the parent hasn't customised them already.
 */
async function restyleRollups(tx: DbOrTx, before: Category, after: { name: string; colour: string }) {
  for (const level of [2, 3] as const) {
    const [rollup] = await tx
      .select()
      .from(badges)
      .where(and(eq(badges.categoryId, before.id), eq(badges.isRollup, true), eq(badges.level, level)));
    if (!rollup) continue;
    const changes: Partial<typeof badges.$inferInsert> = {};
    if (rollup.name === `${before.name} Level ${level}`) changes.name = `${after.name} Level ${level}`;
    if (rollup.colour === before.colour) changes.colour = after.colour;
    if (Object.keys(changes).length > 0) await tx.update(badges).set(changes).where(eq(badges.id, rollup.id));
  }
}

/** Archive a category with all its badges and the rewards that count them. History stays. */
export async function archiveCategory(db: Db, categoryId: string, now: Date = new Date()): Promise<void> {
  await db.transaction(async (tx) => {
    const [category] = await tx.select().from(categories).where(eq(categories.id, categoryId));
    if (!category) throw new ValidationError("That category could not be found.");
    if (category.archivedAt) return;
    const own = await tx.select({ id: badges.id }).from(badges).where(eq(badges.categoryId, categoryId));
    await tx.update(categories).set({ archivedAt: now }).where(eq(categories.id, categoryId));
    await tx.update(badges).set({ archivedAt: now }).where(and(eq(badges.categoryId, categoryId), isNull(badges.archivedAt)));
    const targetsThis = or(
      eq(rewards.targetCategoryId, categoryId),
      own.length > 0 ? inArray(rewards.targetBadgeId, own.map((b) => b.id)) : undefined,
    );
    await tx.update(rewards).set({ archivedAt: now }).where(and(targetsThis, isNull(rewards.archivedAt)));
    await bumpVersion(tx);
  });
}

/** Save every category's level-up counts, then let anything now earned happen straight away. */
export async function saveLevels(db: Db, raw: unknown, now: Date = new Date()): Promise<void> {
  const rows = parseInput(LevelsInput, raw);
  await db.transaction(async (tx) => {
    for (const row of rows) {
      await tx
        .update(categories)
        .set({ l1ToL2Count: row.l1ToL2, l2ToL3Count: row.l2ToL3 })
        .where(and(eq(categories.id, row.categoryId), isNull(categories.archivedAt)));
    }
    await bumpVersion(tx);
  });
  await reconcile(db, now);
}
