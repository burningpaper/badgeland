/**
 * Puts the prebuilt celebrations into the database (once) and makes sure the
 * Level 2 and Level 3 level-up celebrations point at something. Runs during
 * first-run setup and the demo seed; safe to run again.
 */
import { eq, inArray } from "drizzle-orm";
import type { DbOrTx } from "@/db/client";
import { animations, levelCelebrations } from "@/db/schema";
import { DEFAULT_FOR_LEVEL, PREBUILT } from "@/celebration/prebuilt";
import { ValidationError } from "./errors";
import { GeneratedAnimationInput, parseInput } from "./admin/schemas";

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

/** Store a celebration Claude generated, once, so playing it never calls Claude again. */
export async function saveGeneratedAnimation(db: DbOrTx, raw: unknown): Promise<string> {
  const input = parseInput(GeneratedAnimationInput, raw);
  const [row] = await db
    .insert(animations)
    .values({ name: input.name, prompt: input.prompt, recipe: input.recipe, source: "generated", levelHint: input.recipe.intensity })
    .returning({ id: animations.id });
  return row.id;
}

/** Choose what plays when the child reaches Level 2 or Level 3. */
export async function setLevelCelebration(db: DbOrTx, level: 2 | 3, animationId: string): Promise<void> {
  const [animation] = await db.select({ id: animations.id }).from(animations).where(eq(animations.id, animationId));
  if (!animation) throw new ValidationError("Choose a celebration.");
  await db
    .insert(levelCelebrations)
    .values({ level, animationId })
    .onConflictDoUpdate({ target: levelCelebrations.level, set: { animationId } });
}
