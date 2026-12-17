/**
 * The sample world from the Claude Design screens: three categories, eight
 * badges and five rewards. Used by tests, end-to-end runs and `npm run seed`
 * so a fresh install has something to play with straight away.
 */
import type { DbOrTx } from "./client";
import { eq } from "drizzle-orm";
import { badges, rewards } from "./schema";
import { PLASTIC } from "@/domain/colour";
import { SEED_ICONS, type SeedIconKey } from "@/components/badge/icons";
import { createCategoryWithRollups } from "@/server/admin/categories";
import { installPrebuiltAnimations } from "@/server/animations";
import { DEFAULT_FOR_LEVEL } from "@/celebration/prebuilt";

export type SeedIds = {
  categories: Record<string, string>;
  badges: Record<string, string>;
  rewards: Record<string, string>;
};

const CATEGORIES = [
  { name: "Bedtime", colour: PLASTIC.galaxy.base, l1ToL2: 5, l2ToL3: 4 },
  { name: "Mornings", colour: PLASTIC.rocket.base, l1ToL2: 5, l2ToL3: 4 },
  { name: "Kindness", colour: PLASTIC.dino.base, l1ToL2: 4, l2ToL3: 3 },
];

type SeedBadge = [name: string, category: string, level: 1 | 2, icon: SeedIconKey, how: string, daily: boolean];
const BADGES: SeedBadge[] = [
  ["Teeth first time", "Bedtime", 1, "rocket", "Brush your teeth the first time you are asked.", true],
  ["In bed on time", "Bedtime", 1, "planet", "Be in bed before the timer runs out.", true],
  ["Stayed in bed", "Bedtime", 1, "moon", "Stay in your bed after lights out.", true],
  ["Smooth bedtime", "Bedtime", 2, "star", "Do every bedtime step in one night.", true],
  ["Dressed by myself", "Mornings", 1, "car", "Get dressed before breakfast without help.", true],
  ["Ready for school", "Mornings", 1, "train", "Bag packed and shoes on when it is time to go.", true],
  ["Kind words", "Kindness", 1, "heart", "Say something kind without being asked.", false],
  ["Reading helper", "Kindness", 1, "dino", "Read a story to someone else.", false],
];

type SeedReward = [name: string, how: string, category: string, level: 1 | 2 | null, count: number, repeat: boolean];
const REWARDS: SeedReward[] = [
  ["Movie night pick", "Earn 5 Bedtime badges and you choose the film.", "Bedtime", null, 5, true],
  ["Pancake breakfast", "Earn 5 Mornings badges for pancakes on Saturday.", "Mornings", null, 5, true],
  ["New marble run piece", "Earn 4 Kindness badges to add a piece to your run.", "Kindness", null, 4, true],
  ["Extra story", "Earn 3 Level 1 Mornings badges for an extra bedtime story.", "Mornings", 1, 3, false],
  ["Park trip", "Earn 2 Level 2 Bedtime badges for a trip to the big park.", "Bedtime", 2, 2, false],
];

export async function seedDemo(db: DbOrTx): Promise<SeedIds> {
  const ids: SeedIds = { categories: {}, badges: {}, rewards: {} };
  const colourOf: Record<string, string> = {};
  const animationId = await installPrebuiltAnimations(db);

  for (const [i, category] of CATEGORIES.entries()) {
    const created = await createCategoryWithRollups(db, { ...category, sortOrder: i });
    ids.categories[category.name] = created.categoryId;
    ids.badges[`${category.name} Level 2`] = created.l2BadgeId;
    ids.badges[`${category.name} Level 3`] = created.l3BadgeId;
    colourOf[category.name] = category.colour;
  }

  for (const [i, [name, category, level, icon, how, daily]] of BADGES.entries()) {
    const [row] = await db
      .insert(badges)
      .values({
        categoryId: ids.categories[category],
        level,
        name,
        description: how,
        iconSvg: SEED_ICONS[icon],
        colour: colourOf[category],
        kind: daily ? "daily" : "perennial",
        dailyLimit: daily ? 1 : null,
        sortOrder: i,
      })
      .returning({ id: badges.id });
    ids.badges[name] = row.id;
  }

  for (const [i, [name, how, category, level, count, repeat]] of REWARDS.entries()) {
    const [row] = await db
      .insert(rewards)
      .values({
        name,
        description: how,
        iconSvg: SEED_ICONS.gift,
        colour: PLASTIC.digger.base,
        targetType: "category",
        targetCategoryId: ids.categories[category],
        levelFilter: level,
        requiredCount: count,
        repeatable: repeat,
        sortOrder: i,
      })
      .returning({ id: rewards.id });
    ids.rewards[name] = row.id;
  }

  // Every badge starts with its level's default celebration.
  for (const level of [1, 2, 3] as const) {
    await db.update(badges).set({ animationId: animationId[DEFAULT_FOR_LEVEL[level]] }).where(eq(badges.level, level));
  }

  return ids;
}
