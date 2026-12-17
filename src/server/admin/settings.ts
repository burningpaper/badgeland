/** Household settings a parent can change from admin. */
import type { Db } from "@/db/client";
import { setPasscode } from "@/auth/passcode";

/** Replace the grown-up code. setPasscode validates it (five digits) and resets any lockout. */
export async function changePasscode(db: Db, code: string): Promise<void> {
  await setPasscode(db, code);
}
