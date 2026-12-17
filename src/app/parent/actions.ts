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

type Failure = { ok: false; message: string };

async function asParent<T extends object>(label: string, work: () => Promise<T>): Promise<({ ok: true } & T) | Failure> {
  if (!(await isParent())) return SIGNED_OUT;
  let value: T;
  try {
    value = await work();
  } catch (error) {
    return failureFrom(label, error);
  }
  revalidatePath("/parent", "layout");
  return { ok: true, ...value };
}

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
