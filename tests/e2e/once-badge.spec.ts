import { expect, test } from "@playwright/test";
import { award, resetTo, signInAsParent } from "./helpers";

test("a one-time-only badge leaves the award screen once it has been given", async ({ page }) => {
  await resetTo(page.request, "demo");
  await signInAsParent(page);

  await page.goto("/parent/admin/badges");
  await page.getByRole("button", { name: "New badge" }).click();
  await page.getByLabel("Name").fill("First lost tooth");
  await page.getByRole("radio", { name: /One time only/ }).check();
  await page.getByRole("button", { name: "Save badge" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Badge saved." })).toBeVisible();

  await page.goto("/parent");
  const card = page.getByRole("button", { name: /First lost tooth/ });
  await expect(card).toContainText("One time only");
  await award(page, "First lost tooth");

  await page.reload();
  await expect(page.getByRole("heading", { name: "Award a badge" })).toBeVisible();
  await expect(card).toHaveCount(0);
});
