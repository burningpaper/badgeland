/** POST {prompt, level} → {recipe}: Claude designs a celebration within the recipe schema. */
import { z } from "zod";
import { generateRecipe } from "@/generation/claude";
import { handleGeneration } from "@/generation/route-helpers";

export const maxDuration = 120;

const Body = z.object({
  prompt: z
    .string()
    .trim()
    .min(1, { error: "Describe the celebration first." })
    .max(200, { error: "Keep the description under 200 characters." }),
  level: z.union([z.literal(1), z.literal(2), z.literal(3)]),
});

export async function POST(request: Request) {
  return handleGeneration("animation", request, Body, async (input) => ({ recipe: await generateRecipe(input) }));
}
