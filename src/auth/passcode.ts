/**
 * The grown-ups' passcode. Five digits is a small keyspace (100,000 codes), and
 * the realistic attacker is a patient child with an iPad, so the defence is
 * the lockout, not the hash: after five wrong tries the keypad waits a minute,
 * then two, then four… up to an hour. The hash (scrypt, salted) just means the
 * code itself never sits in the database in readable form.
 */
import { randomBytes, scrypt as scryptCallback, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { eq } from "drizzle-orm";
import type { Db } from "@/db/client";
import { settings } from "@/db/schema";
import { lockSettings } from "@/server/awards";
import { ValidationError } from "@/server/errors";

const scrypt = promisify(scryptCallback) as (password: string, salt: Buffer, keylen: number) => Promise<Buffer>;
const KEY_LENGTH = 32;
const FREE_MISTAKES = 4;
const FIRST_LOCKOUT_MS = 60_000;
const MAX_LOCKOUT_MS = 3_600_000;

export function isValidPasscode(code: string): boolean {
  return /^\d{5}$/.test(code);
}

export async function hashPasscode(code: string): Promise<string> {
  const salt = randomBytes(16);
  const hash = await scrypt(code, salt, KEY_LENGTH);
  return `scrypt$${salt.toString("base64")}$${hash.toString("base64")}`;
}

export async function verifyPasscode(code: string, stored: string): Promise<boolean> {
  const [scheme, saltB64, hashB64] = stored.split("$");
  if (scheme !== "scrypt" || !saltB64 || !hashB64) return false;
  const expected = Buffer.from(hashB64, "base64");
  const actual = await scrypt(code, Buffer.from(saltB64, "base64"), expected.length);
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

/** How long to lock the keypad after this many consecutive mistakes. */
export function lockoutMs(failedAttempts: number): number {
  if (failedAttempts <= FREE_MISTAKES) return 0;
  return Math.min(MAX_LOCKOUT_MS, FIRST_LOCKOUT_MS * 2 ** (failedAttempts - FREE_MISTAKES - 1));
}

export type PasscodeAttempt =
  | { ok: true }
  | { ok: false; reason: "wrong" | "locked" | "not-set"; lockedUntil: Date | null };

export async function attemptPasscode(db: Db, code: string, now: Date = new Date()): Promise<PasscodeAttempt> {
  return db.transaction(async (tx) => {
    const household = await lockSettings(tx);
    if (!household.passcodeHash) return { ok: false, reason: "not-set", lockedUntil: null };
    if (household.lockedUntil && household.lockedUntil > now) {
      return { ok: false, reason: "locked", lockedUntil: household.lockedUntil };
    }
    if (!isValidPasscode(code)) return { ok: false, reason: "wrong", lockedUntil: null };

    if (await verifyPasscode(code, household.passcodeHash)) {
      await tx.update(settings).set({ failedAttempts: 0, lockedUntil: null }).where(eq(settings.id, 1));
      return { ok: true };
    }

    const failedAttempts = household.failedAttempts + 1;
    const wait = lockoutMs(failedAttempts);
    const lockedUntil = wait > 0 ? new Date(now.getTime() + wait) : null;
    await tx.update(settings).set({ failedAttempts, lockedUntil }).where(eq(settings.id, 1));
    return { ok: false, reason: "wrong", lockedUntil };
  });
}

export async function setPasscode(db: Db, code: string): Promise<void> {
  if (!isValidPasscode(code)) throw new ValidationError("The passcode must be exactly 5 digits.");
  const passcodeHash = await hashPasscode(code);
  await db.transaction(async (tx) => {
    await lockSettings(tx);
    await tx.update(settings).set({ passcodeHash, failedAttempts: 0, lockedUntil: null }).where(eq(settings.id, 1));
  });
}

export async function hasPasscode(db: Db): Promise<boolean> {
  const [row] = await db.select({ hash: settings.passcodeHash }).from(settings).where(eq(settings.id, 1));
  return Boolean(row?.hash);
}
