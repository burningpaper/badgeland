import { describe, expect, it } from "vitest";
import { dailyStatus, localDayRange } from "@/domain/daily";

const LONDON = "Europe/London";
const HOUR = 3_600_000;

describe("localDayRange", () => {
  it("puts 23:59 and 00:01 local time on different days", () => {
    // 17 Dec 2026 is GMT (UTC+0) in London.
    const lateNight = new Date("2026-12-17T23:59:00Z");
    const justAfterMidnight = new Date("2026-12-18T00:01:00Z");
    const a = localDayRange(lateNight, LONDON);
    const b = localDayRange(justAfterMidnight, LONDON);
    expect(a.start.toISOString()).toBe("2026-12-17T00:00:00.000Z");
    expect(a.end.toISOString()).toBe("2026-12-18T00:00:00.000Z");
    expect(b.start.toISOString()).toBe("2026-12-18T00:00:00.000Z");
  });

  it("uses the household timezone, not UTC", () => {
    // 22:30 UTC on 17 Dec is already 18 Dec in Sydney (UTC+11).
    const range = localDayRange(new Date("2026-12-17T22:30:00Z"), "Australia/Sydney");
    expect(range.start.toISOString()).toBe("2026-12-17T13:00:00.000Z");
    expect(range.end.toISOString()).toBe("2026-12-18T13:00:00.000Z");
  });

  it("makes the fall-back day 25 hours long", () => {
    const range = localDayRange(new Date("2026-10-25T12:00:00Z"), LONDON);
    expect(range.start.toISOString()).toBe("2026-10-24T23:00:00.000Z"); // midnight BST
    expect(range.end.toISOString()).toBe("2026-10-26T00:00:00.000Z"); // midnight GMT
  });

  it("makes the spring-forward day 23 hours long", () => {
    const range = localDayRange(new Date("2027-03-28T12:00:00Z"), LONDON);
    expect(range.end.getTime() - range.start.getTime()).toBe(23 * HOUR);
  });
});

describe("dailyStatus", () => {
  it("shows remaining daily allowance", () => {
    expect(dailyStatus("daily", 1, 0)).toEqual({ label: "Daily · 0 of 1 today", disabled: false });
    expect(dailyStatus("daily", 3, 1)).toEqual({ label: "Daily · 1 of 3 today", disabled: false });
  });

  it("disables a daily badge once its limit is reached", () => {
    expect(dailyStatus("daily", 1, 1)).toEqual({ label: "Daily · earned today", disabled: true });
    expect(dailyStatus("daily", 2, 2)).toEqual({ label: "Daily · earned today", disabled: true });
  });

  it("labels a one-time-only badge, which stays awardable until it is earned", () => {
    expect(dailyStatus("once", null, 0)).toEqual({ label: "One time only", disabled: false });
  });

  it("never limits anytime badges", () => {
    expect(dailyStatus("perennial", null, 9)).toEqual({ label: "Anytime", disabled: false });
  });
});
