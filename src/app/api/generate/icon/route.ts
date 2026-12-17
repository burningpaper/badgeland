/** POST {name, description, prompt} → {svg}: Claude draws a white silhouette for a badge or reward. */
import { z } from "zod";
import { generateIcon } from "@/generation/claude";
import { handleGeneration } from "@/generation/route-helpers";

export const maxDuration = 120;

const Body = z.object({
  name: z.string().trim().max(40),
  description: z.string().trim().max(200),
  prompt: z.string().trim().min(1, { error: "Describe the icon first." }).max(200, { error: "Keep the description under 200 characters." }),
});

export async function POST(request: Request) {
  return handleGeneration("icon", request, Body, (input) => generateIcon(input));
}
