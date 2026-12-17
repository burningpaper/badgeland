import { expect, test } from "@playwright/test";
import { pairedChildIpad, resetTo, typeCode } from "./helpers";

test("first run: name the child, choose a code, pair the iPad and see Progress", async ({ page, browser, viewport }) => {
  await resetTo(page.request, "empty");
  await page.goto("/");
  await expect(page).toHaveURL(/\/setup$/);

  await page.getByLabel("Child's first name").fill("Robin");
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Choose a grown-up code" })).toBeVisible();
  await typeCode(page, "24680");
  await expect(page.getByRole("heading", { name: "Enter it once more" })).toBeVisible();
  await typeCode(page, "24680");
  await page.waitForURL("**/parent/admin/categories");

  const child = await pairedChildIpad(browser, viewport, "24680");
  await expect(child.getByRole("heading", { name: "Your progress" })).toBeVisible();
  await child.context().close();
});
