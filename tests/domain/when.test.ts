import { describe, expect, it } from "vitest";
import { childWhen, dayLabel, whenLabel } from "@/domain/when";

// Thursday 17 Dec 2026, 20:00 in London (UTC+0 in winter).
const now = new Date(Date.UTC(2026, 11, 17, 20, 0));
const at = (d: number, h: number, m = 0) => new Date(Date.UTC(2026, 11, d, h, m));

describe("whenLabel", () => {
  it("says Today and Yesterday with a 24-hour time", () => {
    expect(whenLabel(at(17, 19, 5), now, "Europe/London")).toBe("Today, 19:05");
    expect(whenLabel(at(16, 7, 40), now, "Europe/London")).toBe("Yesterday, 07:40");
  });
  it("gives a short date further back", () => {
    expect(whenLabel(at(15, 19, 5), now, "Europe/London")).toBe("Tue 15 Dec, 19:05");
  });
  it("uses the household's timezone, not the server's", () => {
    // At noon UTC on the 17th, 23:30 UTC the night before was "yesterday" in
    // London but already the morning of the 17th in Sydney.
    const noon = at(17, 12);
    expect(whenLabel(at(16, 23, 30), noon, "Europe/London")).toBe("Yesterday, 23:30");
    expect(whenLabel(at(16, 23, 30), noon, "Australia/Sydney")).toBe("Today, 10:30");
  });
});

describe("dayLabel", () => {
  it("is relative this week and a date beyond it", () => {
    expect(dayLabel(at(17, 9), now, "Europe/London")).toBe("today");
    expect(dayLabel(at(16, 9), now, "Europe/London")).toBe("yesterday");
    expect(dayLabel(at(15, 9), now, "Europe/London")).toBe("Tuesday");
    expect(dayLabel(at(9, 9), now, "Europe/London")).toBe("9 Dec");
  });
});

describe("childWhen", () => {
  it("uses words a child knows", () => {
    expect(childWhen(at(17, 8), now, "Europe/London")).toBe("Today");
    expect(childWhen(at(16, 19, 30), now, "Europe/London")).toBe("Last night");
    expect(childWhen(at(16, 9), now, "Europe/London")).toBe("Yesterday");
    expect(childWhen(at(15, 9), now, "Europe/London")).toBe("Tuesday");
    expect(childWhen(at(9, 9), now, "Europe/London")).toBe("9 Dec");
  });
});
