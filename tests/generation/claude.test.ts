import { afterEach, describe, expect, it, vi } from "vitest";
import Anthropic from "@anthropic-ai/sdk";
import { GenerationError, generateIcon, generateRecipe } from "@/generation/claude";

const ICON_INPUT = { name: "In bed on time", description: "Be in bed before the timer.", prompt: "Ringed planet" };

type Reply = { stop_reason: string; content: { type: string; text?: string }[] };
const reply = (text: string, stop_reason = "end_turn"): Reply => ({ stop_reason, content: [{ type: "text", text }] });

function fakeClient(result: Reply | Error) {
  const create = vi.fn(async (...request: unknown[]) => {
    void request;
    if (result instanceof Error) throw result;
    return result;
  });
  return { client: { beta: { messages: { create } } } as unknown as Anthropic, create };
}

async function kindOf(promise: Promise<unknown>): Promise<string> {
  try {
    await promise;
  } catch (error) {
    if (error instanceof GenerationError) return error.kind;
    throw error;
  }
  return "no error";
}

afterEach(() => vi.unstubAllEnvs());

describe("generateIcon", () => {
  it("returns a sanitised white silhouette", async () => {
    const svg = '<svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="30" fill="#E8212E"/></svg>';
    const { client } = fakeClient(reply(JSON.stringify({ svg })));
    await expect(generateIcon(ICON_INPUT, client)).resolves.toEqual({
      svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" fill="#fff"><circle cx="50" cy="50" r="30"/></svg>',
    });
  });

  it("asks Claude Opus 5.5 for structured output with the default fallback", async () => {
    const svg = '<svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="30"/></svg>';
    const { client, create } = fakeClient(reply(JSON.stringify({ svg })));
    await generateIcon(ICON_INPUT, client);
    const request = create.mock.calls[0][0] as unknown as Record<string, unknown>;
    expect(request).toMatchObject({
      model: "claude-opus-5-5",
      fallbacks: "default",
      betas: ["server-side-fallback-2026-07-01"],
      thinking: { type: "adaptive" },
      output_config: { format: { type: "json_schema" } },
    });
    expect(JSON.stringify(request.messages)).toContain("Ringed planet");
  });

  it("gives up inside the route's time limit, with no hidden retries", async () => {
    const svg = '<svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="30"/></svg>';
    const { client, create } = fakeClient(reply(JSON.stringify({ svg })));
    await generateIcon(ICON_INPUT, client);
    const options = create.mock.calls[0][1] as { timeout?: number; maxRetries?: number } | undefined;
    expect(options?.maxRetries).toBe(0);
    expect(options?.timeout).toBeLessThan(120_000);
  });

  it("reports a timeout as unavailable, so the grown-up is told to try again", async () => {
    const { client } = fakeClient(new Anthropic.APIConnectionTimeoutError());
    expect(await kindOf(generateIcon(ICON_INPUT, client))).toBe("unavailable");
  });

  it("reports a refusal as refused", async () => {
    const { client } = fakeClient(reply("", "refusal"));
    expect(await kindOf(generateIcon(ICON_INPUT, client))).toBe("refused");
  });

  it("reports malformed JSON or an unusable drawing as invalid", async () => {
    expect(await kindOf(generateIcon(ICON_INPUT, fakeClient(reply("{not json")).client))).toBe("invalid");
    const tiny = JSON.stringify({ svg: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8"/></svg>' });
    expect(await kindOf(generateIcon(ICON_INPUT, fakeClient(reply(tiny)).client))).toBe("invalid");
    expect(await kindOf(generateIcon(ICON_INPUT, fakeClient(reply("{}", "max_tokens")).client))).toBe("invalid");
  });

  it("reports a connection failure as unavailable", async () => {
    const { client } = fakeClient(new Anthropic.APIConnectionError({ message: "socket hang up" }));
    expect(await kindOf(generateIcon(ICON_INPUT, client))).toBe("unavailable");
  });

  it("is not configured without an API key", async () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "");
    expect(await kindOf(generateIcon(ICON_INPUT))).toBe("not-configured");
  });
});

describe("generateRecipe", () => {
  const recipe = {
    entrance: "zoom-burst",
    effects: [{ kind: "confetti", colours: ["#FFC914"], density: 3, durationMs: 3000 }],
    banner: "LEVEL 2!",
    sound: "drumroll",
    intensity: 3,
  };

  it("returns a validated recipe pinned to the level's intensity", async () => {
    const { client } = fakeClient(reply(JSON.stringify(recipe)));
    await expect(generateRecipe({ prompt: "Teal starburst, drum roll", level: 2 }, client)).resolves.toEqual({
      ...recipe,
      intensity: 2,
    });
  });

  it("reports a recipe that breaks the schema as invalid", async () => {
    const bad = JSON.stringify({ ...recipe, effects: [{ ...recipe.effects[0], kind: "lasers" }] });
    expect(await kindOf(generateRecipe({ prompt: "lasers", level: 1 }, fakeClient(reply(bad)).client))).toBe("invalid");
  });

  it("reports a refusal as refused", async () => {
    expect(await kindOf(generateRecipe({ prompt: "x", level: 1 }, fakeClient(reply("", "refusal")).client))).toBe("refused");
  });
});
