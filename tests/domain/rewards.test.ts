import { describe, expect, it } from "vitest";
import { countMatching, rewardProgress, unlocksOwed } from "@/domain/rewards";
import type { CountableAward } from "@/domain/types";

const DEC_1 = new Date("2026-12-01T09:00:00Z");
const DEC_5 = new Date("2026-12-05T09:00:00Z");
const ALWAYS = new Date(0);
const bedtimeL1 = (badgeId = "teeth", awardedAt = DEC_1): CountableAward => ({ badgeId, categoryId: "bedtime", level: 1, awardedAt });
const bedtimeL2: CountableAward = { badgeId: "bedtime-l2", categoryId: "bedtime", level: 2, awardedAt: DEC_1 };
const morningL1: CountableAward = { badgeId: "dressed", categoryId: "mornings", level: 1, awardedAt: DEC_1 };

describe("countMatching", () => {
  const awards = [bedtimeL1("teeth"), bedtimeL1("teeth"), bedtimeL1("in-bed"), bedtimeL2, morningL1];

  it("counts only the named badge for a badge target", () => {
    expect(countMatching(awards, { type: "badge", badgeId: "teeth" }, ALWAYS)).toBe(2);
  });

  it("counts every level in the category when the level is null", () => {
    expect(countMatching(awards, { type: "category", categoryId: "bedtime", level: null }, ALWAYS)).toBe(4);
  });

  it("counts only the chosen level when a level filter is set", () => {
    expect(countMatching(awards, { type: "category", categoryId: "bedtime", level: 2 }, ALWAYS)).toBe(1);
    expect(countMatching(awards, { type: "category", categoryId: "bedtime", level: 1 }, ALWAYS)).toBe(3);
  });

  it("counts only badges earned from the moment the reward was added", () => {
    const history = [bedtimeL1("teeth", DEC_1), bedtimeL1("teeth", DEC_1), bedtimeL1("teeth", DEC_5)];
    expect(countMatching(history, { type: "badge", badgeId: "teeth" }, DEC_5)).toBe(1);
    expect(countMatching(history, { type: "badge", badgeId: "teeth" }, new Date(DEC_5.getTime() + 1))).toBe(0);
  });

  it("counts automatic level-ups: 50 Level 1s that became 10 Level 2s unlock a 5 × Level 2 reward", () => {
    const fiftyL1 = Array.from({ length: 50 }, () => bedtimeL1());
    const tenL2 = Array.from({ length: 10 }, () => bedtimeL2);
    const count = countMatching([...fiftyL1, ...tenL2], { type: "category", categoryId: "bedtime", level: 2 }, ALWAYS);
    expect(count).toBe(10);
    expect(unlocksOwed(count, 5, false)).toBe(1);
    expect(unlocksOwed(count, 5, true)).toBe(2);
  });
});

describe("unlocksOwed", () => {
  it("repeats for repeatable rewards", () => expect(unlocksOwed(10, 5, true)).toBe(2));
  it("caps one-off rewards at one", () => expect(unlocksOwed(10, 5, false)).toBe(1));
  it("owes nothing below the requirement", () => expect(unlocksOwed(4, 5, true)).toBe(0));
});

describe("rewardProgress", () => {
  it("shows progress toward the next repeat of a repeatable reward", () => {
    expect(rewardProgress(7, 5, true)).toEqual({ current: 2, required: 5, toGo: 3, complete: false });
  });

  it("shows a one-off reward as complete once reached", () => {
    expect(rewardProgress(7, 5, false)).toEqual({ current: 5, required: 5, toGo: 0, complete: true });
  });

  it("shows plain progress before the first unlock", () => {
    expect(rewardProgress(4, 5, true)).toEqual({ current: 4, required: 5, toGo: 1, complete: false });
  });
});
