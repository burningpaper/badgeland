/**
 * Gatekeepers for pages and server actions. Pages call `require*` (which
 * redirect); server actions call `is*` (which return a boolean) because an
 * action should answer with a message, not navigate away mid-tap.
 */
import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getDb } from "@/db/client";
import { hasPasscode } from "./passcode";
import { DEVICE_COOKIE, PARENT_COOKIE, readParentSession } from "./session";
import { verifyDevice } from "./device";

export async function isParent(): Promise<boolean> {
  const token = (await cookies()).get(PARENT_COOKIE)?.value;
  return readParentSession(token);
}

export async function isPairedDevice(): Promise<boolean> {
  const token = (await cookies()).get(DEVICE_COOKIE)?.value;
  return verifyDevice(await getDb(), token);
}

async function requireSetUp(): Promise<void> {
  if (!(await hasPasscode(await getDb()))) redirect("/setup");
}

export async function requireParent(): Promise<void> {
  await requireSetUp();
  if (!(await isParent())) redirect("/parent/login");
}

export async function requireDevice(): Promise<void> {
  await requireSetUp();
  if (!(await isPairedDevice())) redirect("/pair");
}
