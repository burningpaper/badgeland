import { describe, expect, it } from "vitest";
import { and, eq, isNotNull, isNull } from "drizzle-orm";
import { createTestDb } from "../helpers/test-db";
import { addOnceBadge, addReward, awardTimes, buildWorld, day, minute } from "../helpers/fixtures";
import { awardBadge, undoEvent } from "@/server/awards";
import { getVersion } from "@/server/version";
import { awards, awardEvents, badges, rewardUnlocks } from "@/db/schema";
import { BadgeArchivedError, DailyLimitReachedError, OnceOnlyAwardedError } from "@/server/errors";

describe("awardBadge", () => {
  it("records a manual award in its own event, with the note", async () => {
    const db = await createTestDb();
    const world = await buildWorld(db);
    const result = await awardBadge(db, { badgeId: world.tidy, note: "Without being asked", now: minute(0) });

    expect(result.awards).toEqual([{ id: expect.any(String), badgeId: world.tidy, origin: "manual" }]);
    expect(result.unlocks).toEqual([]);
    const [event] = await db.select().from(awardEvents).where(eq(awardEvents.id, result.eventId));
    expect(event.note).toBe("Without being asked");
  });

  it("levels up on the 5th Level 1 badge, using up exactly the 5 oldest", async () => {
    const db = await createTestDb();
    const world = await buildWorld(db);
    const first = await awardTimes(db, world.tidy, 4);
    expect(first.every((r) => r.awards.length === 1)).toBe(true);

    const fifth = await awardBadge(db, { badgeId: world.tidy, now: minute(10) });
    expect(fifth.awards.map((a) => [a.badgeId, a.origin])).toEqual([
      [world.tidy, "manual"],
      [world.l2BadgeId, "rollup"],
    ]);

    const rollupId = fifth.awards[1].id;
    const consumed = await db.select().from(awards).where(eq(awards.consumedByAwardId, rollupId));
    expect(consumed).toHaveLength(5);
  });

  it("consumes the oldest Level 1s and leaves newer ones waiting", async () => {
    const db = await createTestDb();
    const world = await buildWorld(db, { l1ToL2: 3 });
    await awardTimes(db, world.tidy, 2, 0);
    const third = await awardBadge(db, { badgeId: world.tidy, now: minute(5) });
    const fourth = await awardBadge(db, { badgeId: world.tidy, now: minute(6) });
    expect(third.awards).toHaveLength(2);
    expect(fourth.awards).toHaveLength(1);

    const [waiting] = await db.select().from(awards).where(eq(awards.id, fourth.awards[0].id));
    expect(waiting.consumedByAwardId).toBeNull();
  });

  it("cascades from Level 1 to Level 2 to Level 3 in one award", async () => {
    const db = await createTestDb();
    const world = await buildWorld(db, { l1ToL2: 5, l2ToL3: 4 });
    await awardTimes(db, world.helper, 3, 0); // three direct Level 2s waiting
    await awardTimes(db, world.tidy, 4, 10);

    const trigger = await awardBadge(db, { badgeId: world.tidy, now: minute(30) });
    expect(trigger.awards.map((a) => [a.badgeId, a.origin])).toEqual([
      [world.tidy, "manual"],
      [world.l2BadgeId, "rollup"],
      [world.l3BadgeId, "rollup"],
    ]);
  });

  it("does nothing extra when the category has no roll-up", async () => {
    const db = await createTestDb();
    const world = await buildWorld(db, { l1ToL2: null });
    const results = await awardTimes(db, world.tidy, 8);
    expect(results.every((r) => r.awards.length === 1)).toBe(true);
  });

  it("refuses a second daily badge on the same local day, and allows it the next day", async () => {
    const db = await createTestDb();
    const world = await buildWorld(db);
    await awardBadge(db, { badgeId: world.teeth, now: day(0, 8) });
    await expect(awardBadge(db, { badgeId: world.teeth, now: day(0, 23) })).rejects.toBeInstanceOf(
      DailyLimitReachedError,
    );
    await expect(awardBadge(db, { badgeId: world.teeth, now: day(1, 0) })).resolves.toBeDefined();
  });

  it("refuses an archived badge", async () => {
    const db = await createTestDb();
    const world = await buildWorld(db);
    await db.update(badges).set({ archivedAt: minute(0) }).where(eq(badges.id, world.tidy));
    await expect(awardBadge(db, { badgeId: world.tidy, now: minute(1) })).rejects.toBeInstanceOf(BadgeArchivedError);
  });

  it("counts the automatic level-up toward an any-level reward", async () => {
    const db = await createTestDb();
    const world = await buildWorld(db);
    const reward = await addReward(db, {
      target: { type: "category", categoryId: world.categoryId, level: null },
      requiredCount: 6,
    });
    await awardTimes(db, world.tidy, 4);
    const fifth = await awardBadge(db, { badgeId: world.tidy, now: minute(10) });
    // 5 Level 1s + the Level 2 they became = 6
    expect(fifth.unlocks).toEqual([{ id: expect.any(String), rewardId: reward, sequenceNo: 1 }]);
  });

  it("unlocks a repeatable reward again, and a one-off reward only once", async () => {
    const db = await createTestDb();
    const world = await buildWorld(db, { l1ToL2: null });
    const repeat = await addReward(db, {
      target: { type: "badge", badgeId: world.tidy },
      requiredCount: 5,
      repeatable: true,
    });
    const once = await addReward(db, { target: { type: "badge", badgeId: world.tidy }, requiredCount: 5 });
    await awardTimes(db, world.tidy, 10);

    const unlocks = await db.select().from(rewardUnlocks);
    expect(unlocks.filter((u) => u.rewardId === repeat).map((u) => u.sequenceNo)).toEqual([1, 2]);
    expect(unlocks.filter((u) => u.rewardId === once)).toHaveLength(1);
  });

  it("ignores archived rewards", async () => {
    const db = await createTestDb();
    const world = await buildWorld(db, { l1ToL2: null });
    const reward = await addReward(db, { target: { type: "badge", badgeId: world.tidy }, requiredCount: 1 });
    const { rewards } = await import("@/db/schema");
    await db.update(rewards).set({ archivedAt: minute(0) }).where(eq(rewards.id, reward));
    const result = await awardBadge(db, { badgeId: world.tidy, now: minute(1) });
    expect(result.unlocks).toEqual([]);
  });

  it("awards a one-time-only badge once, then refuses it on any later day", async () => {
    const db = await createTestDb();
    const world = await buildWorld(db);
    const once = await addOnceBadge(db, world.categoryId);
    await awardBadge(db, { badgeId: once, now: day(0, 8) });

    await expect(awardBadge(db, { badgeId: once, now: day(30, 8) })).rejects.toThrow(
      new OnceOnlyAwardedError("First day of school"),
    );
    expect(await db.select().from(awards).where(eq(awards.badgeId, once))).toHaveLength(1);
  });

  it("lets a one-time-only badge be awarded again after a mis-tap is undone", async () => {
    const db = await createTestDb();
    const world = await buildWorld(db);
    const once = await addOnceBadge(db, world.categoryId);
    const first = await awardBadge(db, { badgeId: once, now: minute(0) });
    await undoEvent(db, first.eventId, minute(1));

    const again = await awardBadge(db, { badgeId: once, now: minute(2) });
    expect(again.awards[0]).toMatchObject({ badgeId: once, origin: "manual" });
  });

  it("holds the one-time-only rule when two devices award at the same moment", async () => {
    const db = await createTestDb();
    const world = await buildWorld(db);
    const once = await addOnceBadge(db, world.categoryId);
    const outcomes = await Promise.allSettled([
      awardBadge(db, { badgeId: once, now: minute(0) }),
      awardBadge(db, { badgeId: once, now: minute(0) }),
    ]);
    expect(outcomes.filter((o) => o.status === "fulfilled")).toHaveLength(1);
    const rejected = outcomes.find((o) => o.status === "rejected") as PromiseRejectedResult;
    expect(rejected.reason).toBeInstanceOf(OnceOnlyAwardedError);
  });

  it("holds the daily cap when two devices award at the same moment", async () => {
    const db = await createTestDb();
    const world = await buildWorld(db);
    const outcomes = await Promise.allSettled([
      awardBadge(db, { badgeId: world.teeth, now: day(0, 8) }),
      awardBadge(db, { badgeId: world.teeth, now: day(0, 8) }),
    ]);
    expect(outcomes.filter((o) => o.status === "fulfilled")).toHaveLength(1);
    const rejected = outcomes.find((o) => o.status === "rejected") as PromiseRejectedResult;
    expect(rejected.reason).toBeInstanceOf(DailyLimitReachedError);
    const teethAwards = await db.select().from(awards).where(eq(awards.badgeId, world.teeth));
    expect(teethAwards).toHaveLength(1);
  });

  it("never double-levels when two awards race past the threshold", async () => {
    const db = await createTestDb();
    const world = await buildWorld(db);
    await awardTimes(db, world.tidy, 4);
    await Promise.all([
      awardBadge(db, { badgeId: world.tidy, now: minute(20) }),
      awardBadge(db, { badgeId: world.tidy, now: minute(20) }),
    ]);
    const levelTwos = await db.select().from(awards).where(eq(awards.badgeId, world.l2BadgeId));
    expect(levelTwos).toHaveLength(1);
    const waiting = await db
      .select()
      .from(awards)
      .where(and(eq(awards.badgeId, world.tidy), isNull(awards.consumedByAwardId)));
    expect(waiting).toHaveLength(1);
    const used = await db.select().from(awards).where(isNotNull(awards.consumedByAwardId));
    expect(used).toHaveLength(5);
  });

  it("bumps the state version once per award", async () => {
    const db = await createTestDb();
    const world = await buildWorld(db);
    const before = await getVersion(db);
    await awardBadge(db, { badgeId: world.tidy, now: minute(0) });
    expect(await getVersion(db)).toBe(before + 1);
  });
});
