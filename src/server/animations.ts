/**
 * Puts the prebuilt celebrations into the database (once) and makes sure the
 * Level 2 and Level 3 level-up celebrations point at something. Runs during
 * first-run setup and the demo seed; safe to run again.
 */
import { inArray } from "drizzle-orm";
import type { DbOrTx } from "@/db/client";
import { animations, levelCelebrations } from "@/db/schema";
import { DEFAULT_FOR_LEVEL, PREBUILT } from "@/celebration/prebuilt";

/** Returns prebuilt key → animation id. */
export async function installPrebuiltAnimations(db: DbOrTx): Promise<Record<string, string>> {
  await db
    .insert(animations)
    .values(PREBUILT.map((p) => ({ key: p.key, name: p.name, levelHint: p.levelHint, source: "prebuilt" as const, recipe: p.recipe })))
    .onConflictDoNothing({ target: animations.key });
  const rows = await db
    .select({ id: animations.id, key: animations.key })
    .from(animations)
    .where(inArray(animations.key, PREBUILT.map((p) => p.key)));
  const idOf = Object.fromEntries(rows.map((r) => [r.key!, r.id]));

  await db
    .insert(levelCelebrations)
    .values([
      { level: 2, animationId: idOf[DEFAULT_FOR_LEVEL[2]] },
      { level: 3, animationId: idOf[DEFAULT_FOR_LEVEL[3]] },
    ])
    .onConflictDoNothing({ target: levelCelebrations.level });
  return idOf;
}
