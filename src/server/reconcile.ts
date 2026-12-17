/**
 * Catch up after a settings change. If a parent lowers "5 badges for a Level 2"
 * to 3, or makes a reward cheaper, the child shouldn't have to earn one more
 * badge before the system notices. Reconcile runs the same level-up and unlock
 * code the award engine uses, and records anything it creates as its own event
 * (so the child still gets to collect it). Raising a requirement never takes
 * anything back.
 */
import { eq, isNull } from "drizzle-orm";
import type { Db } from "@/db/client";
import { awardEvents, categories } from "@/db/schema";
import { lockSettings, runRollups, topUpUnlocks } from "./awards";
import { bumpVersion } from "./version";

export async function reconcile(db: Db, now: Date = new Date()): Promise<{ eventId: string | null }> {
  return db.transaction(async (tx) => {
    await lockSettings(tx);
    const [event] = await tx.insert(awardEvents).values({ createdAt: now }).returning({ id: awardEvents.id });

    const liveCategories = await tx.select({ id: categories.id }).from(categories).where(isNull(categories.archivedAt));
    let created = 0;
    for (const category of liveCategories) {
      created += (await runRollups(tx, category.id, event.id, now)).length;
    }
    created += (await topUpUnlocks(tx, event.id, now)).length;

    if (created === 0) {
      await tx.delete(awardEvents).where(eq(awardEvents.id, event.id));
      return { eventId: null };
    }
    await bumpVersion(tx);
    return { eventId: event.id };
  });
}
