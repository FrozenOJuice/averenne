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
  await page
    .getByLabel("Vehicle", { exact: true })
    .selectOption({ label: "Carrier fixture" });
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

test("fits the full perspective name and touch controls at the narrowest layout", async ({
  page,
}, testInfo) => {
  await page.setViewportSize(
    testInfo.project.name === "mobile"
      ? { width: 320, height: 680 }
      : { width: 1280, height: 800 },
  );
  await page.goto("/");
  const perspective = page.getByLabel("Camera perspective");
  await expect(perspective).toBeEnabled();
  for (const option of await perspective.locator("option").all()) {
    const value = await option.getAttribute("value");
    if (!value) throw new Error("Preset missing its contract ID");
    await perspective.selectOption(value);
    const label = page.locator(".perspective-select span");
    await expect(label).toHaveText((await option.textContent()) ?? "");
    expect(await label.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(
      true,
    );
  }
  for (const mode of await page.locator(".mode-link").all()) {
    expect(
      await mode.evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
    ).toBe(true);
  }
  for (const button of await page
    .locator(".environments button,.camera-field button")
    .all()) {
    const size = await button.boundingBox();
    expect(size?.height).toBeGreaterThanOrEqual(44);
    expect(size?.width).toBeGreaterThanOrEqual(44);
  }
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});

test("retries a failed pavilion image on the selected vehicle tier", async ({
  page,
}) => {
  let missing = true;
  await page.route("**/cape-hill*.webp", (route) =>
    missing ? route.fulfill({ status: 503 }) : route.continue(),
  );
  await page.goto("/?measure");
  await expect(page.getByText("3D view unavailable")).toBeVisible();
  missing = false;
  await page.getByRole("button", { name: "Retry showroom" }).press("Enter");
  await page.waitForFunction(
    () =>
      window.vehicleReading?.().id === "sr1" &&
      window.vehicleReading().frames > 0,
  );
  await expect(page.getByLabel("Camera perspective")).toBeEnabled();
  await expect(page.locator("canvas")).toBeFocused();
});

test("offers a keyboard recovery when the studio module cannot load", async ({
  page,
}) => {
  await page.route("**/assets/Showroom-*.js", (route) => route.abort());
  await page.goto("/");
  const reload = page.getByRole("button", { name: "Reload studio" });
  await expect(reload).toBeVisible();
  await page.unroute("**/assets/Showroom-*.js");
  await reload.press("Enter");
  await expect(
    page.getByRole("button", { name: "Present", exact: true }),
  ).toBeEnabled();
});
