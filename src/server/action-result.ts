/**
 * What every parent/admin server action returns, and how a thrown error
 * becomes something safe to show. Domain errors already speak plain English;
 * bad input gets a gentle nudge; anything else is a bug, so it is logged with
 * its context and the parent sees a calm, generic sentence.
 */
import { ZodError } from "zod";
import { DomainError } from "./errors";

export type ActionResult = { ok: true } | { ok: false; message: string };

export const SIGNED_OUT: { ok: false; message: string } = {
  ok: false,
  message: "Your grown-up session has ended. Unlock again to carry on.",
};

export function failureFrom(label: string, error: unknown): { ok: false; message: string } {
  if (error instanceof DomainError) return { ok: false, message: error.message };
  if (error instanceof ZodError) return { ok: false, message: "That didn't look right. Please try again." };
  console.error(`[action] ${label} failed`, error);
  return { ok: false, message: "Something went wrong. Please try again." };
}
