/**
 * The state version is a single counter bumped by every change. The child's
 * iPad polls it every few seconds; when it moves, the screen refreshes.
 */
import { eq, sql } from "drizzle-orm";
import type { DbOrTx } from "@/db/client";
import { settings } from "@/db/schema";

export async function bumpVersion(db: DbOrTx): Promise<number> {
  await db.insert(settings).values({ id: 1 }).onConflictDoNothing();
  const [row] = await db
    .update(settings)
    .set({ stateVersion: sql`${settings.stateVersion} + 1` })
    .where(eq(settings.id, 1))
    .returning({ version: settings.stateVersion });
  return row.version;
}

/** A plain read: it runs on every poll, so it must never write. */
export async function getVersion(db: DbOrTx): Promise<number> {
  const [row] = await db.select({ version: settings.stateVersion }).from(settings).where(eq(settings.id, 1));
  return row?.version ?? 0;
}
