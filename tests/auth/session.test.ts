import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { createTestDb } from "../helpers/test-db";
import { PARENT_IDLE_MS, readParentSession, signParentSession } from "@/auth/session";
import { listDevices, pairDevice, revokeDevice, verifyDevice } from "@/auth/device";
import { pairedDevices } from "@/db/schema";

const t0 = new Date("2026-12-17T10:00:00Z");
const plus = (ms: number) => new Date(t0.getTime() + ms);
const SECRET = "test-secret-that-is-at-least-thirty-two-bytes-long!!";

beforeEach(() => {
  process.env.SESSION_SECRET = SECRET;
});
afterEach(() => {
  process.env.SESSION_SECRET = SECRET;
});

describe("parent session", () => {
  it("is valid until 15 idle minutes have passed", async () => {
    const token = await signParentSession(t0);
    expect(PARENT_IDLE_MS).toBe(15 * 60_000);
    expect(await readParentSession(token, plus(14 * 60_000))).toBe(true);
    expect(await readParentSession(token, plus(15 * 60_000 + 1000))).toBe(false);
  });

  it("rejects a tampered token", async () => {
    const token = await signParentSession(t0);
    const tampered = token.slice(0, -3) + (token.endsWith("a") ? "bbb" : "aaa");
    expect(await readParentSession(tampered, t0)).toBe(false);
  });

  it("rejects a missing token", async () => {
    expect(await readParentSession(undefined, t0)).toBe(false);
  });

  it("refuses to sign without a SESSION_SECRET", async () => {
    delete process.env.SESSION_SECRET;
    await expect(signParentSession(t0)).rejects.toThrow(/SESSION_SECRET/);
  });

  it("refuses to sign with a short SESSION_SECRET", async () => {
    process.env.SESSION_SECRET = "short";
    await expect(signParentSession(t0)).rejects.toThrow(/SESSION_SECRET/);
  });
});

describe("device pairing", () => {
  it("verifies a paired device and records when it was seen", async () => {
    const db = await createTestDb();
    const { deviceId, token } = await pairDevice(db, "Family iPad");
    expect(await verifyDevice(db, token, t0)).toBe(true);
    const [row] = await db.select().from(pairedDevices).where(eq(pairedDevices.id, deviceId));
    expect(row.lastSeenAt).toEqual(t0);
    expect(row.tokenHash).not.toContain(token);
  });

  it("only rewrites 'last seen' once an hour, so polling doesn't keep the database busy", async () => {
    const db = await createTestDb();
    const { deviceId, token } = await pairDevice(db, "Family iPad", t0);
    const seen = async () => (await db.select().from(pairedDevices).where(eq(pairedDevices.id, deviceId)))[0].lastSeenAt;
    await verifyDevice(db, token, t0);
    await verifyDevice(db, token, new Date(t0.getTime() + 59 * 60_000));
    expect(await seen()).toEqual(t0);
    const later = new Date(t0.getTime() + 61 * 60_000);
    await verifyDevice(db, token, later);
    expect(await seen()).toEqual(later);
  });

  it("stops working once the device is forgotten", async () => {
    const db = await createTestDb();
    const { deviceId, token } = await pairDevice(db, "Family iPad");
    await revokeDevice(db, deviceId);
    expect(await verifyDevice(db, token)).toBe(false);
    expect(await listDevices(db)).toEqual([]);
  });

  it("rejects a parent session token presented as a device token", async () => {
    const db = await createTestDb();
    const parentToken = await signParentSession(t0);
    expect(await verifyDevice(db, parentToken)).toBe(false);
  });

  it("rejects missing and garbage tokens", async () => {
    const db = await createTestDb();
    expect(await verifyDevice(db, undefined)).toBe(false);
    expect(await verifyDevice(db, "not-a-token")).toBe(false);
  });

  it("lists paired devices newest first", async () => {
    const db = await createTestDb();
    await pairDevice(db, "Kitchen iPad", t0);
    await pairDevice(db, "Dad's phone", plus(1000));
    expect((await listDevices(db)).map((d) => d.label)).toEqual(["Dad's phone", "Kitchen iPad"]);
  });
});
