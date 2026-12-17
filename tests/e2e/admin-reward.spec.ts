import { expect, test } from "@playwright/test";
import { award, lockParentView, moment, pairedChildIpad, resetTo, signInAsParent } from "./helpers";

test("a reward for two Kind words badges unlocks after the second one", async ({ page, browser, viewport }) => {
  await resetTo(page.request, "demo");
  const child = await pairedChildIpad(browser, viewport);
  await signInAsParent(page);

  await page.goto("/parent/admin/rewards");
  await page.getByRole("button", { name: "New reward" }).click();
  await page.getByLabel("Reward name").fill("Hot chocolate");
  await page.getByLabel("How many").fill("2");
  await page.getByLabel("What counts").selectOption({ label: "Kind words badges (Kindness)" });
  await page.getByRole("button", { name: "Save reward" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Reward saved." })).toBeVisible();
  // In portrait the editor takes the whole width; the list is one tap back.
  const back = page.getByRole("button", { name: "← All rewards" });
  if (await back.isVisible()) await back.click();
  await expect(page.getByRole("button", { name: /Hot chocolate/ })).toContainText("2 Kind words badges · once");

  await page.goto("/parent");
  await award(page, "Kind words");
  await page.getByRole("button", { name: "Dismiss" }).click();
  await award(page, "Kind words");
  await lockParentView(page);

  for (let i = 0; i < 2; i++) {
    await expect(moment(child).getByRole("heading", { name: "You earned a badge!" })).toBeVisible();
    await moment(child).getByRole("button", { name: "Collect" }).click();
  }
  await expect(moment(child).getByRole("heading", { name: "Reward unlocked!" })).toBeVisible();
  await expect(moment(child)).toContainText("Hot chocolate");
  await moment(child).getByRole("button", { name: "Hooray!" }).click();
  await expect(moment(child)).toHaveCount(0);
  await child.context().close();
});
