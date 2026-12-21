import { describe, expect, it } from "vitest";
import { and, eq, isNotNull } from "drizzle-orm";
import { createTestDb } from "../helpers/test-db";
import { addOnceBadge, addReward, awardTimes, buildWorld, minute } from "../helpers/fixtures";
import { archiveBadge, saveBadge } from "@/server/admin/badges";
import { archiveCategory, saveCategory, saveLevels } from "@/server/admin/categories";
import { archiveReward, saveReward } from "@/server/admin/rewards";
import { changePasscode, saveHousehold } from "@/server/admin/settings";
import { getVersion } from "@/server/version";
import { installPrebuiltAnimations, saveGeneratedAnimation, setLevelCelebration } from "@/server/animations";
import { getAdminBadges, getAdminCategories, getAdminRewards } from "@/server/queries/admin";
import { getAwardScreen, getRewardsAndLog } from "@/server/queries/parent";
import { getChildBadges, getChildRewards, getPendingCelebrations } from "@/server/queries/child";
import { celebrateUnlock, collectAward } from "@/server/collect";
import { undoEvent } from "@/server/awards";
import { attemptPasscode, setPasscode } from "@/auth/passcode";
import { awards, badges, levelCelebrations, rewards, rewardUnlocks, settings } from "@/db/schema";
import { ValidationError } from "@/server/errors";
import { PREBUILT } from "@/celebration/prebuilt";
import type { Db } from "@/db/client";

const badgeInput = (categoryId: string, extra: Record<string, unknown> = {}) => ({
  name: "Shoes on",
  description: "Shoes on before the timer ends.",
  categoryId,
  level: 1,
  iconSvg: null,
  iconPrompt: null,
  animationId: null,
  kind: "daily",
  dailyLimit: 1,
  ...extra,
});

const rewardInput = (target: unknown, extra: Record<string, unknown> = {}) => ({
  name: "Sticker",
  description: "A shiny sticker.",
  iconSvg: null,
  iconPrompt: null,
  requiredCount: 3,
  repeatable: false,
  target,
  ...extra,
});

const HOSTILE_ICON =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><script>alert(1)</script><circle cx="50" cy="50" r="30" fill="red" onclick="alert(1)"/></svg>';
const CLEAN_ICON = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" fill="#fff"><circle cx="50" cy="50" r="30"/></svg>';
const SMALL_GRID_ICON = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><circle cx="12" cy="12" r="8"/></svg>';

async function collectAll(db: Db) {
  for (const item of await getPendingCelebrations(db)) if (item.kind === "badge") await collectAward(db, item.awardId);
}

describe("saveBadge", () => {
  it("creates a badge in its category's colour unless told otherwise", async () => {
    const db = await createTestDb();
    const world = await buildWorld(db);
    const id = await saveBadge(db, badgeInput(world.categoryId));
    const [row] = await db.select().from(badges).where(eq(badges.id, id));
    expect(row).toMatchObject({ name: "Shoes on", colour: "#1A7BFF", kind: "daily", dailyLimit: 1, isRollup: false });

    const pink = await saveBadge(db, badgeInput(world.categoryId, { name: "Pink", colour: "#E91E63" }));
    expect((await db.select().from(badges).where(eq(badges.id, pink)))[0].colour).toBe("#E91E63");
  });

  it("saves a one-time-only badge and lists it as one", async () => {
    const db = await createTestDb();
    const world = await buildWorld(db);
    const id = await saveBadge(db, badgeInput(world.categoryId, { name: "First lost tooth", kind: "once", dailyLimit: null }));
    const [row] = await db.select().from(badges).where(eq(badges.id, id));
    expect(row).toMatchObject({ kind: "once", dailyLimit: null });
    const listed = (await getAdminBadges(db)).badges.find((b) => b.id === id)!;
    expect(listed.summary).toBe("Chores · Level 1 · One time only");
  });

  it("won't make a badge one time only while a reward needs more than 1 of it", async () => {
    const db = await createTestDb();
    const world = await buildWorld(db);
    const id = await saveBadge(db, badgeInput(world.categoryId, { kind: "perennial", dailyLimit: null }));
    await addReward(db, { name: "Sticker", target: { type: "badge", badgeId: id }, requiredCount: 3 });

    await expect(saveBadge(db, badgeInput(world.categoryId, { id, kind: "once", dailyLimit: null }))).rejects.toThrow(
      new ValidationError("Sticker needs 3 of this badge. Change it to 1 first, then make the badge one time only."),
    );
  });

  it("sanitises the icon before saving it, and refuses one it can't make safe", async () => {
    const db = await createTestDb();
    const world = await buildWorld(db);
    const id = await saveBadge(db, badgeInput(world.categoryId, { iconSvg: HOSTILE_ICON }));
    const [row] = await db.select().from(badges).where(eq(badges.id, id));
    expect(row.iconSvg).toBe(CLEAN_ICON);
    await expect(saveBadge(db, badgeInput(world.categoryId, { iconSvg: SMALL_GRID_ICON }))).rejects.toThrow(
      new ValidationError("That icon couldn't be used. Try making another."),
    );
  });

  it.each([
    [{ name: "  " }, "Give the badge a name."],
    [{ name: "x".repeat(41) }, "Badge names can be up to 40 characters."],
    [{ colour: "purple" }, "Pick a colour."],
    [{ level: 4 }, "Level must be 1, 2 or 3."],
    [{ kind: "daily", dailyLimit: null }, "Say how many times a day it can be earned."],
    [{ kind: "perennial", dailyLimit: 2 }, "An anytime badge has no daily limit."],
    [{ kind: "once", dailyLimit: 1 }, "A one-time-only badge has no daily limit."],
    [{ kind: "weekly", dailyLimit: null }, "Choose daily, anytime or one time only."],
    [{ dailyLimit: 11 }, "A daily badge can be earned up to 10 times a day."],
    [{ description: "y".repeat(201) }, "Keep “How you earn this” under 200 characters."],
  ])("rejects %o with a friendly message", async (change, message) => {
    const db = await createTestDb();
    const world = await buildWorld(db);
    await expect(saveBadge(db, badgeInput(world.categoryId, change))).rejects.toThrow(new ValidationError(message));
  });

  it("refuses an unknown or archived category", async () => {
    const db = await createTestDb();
    const world = await buildWorld(db);
    await expect(saveBadge(db, badgeInput("00000000-0000-4000-8000-000000000000"))).rejects.toThrow(ValidationError);
    await archiveCategory(db, world.categoryId);
    await expect(saveBadge(db, badgeInput(world.categoryId))).rejects.toThrow(ValidationError);
  });

  it("won't change a badge's level once it has been earned", async () => {
    const db = await createTestDb();
    const world = await buildWorld(db);
    const id = await saveBadge(db, badgeInput(world.categoryId, { kind: "perennial", dailyLimit: null }));
    await saveBadge(db, badgeInput(world.categoryId, { id, kind: "perennial", dailyLimit: null, level: 2 }));
    await awardTimes(db, id, 1);
    await expect(
      saveBadge(db, badgeInput(world.categoryId, { id, kind: "perennial", dailyLimit: null, level: 1 })),
    ).rejects.toThrow(new ValidationError("Level can't change once a badge has been earned"));
    // Other edits are still fine.
    await saveBadge(db, badgeInput(world.categoryId, { id, kind: "perennial", dailyLimit: null, level: 2, name: "Renamed" }));
    expect((await db.select().from(badges).where(eq(badges.id, id)))[0].name).toBe("Renamed");
  });

  it("frees a badge's level again once its only award has been undone", async () => {
    const db = await createTestDb();
    const world = await buildWorld(db);
    const id = await saveBadge(db, badgeInput(world.categoryId, { kind: "perennial", dailyLimit: null }));
    const [{ eventId }] = await awardTimes(db, id, 1);
    await undoEvent(db, eventId);
    await saveBadge(db, badgeInput(world.categoryId, { id, kind: "perennial", dailyLimit: null, level: 2 }));
    expect((await db.select().from(badges).where(eq(badges.id, id)))[0].level).toBe(2);
  });

  it("lets a level-up badge be restyled but not moved, re-levelled or archived", async () => {
    const db = await createTestDb();
    const world = await buildWorld(db);
    const restyle = { id: world.l2BadgeId, level: 2, kind: "perennial", dailyLimit: null };
    await saveBadge(db, badgeInput(world.categoryId, { ...restyle, name: "Chores Champion", colour: "#00897B" }));
    expect((await db.select().from(badges).where(eq(badges.id, world.l2BadgeId)))[0]).toMatchObject({
      name: "Chores Champion",
      colour: "#00897B",
      isRollup: true,
    });
    await expect(saveBadge(db, badgeInput(world.categoryId, { ...restyle, level: 3 }))).rejects.toThrow(ValidationError);
    await expect(saveBadge(db, badgeInput(world.categoryId, { ...restyle, kind: "daily", dailyLimit: 1 }))).rejects.toThrow(
      ValidationError,
    );
    await expect(archiveBadge(db, world.l2BadgeId)).rejects.toThrow(ValidationError);
  });
});

describe("archiving", () => {
  it("hides an archived badge from admin and the award screen but keeps it in the child's collection", async () => {
    const db = await createTestDb();
    const world = await buildWorld(db);
    await awardTimes(db, world.tidy, 1);
    await collectAll(db);
    await archiveBadge(db, world.tidy);

    expect((await getAdminBadges(db)).badges.map((b) => b.id)).not.toContain(world.tidy);
    expect((await getAwardScreen(db, minute(30))).badges.map((b) => b.id)).not.toContain(world.tidy);
    expect((await getChildBadges(db)).find((b) => b.id === world.tidy)).toMatchObject({ times: 1, locked: false });
  });

  it("archives rewards that need that exact badge, and leaves category rewards alone", async () => {
    const db = await createTestDb();
    const world = await buildWorld(db);
    const forTidy = await addReward(db, { target: { type: "badge", badgeId: world.tidy }, requiredCount: 3 });
    const forCategory = await addReward(db, { target: { type: "category", categoryId: world.categoryId, level: null }, requiredCount: 5 });
    await archiveBadge(db, world.tidy);

    const archived = async (rewardId: string) =>
      (await db.select().from(rewards).where(eq(rewards.id, rewardId)))[0].archivedAt !== null;
    expect(await archived(forTidy)).toBe(true);
    expect(await archived(forCategory)).toBe(false);
  });

  it("archives a category's badges and rewards with it, keeping what was earned", async () => {
    const db = await createTestDb();
    const world = await buildWorld(db);
    const rewardId = await addReward(db, { target: { type: "category", categoryId: world.categoryId, level: null }, requiredCount: 5 });
    await awardTimes(db, world.tidy, 1);
    await collectAll(db);
    await archiveCategory(db, world.categoryId);

    const live = await db.select().from(badges).where(eq(badges.categoryId, world.categoryId));
    expect(live.every((b) => b.archivedAt !== null)).toBe(true);
    expect((await db.select().from(rewards).where(eq(rewards.id, rewardId)))[0].archivedAt).not.toBeNull();
    expect((await getAdminCategories(db)).categories).toEqual([]);
    expect((await getChildBadges(db)).map((b) => b.name)).toEqual(["Tidy room"]);
  });
});

describe("categories and levels", () => {
  it("creates a category with its two level-up badges, and renames them with it", async () => {
    const db = await createTestDb();
    const id = await saveCategory(db, { name: "Garden", colour: "#1FB34A" });
    await saveCategory(db, { id, name: "Outdoors", colour: "#1FB34A" });
    const rollups = await db.select().from(badges).where(and(eq(badges.categoryId, id), eq(badges.isRollup, true)));
    expect(rollups.map((b) => b.name).sort()).toEqual(["Outdoors Level 2", "Outdoors Level 3"]);
    await expect(saveCategory(db, { name: "", colour: "#1FB34A" })).rejects.toThrow(new ValidationError("Give the category a name."));
  });

  it("refuses a second live category with the same name, but frees the name once archived", async () => {
    const db = await createTestDb();
    const first = await saveCategory(db, { name: "Chores", colour: "#1FB34A" });
    await expect(saveCategory(db, { name: " chores ", colour: "#1A7BFF" })).rejects.toThrow(
      new ValidationError("There's already a category called Chores."),
    );
    const other = await saveCategory(db, { name: "Garden", colour: "#1A7BFF" });
    await expect(saveCategory(db, { id: other, name: "CHORES", colour: "#1A7BFF" })).rejects.toThrow(
      new ValidationError("There's already a category called Chores."),
    );
    await saveCategory(db, { id: first, name: "Chores", colour: "#FF7A1A" });
    await archiveCategory(db, first);
    await expect(saveCategory(db, { name: "Chores", colour: "#1FB34A" })).resolves.toBeTypeOf("string");
  });

  it("levels up straight away when a count is lowered", async () => {
    const db = await createTestDb();
    const world = await buildWorld(db);
    await awardTimes(db, world.tidy, 3);
    await saveLevels(db, [{ categoryId: world.categoryId, l1ToL2: 3, l2ToL3: 4 }]);
    const levelUps = await db.select().from(awards).where(eq(awards.badgeId, world.l2BadgeId));
    expect(levelUps).toHaveLength(1);
    await expect(saveLevels(db, [{ categoryId: world.categoryId, l1ToL2: 0, l2ToL3: 4 }])).rejects.toThrow(ValidationError);
  });

  it("swaps the level-up celebration and stores generated animations only when valid", async () => {
    const db = await createTestDb();
    await installPrebuiltAnimations(db);
    const id = await saveGeneratedAnimation(db, { name: "Teal starburst", prompt: "Teal starburst, drum roll", recipe: PREBUILT[3].recipe });
    await setLevelCelebration(db, 2, id);
    const [row] = await db.select().from(levelCelebrations).where(eq(levelCelebrations.level, 2));
    expect(row.animationId).toBe(id);
    await expect(
      saveGeneratedAnimation(db, { name: "Bad", prompt: "x", recipe: { ...PREBUILT[0].recipe, effects: [] } }),
    ).rejects.toThrow(ValidationError);
    await expect(setLevelCelebration(db, 3, "00000000-0000-4000-8000-000000000000")).rejects.toThrow(ValidationError);
  });
});

describe("saveReward", () => {
  it("sanitises a reward's icon before saving it", async () => {
    const db = await createTestDb();
    const world = await buildWorld(db);
    const id = await saveReward(db, rewardInput({ type: "badge", badgeId: world.teeth }, { iconSvg: HOSTILE_ICON }));
    const [row] = await db.select().from(rewards).where(eq(rewards.id, id));
    expect(row.iconSvg).toBe(CLEAN_ICON);
    await expect(
      saveReward(db, rewardInput({ type: "badge", badgeId: world.teeth }, { iconSvg: SMALL_GRID_ICON })),
    ).rejects.toThrow(new ValidationError("That icon couldn't be used. Try making another."));
  });

  it("needs exactly 1 of a one-time-only badge, since it can only ever be earned once", async () => {
    const db = await createTestDb();
    const world = await buildWorld(db);
    const once = await addOnceBadge(db, world.categoryId, "First lost tooth");
    await expect(saveReward(db, rewardInput({ type: "badge", badgeId: once }, { requiredCount: 3 }))).rejects.toThrow(
      new ValidationError("First lost tooth is one time only, so a reward for it needs exactly 1."),
    );
    const id = await saveReward(db, rewardInput({ type: "badge", badgeId: once }, { requiredCount: 1 }));
    expect((await db.select().from(rewards).where(eq(rewards.id, id)))[0].requiredCount).toBe(1);
  });

  it("targets a specific badge or a category, optionally at one level", async () => {
    const db = await createTestDb();
    const world = await buildWorld(db);
    const a = await saveReward(db, rewardInput({ type: "badge", badgeId: world.teeth }));
    const b = await saveReward(db, rewardInput({ type: "category", categoryId: world.categoryId, level: 2 }));
    const rows = await db.select().from(rewards);
    expect(rows.find((r) => r.id === a)).toMatchObject({ targetType: "badge", targetBadgeId: world.teeth, colour: "#FF7A1A" });
    expect(rows.find((r) => r.id === b)).toMatchObject({ targetType: "category", levelFilter: 2 });
    const { rewards: listed } = await getAdminRewards(db);
    expect(listed.map((r) => r.summary)).toEqual(["3 Teeth badges · once", "3 Level 2 badges in Chores · once"]);
    expect(listed[0].counting).toMatch(/^Counting badges earned since /);
  });

  it.each([
    [{ requiredCount: 0 }, "A reward needs at least 1 badge."],
    [{ requiredCount: 501 }, "A reward can need up to 500 badges."],
    [{ name: "" }, "Give the reward a name."],
  ])("rejects %o", async (change, message) => {
    const db = await createTestDb();
    const world = await buildWorld(db);
    await expect(saveReward(db, rewardInput({ type: "badge", badgeId: world.teeth }, change))).rejects.toThrow(
      new ValidationError(message),
    );
  });

  it("refuses a target that doesn't exist or is archived", async () => {
    const db = await createTestDb();
    const world = await buildWorld(db);
    await archiveBadge(db, world.teeth);
    await expect(saveReward(db, rewardInput({ type: "badge", badgeId: world.teeth }))).rejects.toThrow(ValidationError);
    await expect(
      saveReward(db, rewardInput({ type: "category", categoryId: "00000000-0000-4000-8000-000000000000", level: null })),
    ).rejects.toThrow(ValidationError);
  });

  it("unlocks straight away when the requirement is lowered, and never takes an unlock back", async () => {
    const db = await createTestDb();
    const world = await buildWorld(db, { l1ToL2: null });
    const id = await saveReward(db, rewardInput({ type: "badge", badgeId: world.tidy }, { requiredCount: 5 }), minute(-1));
    await awardTimes(db, world.tidy, 2);
    await saveReward(db, rewardInput({ type: "badge", badgeId: world.tidy }, { id, requiredCount: 2 }));
    expect(await db.select().from(rewardUnlocks).where(eq(rewardUnlocks.rewardId, id))).toHaveLength(1);
    await saveReward(db, rewardInput({ type: "badge", badgeId: world.tidy }, { id, requiredCount: 10 }));
    expect(await db.select().from(rewardUnlocks).where(eq(rewardUnlocks.rewardId, id))).toHaveLength(1);
    await archiveReward(db, id);
    expect(await db.select().from(rewards).where(and(eq(rewards.id, id), isNotNull(rewards.archivedAt)))).toHaveLength(1);
  });
});

describe("a reward added after badges were already earned", () => {
  it("counts only badges earned from when it was added, and editing it doesn't move that start", async () => {
    const db = await createTestDb();
    const world = await buildWorld(db, { l1ToL2: null });
    await awardTimes(db, world.tidy, 3, 0); // minutes 0-2: before the reward exists
    const id = await saveReward(db, rewardInput({ type: "badge", badgeId: world.tidy }, { requiredCount: 3 }), minute(10));
    const unlocks = async () => db.select().from(rewardUnlocks).where(eq(rewardUnlocks.rewardId, id));
    expect(await unlocks()).toHaveLength(0);

    await collectAll(db);
    expect((await getChildRewards(db)).toward.find((r) => r.rewardId === id)).toMatchObject({ current: 0, required: 3 });
    expect((await getRewardsAndLog(db)).comingUp.find((r) => r.rewardId === id)).toMatchObject({ count: 0 });

    await awardTimes(db, world.tidy, 2, 20);
    await saveReward(db, rewardInput({ type: "badge", badgeId: world.tidy }, { id, requiredCount: 3, name: "Renamed" }), minute(30));
    expect(await unlocks()).toHaveLength(0); // 2 since it was added, not 5
    await awardTimes(db, world.tidy, 1, 40);
    expect(await unlocks()).toHaveLength(1);
  });
});

describe("an unlocked one-off reward whose count is raised", () => {
  it("stays finished instead of reappearing as a goal for the child or the grown-ups", async () => {
    const db = await createTestDb();
    const world = await buildWorld(db, { l1ToL2: null });
    const id = await saveReward(db, rewardInput({ type: "badge", badgeId: world.tidy }, { requiredCount: 2 }), minute(-1));
    await awardTimes(db, world.tidy, 2);
    await collectAll(db);
    for (const item of await getPendingCelebrations(db)) if (item.kind === "reward") await celebrateUnlock(db, item.unlockId);
    await saveReward(db, rewardInput({ type: "badge", badgeId: world.tidy }, { id, requiredCount: 5 }));

    expect((await getChildRewards(db)).toward.map((r) => r.rewardId)).not.toContain(id);
    expect((await getRewardsAndLog(db)).comingUp.map((r) => r.rewardId)).not.toContain(id);
  });
});

describe("changePasscode", () => {
  it("replaces the code when given the current one, and refuses anything but five digits", async () => {
    const db = await createTestDb();
    await buildWorld(db);
    await setPasscode(db, "13579");
    await changePasscode(db, "13579", "11223");
    expect(await attemptPasscode(db, "11223")).toEqual({ ok: true });
    await expect(changePasscode(db, "11223", "123")).rejects.toThrow(ValidationError);
  });

  it("refuses without the current code, and counts the guess toward the lockout", async () => {
    const db = await createTestDb();
    await buildWorld(db);
    await setPasscode(db, "13579");
    await expect(changePasscode(db, "00000", "11223")).rejects.toThrow(
      new ValidationError("That isn't the current passcode."),
    );
    expect(await attemptPasscode(db, "13579")).toEqual({ ok: true });
    expect(await attemptPasscode(db, "11223")).toMatchObject({ ok: false });
    expect((await db.select().from(settings))[0].failedAttempts).toBe(1);
  });
});

describe("saveHousehold", () => {
  it("renames the child and moves the household to a new timezone", async () => {
    const db = await createTestDb();
    await buildWorld(db);
    const before = await getVersion(db);
    await saveHousehold(db, { childName: "  Samuel  ", timezone: "America/New_York" });
    expect((await db.select().from(settings))[0]).toMatchObject({ childName: "Samuel", timezone: "America/New_York" });
    expect(await getVersion(db)).toBeGreaterThan(before);
  });

  it("refuses an empty name or an unknown timezone, changing nothing", async () => {
    const db = await createTestDb();
    await buildWorld(db);
    await expect(saveHousehold(db, { childName: "   ", timezone: "Europe/London" })).rejects.toThrow(ValidationError);
    await expect(saveHousehold(db, { childName: "Sam", timezone: "Mars/Olympus" })).rejects.toThrow(ValidationError);
    await expect(saveHousehold(db, { childName: "Sam" })).rejects.toThrow(ValidationError);
    expect((await db.select().from(settings))[0]).toMatchObject({ childName: "Sam", timezone: "Europe/London" });
  });
});
