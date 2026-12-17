import { expect, test } from "@playwright/test";
import { award, lockParentView, moment, resetTo, signInAsParent, typeCode } from "./helpers";

test("with reduced motion the collect moment is still, and still works", async ({ page, browser, viewport }) => {
  await resetTo(page.request, "demo");
  const context = await browser.newContext({ viewport: viewport ?? undefined, hasTouch: true, reducedMotion: "reduce" });
  const child = await context.newPage();
  await child.goto("/pair");
  await typeCode(child, "13579");
  await child.waitForURL((url) => url.pathname === "/");

  await signInAsParent(page);
  await award(page, "Kind words");
  await lockParentView(page);

  await expect(moment(child).getByRole("heading", { name: "You earned a badge!" })).toBeVisible();
  await expect(moment(child).locator("canvas")).toHaveCount(0);
  await expect(moment(child).locator("[class*='fx-']")).toHaveCount(0);
  await moment(child).getByRole("button", { name: "Collect" }).click();
  await expect(moment(child)).toHaveCount(0);
  await context.close();
});
