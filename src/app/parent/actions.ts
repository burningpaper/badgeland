"use server";
/**
 * The parent's buttons: Award, Undo, Mark delivered. Each one re-checks the
 * grown-up session (a server action is a public endpoint, whatever page it
 * was rendered on), validates its input, calls the service, and refreshes the
 * parent pages. Failures come back as a sentence, never a thrown error.
 */
import { z } from "zod";
import { requestDb } from "@/auth/guards";
import { awardBadge, undoEvent } from "@/server/awards";
import { markDelivered } from "@/server/collect";
import type { ActionResult } from "@/server/action-result";
import { asParent, type Failure } from "./as-parent";

const id = z.uuid();
const note = z.string().trim().max(200).optional();

/** Award a badge; the event id comes back so the toast can offer Undo. */
export async function awardAction(
  badgeId: string,
  awardNote?: string,
): Promise<{ ok: true; eventId: string } | Failure> {
  return asParent("award", async () => {
    const input = { badgeId: id.parse(badgeId), note: note.parse(awardNote) };
    const { eventId } = await awardBadge(await requestDb(), input);
    return { eventId };
  });
}

export async function undoAction(eventId: string): Promise<ActionResult> {
  return asParent("undo", async () => {
    await undoEvent(await requestDb(), id.parse(eventId));
    return {};
  });
}

export async function deliverAction(unlockId: string): Promise<ActionResult> {
  return asParent("deliver", async () => {
    await markDelivered(await requestDb(), id.parse(unlockId));
    return {};
  });
}
