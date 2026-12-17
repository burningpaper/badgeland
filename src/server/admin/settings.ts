/** Household settings a parent can change from admin. */
import { eq } from "drizzle-orm";
import type { Db } from "@/db/client";
import { settings } from "@/db/schema";
import { attemptPasscode, setPasscode } from "@/auth/passcode";
import { ValidationError } from "@/server/errors";
import { bumpVersion } from "@/server/version";
import { HouseholdInput, parseInput } from "./schemas";

/**
 * Rename the child or move the household to another timezone. The timezone
 * decides when each day starts for daily badges, so it has to be editable:
 * setup guessed it from whichever browser ran it.
 */
export async function saveHousehold(db: Db, raw: unknown): Promise<void> {
  const input = parseInput(HouseholdInput, raw);
  await db.transaction(async (tx) => {
    await tx.update(settings).set(input).where(eq(settings.id, 1));
    await bumpVersion(tx);
  });
}

/**
 * Replace the grown-up code. The current code is asked for first, so a child
 * holding an unlocked parent screen can't lock the grown-ups out. A wrong
 * guess counts toward the same lockout as the sign-in keypad.
 */
export async function changePasscode(db: Db, currentCode: string, newCode: string): Promise<void> {
  const check = await attemptPasscode(db, currentCode);
  if (!check.ok) {
    throw new ValidationError(
      check.reason === "locked" ? "Too many wrong tries. Wait a little and try again." : "That isn't the current passcode.",
    );
  }
  await setPasscode(db, newCode); // validates five digits and clears any lockout
}
