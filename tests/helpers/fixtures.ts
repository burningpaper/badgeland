import type { Db } from "@/db/client";
import { badges, rewards, settings } from "@/db/schema";
import { createCategoryWithRollups } from "@/server/admin/categories";
import { awardBadge } from "@/server/awards";
import type { BadgeKind, Level } from "@/domain/types";

/** 09:00 UTC on 1 Dec 2026 plus n minutes — London is UTC+0 then, so local = UTC. */
export const minute = (n: number) => new Date(Date.UTC(2026, 11, 1, 9, 0) + n * 60_000);
export const day = (n: number, hour = 9) => new Date(Date.UTC(2026, 11, 1 + n, hour, 0));

/**
 * A small, predictable world: one "Chores" category (5 L1 → L2, 4 L2 → L3)
 * with an anytime L1, a once-a-day L1 and a directly-awarded L2.
 */
export async function buildWorld(db: Db, counts: { l1ToL2?: number | null; l2ToL3?: number | null } = {}) {
  await db.insert(settings).values({ id: 1, timezone: "Europe/London", childName: "Sam" }).onConflictDoNothing();
  const category = await createCategoryWithRollups(db, {
    name: "Chores",
    colour: "#1A7BFF",
    l1ToL2: counts.l1ToL2 === undefined ? 5 : counts.l1ToL2,
    l2ToL3: counts.l2ToL3 === undefined ? 4 : counts.l2ToL3,
  });
  const make = async (name: string, level: Level, kind: BadgeKind, dailyLimit: number | null) => {
    const [row] = await db
      .insert(badges)
      .values({ categoryId: category.categoryId, level, name, colour: "#1A7BFF", kind, dailyLimit })
      .returning({ id: badges.id });
    return row.id;
  };
  return {
    ...category,
    tidy: await make("Tidy room", 1, "perennial", null),
    teeth: await make("Teeth", 1, "daily", 1),
    helper: await make("Big helper", 2, "perennial", null),
  };
}

/** A "one time only" badge for a special occasion, in the given category. */
export async function addOnceBadge(db: Db, categoryId: string, name = "First day of school"): Promise<string> {
  const [row] = await db
    .insert(badges)
    .values({ categoryId, level: 1, name, colour: "#FFC914", kind: "once", dailyLimit: null })
    .returning({ id: badges.id });
  return row.id;
}

export async function addReward(
  db: Db,
  input: {
    name?: string;
    target: { type: "badge"; badgeId: string } | { type: "category"; categoryId: string; level: Level | null };
    requiredCount: number;
    repeatable?: boolean;
    /** When it starts counting. Defaults to the beginning, so fixture timelines (1 Dec 2026) count. */
    countsFrom?: Date;
  },
): Promise<string> {
  const [row] = await db
    .insert(rewards)
    .values({
      name: input.name ?? "Treat",
      colour: "#FF7A1A",
      targetType: input.target.type,
      targetBadgeId: input.target.type === "badge" ? input.target.badgeId : null,
      targetCategoryId: input.target.type === "category" ? input.target.categoryId : null,
      levelFilter: input.target.type === "category" ? input.target.level : null,
      requiredCount: input.requiredCount,
      repeatable: input.repeatable ?? false,
      countsFrom: input.countsFrom ?? new Date(0),
    })
    .returning({ id: rewards.id });
  return row.id;
}

/** Award the same badge `count` times, one minute apart, starting at minute `from`. */
export async function awardTimes(db: Db, badgeId: string, count: number, from = 0) {
  const results = [];
  for (let i = 0; i < count; i++) {
    results.push(await awardBadge(db, { badgeId, now: minute(from + i) }));
  }
  return results;
}
