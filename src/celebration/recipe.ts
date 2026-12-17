/**
 * A celebration is data, not code: a small recipe the player turns into
 * motion and sound. Claude generates new ones against this exact schema, so
 * nothing it invents can do more than these knobs allow — no scripts, no
 * arbitrary CSS, just an entrance, up to three effects, a banner and a sound.
 */
import { z } from "zod";

const hex = z.string().regex(/^#[0-9A-Fa-f]{6}$/);
const oneToThree = z.union([z.literal(1), z.literal(2), z.literal(3)]);

export const ENTRANCES = ["pop", "drop", "spin", "zoom-burst"] as const;
export const EFFECT_KINDS = ["rays", "sparkles", "confetti", "fireworks", "stars", "balloons"] as const;
export const SOUNDS = ["none", "chime", "pop", "drumroll", "fanfare"] as const;

export const EffectSchema = z.object({
  kind: z.enum(EFFECT_KINDS),
  colours: z.array(hex).max(5).optional(),
  density: oneToThree,
  durationMs: z.number().int().min(500).max(6000),
});

export const RecipeSchema = z.object({
  entrance: z.enum(ENTRANCES),
  effects: z.array(EffectSchema).min(1).max(3),
  banner: z.string().max(24).optional(),
  sound: z.enum(SOUNDS),
  intensity: oneToThree,
});

export type Effect = z.infer<typeof EffectSchema>;
export type Recipe = z.infer<typeof RecipeSchema>;
