import { expect, test } from "@playwright/test";
import { resetTo, typeCode } from "./helpers";

test("five wrong codes lock the keypad with a wait message", async ({ page }) => {
  await resetTo(page.request, "demo");
  await page.goto("/parent/login");
  for (let i = 0; i < 4; i++) {
    await typeCode(page, "00000");
    await expect(page.getByText("That's not it. Try again.")).toBeVisible();
  }
  await typeCode(page, "00000");
  await expect(page.getByText(/Too many tries\. Wait \d+ minutes? and try again\./)).toBeVisible();

  // Even the right code is refused while locked.
  await typeCode(page, "13579");
  await expect(page.getByText(/Too many tries/)).toBeVisible();
  await expect(page).toHaveURL(/\/parent\/login$/);
});
