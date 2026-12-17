/** Shared steps for the journeys: reset the world, type codes, sign in, pair, award. */
import { expect, type APIRequestContext, type Browser, type Page } from "@playwright/test";

export const PASSCODE = "13579";

export async function resetTo(request: APIRequestContext, scenario: "empty" | "demo" | "bedtime-history") {
  const response = await request.post("/api/test/reset", { data: { scenario } });
  expect(response.ok(), `reset to ${scenario}`).toBe(true);
}

export async function typeCode(page: Page, code: string) {
  for (const digit of code) await page.getByRole("button", { name: `Digit ${digit}`, exact: true }).click();
}

export async function signInAsParent(page: Page) {
  await page.goto("/parent/login");
  await typeCode(page, PASSCODE);
  await page.waitForURL("**/parent");
}

/** A second browser context standing in for the child's iPad, paired with the passcode. */
export async function pairedChildIpad(
  browser: Browser,
  viewport: { width: number; height: number } | null,
  code: string = PASSCODE,
) {
  const context = await browser.newContext({ viewport: viewport ?? undefined, hasTouch: true });
  const child = await context.newPage();
  await child.goto("/pair");
  await typeCode(child, code);
  await child.waitForURL((url) => url.pathname === "/");
  return child;
}

export async function award(page: Page, badgeName: string) {
  await page.getByRole("button", { name: new RegExp(badgeName) }).first().click();
  await page.getByRole("button", { name: "Award badge", exact: true }).click();
  await expect(page.getByRole("status").filter({ hasText: "awarded" })).toBeVisible();
}

export async function lockParentView(page: Page) {
  await page.getByRole("button", { name: /^Lock/ }).click();
  await page.waitForURL((url) => !url.pathname.startsWith("/parent"));
}

/** The child's collect overlay, one moment at a time. */
export function moment(child: Page) {
  return child.getByRole("dialog");
}
