import { describe, expect, it } from "vitest";
import { createTestDb } from "../helpers/test-db";
import { addOnceBadge, addReward, awardTimes, buildWorld, day, minute } from "../helpers/fixtures";
import { getAwardScreen, getRewardsAndLog } from "@/server/queries/parent";
import { awardBadge, undoEvent } from "@/server/awards";
import { collectAward, markDelivered } from "@/server/collect";

describe("getAwardScreen", () => {
  it("forecasts the nth badge in the category and the rewards it unlocks, roll-ups included", async () => {
    const db = await createTestDb();
    const world = await buildWorld(db);
    await addReward(db, {
      name: "Movie night pick",
      target: { type: "category", categoryId: world.categoryId, level: null },
      requiredCount: 5,
      repeatable: true,
    });
    await addReward(db, {
      name: "Level-up treat",
      target: { type: "category", categoryId: world.categoryId, level: 2 },
      requiredCount: 1,
    });
    await awardTimes(db, world.tidy, 4);

    const screen = await getAwardScreen(db, minute(30));
    const tidy = screen.badges.find((b) => b.id === world.tidy)!;
    // The 5th Level 1 also makes a Level 2, which is what unlocks the treat.
    expect(tidy.forecast).toBe("This will be Sam's 5th Chores badge. It unlocks Level-up treat and Movie night pick.");
    const helper = screen.badges.find((b) => b.id === world.helper)!;
    expect(helper.forecast).toBe("This will be Sam's 5th Chores badge. It unlocks Level-up treat and Movie night pick.");
  });

  it("does not promise a one-off reward twice", async () => {
    const db = await createTestDb();
    const world = await buildWorld(db, { l1ToL2: null });
    await addReward(db, { name: "Park trip", target: { type: "badge", badgeId: world.tidy }, requiredCount: 1 });
    await awardTimes(db, world.tidy, 1);
    const screen = await getAwardScreen(db, minute(30));
    expect(screen.badges.find((b) => b.id === world.tidy)!.forecast).toBe("This will be Sam's 2nd Chores badge.");
  });

  it("disables a daily badge once today's limit is used, and frees it the next day", async () => {
    const db = await createTestDb();
    const world = await buildWorld(db);
    await awardBadge(db, { badgeId: world.teeth, now: minute(0) });

    const today = await getAwardScreen(db, minute(60));
    expect(today.badges.find((b) => b.id === world.teeth)!.status).toEqual({
      label: "Daily · earned today",
      disabled: true,
    });
    const tomorrow = await getAwardScreen(db, day(1));
    expect(tomorrow.badges.find((b) => b.id === world.teeth)!.status).toEqual({
      label: "Daily · 0 of 1 today",
      disabled: false,
    });
  });

  it("offers a one-time-only badge until it is awarded, and again if that award is undone", async () => {
    const db = await createTestDb();
    const world = await buildWorld(db);
    const once = await addOnceBadge(db, world.categoryId);

    const before = await getAwardScreen(db, minute(0));
    expect(before.badges.find((b) => b.id === once)!.status).toEqual({ label: "One time only", disabled: false });

    const award = await awardBadge(db, { badgeId: once, now: minute(1) });
    expect((await getAwardScreen(db, day(5))).badges.map((b) => b.id)).not.toContain(once);

    await undoEvent(db, award.eventId, minute(2));
    expect((await getAwardScreen(db, minute(3))).badges.map((b) => b.id)).toContain(once);
  });

  it("lists only badges a parent awards by hand, with the child's name and live categories", async () => {
    const db = await createTestDb();
    const world = await buildWorld(db);
    const screen = await getAwardScreen(db, minute(0));
    expect(screen.childName).toBe("Sam");
    expect(screen.categories.map((c) => c.name)).toEqual(["Chores"]);
    expect(screen.badges.map((b) => b.id).sort()).toEqual([world.tidy, world.teeth, world.helper].sort());
    expect(screen.badges.every((b) => b.categoryName === "Chores")).toBe(true);
  });
});

describe("getRewardsAndLog", () => {
  it("shows the log newest first, with Undo only where it is still allowed", async () => {
    const db = await createTestDb();
    const world = await buildWorld(db);
    const first = await awardBadge(db, { badgeId: world.tidy, now: minute(0), note: "Without being asked" });
    await awardBadge(db, { badgeId: world.teeth, now: minute(1) });
    const mistake = await awardBadge(db, { badgeId: world.helper, now: minute(2) });
    await undoEvent(db, mistake.eventId);
    await collectAward(db, first.awards[0].id);

    const { log } = await getRewardsAndLog(db);
    expect(log.map((row) => row.badgeName)).toEqual(["Teeth", "Tidy room"]);
    expect(log[0].undo).toEqual({ ok: true });
    expect(log[1].undo).toEqual({ ok: false, reason: "collected" });
    expect(log[1].note).toBe("Without being asked");
    expect(log[1].direct).toBe(true);
  });

  it("lists the level-ups an award triggered", async () => {
    const db = await createTestDb();
    const world = await buildWorld(db, { l1ToL2: 2 });
    await awardTimes(db, world.tidy, 2);
    const { log } = await getRewardsAndLog(db);
    expect(log).toHaveLength(2);
    expect(log[0]).toMatchObject({ badgeName: "Tidy room", direct: true, levelUps: ["Chores Level 2"] });
  });

  it("moves rewards from due to delivered, and leaves finished one-offs out of Coming up", async () => {
    const db = await createTestDb();
    const world = await buildWorld(db, { l1ToL2: null });
    await addReward(db, { name: "Park trip", target: { type: "badge", badgeId: world.tidy }, requiredCount: 2 });
    await addReward(db, {
      name: "Movie night pick",
      target: { type: "category", categoryId: world.categoryId, level: null },
      requiredCount: 5,
      repeatable: true,
    });
    await addReward(db, {
      name: "Helper hat",
      target: { type: "category", categoryId: world.categoryId, level: 2 },
      requiredCount: 3,
    });
    await awardTimes(db, world.tidy, 2);

    const before = await getRewardsAndLog(db);
    expect(before.due.map((u) => u.name)).toEqual(["Park trip"]);
    expect(before.due[0].targetLabel).toBe("2 Tidy room badges");
    expect(before.comingUp).toEqual([
      expect.objectContaining({ name: "Movie night pick", count: 2, required: 5, label: "2 of 5 Chores badges" }),
      expect.objectContaining({ name: "Helper hat", count: 0, required: 3, label: "0 of 3 Level 2 Chores badges" }),
    ]);

    await markDelivered(db, before.due[0].id);
    const after = await getRewardsAndLog(db);
    expect(after.due).toEqual([]);
    expect(after.delivered.map((u) => u.name)).toEqual(["Park trip"]);
    expect(after.delivered[0].deliveredAt).toBeInstanceOf(Date);
  });
});
