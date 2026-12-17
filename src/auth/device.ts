/**
 * Device pairing keeps the child view private: a parent types the passcode once
 * on a device, and that device gets a long-lived signed token. The database
 * stores only a SHA-256 of the token, so a leaked database can't be used to
 * forge a pairing, and "Forget" in admin revokes a device instantly.
 */
import { createHash } from "node:crypto";
import { and, desc, eq, isNull } from "drizzle-orm";
import type { Db } from "@/db/client";
import { pairedDevices } from "@/db/schema";
import { DEVICE_MAX_AGE_S, readToken, signToken } from "./session";

const LAST_SEEN_EVERY_MS = 60 * 60_000;
const sha256 = (value: string) => createHash("sha256").update(value).digest("hex");

export async function pairDevice(
  db: Db,
  label: string,
  now: Date = new Date(),
): Promise<{ deviceId: string; token: string }> {
  const [device] = await db
    .insert(pairedDevices)
    .values({ label: label.trim().slice(0, 40) || "Device", tokenHash: "pending", createdAt: now })
    .returning({ id: pairedDevices.id });
  const token = await signToken("device", device.id, now, DEVICE_MAX_AGE_S * 1000);
  await db.update(pairedDevices).set({ tokenHash: sha256(token) }).where(eq(pairedDevices.id, device.id));
  return { deviceId: device.id, token };
}

export async function verifyDevice(db: Db, token: string | undefined, now: Date = new Date()): Promise<boolean> {
  const payload = await readToken(token, "device", now);
  if (!payload?.sub || !token) return false;
  const [device] = await db
    .select()
    .from(pairedDevices)
    .where(and(eq(pairedDevices.id, payload.sub), isNull(pairedDevices.revokedAt)));
  if (!device || device.tokenHash !== sha256(token)) return false;
  // The iPad polls every few seconds; "last seen" only needs to be roughly right,
  // and writing it each time would stop Neon from ever going to sleep.
  const stale = !device.lastSeenAt || now.getTime() - device.lastSeenAt.getTime() >= LAST_SEEN_EVERY_MS;
  if (stale) await db.update(pairedDevices).set({ lastSeenAt: now }).where(eq(pairedDevices.id, device.id));
  return true;
}

export async function revokeDevice(db: Db, deviceId: string, now: Date = new Date()): Promise<void> {
  await db.update(pairedDevices).set({ revokedAt: now }).where(eq(pairedDevices.id, deviceId));
}

export async function listDevices(db: Db) {
  return db
    .select({
      id: pairedDevices.id,
      label: pairedDevices.label,
      createdAt: pairedDevices.createdAt,
      lastSeenAt: pairedDevices.lastSeenAt,
    })
    .from(pairedDevices)
    .where(isNull(pairedDevices.revokedAt))
    .orderBy(desc(pairedDevices.createdAt));
}
