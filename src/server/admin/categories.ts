/**
 * Categories. Every category owns two automatic "level-up" badges — one Level 2
 * and one Level 3 — which are what roll-ups award. They're created with the
 * category so a parent never has to wire them up by hand.
 */
import type { DbOrTx } from "@/db/client";
import { badges, categories } from "@/db/schema";
import { SEED_ICONS } from "@/components/badge/icons";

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
