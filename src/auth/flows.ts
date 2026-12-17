/**
 * The three ways a grown-up proves who they are: first-run setup, signing in
 * to the parent view, and pairing a device for the child view. Each returns a
 * token for the caller (a server action) to put in a cookie, or a friendly
 * sentence to show on the keypad.
 */
import { eq } from "drizzle-orm";
import type { Db } from "@/db/client";
import { settings } from "@/db/schema";
import { attemptPasscode, hasPasscode, isValidPasscode, setPasscode, type PasscodeAttempt } from "./passcode";
import { signParentSession } from "./session";
import { installPrebuiltAnimations } from "@/server/animations";
import { pairDevice } from "./device";

type Failure = { ok: false; message: string };

export function lockMessage(lockedUntil: Date, now: Date = new Date()): string {
  const minutes = Math.max(1, Math.ceil((lockedUntil.getTime() - now.getTime()) / 60_000));
  return `Too many tries. Wait ${minutes} minute${minutes === 1 ? "" : "s"} and try again.`;
}

function attemptFailure(result: Exclude<PasscodeAttempt, { ok: true }>, now: Date): Failure {
  if (result.reason === "not-set") return { ok: false, message: "Badgeworld isn't set up yet." };
  if (result.lockedUntil) return { ok: false, message: lockMessage(result.lockedUntil, now) };
  return { ok: false, message: "That's not it. Try again." };
}

function isKnownTimezone(timeZone: string): boolean {
  try {
    new Intl.DateTimeFormat("en-GB", { timeZone });
    return true;
  } catch {
    return false;
  }
}

export async function completeSetup(
  db: Db,
  input: { code: string; confirm: string; childName: string; timezone: string },
): Promise<{ ok: true; parentToken: string; deviceToken: string } | Failure> {
  if (await hasPasscode(db)) return { ok: false, message: "Badgeworld is already set up." };
  const childName = input.childName.trim().slice(0, 30);
  if (!childName) return { ok: false, message: "Tell us the name of the person collecting badges." };
  if (!isValidPasscode(input.code)) return { ok: false, message: "The passcode must be exactly 5 digits." };
  if (input.code !== input.confirm) return { ok: false, message: "Those two codes don't match. Try again." };
  if (!isKnownTimezone(input.timezone)) return { ok: false, message: "That timezone isn't recognised." };

  await db.insert(settings).values({ id: 1 }).onConflictDoNothing();
  await db.update(settings).set({ childName, timezone: input.timezone }).where(eq(settings.id, 1));
  await setPasscode(db, input.code);
  await installPrebuiltAnimations(db);
  const { token: deviceToken } = await pairDevice(db, "First device");
  return { ok: true, parentToken: await signParentSession(), deviceToken };
}

export async function loginWithPasscode(
  db: Db,
  code: string,
  now: Date = new Date(),
): Promise<{ ok: true; parentToken: string } | Failure> {
  const result = await attemptPasscode(db, code, now);
  if (!result.ok) return attemptFailure(result, now);
  return { ok: true, parentToken: await signParentSession(now) };
}

export async function pairWithPasscode(
  db: Db,
  code: string,
  label: string,
  now: Date = new Date(),
): Promise<{ ok: true; deviceToken: string } | Failure> {
  const result = await attemptPasscode(db, code, now);
  if (!result.ok) return attemptFailure(result, now);
  const { token } = await pairDevice(db, label, now);
  return { ok: true, deviceToken: token };
}
