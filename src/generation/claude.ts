/**
 * The only place Badgeworld talks to Claude. Two calls: draw an icon, and
 * design a celebration recipe. Both ask Claude Opus 5.5 for structured JSON,
 * then distrust it anyway: icons go through the sanitiser, recipes through
 * the schema. Every failure becomes a GenerationError with a kind the
 * routes turn into a calm sentence for the parent.
 *
 * Generation only ever happens in the admin tool, when a parent asks. The
 * result is stored, so nothing is generated when a badge is awarded.
 */
import Anthropic from "@anthropic-ai/sdk";
import { RecipeSchema, type Recipe, EFFECT_KINDS, ENTRANCES, SOUNDS } from "@/celebration/recipe";
import type { Level } from "@/domain/types";
import { InvalidSvgError, sanitizeIconSvg } from "./sanitize-svg";
import { ICON_SYSTEM, RECIPE_SYSTEM, iconRequest, recipeRequest } from "./prompts";

export const MODEL = "claude-opus-5-5";
const MAX_TOKENS = 16_000;

export type GenerationErrorKind = "refused" | "invalid" | "unavailable" | "not-configured";

export class GenerationError extends Error {
  constructor(
    readonly kind: GenerationErrorKind,
    message: string,
  ) {
    super(message);
    this.name = "GenerationError";
  }
}

const ICON_FORMAT = {
  type: "object",
  properties: { svg: { type: "string", description: "The complete <svg> element." } },
  required: ["svg"],
  additionalProperties: false,
};

const levelEnum = { type: "integer", enum: [1, 2, 3] };
const RECIPE_FORMAT = {
  type: "object",
  properties: {
    entrance: { type: "string", enum: [...ENTRANCES] },
    effects: {
      type: "array",
      items: {
        type: "object",
        properties: {
          kind: { type: "string", enum: [...EFFECT_KINDS] },
          colours: { type: "array", items: { type: "string", description: "#RRGGBB" } },
          density: levelEnum,
          durationMs: { type: "integer", description: "500 to 6000" },
        },
        required: ["kind", "density", "durationMs"],
        additionalProperties: false,
      },
    },
    banner: { type: "string", description: "At most 24 characters." },
    sound: { type: "string", enum: [...SOUNDS] },
    intensity: levelEnum,
  },
  required: ["entrance", "effects", "sound", "intensity"],
  additionalProperties: false,
};

/**
 * The generate routes may run for 120 s. Without this the SDK would wait up
 * to ten minutes and retry twice, so a slow reply would outlive the function
 * and the grown-up would get a bare timeout page instead of "try again".
 */
const REQUEST_OPTIONS = { timeout: 100_000, maxRetries: 0 };

function defaultClient(): Anthropic {
  if (!process.env.ANTHROPIC_API_KEY) {
    throw new GenerationError("not-configured", "ANTHROPIC_API_KEY is not set.");
  }
  return new Anthropic();
}

/** One structured-output request; returns the parsed JSON or throws a GenerationError. */
async function askForJson(
  client: Anthropic,
  system: string,
  request: string,
  schema: Record<string, unknown>,
): Promise<unknown> {
  let response;
  try {
    response = await client.beta.messages.create(
      {
        model: MODEL,
        max_tokens: MAX_TOKENS,
        betas: ["server-side-fallback-2026-07-01"],
        fallbacks: "default",
        thinking: { type: "adaptive" },
        output_config: { format: { type: "json_schema", schema } },
        system,
        messages: [{ role: "user", content: request }],
      },
      REQUEST_OPTIONS,
    );
  } catch (error) {
    throw fromApiError(error);
  }

  // A refusal can arrive with content that doesn't match the schema, so check first.
  if (response.stop_reason === "refusal") throw new GenerationError("refused", "Claude declined this request.");
  if (response.stop_reason === "max_tokens") throw new GenerationError("invalid", "The response was cut off.");

  const text = response.content.flatMap((block) => (block.type === "text" ? [block.text] : [])).join("");
  try {
    return JSON.parse(text);
  } catch {
    throw new GenerationError("invalid", "The response wasn't valid JSON.");
  }
}

function fromApiError(error: unknown): GenerationError {
  if (error instanceof Anthropic.AuthenticationError || error instanceof Anthropic.PermissionDeniedError) {
    return new GenerationError("not-configured", `The API key was refused: ${error.message}`);
  }
  if (error instanceof Anthropic.APIError) {
    return new GenerationError("unavailable", `Claude API error ${error.status ?? "(no status)"}: ${error.message}`);
  }
  if (error instanceof GenerationError) return error;
  return new GenerationError("unavailable", error instanceof Error ? error.message : String(error));
}

export async function generateIcon(
  input: { name: string; description: string; prompt: string },
  client?: Anthropic,
): Promise<{ svg: string }> {
  const json = await askForJson(client ?? defaultClient(), ICON_SYSTEM, iconRequest(input), ICON_FORMAT);
  const svg = (json as { svg?: unknown })?.svg;
  if (typeof svg !== "string") throw new GenerationError("invalid", "No svg in the response.");
  try {
    return { svg: sanitizeIconSvg(svg) };
  } catch (error) {
    if (error instanceof InvalidSvgError) throw new GenerationError("invalid", `Unusable icon: ${error.message}`);
    throw error;
  }
}

export async function generateRecipe(input: { prompt: string; level: Level }, client?: Anthropic): Promise<Recipe> {
  const json = await askForJson(client ?? defaultClient(), RECIPE_SYSTEM, recipeRequest(input), RECIPE_FORMAT);
  const parsed = RecipeSchema.safeParse(json);
  if (!parsed.success) {
    throw new GenerationError("invalid", `Recipe failed validation: ${parsed.error.issues[0]?.message ?? "unknown"}`);
  }
  // The level decides how big it feels, whatever came back.
  return { ...parsed.data, intensity: input.level };
}
