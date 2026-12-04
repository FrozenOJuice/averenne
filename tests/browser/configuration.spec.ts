import { test, expect, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import catalog from "../../src/vehicles/catalog.json" with { type: "json" };
import { parseVehicle } from "../../src/vehicles/contract";

const sr1 = parseVehicle(
  JSON.parse(readFileSync(`public${catalog[0]?.definition}`, "utf8")),
);
const read = (p: Page) => p.evaluate(() => window.vehicleReading?.());
const click = (p: Page, name: string) =>
  p.getByRole("button", { name, exact: true }).click();
async function open(p: Page) {
  await p.goto("/?classic&measure");
  await click(p, "Configure");
  await expect.poll(async () => (await read(p))?.id).toBe(sr1.id);
}
async function views(p: Page, open: boolean) {
  const b = p.getByRole("button", {
    name: open ? "Views" : "Close views",
    exact: true,
  });
  if (await b.isVisible()) await b.click();
}
test("every advertised swatch, finish, component and package updates its renderer binding", async ({
  page,
}) => {
  test.setTimeout(120000);
  await open(page);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  for (const c of sr1.studio?.categories ?? []) {
    await page.getByRole("radio", { name: c.label, exact: true }).check();
    for (const id of c.materials) {
      const slot = sr1.materials.find((s) => s.id === id);
      if (!slot) throw Error(id);
      const controls = page.getByRole("region", {
        name: slot.label,
        exact: true,
      });
      for (const item of slot.palette ?? []) {
        await controls
          .getByRole("button", { name: item.label, exact: true })
          .click();
        await expect
          .poll(async () => (await read(page))?.colors[id])
          .toBe(item.color.slice(1).toLowerCase());
      }
      for (const item of slot.presets ?? []) {
        await controls
          .getByRole("button", { name: item.label, exact: true })
          .click();
        const expected = { ...item.values };
        if (expected.color)
          expected.color = expected.color.slice(1).toLowerCase();
        await expect
          .poll(async () => (await read(page))?.finishes[id])
          .toMatchObject(expected);
      }
    }
    for (const id of c.variants) {
      const group = sr1.variants.find((g) => g.id === id);
      if (!group) throw Error(id);
      for (const choice of group.options) {
        const b = page.getByRole("button", { name: choice.label, exact: true });
        await b.click();
        await expect(b.locator("img")).toHaveJSProperty("naturalWidth", 280);
        const expected = Object.fromEntries(
          group.options.flatMap((o) =>
            o.components.map((node) => [node, o.id === choice.id]),
          ),
        );
        await expect
          .poll(async () => (await read(page))?.visible)
          .toMatchObject(expected);
      }
    }
    for (const pack of c.packages ?? []) {
      await click(page, pack.label);
      for (const [id, choice] of Object.entries(pack.variants)) {
        const opt = sr1.variants
          .find((g) => g.id === id)
          ?.options.find((o) => o.id === choice);
        if (!opt) throw Error(choice);
        await expect(
          page.getByRole("button", { name: opt.label, exact: true }),
        ).toHaveAttribute("aria-pressed", "true");
      }
    }
  }
  expect(errors).toEqual([]);
});
test("groups slider drags and retains each build through rooms, modes and replacement", async ({
  page,
}) => {
  await open(page);
  const original = await page.locator("canvas").elementHandle();
  await click(page, "Custom paint colour");
  const paint = page.getByRole("dialog", { name: "Paint colour" });
  await paint.getByRole("textbox", { name: "Hex" }).fill("#ac3377");
  await paint.getByRole("button", { name: "Apply" }).click();
  await page.getByText("Advanced material", { exact: true }).click();
  const slider = page.getByRole("slider", { name: "Roughness", exact: true });
  await slider.scrollIntoViewIfNeeded();
  const box = await slider.boundingBox();
  if (!box) throw Error("Slider unavailable");
  await page.mouse.move(box.x + box.width * 0.25, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.75, box.y + box.height / 2, {
    steps: 12,
  });
  await page.mouse.up();
  await expect
    .poll(async () => Number((await read(page))?.finishes.finish?.roughness))
    .toBeGreaterThan(0.6);
  await click(page, "Undo");
  await expect
    .poll(async () => (await read(page))?.finishes.finish?.roughness)
    .toBe(sr1.defaults.materials.finish?.roughness);
  await click(page, "Redo");
  await click(page, "Showroom");
  for (const room of ["Gallery", "Coastal Overlook", "Architectural"]) {
    await click(page, room);
    await expect
      .poll(async () => (await read(page))?.colors.finish)
      .toBe("ac3377");
  }
  await click(page, "Configure");
  await page.locator('input[name="category"][value="aero"]').check();
  await click(page, "Circuit");
  await click(page, "Reset category");
  await expect(
    page.getByRole("button", { name: "Touring", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  expect((await read(page))?.colors.finish).toBe("ac3377");
  await click(page, "Reset all");
  await click(page, "Undo");
  await views(page, true);
  await page
    .getByLabel("Vehicle", { exact: true })
    .selectOption({ label: "Carrier fixture" });
  await expect.poll(async () => (await read(page))?.id).toBe("carrier");
  await views(page, false);
  await expect(
    page.getByLabel("Configuration category").getByRole("radio"),
  ).toHaveCount(1);
  await click(page, "Cargo lid");
  await expect
    .poll(async () => (await read(page))?.visible.cargo_lid)
    .toBe(true);
  await views(page, true);
  await page
    .getByLabel("Vehicle", { exact: true })
    .selectOption({ label: "Averenne SR1" });
  await expect
    .poll(async () => (await read(page))?.colors.finish)
    .toBe("ac3377");
  await views(page, false);
  if (!original) throw Error("Missing canvas");
  expect(
    await original.evaluate((el) => el === document.querySelector("canvas")),
  ).toBe(true);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});
test("manual orbit interrupts a component camera move", async ({ page }) => {
  await open(page);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.locator('input[name="category"][value="wheels"]').check();
  await page.locator("canvas").press("ArrowLeft");
  const stopped = (await read(page))?.position;
  await page.waitForTimeout(750);
  // OrbitControls can round-trip a stationary camera through spherical coordinates.
  if (!stopped) throw Error("Missing camera reading");
  expect((await read(page))?.position).toEqual(
    stopped.map((n) => expect.closeTo(n, 10)),
  );
});

test("keeps an edited build and its category camera during a responsive resize", async ({
  page,
}, info) => {
  const phone = info.project.name === "mobile";
  await open(page);
  await page.locator('input[name="category"][value="wheels"]').check();
  await click(page, "Champagne");
  const rims = (await read(page))?.colors.rims;
  await page.setViewportSize(
    phone ? { width: 320, height: 680 } : { width: 390, height: 844 },
  );
  if (phone) {
    await click(page, "Collapse");
    await click(page, "Expand");
  }
  await expect.poll(async () => (await read(page))?.tier).toBe("compact");
  await expect(
    page.locator('input[name="category"][value="wheels"]'),
  ).toBeChecked();
  expect((await read(page))?.colors.rims).toBe(rims);
  await views(page, true);
  await expect(page.getByLabel("Camera perspective")).toHaveValue("wheel");
});
test("keeps Showroom usable with a replacement definition without studio controls", async ({
  page,
}) => {
  await page.route("**/sr1/*/definition.json", (route) =>
    route.fulfill({
      json: {
        ...sr1,
        studio: undefined,
        inspection: sr1.inspection.map(
          ({ category: _category, ...target }) => target,
        ),
      },
    }),
  );
  await page.goto("/?classic&measure");
  await page.waitForFunction(
    () => (window.vehicleReading?.()?.frames ?? 0) > 0,
  );
  expect((await read(page))?.id).toBe("sr1");
  await expect(
    page.getByRole("button", { name: "Configure", exact: true }),
  ).toBeDisabled();
  await click(page, "Gallery");
  await expect(page.getByLabel("Reset camera")).toBeEnabled();
});

test("navigates the touch studio by keyboard and returns focus from its sheets", async ({
  page,
}, info) => {
  const viewport =
    info.project.name === "desktop"
      ? { width: 820, height: 1180 }
      : { width: 390, height: 844 };
  await page.setViewportSize(viewport);
  await open(page);
  const options = page.getByRole("group", { name: "Configuration category" });
  const current = options.getByRole("radio", { name: "Exterior" });
  await current.focus();
  await page.keyboard.press("ArrowRight");
  await expect(
    options.getByRole("radio", { name: "Wheels & Brakes" }),
  ).toBeChecked();
  await page.keyboard.press("Escape");
  await expect(
    page.getByRole("button", { name: "Expand", exact: true }),
  ).toBeFocused();
  await click(page, "Views");
  await page.getByLabel("Camera perspective").focus();
  await page.keyboard.press("Escape");
  await expect(
    page.getByRole("button", { name: "Views", exact: true }),
  ).toBeFocused();
  await click(page, "Expand");
  await expect(options).toBeVisible();
  const box = await page.locator("canvas").boundingBox();
  expect(box?.width).toBe(viewport.width);
});
