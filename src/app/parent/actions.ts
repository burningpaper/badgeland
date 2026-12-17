"use server";
/**
 * The parent's buttons: Award, Undo, Mark delivered. Each one re-checks the
 * grown-up session (a server action is a public endpoint, whatever page it
 * was rendered on), validates its input, calls the service, and refreshes the
 * parent pages. Failures come back as a sentence, never a thrown error.
 */
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { isParent, requestDb } from "@/auth/guards";
import { awardBadge, undoEvent } from "@/server/awards";
import { markDelivered } from "@/server/collect";
import { failureFrom, SIGNED_OUT, type ActionResult } from "@/server/action-result";

const id = z.uuid();
const note = z.string().trim().max(200).optional();

async function asParent(label: string, work: () => Promise<void>): Promise<ActionResult> {
  if (!(await isParent())) return SIGNED_OUT;
  try {
    await work();
  } catch (error) {
    return failureFrom(label, error);
  }
  revalidatePath("/parent", "layout");
  return { ok: true };
}

export async function awardAction(badgeId: string, awardNote?: string): Promise<ActionResult> {
  return asParent("award", async () => {
    const input = { badgeId: id.parse(badgeId), note: note.parse(awardNote) };
    await awardBadge(await requestDb(), input);
  });
}

export async function undoAction(eventId: string): Promise<ActionResult> {
  return asParent("undo", async () => undoEvent(await requestDb(), id.parse(eventId)));
}

export async function deliverAction(unlockId: string): Promise<ActionResult> {
  return asParent("deliver", async () => markDelivered(await requestDb(), id.parse(unlockId)));
}
