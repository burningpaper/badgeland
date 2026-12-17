import { describe, expect, it } from "vitest";
import { eq, isNull, and } from "drizzle-orm";
import { createTestDb } from "../helpers/test-db";
import { addReward, awardTimes, buildWorld, minute } from "../helpers/fixtures";
import { reconcile } from "@/server/reconcile";
import { getVersion } from "@/server/version";
import { awards, categories, rewardUnlocks, rewards } from "@/db/schema";

describe("reconcile", () => {
  it("levels up straight away when the roll-up count is lowered", async () => {
    const db = await createTestDb();
    const world = await buildWorld(db, { l1ToL2: 5 });
    const four = await awardTimes(db, world.tidy, 4);
    await db.update(categories).set({ l1ToL2Count: 3 }).where(eq(categories.id, world.categoryId));

    const { eventId } = await reconcile(db, minute(30));
    expect(eventId).not.toBeNull();

    const levelTwos = await db.select().from(awards).where(eq(awards.badgeId, world.l2BadgeId));
    expect(levelTwos).toHaveLength(1);
    expect(levelTwos[0].eventId).toBe(eventId);
    const used = await db.select().from(awards).where(eq(awards.consumedByAwardId, levelTwos[0].id));
    expect(used.map((a) => a.id).sort()).toEqual(four.slice(0, 3).map((r) => r.awards[0].id).sort());
    const waiting = await db
      .select()
      .from(awards)
      .where(and(eq(awards.badgeId, world.tidy), isNull(awards.consumedByAwardId)));
    expect(waiting.map((a) => a.id)).toEqual([four[3].awards[0].id]);
  });

  it("unlocks a reward whose requirement was lowered below the current count", async () => {
    const db = await createTestDb();
    const world = await buildWorld(db, { l1ToL2: null });
    const reward = await addReward(db, { target: { type: "badge", badgeId: world.tidy }, requiredCount: 10 });
    await awardTimes(db, world.tidy, 4);
    await db.update(rewards).set({ requiredCount: 4 }).where(eq(rewards.id, reward));

    await reconcile(db, minute(30));
    expect(await db.select().from(rewardUnlocks).where(eq(rewardUnlocks.rewardId, reward))).toHaveLength(1);
  });

  it("never removes an unlock when the requirement is raised", async () => {
    const db = await createTestDb();
    const world = await buildWorld(db, { l1ToL2: null });
    const reward = await addReward(db, { target: { type: "badge", badgeId: world.tidy }, requiredCount: 2 });
    await awardTimes(db, world.tidy, 2);
    await db.update(rewards).set({ requiredCount: 20 }).where(eq(rewards.id, reward));

    await reconcile(db, minute(30));
    expect(await db.select().from(rewardUnlocks).where(eq(rewardUnlocks.rewardId, reward))).toHaveLength(1);
  });

  it("does nothing, and leaves the version alone, when nothing is owed", async () => {
    const db = await createTestDb();
    const world = await buildWorld(db);
    await awardTimes(db, world.tidy, 2);
    const before = await getVersion(db);

    expect(await reconcile(db, minute(30))).toEqual({ eventId: null });
    expect(await getVersion(db)).toBe(before);
  });
});
