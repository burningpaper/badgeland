/**
 * The child-facing moments. Collecting a badge and celebrating a reward are
 * what make them appear on the child's screens; delivering a reward is the
 * parent saying "done, you got it". All three are idempotent: a double tap, a
 * retried request or two devices racing can never move the original time.
 */
import { and, eq, isNull } from "drizzle-orm";
import type { DbOrTx } from "@/db/client";
import { awards, rewardUnlocks } from "@/db/schema";
import { bumpVersion } from "./version";

export async function collectAward(db: DbOrTx, awardId: string, now: Date = new Date()): Promise<void> {
  const changed = await db
    .update(awards)
    .set({ collectedAt: now })
    .where(and(eq(awards.id, awardId), isNull(awards.collectedAt)))
    .returning({ id: awards.id });
  if (changed.length > 0) await bumpVersion(db);
}

export async function celebrateUnlock(db: DbOrTx, unlockId: string, now: Date = new Date()): Promise<void> {
  const changed = await db
    .update(rewardUnlocks)
    .set({ celebratedAt: now })
    .where(and(eq(rewardUnlocks.id, unlockId), isNull(rewardUnlocks.celebratedAt)))
    .returning({ id: rewardUnlocks.id });
  if (changed.length > 0) await bumpVersion(db);
}

export async function markDelivered(db: DbOrTx, unlockId: string, now: Date = new Date()): Promise<void> {
  const changed = await db
    .update(rewardUnlocks)
    .set({ deliveredAt: now })
    .where(and(eq(rewardUnlocks.id, unlockId), isNull(rewardUnlocks.deliveredAt)))
    .returning({ id: rewardUnlocks.id });
  if (changed.length > 0) await bumpVersion(db);
}
