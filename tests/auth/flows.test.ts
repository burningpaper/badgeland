import { beforeEach, describe, expect, it } from "vitest";
import { createTestDb } from "../helpers/test-db";
import { completeSetup, loginWithPasscode, lockMessage, pairWithPasscode } from "@/auth/flows";
import { readParentSession } from "@/auth/session";
import { verifyDevice } from "@/auth/device";
import { ensureSettings } from "@/db/client";
import { setPasscode } from "@/auth/passcode";
import { animations, levelCelebrations } from "@/db/schema";

const t0 = new Date("2026-12-17T10:00:00Z");

beforeEach(() => {
  process.env.SESSION_SECRET = "test-secret-that-is-at-least-thirty-two-bytes-long!!";
});

describe("completeSetup", () => {
  it("stores the passcode, name and timezone and signs the parent in", async () => {
    const db = await createTestDb();
    const result = await completeSetup(db, {
      code: "24680",
      confirm: "24680",
      childName: "  Sam ",
      timezone: "Europe/London",
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(await readParentSession(result.parentToken)).toBe(true);
    expect(await verifyDevice(db, result.deviceToken)).toBe(true);
    const settings = await ensureSettings(db);
    expect(settings).toMatchObject({ childName: "Sam", timezone: "Europe/London" });
    expect(settings.passcodeHash).toBeTruthy();
  });

  it("installs the built-in celebrations so a fresh install can celebrate", async () => {
    const db = await createTestDb();
    await completeSetup(db, { code: "24680", confirm: "24680", childName: "Sam", timezone: "UTC" });
    expect(await db.select().from(animations)).toHaveLength(7);
    expect(await db.select().from(levelCelebrations)).toHaveLength(2);
  });

  it("refuses when the two codes don't match", async () => {
    const db = await createTestDb();
    expect(
      await completeSetup(db, { code: "24680", confirm: "24681", childName: "Sam", timezone: "UTC" }),
    ).toEqual({ ok: false, message: "Those two codes don't match. Try again." });
  });

  it("refuses a missing name, a bad code and an unknown timezone", async () => {
    const db = await createTestDb();
    const base = { code: "24680", confirm: "24680", childName: "Sam", timezone: "UTC" };
    expect((await completeSetup(db, { ...base, childName: " " })).ok).toBe(false);
    expect((await completeSetup(db, { ...base, code: "123", confirm: "123" })).ok).toBe(false);
    expect((await completeSetup(db, { ...base, timezone: "Mars/Olympus" })).ok).toBe(false);
  });

  it("can't be used to overwrite an existing passcode", async () => {
    const db = await createTestDb();
    await setPasscode(db, "11111");
    expect(
      await completeSetup(db, { code: "24680", confirm: "24680", childName: "Sam", timezone: "UTC" }),
    ).toEqual({ ok: false, message: "Badgeworld is already set up." });
  });
});

describe("loginWithPasscode", () => {
  it("returns a parent token for the right code", async () => {
    const db = await createTestDb();
    await setPasscode(db, "24680");
    const result = await loginWithPasscode(db, "24680", t0);
    expect(result.ok).toBe(true);
  });

  it("explains a wrong code and a lockout in plain words", async () => {
    const db = await createTestDb();
    await setPasscode(db, "24680");
    expect(await loginWithPasscode(db, "11111", t0)).toEqual({ ok: false, message: "That's not it. Try again." });
    for (let i = 0; i < 4; i++) await loginWithPasscode(db, "11111", t0);
    expect(await loginWithPasscode(db, "24680", t0)).toEqual({
      ok: false,
      message: "Too many tries. Wait 1 minute and try again.",
    });
  });
});

describe("pairWithPasscode", () => {
  it("pairs the device when the passcode is right", async () => {
    const db = await createTestDb();
    await setPasscode(db, "24680");
    const result = await pairWithPasscode(db, "24680", "Kitchen iPad", t0);
    expect(result.ok).toBe(true);
    if (result.ok) expect(await verifyDevice(db, result.deviceToken)).toBe(true);
  });

  it("does not pair with a wrong passcode", async () => {
    const db = await createTestDb();
    await setPasscode(db, "24680");
    expect((await pairWithPasscode(db, "11111", "Kitchen iPad", t0)).ok).toBe(false);
  });
});

describe("lockMessage", () => {
  it("rounds the wait up to whole minutes", () => {
    expect(lockMessage(new Date(t0.getTime() + 61_000), t0)).toBe("Too many tries. Wait 2 minutes and try again.");
    expect(lockMessage(new Date(t0.getTime() + 20_000), t0)).toBe("Too many tries. Wait 1 minute and try again.");
  });
});
