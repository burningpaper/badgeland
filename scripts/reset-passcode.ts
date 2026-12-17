/**
 * Forgot the passcode? `npm run reset-passcode` (with DATABASE_URL pointing at
 * your database) clears it. The next visit to Badgeworld shows the first-run
 * screen so you can choose a new one. Badges, rewards and paired devices are untouched.
 */
import { eq } from "drizzle-orm";
import { getDb } from "../src/db/client";
import { settings } from "../src/db/schema";

async function main() {
  const db = await getDb();
  await db.update(settings).set({ passcodeHash: null, failedAttempts: 0, lockedUntil: null }).where(eq(settings.id, 1));
  console.log("Passcode cleared. Open Badgeworld to choose a new one.");
}

main().then(
  () => process.exit(0),
  (error) => {
    console.error("Could not reset the passcode:", error);
    process.exit(1);
  },
);
