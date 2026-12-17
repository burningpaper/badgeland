import { describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { createTestDb } from "../helpers/test-db";
import { ensureSettings } from "@/db/client";
import {
  awardEvents,
  awards,
  badges,
  categories,
  rewardUnlocks,
  rewards,
} from "@/db/schema";

describe("database schema", () => {
  it("round-trips a category, badge, award event, award, reward and unlock", async () => {
    const db = await createTestDb();

    const [category] = await db
      .insert(categories)
      .values({ name: "Bedtime", colour: "#7B3FF2", l1ToL2Count: 5, l2ToL3Count: 4 })
      .returning();
    const [badge] = await db
      .insert(badges)
      .values({
        categoryId: category.id,
        level: 1,
        name: "In bed on time",
        description: "Be in bed before the timer runs out.",
        colour: "#7B3FF2",
        kind: "daily",
        dailyLimit: 1,
      })
      .returning();
    const [event] = await db.insert(awardEvents).values({ note: "Went up without being asked" }).returning();
    const [award] = await db
      .insert(awards)
      .values({ eventId: event.id, badgeId: badge.id, origin: "manual" })
      .returning();
    const [reward] = await db
      .insert(rewards)
      .values({
        name: "Movie night pick",
        description: "Earn 5 Bedtime badges and you choose the film.",
        colour: "#FF7A1A",
        targetType: "category",
        targetCategoryId: category.id,
        requiredCount: 5,
        repeatable: true,
      })
      .returning();
    const [unlock] = await db
      .insert(rewardUnlocks)
      .values({ rewardId: reward.id, eventId: event.id, sequenceNo: 1 })
      .returning();

    const [readBadge] = await db.select().from(badges).where(eq(badges.id, badge.id));
    expect(readBadge.name).toBe("In bed on time");
    expect(readBadge.level).toBe(1);
    expect(readBadge.kind).toBe("daily");
    expect(readBadge.isRollup).toBe(false);
    expect(readBadge.archivedAt).toBeNull();

    const [readAward] = await db.select().from(awards).where(eq(awards.id, award.id));
    expect(readAward.origin).toBe("manual");
    expect(readAward.consumedByAwardId).toBeNull();
    expect(readAward.collectedAt).toBeNull();
    expect(readAward.awardedAt).toBeInstanceOf(Date);

    const [readUnlock] = await db.select().from(rewardUnlocks).where(eq(rewardUnlocks.id, unlock.id));
    expect(readUnlock.sequenceNo).toBe(1);
    expect(readUnlock.celebratedAt).toBeNull();
    expect(readUnlock.deliveredAt).toBeNull();

    const [readEvent] = await db.select().from(awardEvents).where(eq(awardEvents.id, event.id));
    expect(readEvent.note).toBe("Went up without being asked");
    expect(readEvent.undoneAt).toBeNull();
  });

  it("creates the single settings row with defaults", async () => {
    const db = await createTestDb();
    const settings = await ensureSettings(db);
    expect(settings.id).toBe(1);
    expect(settings.stateVersion).toBe(0);
    expect(settings.passcodeHash).toBeNull();
    expect(settings.failedAttempts).toBe(0);

    const again = await ensureSettings(db);
    expect(again.id).toBe(1);
  });

  it("rejects a badge level outside 1–3", async () => {
    const db = await createTestDb();
    const [category] = await db.insert(categories).values({ name: "X", colour: "#1A7BFF" }).returning();
    await expect(
      db.insert(badges).values({
        categoryId: category.id,
        level: 4 as 1,
        name: "Bad",
        description: "",
        colour: "#1A7BFF",
        kind: "perennial",
      }),
    ).rejects.toThrow();
  });
});
