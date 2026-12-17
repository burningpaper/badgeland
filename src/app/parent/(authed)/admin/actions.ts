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
import { changePasscode } from "@/server/admin/settings";
import { setLevelCelebration } from "@/server/animations";
import { ValidationError } from "@/server/errors";
import type { ActionResult } from "@/server/action-result";
import { asParent, type Failure } from "@/app/parent/as-parent";

type Saved = { ok: true; id: string } | Failure;

const id = z.uuid({ error: "That item couldn't be found." });
const Celebrations = z.array(z.object({ level: z.union([z.literal(2), z.literal(3)]), animationId: id }));

export async function saveBadgeAction(input: unknown): Promise<Saved> {
  return asParent("save badge", async () => ({ id: await saveBadge(await requestDb(), input) }));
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

/** Save the Levels panel: the per-category counts and the two level-up celebrations. */
export async function saveLevelsAction(levels: unknown, celebrations: unknown): Promise<ActionResult> {
  return asParent("save levels", async () => {
    const db = await requestDb();
    const chosen = Celebrations.parse(celebrations);
    await saveLevels(db, levels);
    for (const { level, animationId } of chosen) await setLevelCelebration(db, level, animationId);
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

export async function changePasscodeAction(code: string, confirm: string): Promise<ActionResult> {
  return asParent("change passcode", async () => {
    if (!/^\d{5}$/.test(code)) throw new ValidationError("The passcode is 5 digits.");
    if (code !== confirm) throw new ValidationError("Those two codes don't match. Try again.");
    await changePasscode(await requestDb(), code);
    return {};
  });
}

export async function forgetDeviceAction(deviceId: string): Promise<ActionResult> {
  return asParent("forget device", async () => {
    await revokeDevice(await requestDb(), id.parse(deviceId));
    return {};
  });
}
