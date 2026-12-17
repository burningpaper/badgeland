import { describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { createTestDb } from "../helpers/test-db";
import { RecipeSchema } from "@/celebration/recipe";
import { PREBUILT, REWARD_RECIPE } from "@/celebration/prebuilt";
import { installPrebuiltAnimations } from "@/server/animations";
import { seedDemo } from "@/db/seed";
import { animations, badges, levelCelebrations } from "@/db/schema";

describe("RecipeSchema", () => {
  it("accepts every prebuilt recipe and the reward recipe", () => {
    for (const entry of PREBUILT) expect(RecipeSchema.safeParse(entry.recipe).success, entry.key).toBe(true);
    expect(RecipeSchema.safeParse(REWARD_RECIPE).success).toBe(true);
  });

  it("rejects an effect it doesn't know how to draw", () => {
    const bad = { ...PREBUILT[0].recipe, effects: [{ kind: "lasers", density: 2, durationMs: 2000 }] };
    expect(RecipeSchema.safeParse(bad).success).toBe(false);
  });

  it("rejects colours that aren't six-digit hex and banners that are too long", () => {
    const base = PREBUILT[0].recipe;
    const badColour = { ...base, effects: [{ ...base.effects[0], colours: ["red"] }] };
    expect(RecipeSchema.safeParse(badColour).success).toBe(false);
    expect(RecipeSchema.safeParse({ ...base, banner: "THIS BANNER IS FAR TOO LONG" }).success).toBe(false);
  });
});

describe("PREBUILT", () => {
  it("has seven celebrations with at least two per level", () => {
    expect(PREBUILT).toHaveLength(7);
    for (const level of [1, 2, 3]) {
      expect(PREBUILT.filter((p) => p.levelHint === level).length).toBeGreaterThanOrEqual(2);
    }
    expect(new Set(PREBUILT.map((p) => p.key)).size).toBe(7);
  });
});

describe("installing the library", () => {
  it("is safe to run twice", async () => {
    const db = await createTestDb();
    await installPrebuiltAnimations(db);
    await installPrebuiltAnimations(db);
    expect(await db.select().from(animations)).toHaveLength(7);
    expect(await db.select().from(levelCelebrations)).toHaveLength(2);
  });

  it("is part of the demo seed, with every badge given a celebration", async () => {
    const db = await createTestDb();
    await seedDemo(db);
    const rows = await db.select().from(animations);
    expect(rows.filter((r) => r.source === "prebuilt")).toHaveLength(7);
    const keyOf = new Map(rows.map((r) => [r.id, r.key]));

    const celebrations = await db.select().from(levelCelebrations).orderBy(levelCelebrations.level);
    expect(celebrations.map((c) => [c.level, keyOf.get(c.animationId)])).toEqual([
      [2, "confetti-burst"],
      [3, "fireworks-finale"],
    ]);

    const all = await db.select().from(badges);
    expect(all.every((b) => b.animationId !== null)).toBe(true);
    const levelOne = await db.select().from(badges).where(eq(badges.level, 1));
    expect(levelOne.every((b) => keyOf.get(b.animationId!) === "starburst")).toBe(true);
  });
});
