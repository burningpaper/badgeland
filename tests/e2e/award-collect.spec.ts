import { expect, test } from "@playwright/test";
import { award, lockParentView, moment, pairedChildIpad, resetTo, signInAsParent } from "./helpers";

test("the 5th Bedtime badge levels up, unlocks Movie night, and the reward is delivered", async ({
  page,
  browser,
  viewport,
}) => {
  await resetTo(page.request, "bedtime-history");
  const child = await pairedChildIpad(browser, viewport);

  await signInAsParent(page);
  await award(page, "In bed on time");
  await lockParentView(page);

  // The iPad picks the change up on its own (it polls the state version).
  await expect(moment(child).getByRole("heading", { name: "You earned a badge!" })).toBeVisible();
  await expect(moment(child)).toContainText("In bed on time");
  await moment(child).getByRole("button", { name: "Collect" }).click();

  await expect(moment(child)).toContainText("Bedtime Level 2");
  await expect(moment(child)).toContainText("Bedtime · Level 2 badge");
  await moment(child).getByRole("button", { name: "Collect" }).click();

  await expect(moment(child).getByRole("heading", { name: "Reward unlocked!" })).toBeVisible();
  await expect(moment(child)).toContainText("Movie night pick");
  await moment(child).getByRole("button", { name: "Hooray!" }).click();
  await expect(moment(child)).toHaveCount(0);

  // Let the overlay's closing refresh land, then go the way a child would: the nav.
  await child.waitForLoadState("networkidle");
  await child.getByRole("link", { name: "Rewards" }).click();
  await child.waitForURL("**/rewards");
  await expect(child.getByText("Ready! Ask a grown-up")).toBeVisible();

  await signInAsParent(page);
  await page.goto("/parent/log");
  await page.getByRole("button", { name: "Mark Movie night pick delivered" }).click();
  await expect(page.getByRole("button", { name: "Mark Movie night pick delivered" })).toHaveCount(0);

  await child.reload();
  await expect(child.getByText("You got this today")).toBeVisible();
  await expect(child.getByText("Ready! Ask a grown-up")).toHaveCount(0);
  await child.context().close();
});
