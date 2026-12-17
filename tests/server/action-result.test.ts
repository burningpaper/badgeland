import { afterEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { failureFrom } from "@/server/action-result";
import { DailyLimitReachedError, UndoNotAllowedError } from "@/server/errors";

afterEach(() => vi.restoreAllMocks());

describe("failureFrom", () => {
  it("passes a domain error's friendly message straight through", () => {
    expect(failureFrom("award", new DailyLimitReachedError("Teeth"))).toEqual({
      ok: false,
      message: "Teeth has already been earned today.",
    });
    expect(failureFrom("undo", new UndoNotAllowedError("collected")).message).toBe(
      "That badge has already been collected, so it stays.",
    );
  });

  it("turns bad input into a calm sentence without logging it as a crash", () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const parsed = z.uuid().safeParse("nope");
    expect(failureFrom("award", parsed.error)).toEqual({ ok: false, message: "That didn't look right. Please try again." });
    expect(log).not.toHaveBeenCalled();
  });

  it("logs anything unexpected with its context and hides the details", () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const boom = new Error("connection reset");
    expect(failureFrom("award", boom)).toEqual({ ok: false, message: "Something went wrong. Please try again." });
    expect(log).toHaveBeenCalledWith("[action] award failed", boom);
  });
});
