import { describe, expect, it } from "vitest";
import { GenerationError } from "@/generation/claude";
import { generationFailure } from "@/generation/responses";

describe("generationFailure", () => {
  it.each([
    ["refused", 422, "Claude couldn't draw that one. Try describing it differently."],
    ["invalid", 502, "That didn't come out right. Try again."],
    ["unavailable", 503, "Claude is busy right now. Try again in a moment."],
    ["not-configured", 503, "Add an Anthropic API key to turn on generation."],
  ] as const)("turns %s into a %i with a calm sentence", (kind, status, message) => {
    expect(generationFailure(new GenerationError(kind, "detail"))).toEqual({ status, message });
  });

  it("treats anything unexpected as unavailable", () => {
    expect(generationFailure(new Error("boom"))).toEqual({
      status: 503,
      message: "Claude is busy right now. Try again in a moment.",
    });
  });
});
