import { expect, test } from "@playwright/test";

test("loads the foundation from the production bundle", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  page.on("requestfailed", (request) => errors.push(request.url()));
  page.on("response", (response) => {
    if (!response.ok() && response.status() >= 400) errors.push(response.url());
  });
  await page.goto("/");
  await expect(page).toHaveTitle("Averenne SR1 — Averenne Automotive");
  await expect(
    page.getByRole("heading", { name: "Averenne SR1", level: 1 }),
  ).toBeVisible();
  await expect(page.getByText("Performance, refined.")).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  await page.evaluate(() => document.fonts.ready.then(() => true));
  await expect(page).toHaveScreenshot("foundation.png", {
    animations: "disabled",
    fullPage: true,
  });
  expect(errors).toEqual([]);
});
