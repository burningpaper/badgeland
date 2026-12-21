import { describe, expect, it } from "vitest";
import { createTestDb } from "../helpers/test-db";
import { addReward, awardTimes, buildWorld, minute } from "../helpers/fixtures";
import {
  getChildBadges,
  getChildProgress,
  getChildRewards,
  getPendingCelebrations,
} from "@/server/queries/child";
import { awardBadge } from "@/server/awards";
import { celebrateUnlock, collectAward, markDelivered } from "@/server/collect";
import { installPrebuiltAnimations } from "@/server/animations";
import type { Db } from "@/db/client";

const later = minute(600);

/** Collect everything waiting, in order, the way the child's iPad would. */
async function collectAll(db: Db) {
  for (const item of await getPendingCelebrations(db)) {
    if (item.kind === "badge") await collectAward(db, item.awardId);
    else await celebrateUnlock(db, item.unlockId);
  }
}

describe("the child sees only what they've collected", () => {
  it("ignores an uncollected award everywhere except the collect queue", async () => {
    const db = await createTestDb();
    const world = await buildWorld(db);
    await addReward(db, { name: "Sticker", target: { type: "badge", badgeId: world.tidy }, requiredCount: 3 });
    await awardTimes(db, world.tidy, 1);
    await collectAll(db);

    const before = {
      progress: await getChildProgress(db, later),
      badges: await getChildBadges(db),
      rewards: await getChildRewards(db, later),
    };
    const second = await awardBadge(db, { badgeId: world.tidy, now: minute(5) });

    expect(await getChildProgress(db, later)).toEqual(before.progress);
    expect(await getChildBadges(db)).toEqual(before.badges);
    expect(await getChildRewards(db, later)).toEqual(before.rewards);
    const pending = await getPendingCelebrations(db);
    expect(pending).toHaveLength(1);
    expect(pending[0]).toMatchObject({ kind: "badge", awardId: second.awards[0].id, name: "Tidy room" });

    await collectAward(db, second.awards[0].id);
    const progress = await getChildProgress(db, later);
    expect(progress.levels[0]).toEqual({ level: 1, count: 2, next: "3 more for a Level 2" });
    expect(progress.categories[0]).toMatchObject({ name: "Chores", earned: 2 });
    expect(progress.categories[0].rewards).toMatchObject([{ name: "Sticker", countLabel: "2 of 3 Tidy room badges" }]);
    expect((await getChildBadges(db)).find((b) => b.id === world.tidy)).toMatchObject({ times: 2, locked: false });
    expect((await getChildRewards(db, later)).toward[0]).toMatchObject({ name: "Sticker", current: 2, toGo: 1 });
  });

  it("gives each category card one bar per linked reward, nearest first, saying exactly what each counts", async () => {
    const db = await createTestDb();
    const world = await buildWorld(db, { l1ToL2: null });
    await addReward(db, { name: "Chocolate", target: { type: "badge", badgeId: world.tidy }, requiredCount: 5 });
    await addReward(db, { name: "Movie night", target: { type: "category", categoryId: world.categoryId, level: null }, requiredCount: 4 });
    await addReward(db, { name: "Park", target: { type: "category", categoryId: world.categoryId, level: 2 }, requiredCount: 2 });
    await awardTimes(db, world.tidy, 2);
    await awardTimes(db, world.teeth, 1, 10);
    await collectAll(db);

    const [chores] = (await getChildProgress(db, later)).categories;
    expect(chores.rewards.map((r) => [r.name, r.countLabel])).toEqual([
      ["Movie night", "3 of 4 Chores badges"],
      ["Park", "0 of 2 Level 2 Chores badges"],
      ["Chocolate", "2 of 5 Tidy room badges"],
    ]);
    expect(chores.rewards[0].progress).toBe(0.75);
    expect(chores.moreRewards).toBe(0);
  });

  it("shows at most three reward bars per category and counts the rest", async () => {
    const db = await createTestDb();
    const world = await buildWorld(db, { l1ToL2: null });
    for (const [name, n] of [["A", 2], ["B", 3], ["C", 4], ["D", 5]] as const) {
      await addReward(db, { name, target: { type: "badge", badgeId: world.tidy }, requiredCount: n });
    }
    const [chores] = (await getChildProgress(db, later)).categories;
    expect(chores.rewards.map((r) => r.name)).toEqual(["A", "B", "C"]);
    expect(chores.moreRewards).toBe(1);
  });

  it("shows an unlocked reward as earned only once it has been celebrated", async () => {
    const db = await createTestDb();
    const world = await buildWorld(db, { l1ToL2: null });
    await addReward(db, { name: "Sticker", target: { type: "badge", badgeId: world.tidy }, requiredCount: 1 });
    const result = await awardBadge(db, { badgeId: world.tidy, now: minute(0) });
    await collectAward(db, result.awards[0].id);

    expect((await getChildRewards(db, later)).earned).toEqual([]);
    await celebrateUnlock(db, result.unlocks[0].id);
    const { earned, toward } = await getChildRewards(db, later);
    expect(earned).toEqual([expect.objectContaining({ unlockId: result.unlocks[0].id, name: "Sticker", status: "due" })]);
    expect(toward).toEqual([]); // a finished one-off isn't "working toward" any more
  });

  it("puts rewards still waiting for a grown-up first, and delivered ones after them", async () => {
    const db = await createTestDb();
    const world = await buildWorld(db, { l1ToL2: null });
    await addReward(db, { name: "Sticker", target: { type: "badge", badgeId: world.tidy }, requiredCount: 1, repeatable: true });
    const older = await awardBadge(db, { badgeId: world.tidy, now: minute(0) });
    const newer = await awardBadge(db, { badgeId: world.tidy, now: minute(1) });
    for (const r of [older, newer]) await celebrateUnlock(db, r.unlocks[0].id);
    await markDelivered(db, newer.unlocks[0].id, minute(5)); // delivered most recently, still goes last

    const { earned } = await getChildRewards(db, later);
    expect(earned.map((e) => [e.unlockId, e.status])).toEqual([
      [older.unlocks[0].id, "due"],
      [newer.unlocks[0].id, "delivered"],
    ]);
  });

  it("queues a level-up event as the badge, then its level-up, then the reward", async () => {
    const db = await createTestDb();
    await installPrebuiltAnimations(db);
    const world = await buildWorld(db);
    await addReward(db, {
      name: "Level-up treat",
      target: { type: "category", categoryId: world.categoryId, level: 2 },
      requiredCount: 1,
    });
    await awardTimes(db, world.tidy, 4);
    await collectAll(db);
    await awardBadge(db, { badgeId: world.tidy, now: minute(30) });

    const pending = await getPendingCelebrations(db);
    expect(pending.map((p) => (p.kind === "badge" ? `badge L${p.level}` : `reward ${p.name}`))).toEqual([
      "badge L1",
      "badge L2",
      "reward Level-up treat",
    ]);
    const [first, levelUp, reward] = pending;
    expect(first.kind === "badge" && first.nextHint).toBe("That's enough for a Level 2!");
    expect(levelUp.kind === "badge" && levelUp.recipe.banner).toBe("LEVEL 2!");
    expect(reward.kind === "reward" && reward.reasonLabel).toBe("You earned 1 Level 2 Chores badge");
  });
});

describe("getChildProgress", () => {
  it("counts lifetime badges per level and says how far the next level-up is", async () => {
    const db = await createTestDb();
    const world = await buildWorld(db, { l1ToL2: 5, l2ToL3: 4 });
    await awardTimes(db, world.tidy, 7);
    await collectAll(db);

    const { childName, levels, latest } = await getChildProgress(db, later);
    expect(childName).toBe("Sam");
    expect(levels).toEqual([
      { level: 1, count: 7, next: "3 more for a Level 2" },
      { level: 2, count: 1, next: "3 more for a Level 3" },
      { level: 3, count: 0, next: "The biggest of all" },
    ]);
    expect(latest).toHaveLength(4);
    expect(latest[0]).toMatchObject({ name: "Tidy room", when: "Today" });
  });

  it("lists only badges a parent has given in My badges, plus level-ups once earned", async () => {
    const db = await createTestDb();
    const world = await buildWorld(db, { l1ToL2: 2 });
    expect((await getChildBadges(db)).map((b) => b.name)).toEqual(["Teeth", "Tidy room", "Big helper"]);
    await awardTimes(db, world.tidy, 2);
    await collectAll(db);
    const mine = await getChildBadges(db);
    expect(mine.map((b) => [b.name, b.times, b.locked])).toEqual([
      ["Teeth", 0, true],
      ["Tidy room", 2, false],
      ["Big helper", 0, true],
      ["Chores Level 2", 1, false],
    ]);
    expect(await getChildBadges(db, world.categoryId)).toHaveLength(4);
  });
});
