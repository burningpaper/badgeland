/**
 * What the admin forms may send, with the sentence a parent sees when
 * something is off. Services call `parseInput`, which turns the first problem
 * into a ValidationError — the same friendly path every other error takes.
 */
import { z } from "zod";
import { ValidationError } from "@/server/errors";
import { RecipeSchema } from "@/celebration/recipe";
import { isKnownTimezone } from "@/domain/daily";
import { BADGE_KINDS } from "@/domain/types";

const hex = z.string().regex(/^#[0-9A-Fa-f]{6}$/, { error: "Pick a colour." });
const id = z.uuid({ error: "That item couldn't be found." });
const level = z.union([z.literal(1), z.literal(2), z.literal(3)], { error: "Level must be 1, 2 or 3." });
const icon = z.string().max(20_000, { error: "That icon is too large." }).nullable();
const iconPrompt = z.string().trim().max(200, { error: "Keep the icon description under 200 characters." }).nullable();

export const BadgeInput = z
  .object({
    id: id.optional(),
    name: z
      .string()
      .trim()
      .min(1, { error: "Give the badge a name." })
      .max(40, { error: "Badge names can be up to 40 characters." }),
    description: z.string().trim().max(200, { error: "Keep “How you earn this” under 200 characters." }),
    categoryId: id,
    level,
    colour: hex.optional(),
    iconSvg: icon,
    iconPrompt,
    animationId: id.nullable(),
    kind: z.enum(BADGE_KINDS, { error: "Choose daily, anytime or one time only." }),
    dailyLimit: z
      .number()
      .int()
      .min(1, { error: "A daily badge can be earned at least once a day." })
      .max(10, { error: "A daily badge can be earned up to 10 times a day." })
      .nullable(),
  })
  .superRefine((badge, ctx) => {
    if (badge.kind === "daily" && badge.dailyLimit === null) {
      ctx.addIssue({ code: "custom", path: ["dailyLimit"], message: "Say how many times a day it can be earned." });
    }
    if (badge.kind === "perennial" && badge.dailyLimit !== null) {
      ctx.addIssue({ code: "custom", path: ["dailyLimit"], message: "An anytime badge has no daily limit." });
    }
    if (badge.kind === "once" && badge.dailyLimit !== null) {
      ctx.addIssue({ code: "custom", path: ["dailyLimit"], message: "A one-time-only badge has no daily limit." });
    }
  });
export type BadgeInput = z.infer<typeof BadgeInput>;

export const CategoryInput = z.object({
  id: id.optional(),
  name: z
    .string()
    .trim()
    .min(1, { error: "Give the category a name." })
    .max(30, { error: "Category names can be up to 30 characters." }),
  colour: hex,
});
export type CategoryInput = z.infer<typeof CategoryInput>;

const levelCount = z
  .number({ error: "Enter a number of badges." })
  .int({ error: "Enter a whole number of badges." })
  .min(1, { error: "It takes at least 1 badge to level up." })
  .max(50, { error: "It can take up to 50 badges to level up." });

export const LevelsInput = z.array(z.object({ categoryId: id, l1ToL2: levelCount, l2ToL3: levelCount }));
export type LevelsInput = z.infer<typeof LevelsInput>;

export const RewardTargetInput = z.discriminatedUnion(
  "type",
  [
    z.object({ type: z.literal("badge"), badgeId: id }),
    z.object({ type: z.literal("category"), categoryId: id, level: level.nullable() }),
  ],
  { error: "Choose what earns this reward." },
);

export const RewardInput = z.object({
  id: id.optional(),
  name: z
    .string()
    .trim()
    .min(1, { error: "Give the reward a name." })
    .max(40, { error: "Reward names can be up to 40 characters." }),
  description: z.string().trim().max(200, { error: "Keep “How you earn this” under 200 characters." }),
  colour: hex.optional(),
  iconSvg: icon,
  iconPrompt,
  requiredCount: z
    .number({ error: "Enter how many badges it takes." })
    .int({ error: "Enter a whole number of badges." })
    .min(1, { error: "A reward needs at least 1 badge." })
    .max(500, { error: "A reward can need up to 500 badges." }),
  repeatable: z.boolean(),
  target: RewardTargetInput,
});
export type RewardInput = z.infer<typeof RewardInput>;

export const GeneratedAnimationInput = z.object({
  name: z.string().trim().min(1, { error: "Give the celebration a name." }).max(40),
  prompt: z.string().trim().max(200),
  recipe: RecipeSchema,
});

/** The child's name (as setup trims it) and the household's timezone, which sets when each day starts. */
export const HouseholdInput = z.object({
  childName: z
    .string({ error: "Tell us the name of the person collecting badges." })
    .trim()
    .min(1, { error: "Tell us the name of the person collecting badges." })
    .transform((name) => name.slice(0, 30)),
  timezone: z.string({ error: "Choose a timezone." }).refine(isKnownTimezone, { error: "That timezone isn't recognised." }),
});

export function parseInput<T extends z.ZodType>(schema: T, raw: unknown): z.infer<T> {
  const result = schema.safeParse(raw);
  if (!result.success) {
    const issue = result.error.issues[0];
    const friendly = issue.path[0] === "recipe" ? "That celebration isn't valid." : issue.message;
    throw new ValidationError(friendly);
  }
  return result.data;
}
