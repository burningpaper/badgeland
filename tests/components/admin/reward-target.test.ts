import { describe, expect, it } from "vitest";
import { choiceFromTarget, targetFromChoice } from "@/components/admin/reward-target";

const CAT = "11111111-1111-4111-8111-111111111111";
const BADGE = "22222222-2222-4222-8222-222222222222";

describe("reward target choice", () => {
  it("maps 'badges of any level' to a category target with no level", () => {
    expect(targetFromChoice("any", CAT)).toEqual({ type: "category", categoryId: CAT, level: null });
  });

  it("maps a level choice to that level", () => {
    expect(targetFromChoice("level-2", CAT)).toEqual({ type: "category", categoryId: CAT, level: 2 });
  });

  it("maps a specific badge and ignores the category", () => {
    expect(targetFromChoice(`badge:${BADGE}`, CAT)).toEqual({ type: "badge", badgeId: BADGE });
  });

  it("round-trips every kind of target", () => {
    for (const target of [
      { type: "category", categoryId: CAT, level: null },
      { type: "category", categoryId: CAT, level: 3 },
      { type: "badge", badgeId: BADGE },
    ] as const) {
      const { choice, categoryId } = choiceFromTarget(target);
      expect(targetFromChoice(choice, categoryId ?? CAT)).toEqual(target);
    }
  });
});
