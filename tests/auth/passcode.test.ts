import { describe, expect, it } from "vitest";
import { createTestDb } from "../helpers/test-db";
import {
  attemptPasscode,
  hashPasscode,
  isValidPasscode,
  lockoutMs,
  setPasscode,
  verifyPasscode,
} from "@/auth/passcode";
import { ensureSettings } from "@/db/client";
import { ValidationError } from "@/server/errors";

const t0 = new Date("2026-12-17T10:00:00Z");
const plus = (ms: number) => new Date(t0.getTime() + ms);

describe("isValidPasscode", () => {
  it("accepts exactly five digits", () => expect(isValidPasscode("04821")).toBe(true));
  it.each(["1234", "123456", "12a45", " 12345", "12345 ", ""])("rejects %j", (code) =>
    expect(isValidPasscode(code)).toBe(false),
  );
});

describe("hashing", () => {
  it("verifies the right code and rejects a wrong one", async () => {
    const stored = await hashPasscode("13579");
    expect(stored.startsWith("scrypt$")).toBe(true);
    expect(stored).not.toContain("13579");
    expect(await verifyPasscode("13579", stored)).toBe(true);
    expect(await verifyPasscode("13578", stored)).toBe(false);
  });

  it("salts every hash", async () => {
    expect(await hashPasscode("13579")).not.toBe(await hashPasscode("13579"));
  });

  it("treats a malformed stored hash as a mismatch", async () => {
    expect(await verifyPasscode("13579", "nonsense")).toBe(false);
  });
});

describe("lockoutMs", () => {
  it("allows four mistakes, then a minute, doubling, capped at an hour", () => {
    expect(lockoutMs(4)).toBe(0);
    expect(lockoutMs(5)).toBe(60_000);
    expect(lockoutMs(6)).toBe(120_000);
    expect(lockoutMs(7)).toBe(240_000);
    expect(lockoutMs(20)).toBe(3_600_000);
  });
});

describe("attemptPasscode", () => {
  it("reports when no passcode has been set yet", async () => {
    const db = await createTestDb();
    expect(await attemptPasscode(db, "12345", t0)).toEqual({ ok: false, reason: "not-set", lockedUntil: null });
  });

  it("accepts the right code", async () => {
    const db = await createTestDb();
    await setPasscode(db, "24680");
    expect(await attemptPasscode(db, "24680", t0)).toEqual({ ok: true });
  });

  it("locks after five wrong tries, even against the right code, until the wait is over", async () => {
    const db = await createTestDb();
    await setPasscode(db, "24680");
    for (let i = 0; i < 4; i++) {
      expect(await attemptPasscode(db, "11111", plus(i))).toEqual({ ok: false, reason: "wrong", lockedUntil: null });
    }
    const fifth = await attemptPasscode(db, "11111", plus(10));
    expect(fifth).toEqual({ ok: false, reason: "wrong", lockedUntil: plus(10 + 60_000) });

    expect(await attemptPasscode(db, "24680", plus(30_000))).toMatchObject({ ok: false, reason: "locked" });
    expect(await attemptPasscode(db, "24680", plus(70_000))).toEqual({ ok: true });
  });

  it("resets the mistake count after a success", async () => {
    const db = await createTestDb();
    await setPasscode(db, "24680");
    for (let i = 0; i < 3; i++) await attemptPasscode(db, "11111", plus(i));
    await attemptPasscode(db, "24680", plus(5));
    expect((await ensureSettings(db)).failedAttempts).toBe(0);
  });

  it("rejects badly formed codes without counting them as guesses of a real code", async () => {
    const db = await createTestDb();
    await setPasscode(db, "24680");
    expect(await attemptPasscode(db, "abc", t0)).toEqual({ ok: false, reason: "wrong", lockedUntil: null });
  });
});

describe("setPasscode", () => {
  it("refuses an invalid code", async () => {
    const db = await createTestDb();
    await expect(setPasscode(db, "123")).rejects.toBeInstanceOf(ValidationError);
  });

  it("clears any lockout when the passcode changes", async () => {
    const db = await createTestDb();
    await setPasscode(db, "24680");
    for (let i = 0; i < 5; i++) await attemptPasscode(db, "11111", plus(i));
    await setPasscode(db, "97531");
    const settings = await ensureSettings(db);
    expect(settings.failedAttempts).toBe(0);
    expect(settings.lockedUntil).toBeNull();
  });
});
