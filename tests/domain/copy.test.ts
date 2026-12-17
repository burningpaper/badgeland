import { describe, expect, it } from "vitest";
import { awardForecast, ordinal } from "@/domain/copy";

describe("awardForecast", () => {
  it("names the reward a badge will unlock", () => {
    expect(awardForecast("Sam", "Bedtime", 5, ["Movie night pick"])).toBe(
      "This will be Sam's 5th Bedtime badge. It unlocks Movie night pick.",
    );
  });

  it("omits the unlock sentence when nothing unlocks", () => {
    expect(awardForecast("Sam", "Mornings", 2, [])).toBe("This will be Sam's 2nd Mornings badge.");
  });

  it("joins several rewards naturally", () => {
    expect(awardForecast("Sam", "Bedtime", 10, ["Movie night pick", "Park trip"])).toBe(
      "This will be Sam's 10th Bedtime badge. It unlocks Movie night pick and Park trip.",
    );
  });
});

describe("ordinal", () => {
  it.each([
    [1, "1st"],
    [2, "2nd"],
    [3, "3rd"],
    [4, "4th"],
    [11, "11th"],
    [12, "12th"],
    [13, "13th"],
    [21, "21st"],
    [22, "22nd"],
    [101, "101st"],
    [111, "111th"],
  ])("%i → %s", (n, expected) => expect(ordinal(n)).toBe(expected));
});
