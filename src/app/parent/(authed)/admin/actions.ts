"use server";
/**
 * The admin tool's buttons. Each one runs as the parent, hands the raw form
 * values to a service (which validates them and answers in plain sentences),
 * and refreshes the parent pages. Child screens pick changes up through the
 * state version the services bump.
 */
import { z } from "zod";
import { requestDb } from "@/auth/guards";
import { revokeDevice } from "@/auth/device";
import { archiveBadge, saveBadge } from "@/server/admin/badges";
import { archiveCategory, saveCategory, saveLevels } from "@/server/admin/categories";
import { archiveReward, saveReward } from "@/server/admin/rewards";
import { changePasscode, saveHousehold } from "@/server/admin/settings";
import { saveGeneratedAnimation, setLevelCelebration } from "@/server/animations";
import { ValidationError } from "@/server/errors";
import type { ActionResult } from "@/server/action-result";
import { asParent, type Failure } from "@/app/parent/as-parent";

type Saved = { ok: true; id: string } | Failure;

const id = z.uuid({ error: "That item couldn't be found." });
const levelUp = z.union([z.literal(2), z.literal(3)]);
const Celebrations = z.array(
  z.union([z.object({ level: levelUp, animationId: id }), z.object({ level: levelUp, newAnimation: z.unknown() })]),
);

/**
 * Save a badge. `newAnimation` is a celebration Claude designed in the form;
 * it is stored first (validated against the recipe schema) and the badge
 * then points at it. Nothing is generated here, only kept.
 */
export async function saveBadgeAction(input: unknown, newAnimation: unknown = null): Promise<Saved> {
  return asParent("save badge", async () => {
    const db = await requestDb();
    if (newAnimation === null) return { id: await saveBadge(db, input) };
    const animationId = await saveGeneratedAnimation(db, newAnimation);
    return { id: await saveBadge(db, { ...(input as Record<string, unknown>), animationId }) };
  });
}

export async function archiveBadgeAction(badgeId: string): Promise<ActionResult> {
  return asParent("archive badge", async () => {
    await archiveBadge(await requestDb(), id.parse(badgeId));
    return {};
  });
}

export async function saveCategoryAction(input: unknown): Promise<Saved> {
  return asParent("save category", async () => ({ id: await saveCategory(await requestDb(), input) }));
}

export async function archiveCategoryAction(categoryId: string): Promise<ActionResult> {
  return asParent("archive category", async () => {
    await archiveCategory(await requestDb(), id.parse(categoryId));
    return {};
  });
}

/** Save the Levels panel: the per-category counts and the two level-up celebrations (storing any just generated). */
export async function saveLevelsAction(levels: unknown, celebrations: unknown): Promise<ActionResult> {
  return asParent("save levels", async () => {
    const db = await requestDb();
    const chosen = Celebrations.parse(celebrations);
    await saveLevels(db, levels);
    for (const pick of chosen) {
      const animationId = "animationId" in pick ? pick.animationId : await saveGeneratedAnimation(db, pick.newAnimation);
      await setLevelCelebration(db, pick.level, animationId);
    }
    return {};
  });
}

export async function saveRewardAction(input: unknown): Promise<Saved> {
  return asParent("save reward", async () => ({ id: await saveReward(await requestDb(), input) }));
}

export async function archiveRewardAction(rewardId: string): Promise<ActionResult> {
  return asParent("archive reward", async () => {
    await archiveReward(await requestDb(), id.parse(rewardId));
    return {};
  });
}

export async function changePasscodeAction(current: string, code: string, confirm: string): Promise<ActionResult> {
  return asParent("change passcode", async () => {
    if (!/^\d{5}$/.test(code)) throw new ValidationError("The passcode is 5 digits.");
    if (code !== confirm) throw new ValidationError("Those two codes don't match. Try again.");
    await changePasscode(await requestDb(), current, code);
    return {};
  });
}

export async function saveHouseholdAction(input: unknown): Promise<ActionResult> {
  return asParent("save household", async () => {
    await saveHousehold(await requestDb(), input);
    return {};
  });
}

export async function forgetDeviceAction(deviceId: string): Promise<ActionResult> {
  return asParent("forget device", async () => {
    await revokeDevice(await requestDb(), id.parse(deviceId));
    return {};
  });
}
