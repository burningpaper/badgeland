import { describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { createTestDb } from "../helpers/test-db";
import { seedDemo } from "@/db/seed";
import { badges, categories, rewards, settings } from "@/db/schema";
import { bumpVersion, getVersion } from "@/server/version";
import { SEED_ICONS } from "@/components/badge/icons";

describe("seedDemo", () => {
  it("creates the design's sample world", async () => {
    const db = await createTestDb();
    const ids = await seedDemo(db);

    const cats = await db.select().from(categories);
    expect(cats.map((c) => c.name).sort()).toEqual(["Bedtime", "Kindness", "Mornings"]);
    const bedtime = cats.find((c) => c.name === "Bedtime")!;
    expect(bedtime).toMatchObject({ colour: "#7B3FF2", l1ToL2Count: 5, l2ToL3Count: 4 });

    const allBadges = await db.select().from(badges);
    const rollups = allBadges.filter((b) => b.isRollup);
    expect(allBadges).toHaveLength(14);
    expect(rollups).toHaveLength(6);
    expect(rollups.every((b) => b.level === 2 || b.level === 3)).toBe(true);
    expect(rollups.every((b) => b.iconSvg === SEED_ICONS.star)).toBe(true);
    expect(rollups.find((b) => b.name === "Bedtime Level 2")?.colour).toBe("#7B3FF2");

    const smooth = allBadges.find((b) => b.name === "Smooth bedtime")!;
    expect(smooth).toMatchObject({ level: 2, isRollup: false, kind: "daily", dailyLimit: 1 });

    expect(await db.select().from(rewards)).toHaveLength(5);
    expect(ids.badges["In bed on time"]).toBeDefined();
    expect(ids.categories.Bedtime).toBe(bedtime.id);
  });

  it("gives each new category its own Level 2 and Level 3 badges", async () => {
    const db = await createTestDb();
    const ids = await seedDemo(db);
    const kindness = await db.select().from(badges).where(eq(badges.categoryId, ids.categories.Kindness));
    expect(kindness.filter((b) => b.isRollup).map((b) => b.name).sort()).toEqual([
      "Kindness Level 2",
      "Kindness Level 3",
    ]);
  });
});

describe("state version", () => {
  it("starts at zero and increments", async () => {
    const db = await createTestDb();
    expect(await getVersion(db)).toBe(0);
    expect(await bumpVersion(db)).toBe(1);
    expect(await bumpVersion(db)).toBe(2);
    expect(await getVersion(db)).toBe(2);
  });
});

describe("getVersion", () => {
  it("only reads: it answers 0 before setup without creating the settings row", async () => {
    const db = await createTestDb();
    expect(await getVersion(db)).toBe(0);
    expect(await db.select().from(settings)).toEqual([]);
  });
});
