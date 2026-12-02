import { expect, test } from "@playwright/test";
test("showroom retains its vehicle, camera and resources across rooms", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  await page.goto("/?measure");
  await expect(page).toHaveTitle("Averenne SR1 — Averenne Automotive");
  await expect(
    page.getByRole("heading", { name: "Averenne SR1" }),
  ).toBeVisible();
  const read = () => page.evaluate(() => window.vehicleReading?.());
  await expect.poll(async () => (await read())?.frames ?? 0).toBeGreaterThan(0);
  await page.evaluate(() => document.fonts.ready);
  await expect(page).toHaveScreenshot("foundation.png", {
    animations: "disabled",
    fullPage: true,
  });
  await page.locator("canvas").press("ArrowRight");
  const first = await read();
  for (const room of [
    "Gallery",
    "Blackbox",
    "Architectural",
    "Gallery",
    "Architectural",
  ]) {
    await page.getByRole("button", { name: room, exact: true }).click();
    await expect(
      page.getByRole("button", { name: room, exact: true }),
    ).toHaveAttribute("aria-pressed", "true");
    expect((await read())?.position).toEqual(first?.position);
  }
  await expect.poll(async () => (await read())?.textures).toBe(first?.textures);
  await expect
    .poll(async () => (await read())?.geometries)
    .toBe(first?.geometries);
  await page.getByLabel("Camera perspective").selectOption({ index: 1 });
  await expect.poll(async () => (await read())?.position[2]).toBeLessThan(0);
  await page.getByLabel("Reset camera").click();
  await expect.poll(async () => (await read())?.position[2]).toBeGreaterThan(0);
  await page.getByLabel("Vehicle", { exact: true }).selectOption("1");
  await expect.poll(async () => (await read())?.id).toBe("carrier");
  await page.getByRole("button", { name: "Gallery", exact: true }).click();
  await page.getByRole("button", { name: "Present", exact: false }).click();
  await expect(page.getByRole("navigation")).toBeHidden();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("navigation")).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  expect(errors).toEqual([]);
});
test("first arrival is skippable during load and remembered", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  let resume = () => {};
  const hold = new Promise<void>((r) => {
    resume = r;
  });
  await page.route("**/*.glb", async (route) => {
    await hold;
    await route.continue();
  });
  await page.goto("/");
  await page.getByRole("button", { name: "Skip introduction" }).click();
  resume();
  await expect(page.getByLabel("Reset camera")).toBeEnabled();
  await page.reload();
  await expect(page.getByLabel("Reset camera")).toBeEnabled();
  await expect(
    page.getByRole("button", { name: "Skip introduction" }),
  ).toHaveCount(0);
});

test("hands camera ownership to the visitor after a mid-reveal skip", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/?measure");
  await page.waitForFunction(
    () => window.vehicleReading && window.vehicleReading().frames > 0,
  );
  await page.getByRole("button", { name: "Skip introduction" }).click();
  await page.getByLabel("Camera perspective").selectOption({ index: 1 });
  await page.locator("canvas").press("ArrowUp");
  await expect(page.getByLabel("Camera perspective")).toHaveValue("");
  const camera = () => page.evaluate(() => window.vehicleReading?.().position);
  const stopped = await camera();
  await page.waitForTimeout(800);
  expect(await camera()).toEqual(stopped);
  await page.getByRole("button", { name: "Present", exact: true }).click();
  await expect(page.getByRole("navigation")).toBeHidden();
  expect(await camera()).toEqual(stopped);
});
