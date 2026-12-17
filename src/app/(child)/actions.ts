"use server";
/**
 * The child's two buttons: Collect (a badge) and Hooray! (a reward). Both
 * need a paired device and are idempotent — a double tap, or a retry after a
 * dropped connection, never collects anything twice.
 */
import { z } from "zod";
import { isPairedDevice, requestDb } from "@/auth/guards";
import { celebrateUnlock, collectAward } from "@/server/collect";
import { failureFrom, type ActionResult } from "@/server/action-result";

const id = z.uuid();
const NOT_PAIRED: ActionResult = { ok: false, message: "This iPad needs a grown-up to pair it again." };

async function asDevice(label: string, work: () => Promise<void>): Promise<ActionResult> {
  if (!(await isPairedDevice())) return NOT_PAIRED;
  try {
    await work();
    return { ok: true };
  } catch (error) {
    return failureFrom(label, error);
  }
}

export async function collectAwardAction(awardId: string): Promise<ActionResult> {
  return asDevice("collect", async () => collectAward(await requestDb(), id.parse(awardId)));
}

export async function celebrateUnlockAction(unlockId: string): Promise<ActionResult> {
  return asDevice("celebrate", async () => celebrateUnlock(await requestDb(), id.parse(unlockId)));
}
