/**
 * Gatekeepers for pages and server actions. Pages call `require*` (which
 * redirect); server actions call `is*` (which return a boolean) because an
 * action should answer with a message, not navigate away mid-tap.
 */
import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { getDb, type Db } from "@/db/client";
import { hasPasscode } from "./passcode";
import { DEVICE_COOKIE, PARENT_COOKIE, readParentSession } from "./session";
import { verifyDevice } from "./device";

/**
 * The database, for code running inside a request. `connection()` tells Next
 * the page depends on live data, so it never tries to prerender it at build
 * time (when there may be no database to talk to).
 */
export async function requestDb(): Promise<Db> {
  await connection();
  return getDb();
}

export async function isSetUp(): Promise<boolean> {
  return hasPasscode(await requestDb());
}

export async function isParent(): Promise<boolean> {
  const token = (await cookies()).get(PARENT_COOKIE)?.value;
  return readParentSession(token);
}

export async function isPairedDevice(): Promise<boolean> {
  const token = (await cookies()).get(DEVICE_COOKIE)?.value;
  return verifyDevice(await requestDb(), token);
}

async function requireSetUp(): Promise<void> {
  if (!(await isSetUp())) redirect("/setup");
}

export async function requireParent(): Promise<void> {
  await requireSetUp();
  if (!(await isParent())) redirect("/parent/login");
}

export async function requireDevice(): Promise<void> {
  await requireSetUp();
  if (!(await isPairedDevice())) redirect("/pair");
}

/**
 * The database for a grown-up page, after checking the grown-up is signed in.
 * Pages use this rather than trusting their layout: layouts don't re-run on
 * client navigation, so an expired session could otherwise keep reading.
 */
export async function parentDb(): Promise<Db> {
  await requireParent();
  return requestDb();
}

/** The database for a child page, after checking this iPad is still paired. */
export async function deviceDb(): Promise<Db> {
  await requireDevice();
  return requestDb();
}
