import { expect, test, type Page } from "@playwright/test";
import type { Reading } from "../../src/engine/Stage";
const read = (page: Page) => page.evaluate(() => window.vehicleReading?.());
async function ready(page: Page, id: string) {
  await expect
    .poll(async () => {
      const r = await read(page);
      return r && r.frames > 0 ? r.id : "";
    })
    .toBe(id);
}
test("drives two different contracts through the same live canvas", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  await page.goto("/study?measure");
  await ready(page, "sr1");
  const first = (await read(page)) as Reading;
  const originalCanvas = await page.locator("canvas").elementHandle();
  await page.getByRole("button", { name: "Rear quarter" }).click();
  await expect
    .poll(async () => (await read(page))?.position[2])
    .toBeLessThan(0);
  await page.locator("canvas").press("ArrowRight");
  await page.locator("canvas").press("+");
  const exterior = page.getByRole("button", { name: "Exterior", exact: true });
  await exterior.press("Enter");
  const paint = page.getByRole("dialog", { name: "Exterior colour" });
  await paint.getByRole("textbox", { name: "Hex" }).fill("#8855ee");
  await paint.getByRole("button", { name: "Apply" }).click();
  await expect(exterior).toBeFocused();
  await expect
    .poll(async () => (await read(page))?.colors.finish)
    .toBe("8855ee");
  await page.getByRole("button", { name: "Left door" }).click();
  await expect
    .poll(async () => (await read(page))?.angles.release_left)
    .toBeCloseTo((52 * Math.PI) / 180, 3);
  await page.getByRole("button", { name: "Left door" }).click();
  await expect
    .poll(async () => (await read(page))?.angles.release_left)
    .toBeCloseTo(0, 5);
  for (let i = 0; i < 2; i++) {
    await page
      .getByLabel("Vehicle asset")
      .selectOption({ label: "Carrier fixture" });
    await ready(page, "carrier");
    await expect(
      page.getByRole("button", { name: /door|spoiler/i }),
    ).toHaveCount(0);
    await expect(page.getByLabel("Exterior", { exact: true })).toHaveCount(0);
    await page.getByRole("button", { name: "Cargo lid" }).click();
    await expect
      .poll(async () => (await read(page))?.visible.capsule)
      .toBe(false);
    await expect
      .poll(async () => (await read(page))?.visible.cargo_lid)
      .toBe(true);
    await page
      .getByRole("button", { name: "Hull enamel", exact: true })
      .click();
    const enamel = page.getByRole("dialog", { name: "Hull enamel colour" });
    await enamel.getByRole("textbox", { name: "Hex" }).fill("#445566");
    await enamel.getByRole("button", { name: "Apply" }).click();
    await expect
      .poll(async () => (await read(page))?.colors.enamel)
      .toBe("445566");
    await page
      .getByLabel("Vehicle asset")
      .selectOption({ label: "Averenne SR1" });
    await ready(page, "sr1");
    await expect
      .poll(async () => (await read(page))?.geometries)
      .toBe(first.geometries);
    await expect
      .poll(async () => (await read(page))?.textures)
      .toBe(first.textures);
  }
  expect(
    await originalCanvas?.evaluate(
      (el) => el === document.querySelector("canvas"),
    ),
  ).toBe(true);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  expect(errors).toEqual([]);
});
test("recovers from a failed download and discards a late replacement", async ({
  page,
}) => {
  await page.route(
    "**/*.glb",
    (r) => r.fulfill({ status: 503, body: "unavailable" }),
    { times: 1 },
  );
  await page.goto("/study?measure");
  await expect(
    page.getByText("Vehicle unavailable", { exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Retry view" }).click();
  await ready(page, "sr1");
  let unblock = () => {};
  const delayed = new Promise<void>((r) => {
    unblock = r;
  });
  await page.route("**/carrier/**/*.glb", async (route) => {
    await delayed;
    await route.continue().catch(() => {});
  });
  const requested = page.waitForRequest(
    (r) => r.url().includes("/carrier/") && r.url().endsWith(".glb"),
  );
  await page
    .getByLabel("Vehicle asset")
    .selectOption({ label: "Carrier fixture" });
  await requested;
  await page
    .getByLabel("Vehicle asset")
    .selectOption({ label: "Averenne SR1" });
  unblock();
  await ready(page, "sr1");
  await expect(page.getByRole("button", { name: "Left door" })).toBeVisible();
});
test("keeps the document usable when WebGL is unavailable", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    Object.defineProperty(HTMLCanvasElement.prototype, "getContext", {
      value: function (
        this: HTMLCanvasElement,
        kind: string,
        ...args: unknown[]
      ) {
        return kind.startsWith("webgl")
          ? null
          : Reflect.apply(original, this, [kind, ...args]);
      },
    });
  });
  await page.goto("/study");
  await expect(page.getByText("3D view unavailable")).toBeVisible();
  await expect(page.getByRole("button", { name: "Retry view" })).toBeEnabled();
  await expect(
    page.getByRole("link", { name: "Averenne Automotive" }),
  ).toHaveAttribute("href", "/");
});
test("allows orbit input to interrupt a moving preset and restores a lost context", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/study?measure");
  await ready(page, "sr1");
  await page.getByRole("button", { name: "Rear quarter" }).click();
  await page.locator("canvas").press("ArrowLeft");
  const stopped = (await read(page))?.position;
  await page.waitForTimeout(650);
  const after = (await read(page))?.position;
  if (!stopped || !after) throw Error("The camera did not report its position");
  // OrbitControls can round a coordinate when it converts from spherical space.
  for (const [i, coordinate] of stopped.entries())
    expect(after[i]).toBeCloseTo(coordinate, 10);
  await page.getByRole("button", { name: "Rear quarter" }).click();
  await expect
    .poll(async () => (await read(page))?.position[2])
    .toBeLessThan(-5);
  await page.evaluate(() =>
    document
      .querySelector("canvas")
      ?.getContext("webgl2")
      ?.getExtension("WEBGL_lose_context")
      ?.loseContext(),
  );
  await expect(page.getByText("3D view unavailable")).toBeVisible();
  await page.getByRole("button", { name: "Retry view" }).click();
  await ready(page, "sr1");
});
