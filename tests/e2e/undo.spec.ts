import { expect, test } from "@playwright/test";
import { award, moment, pairedChildIpad, resetTo, signInAsParent } from "./helpers";

test("an undone award never reaches the child; a collected one can't be undone", async ({ page, browser, viewport }) => {
  await resetTo(page.request, "demo");
  const child = await pairedChildIpad(browser, viewport);
  await expect(child.getByText("Your first badge is waiting to be earned!")).toBeVisible();
  await signInAsParent(page);

  await award(page, "Kind words");
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(page.getByRole("status").filter({ hasText: "Undone. Nothing was awarded." })).toBeVisible();
  await child.reload();
  await expect(child.getByRole("heading", { name: "Your progress" })).toBeVisible();
  await expect(moment(child)).toHaveCount(0);

  await award(page, "Kind words");
  await expect(moment(child).getByRole("heading", { name: "You earned a badge!" })).toBeVisible();
  await moment(child).getByRole("button", { name: "Collect" }).click();
  await expect(moment(child)).toHaveCount(0);

  await page.goto("/parent/log");
  const row = page.getByRole("listitem").filter({ hasText: "Kind words" });
  await expect(row).toContainText("Collected");
  await expect(page.getByRole("button", { name: "Undo Kind words" })).toHaveCount(0);
  await child.context().close();
});
