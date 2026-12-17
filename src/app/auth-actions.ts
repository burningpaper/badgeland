"use server";
/**
 * Server actions behind the three keypads (setup, parent sign-in, pairing) and
 * the Lock button. They only move tokens into cookies; the logic and its tests
 * live in src/auth/flows.ts.
 */
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getDb } from "@/db/client";
import { completeSetup, loginWithPasscode, pairWithPasscode } from "@/auth/flows";
import { DEVICE_COOKIE, PARENT_COOKIE, deviceCookieOptions, parentCookieOptions } from "@/auth/session";

export type KeypadState = { message: string | null };
type Failure = { ok: false; message: string };

function text(form: FormData, name: string): string {
  const value = form.get(name);
  return typeof value === "string" ? value : "";
}

/** Run a flow; an unexpected error is logged with context and shown as a calm sentence. */
async function safely<T extends { ok: boolean }>(label: string, work: () => Promise<T>): Promise<T | Failure> {
  try {
    return await work();
  } catch (error) {
    console.error(`[auth] ${label} failed`, error);
    return { ok: false, message: "Something went wrong. Please try again." };
  }
}

export async function setupAction(_prev: KeypadState, form: FormData): Promise<KeypadState> {
  const result = await safely("setup", async () =>
    completeSetup(await getDb(), {
      code: text(form, "code"),
      confirm: text(form, "confirm"),
      childName: text(form, "childName"),
      timezone: text(form, "timezone") || "UTC",
    }),
  );
  if (!result.ok) return { message: result.message };
  const jar = await cookies();
  jar.set(PARENT_COOKIE, result.parentToken, parentCookieOptions);
  jar.set(DEVICE_COOKIE, result.deviceToken, deviceCookieOptions);
  redirect("/parent/admin/categories");
}

export async function loginAction(_prev: KeypadState, form: FormData): Promise<KeypadState> {
  const result = await safely("login", async () => loginWithPasscode(await getDb(), text(form, "code")));
  if (!result.ok) return { message: result.message };
  (await cookies()).set(PARENT_COOKIE, result.parentToken, parentCookieOptions);
  redirect("/parent");
}

export async function pairAction(_prev: KeypadState, form: FormData): Promise<KeypadState> {
  const label = text(form, "label") || "iPad";
  const result = await safely("pair", async () => pairWithPasscode(await getDb(), text(form, "code"), label));
  if (!result.ok) return { message: result.message };
  (await cookies()).set(DEVICE_COOKIE, result.deviceToken, deviceCookieOptions);
  redirect("/");
}

export async function lockAction(): Promise<void> {
  (await cookies()).delete(PARENT_COOKIE);
  redirect("/");
}
