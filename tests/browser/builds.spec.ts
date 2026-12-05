import { test, expect, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";
const btn = (p: Page, name: string) =>
  p.getByRole("button", { name, exact: true });
const click = (p: Page, name: string) => btn(p, name).click();
const reading = (p: Page) => p.evaluate(() => window.vehicleReading?.());
async function shot(p: Page, name: string) {
  if (process.env.BUILD_EVIDENCE) {
    await p.screenshot({
      path: `docs/reviews/builds/${name}_${test.info().project.name}.jpg`,
      quality: 88,
    });
  }
}
test("saves, compares, manages and shares vehicle builds", async ({
  page: p,
  context,
}) => {
  if (test.info().project.name === "mobile")
    await p.addInitScript(() => {
      // Browsers omit this secure-context API on a phone's LAN HTTP origin.
      Object.defineProperty(crypto, "randomUUID", { value: undefined });
    });
  await p.goto("/?classic&measure");
  await click(p, "Gallery");
  await click(p, "Builds");
  const name = p.getByLabel("Build name");
  await name.fill("Touring Green");
  await click(p, "Save current build");
  await click(p, "Configure");
  await click(p, "Atlantic Blue");
  const blue = (await reading(p))?.colors.finish;
  const cat = p.getByLabel("Configuration category");
  await cat.locator('input[value="wheels"]').check();
  await click(p, "Turbine five");
  await cat.locator('input[value="interior"]').check();
  await click(p, "Club bucket");
  await cat.locator('input[value="aero"]').check();
  await click(p, "Circuit");
  await click(p, "Builds");
  await name.fill("Atlantic Edition");
  await click(p, "Save current build");
  await shot(p, "library");
  await click(p, "Compare builds");
  const camera = (await reading(p))?.position;
  await click(p, "B Touring Green");
  await expect
    .poll(async () => (await reading(p))?.colors.finish)
    .not.toBe(blue);
  expect((await reading(p))?.position).toEqual(camera);
  await expect(
    p.locator(".differences").getByText(/Turbine five/),
  ).toBeVisible();
  await shot(p, "compare");
  await click(p, "Exit comparison");
  await expect.poll(async () => (await reading(p))?.colors.finish).toBe(blue);
  await click(p, "Share current build");
  const link = await p.getByLabel("Build link").inputValue();
  await context.grantPermissions(["clipboard-write", "clipboard-read"]);
  await click(p, "Copy link");
  await expect(p.getByText("Build link copied.")).toBeVisible();
  expect(await p.evaluate(() => navigator.clipboard.readText())).toBe(link);
  await expect(btn(p, "Atlantic Edition").locator("img")).toHaveJSProperty(
    "complete",
    true,
  );
  await shot(p, "share");
  await click(p, "Duplicate");
  await expect(btn(p, "Atlantic Edition copy")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await click(p, "Rename");
  await p.getByLabel("New name").fill("Track edition");
  await click(p, "Apply name");
  await expect(btn(p, "Track edition")).toHaveAttribute("aria-pressed", "true");
  await click(p, "Delete");
  await click(p, "Delete “Track edition”");
  await expect(btn(p, "Track edition")).toHaveCount(0);
  await p.reload();
  await click(p, "Builds");
  await click(p, "Atlantic Edition");
  await click(p, "Restore build");
  await expect.poll(async () => (await reading(p))?.colors.finish).toBe(blue);
  await expect(btn(p, "Gallery")).toHaveAttribute("aria-pressed", "true");
  await click(p, "Configure");
  await click(p, "Undo");
  await expect
    .poll(async () => (await reading(p))?.colors.finish)
    .not.toBe(blue);
  await click(p, "Redo");
  await expect.poll(async () => (await reading(p))?.colors.finish).toBe(blue);
  const shared = await context.newPage();
  const url = new URL(link);
  url.search = "classic&measure";
  await shared.goto(url.href);
  await expect
    .poll(async () => (await reading(shared))?.colors.finish)
    .toBe(blue);
  await expect(btn(shared, "Gallery")).toHaveAttribute("aria-pressed", "true");
  await shared
    .getByLabel("Vehicle", { exact: true })
    .selectOption({ label: "Carrier fixture" });
  await click(shared, "Builds");
  await expect(btn(shared, "Atlantic Edition")).toHaveCount(0);
  await click(shared, "Share current build");
  const carrier = new URL(await shared.getByLabel("Build link").inputValue());
  carrier.search = "classic&measure";
  let release = () => {};
  const hold = new Promise<void>((resolve) => {
    release = resolve;
  });
  await p.route("**/carrier/**/*.glb", async (route) => {
    await hold;
    await route.continue();
  });
  const requested = p.waitForRequest(
    (r) => r.url().includes("/carrier/") && r.url().endsWith(".glb"),
  );
  await p.goto(carrier.href);
  await requested;
  await expect(
    p.getByRole("heading", { name: "Carrier fixture" }),
  ).toBeVisible();
  await shared.close();
  await p.goto("/?classic&measure#build=broken");
  try {
    await expect(p.getByText(/link is invalid/)).toBeVisible();
  } finally {
    release();
  }
  await expect.poll(async () => (await reading(p))?.id).toBe("carrier");
  await expect(p.getByText(/link is invalid/)).toBeVisible();
});
test("exports composed stills and restores the live viewport", async ({
  page: p,
}) => {
  await p.goto("/?classic&measure");
  await click(p, "Gallery");
  await click(p, "Photography");
  const canvas = p.locator("canvas");
  await canvas.press("ArrowRight");
  await p.getByRole("slider", { name: "Exposure", exact: true }).fill("0.3");
  await p.getByRole("slider", { name: "Focal length" }).fill("49");
  // Measure after the panel resize has reached the renderer on both axes.
  await expect
    .poll(async () => {
      const box = await canvas.boundingBox(),
        stage = await p.locator(".salon-scene").boundingBox();
      return box && stage
        ? Math.max(
            Math.abs(box.width - stage.width),
            Math.abs(box.height - stage.height),
          )
        : Infinity;
    })
    .toBeLessThan(2);
  await shot(p, "photography");
  const start = await reading(p);
  const before = await canvas.boundingBox();
  for (const shallow of [false, true]) {
    if (shallow) {
      await p.getByLabel("Export focus").selectOption("shallow");
      await p.getByLabel("Image size").selectOption("2048");
    }
    const wait = p.waitForEvent("download");
    await click(p, "Export JPEG");
    const download = await wait;
    const path = await download.path();
    if (!path) throw Error("Missing still");
    const file = await readFile(path);
    const dimensions = await p.evaluate(async (encoded) => {
      const image = new Image();
      image.src = `data:image/jpeg;base64,${encoded}`;
      await image.decode();
      return [image.width, image.height];
    }, file.toString("base64"));
    expect(Math.max(...dimensions)).toBe(shallow ? 2048 : 3840);
    if (process.env.BUILD_EVIDENCE && !shallow)
      await download.saveAs(
        `docs/reviews/builds/photograph_${test.info().project.name}.jpg`,
      );
  }
  expect(await canvas.boundingBox()).toEqual(before);
  const after = await reading(p);
  expect(after?.textures).toBe(start?.textures);
  expect(after?.geometries).toBe(start?.geometries);
  await click(p, "Reset photograph");
  await expect(p.getByLabel("Image size")).toHaveValue("3840");
  await expect(p.getByLabel("Export focus")).toHaveValue("deep");
  await expect(p.getByText("Photograph exported.")).toHaveCount(0);
  await click(p, "Present");
  await expect(p.getByLabel("Photography settings")).toBeHidden();
  await p.keyboard.press("Escape");
  await click(p, "Inspect");
  await click(p, "Assemblies");
  await expect(p.getByLabel("Assembly separation")).toHaveValue("0");
});
test("keeps the live build usable after local write and image encoding failures", async ({
  page: p,
}) => {
  await p.goto("/?classic&measure");
  await click(p, "Configure");
  await click(p, "Atlantic Blue");
  const blue = (await reading(p))?.colors.finish;
  await p.evaluate(() => {
    IDBObjectStore.prototype.add = () => {
      throw new DOMException("Quota", "QuotaExceededError");
    };
  });
  await click(p, "Builds");
  await p.getByLabel("Build name").fill("Local build");
  await click(p, "Save current build");
  await expect(p.getByText(/Could not update local builds/)).toBeVisible();
  await click(p, "Share current build");
  await expect(p.getByLabel("Build link")).toBeVisible();
  await click(p, "Photography");
  await p.evaluate(() => {
    HTMLCanvasElement.prototype.toBlob = (callback) => {
      callback(null);
    };
  });
  await click(p, "Export JPEG");
  await expect(p.getByText(/Export failed/)).toBeVisible();
  await click(p, "Showroom");
  await p.locator("canvas").press("ArrowRight");
  expect((await reading(p))?.colors.finish).toBe(blue);
});

test("restores the original Blackbox location and paint values into the coastal revision", async ({
  page,
}) => {
  const previous = JSON.parse(
    await readFile("public/models/sr1/1.4.0/definition.json", "utf8"),
  );
  const saved = {
    version: 1,
    room: "blackbox",
    view: "rear",
    orbit: null,
    vehicleId: previous.id,
    assetVersion: previous.assetVersion,
    configurationVersion: previous.configurationVersion,
    ...previous.defaults,
  };
  await page.goto(
    `/?measure#build=${Buffer.from(JSON.stringify(saved)).toString("base64url")}`,
  );
  await page.waitForFunction(() => (window.vehicleReading?.().frames ?? 0) > 0);
  await expect(
    page.getByRole("region", {
      name: "Coastal Overlook environment",
      exact: true,
    }),
  ).toBeVisible();
  await expect
    .poll(async () => (await reading(page))?.finishes.finish?.roughness)
    .toBe(previous.defaults.materials.finish.roughness);
  await expect
    .poll(async () => (await reading(page))?.position[2])
    .toBeLessThan(0);
});
