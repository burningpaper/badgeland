import { describe, expect, it } from "vitest";
import { eq, isNull } from "drizzle-orm";
import { createTestDb } from "../helpers/test-db";
import { addReward, awardTimes, buildWorld, minute } from "../helpers/fixtures";
import { awardBadge, canUndo, undoEvent } from "@/server/awards";
import { celebrateUnlock, collectAward, markDelivered } from "@/server/collect";
import { getVersion } from "@/server/version";
import { awardEvents, awards, rewardUnlocks } from "@/db/schema";
import { UndoNotAllowedError } from "@/server/errors";

describe("undoEvent", () => {
  it("undoes a level-up and gives back the badges it used", async () => {
    const db = await createTestDb();
    const world = await buildWorld(db);
    await awardTimes(db, world.tidy, 4);
    const fifth = await awardBadge(db, { badgeId: world.tidy, now: minute(10) });

    await undoEvent(db, fifth.eventId);

    const [event] = await db.select().from(awardEvents).where(eq(awardEvents.id, fifth.eventId));
    expect(event.undoneAt).toBeInstanceOf(Date);
    const tidyWaiting = await db.select().from(awards).where(eq(awards.badgeId, world.tidy));
    const restored = tidyWaiting.filter((a) => a.eventId !== fifth.eventId);
    expect(restored).toHaveLength(4);
    expect(restored.every((a) => a.consumedByAwardId === null)).toBe(true);

    // The next Level 1 should now trigger the level-up again.
    const again = await awardBadge(db, { badgeId: world.tidy, now: minute(20) });
    expect(again.awards.map((a) => a.origin)).toEqual(["manual", "rollup"]);
  });

  it("removes the reward unlocks the event created", async () => {
    const db = await createTestDb();
    const world = await buildWorld(db, { l1ToL2: null });
    await addReward(db, { target: { type: "badge", badgeId: world.tidy }, requiredCount: 2 });
    await awardTimes(db, world.tidy, 1);
    const second = await awardBadge(db, { badgeId: world.tidy, now: minute(5) });
    expect(second.unlocks).toHaveLength(1);

    await undoEvent(db, second.eventId);
    expect(await db.select().from(rewardUnlocks)).toHaveLength(0);
  });

  it("refuses once the child has collected the badge", async () => {
    const db = await createTestDb();
    const world = await buildWorld(db);
    const result = await awardBadge(db, { badgeId: world.tidy, now: minute(0) });
    await collectAward(db, result.awards[0].id);

    expect(await canUndo(db, result.eventId)).toEqual({ ok: false, reason: "collected" });
    await expect(undoEvent(db, result.eventId)).rejects.toMatchObject({ reason: "collected" });
  });

  it("refuses when a later level-up used this badge, until that later award is undone", async () => {
    const db = await createTestDb();
    const world = await buildWorld(db, { l1ToL2: 2 });
    const a = await awardBadge(db, { badgeId: world.tidy, now: minute(0) });
    const b = await awardBadge(db, { badgeId: world.tidy, now: minute(1) }); // levels up, using A's badge

    expect(await canUndo(db, a.eventId)).toEqual({ ok: false, reason: "consumed-by-later-event" });
    expect(await canUndo(db, b.eventId)).toEqual({ ok: true });

    // Trying anyway is refused, and B's level-up is left exactly as it was.
    const before = await db.select().from(awards).orderBy(awards.awardedAt);
    await expect(undoEvent(db, a.eventId)).rejects.toMatchObject({ reason: "consumed-by-later-event" });
    expect(await db.select().from(awards).orderBy(awards.awardedAt)).toEqual(before);
    expect((await db.select().from(awardEvents).where(eq(awardEvents.id, a.eventId)))[0].undoneAt).toBeNull();

    await undoEvent(db, b.eventId);
    expect(await canUndo(db, a.eventId)).toEqual({ ok: true });
  });

  it("refuses once a reward from the event has been delivered", async () => {
    const db = await createTestDb();
    const world = await buildWorld(db, { l1ToL2: null });
    await addReward(db, { target: { type: "badge", badgeId: world.tidy }, requiredCount: 1 });
    const result = await awardBadge(db, { badgeId: world.tidy, now: minute(0) });
    await markDelivered(db, result.unlocks[0].id);

    expect(await canUndo(db, result.eventId)).toEqual({ ok: false, reason: "delivered" });
  });

  it("refuses to undo twice", async () => {
    const db = await createTestDb();
    const world = await buildWorld(db);
    const result = await awardBadge(db, { badgeId: world.tidy, now: minute(0) });
    await undoEvent(db, result.eventId);
    await expect(undoEvent(db, result.eventId)).rejects.toBeInstanceOf(UndoNotAllowedError);
  });

  it("trims a later unlock the child hasn't seen when an earlier award is undone", async () => {
    const db = await createTestDb();
    const world = await buildWorld(db, { l1ToL2: null });
    const reward = await addReward(db, { target: { type: "badge", badgeId: world.tidy }, requiredCount: 3 });
    const [first] = await awardTimes(db, world.tidy, 3); // third award unlocks the reward

    await undoEvent(db, first.eventId); // only 2 badges remain
    const unlocks = await db.select().from(rewardUnlocks).where(eq(rewardUnlocks.rewardId, reward));
    expect(unlocks).toHaveLength(0);
  });

  it("never takes back an unlock the child has already celebrated", async () => {
    const db = await createTestDb();
    const world = await buildWorld(db, { l1ToL2: null });
    const reward = await addReward(db, { target: { type: "badge", badgeId: world.tidy }, requiredCount: 3 });
    const results = await awardTimes(db, world.tidy, 3);
    const unlockId = results[2].unlocks[0].id;
    await celebrateUnlock(db, unlockId);

    await undoEvent(db, results[0].eventId);
    const unlocks = await db.select().from(rewardUnlocks).where(eq(rewardUnlocks.rewardId, reward));
    expect(unlocks.map((u) => u.id)).toEqual([unlockId]);
  });

  it("bumps the state version", async () => {
    const db = await createTestDb();
    const world = await buildWorld(db);
    const result = await awardBadge(db, { badgeId: world.tidy, now: minute(0) });
    const before = await getVersion(db);
    await undoEvent(db, result.eventId);
    expect(await getVersion(db)).toBe(before + 1);
  });
});

describe("collect, celebrate and deliver", () => {
  it("collectAward keeps the first collection time", async () => {
    const db = await createTestDb();
    const world = await buildWorld(db);
    const result = await awardBadge(db, { badgeId: world.tidy, now: minute(0) });
    const id = result.awards[0].id;

    await collectAward(db, id, minute(5));
    await collectAward(db, id, minute(9));
    const [row] = await db.select().from(awards).where(eq(awards.id, id));
    expect(row.collectedAt).toEqual(minute(5));
  });

  it("celebrateUnlock and markDelivered are idempotent", async () => {
    const db = await createTestDb();
    const world = await buildWorld(db, { l1ToL2: null });
    await addReward(db, { target: { type: "badge", badgeId: world.tidy }, requiredCount: 1 });
    const result = await awardBadge(db, { badgeId: world.tidy, now: minute(0) });
    const id = result.unlocks[0].id;

    await celebrateUnlock(db, id, minute(1));
    await celebrateUnlock(db, id, minute(2));
    await markDelivered(db, id, minute(3));
    await markDelivered(db, id, minute(4));
    const [row] = await db.select().from(rewardUnlocks).where(eq(rewardUnlocks.id, id));
    expect(row.celebratedAt).toEqual(minute(1));
    expect(row.deliveredAt).toEqual(minute(3));
  });

  it("leaves other awards in the event uncollected", async () => {
    const db = await createTestDb();
    const world = await buildWorld(db, { l1ToL2: 1 });
    const result = await awardBadge(db, { badgeId: world.tidy, now: minute(0) });
    await collectAward(db, result.awards[0].id);
    const uncollected = await db.select().from(awards).where(isNull(awards.collectedAt));
    expect(uncollected.map((a) => a.id)).toEqual([result.awards[1].id]);
  });
});
