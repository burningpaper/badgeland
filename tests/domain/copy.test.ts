import { describe, expect, it } from "vitest";
import { NEW_REWARD_COUNTING, awardForecast, badgeCount, levelForecast, ordinal, rewardCounting } from "@/domain/copy";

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

describe("badgeCount", () => {
  it("names a specific badge", () => {
    expect(badgeCount(3, { badgeName: "Teeth first time" })).toBe("3 Teeth first time badges");
    expect(badgeCount(1, { badgeName: "Teeth first time" })).toBe("1 Teeth first time badge");
  });
  it("names a category, with its level when the reward has one", () => {
    expect(badgeCount(5, { categoryName: "Bedtime", level: null })).toBe("5 Bedtime badges");
    expect(badgeCount(2, { categoryName: "Bedtime", level: 2 })).toBe("2 Level 2 Bedtime badges");
  });
  it("can say 'n of m' for progress", () => {
    expect(badgeCount(5, { categoryName: "Bedtime", level: null }, 4)).toBe("4 of 5 Bedtime badges");
  });
});

describe("levelForecast", () => {
  it("matches the design sentence at two badges a day", () => {
    expect(levelForecast("Bedtime", 2, 5, 4)).toBe(
      "At about 2 Bedtime badges a day, the first Level 2 lands in 3 days and the first Level 3 in about 2 weeks.",
    );
  });

  it("says one badge and one day in the singular", () => {
    expect(levelForecast("Teeth", 1, 1, 7)).toBe(
      "At about 1 Teeth badge a day, the first Level 2 lands in 1 day and the first Level 3 in 7 days.",
    );
  });

  it("talks in weeks when badges come slowly", () => {
    expect(levelForecast("Kindness", 3 / 7, 4, 10)).toBe(
      "At about 3 Kindness badges a week, the first Level 2 lands in about 2 weeks and the first Level 3 in about 3 months.",
    );
  });

  it("waits for some history before forecasting", () => {
    expect(levelForecast("Chores", 0, 5, 4)).toBe(
      "Once Chores badges start coming in, this shows how soon the first Level 2 and Level 3 land.",
    );
  });
});

describe("rewardCounting", () => {
  const now = new Date("2026-12-17T12:00:00Z");
  const LONDON = "Europe/London";

  it("tells the grown-up a new reward starts from nothing", () => {
    expect(NEW_REWARD_COUNTING).toBe("Only badges earned from now on count toward it.");
  });

  it("says when an existing reward started counting", () => {
    expect(rewardCounting(new Date("2026-12-17T08:00:00Z"), now, LONDON)).toBe("Counting badges earned since it was added today.");
    expect(rewardCounting(new Date("2026-12-15T08:00:00Z"), now, LONDON)).toBe("Counting badges earned since Tuesday.");
    expect(rewardCounting(new Date("2026-12-01T08:00:00Z"), now, LONDON)).toBe("Counting badges earned since 1 Dec.");
  });

  it("says a reward from before this rule counts everything", () => {
    expect(rewardCounting(new Date(0), now, LONDON)).toBe("Every badge earned counts toward it.");
  });
});
