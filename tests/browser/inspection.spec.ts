import { test, expect, type Page } from "@playwright/test";
const button = (p: Page, name: string) =>
  p.getByRole("button", { name, exact: true });
const click = (p: Page, name: string) => button(p, name).click();
const read = (p: Page) => p.evaluate(() => window.vehicleReading?.());
async function toolbar(p: Page, open: boolean) {
  const b = button(p, open ? "Views" : "Close views");
  if (await b.isVisible()) await b.click();
}
test("operates the fitted vehicle then restores its exact assembly poses and configuration", async ({
  page: p,
}) => {
  const errors: string[] = [];
  p.on("pageerror", (e) => errors.push(e.message));
  await p.goto("/?classic&measure");
  await click(p, "Gallery");
  await click(p, "Configure");
  await click(p, "Atlantic Blue");
  const color = (await read(p))?.colors.finish;
  await p.locator('input[name="category"][value="aero"]').check();
  await click(p, "Circuit");
  await click(p, "Inspect");
  const original = (await read(p))?.centers;
  await click(p, "Left door");
  await click(p, "Open");
  await expect
    .poll(async () => (await read(p))?.angles.release_left)
    .toBeCloseTo((52 * Math.PI) / 180, 3);
  expect((await read(p))?.angles.release_right).toBe(0);
  await click(p, "Close all doors");
  await click(p, "Active wing");
  await click(p, "Actuate");
  await expect
    .poll(async () => (await read(p))?.centers.wing_slide?.[1])
    .toBeCloseTo(0.105, 4);
  await click(p, "Return to rest");
  await click(p, "Assemblies");
  const slider = p.getByLabel("Assembly separation");
  await slider.fill("50");
  await expect
    .poll(async () => (await read(p))?.centers.body?.[1])
    .toBeCloseTo(0.84, 4);
  await click(p, "Disassemble");
  await expect(slider).toHaveValue("100");
  await click(p, "Powertrain & drive");
  await click(p, "Isolate");
  await toolbar(p, true);
  await click(p, "Coastal Overlook");
  await toolbar(p, false);
  await expect(button(p, "Isolate")).toHaveAttribute("aria-pressed", "true");
  await click(p, "Restore inspection");
  await expect(slider).toHaveValue("0");
  await click(p, "Technical");
  await click(p, "Airflow paths");
  await expect(p.getByText(/no CFD/)).toBeVisible();
  await click(p, "Annotations");
  await expect(p.locator(".assembly-tag")).toBeVisible();
  await click(p, "Cockpit");
  await click(p, "Passenger seat");
  const seated = (await read(p))?.position;
  await p.locator("canvas").press("ArrowRight");
  const afterLook = (await read(p))?.position;
  expect(afterLook?.map((n, i) => Math.abs(n - (seated?.[i] ?? 0)))).toEqual([
    expect.closeTo(0, 10),
    expect.closeTo(0, 10),
    expect.closeTo(0, 10),
  ]);
  await click(p, "Showroom");
  await expect.poll(async () => (await read(p))?.centers).toEqual(original);
  expect((await read(p))?.colors.finish).toBe(color);
  expect((await read(p))?.visible.wing_circuit).toBe(true);
  await click(p, "Inspect");
  await toolbar(p, true);
  await p
    .getByLabel("Vehicle", { exact: true })
    .selectOption({ label: "Carrier fixture" });
  await expect.poll(async () => (await read(p))?.id).toBe("carrier");
  await toolbar(p, false);
  await expect(button(p, "Cockpit")).toHaveCount(0);
  await click(p, "Assemblies");
  await expect(button(p, "Passenger pod")).toBeVisible();
  await expect(button(p, "Cargo lid")).toHaveCount(0);
  expect(errors).toEqual([]);
});
test("interrupts and reverses separation without drifting after reassembly", async ({
  page: p,
}) => {
  await p.goto("/?classic&measure");
  await click(p, "Inspect");
  await p.emulateMedia({ reducedMotion: "no-preference" });
  await click(p, "Assemblies");
  const slider = p.getByLabel("Assembly separation");
  await click(p, "Disassemble");
  await expect
    .poll(async () => Number(await slider.inputValue()))
    .toBeGreaterThan(20);
  await click(p, "Pause");
  const paused = await slider.inputValue();
  await p.waitForTimeout(140);
  expect(await slider.inputValue()).toBe(paused);
  await click(p, "Reassemble");
  await expect(slider).toHaveValue("0");
  await expect.poll(async () => (await read(p))?.centers.body?.[1]).toBe(0);
});

test("picks the rendered car and releases temporary inspection resources on repeated visits", async ({
  page: p,
}, info) => {
  await p.goto("/?classic&measure");
  await click(p, "Inspect");
  await click(p, "Technical");
  const canvas = p.locator("canvas");
  await expect
    .poll(async () =>
      Math.abs(
        ((await canvas.boundingBox())?.height ?? -1) -
          ((await p.locator(".salon-scene").boundingBox())?.height ?? -3),
      ),
    )
    .toBeLessThan(2);
  const box = await canvas.boundingBox();
  if (!box) throw Error("Missing viewport");
  const position = { x: box.width * 0.5, y: box.height * 0.52 };
  if (info.project.name === "mobile") await canvas.tap({ position });
  else await canvas.click({ position });
  await expect(
    p.locator(".inspect-index button[aria-pressed=true]").first(),
  ).toBeVisible();
  const cycle = async () => {
    await click(p, "X-ray bodywork");
    await click(p, "Airflow paths");
    await click(p, "Powertrain & drive");
    await click(p, "Isolate");
    await click(p, "Hide part");
    await expect(button(p, "Show part")).toBeVisible();
    await click(p, "Show part");
    await click(p, "Showroom");
    await expect(button(p, "Showroom")).toHaveAttribute("aria-current", "page");
    await p.evaluate(
      () =>
        new Promise((r) =>
          requestAnimationFrame(() => requestAnimationFrame(r)),
        ),
    );
    const r = await read(p);
    return [r?.geometries, r?.textures];
  };
  const first = await cycle();
  await click(p, "Inspect");
  await click(p, "Technical");
  expect(await cycle()).toEqual(first);
});
