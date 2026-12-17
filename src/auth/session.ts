/**
 * Signed cookies. Both kinds are HS256 JWTs signed with SESSION_SECRET:
 * - the parent session ("bw_parent") lives 15 minutes and is re-signed on every
 *   parent request, so it expires after 15 idle minutes on a shared iPad;
 * - the device token ("bw_device") marks a paired device and lives ~400 days.
 * The `typ` claim stops one kind being replayed as the other.
 */
import { jwtVerify, SignJWT, type JWTPayload } from "jose";

export const PARENT_COOKIE = "bw_parent";
export const DEVICE_COOKIE = "bw_device";
export const PARENT_IDLE_MS = 15 * 60_000;
export const DEVICE_MAX_AGE_S = 400 * 24 * 3600;

type TokenType = "parent" | "device";

function secretKey(): Uint8Array {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error("SESSION_SECRET must be set to at least 32 characters.");
  }
  return new TextEncoder().encode(secret);
}

export async function signToken(typ: TokenType, subject: string, now: Date, ttlMs: number): Promise<string> {
  const issuedAt = Math.floor(now.getTime() / 1000);
  return new SignJWT({ typ })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(subject)
    .setIssuedAt(issuedAt)
    .setExpirationTime(issuedAt + Math.floor(ttlMs / 1000))
    .sign(secretKey());
}

export async function readToken(token: string | undefined, typ: TokenType, now: Date): Promise<JWTPayload | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secretKey(), { algorithms: ["HS256"], currentDate: now });
    return payload.typ === typ ? payload : null;
  } catch {
    return null; // expired, tampered or malformed — all simply "not signed in"
  }
}

export async function signParentSession(now: Date = new Date()): Promise<string> {
  return signToken("parent", "parent", now, PARENT_IDLE_MS);
}

export async function readParentSession(token: string | undefined, now: Date = new Date()): Promise<boolean> {
  return (await readToken(token, "parent", now)) !== null;
}

export const parentCookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
  maxAge: PARENT_IDLE_MS / 1000,
};

export const deviceCookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
  maxAge: DEVICE_MAX_AGE_S,
};
