import { describe, expect, it } from "vitest";
import { planRollup } from "@/domain/rollup";

const at = (minutes: number) => new Date(Date.UTC(2026, 11, 1, 18, minutes));

describe("planRollup", () => {
  it("returns null below the threshold", () => {
    const unconsumed = [1, 2, 3, 4].map((m) => ({ id: `a${m}`, awardedAt: at(m) }));
    expect(planRollup(unconsumed, 5)).toBeNull();
  });

  it("returns null when the category has no roll-up threshold", () => {
    const unconsumed = [1, 2, 3, 4, 5, 6].map((m) => ({ id: `a${m}`, awardedAt: at(m) }));
    expect(planRollup(unconsumed, null)).toBeNull();
  });

  it("consumes exactly the threshold when it is reached", () => {
    const unconsumed = [1, 2, 3, 4, 5].map((m) => ({ id: `a${m}`, awardedAt: at(m) }));
    expect(planRollup(unconsumed, 5)).toEqual(["a1", "a2", "a3", "a4", "a5"]);
  });

  it("picks the oldest awards regardless of input order", () => {
    const unconsumed = [7, 3, 6, 1, 5, 2, 4].map((m) => ({ id: `a${m}`, awardedAt: at(m) }));
    expect(planRollup(unconsumed, 5)).toEqual(["a1", "a2", "a3", "a4", "a5"]);
  });
});
