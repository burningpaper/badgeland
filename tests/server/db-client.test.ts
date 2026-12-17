import { afterEach, describe, expect, it, vi } from "vitest";
import { createNeonPool } from "@/db/client";

afterEach(() => vi.restoreAllMocks());

describe("createNeonPool", () => {
  it("logs an idle connection dying instead of crashing the server", async () => {
    const logged = vi.spyOn(console, "error").mockImplementation(() => {});
    const pool = createNeonPool("postgres://user:secret@example.invalid/badgeworld");
    // An EventEmitter with no "error" listener throws when one is emitted.
    expect(() => pool.emit("error", new Error("terminating connection due to administrator command"))).not.toThrow();
    expect(logged).toHaveBeenCalledWith("[db] idle connection failed", expect.any(Error));
    await pool.end();
  });
});
