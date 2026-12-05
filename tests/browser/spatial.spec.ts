import { expect, test, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { PerspectiveCamera } from "three";
import { projectBounds } from "../../src/engine/framing";
import sr1 from "../../public/models/sr1/1.6.0/definition.json" with {
  type: "json",
};
import { parseVehicle } from "../../src/vehicles/contract";

const button = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true });
const part = (page: Page, name: string | RegExp) =>
  page
    .getByRole("region", { name: "Parts", exact: true })
    .getByRole("button", { name });
const activePart = (page: Page) =>
  page.getByRole("complementary", { name: "Component controls" });

async function start(page: Page) {
  await page.goto("/?measure");
  await page.waitForFunction(() => (window.vehicleReading?.().frames ?? 0) > 0);
  await expect(button(page, "Location")).toBeEnabled();
}

test("Location opens on screen after a reduced-motion dock handoff", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await start(page);
  const tools = page.getByRole("navigation", { name: "Exhibition tools" });
  expect(
    await tools.evaluate((nav) =>
      [...nav.querySelectorAll("button")].every((item) => {
        const box = item.getBoundingClientRect();
        return box.left >= 0 && box.right <= innerWidth;
      }),
    ),
  ).toBe(true);
  await button(page, "Assemblies").click();
  await button(page, "X-ray").click();
  await button(page, "Location").click();
  const location = page.getByRole("region", { name: "Location gallery" });
  await expect(location).toBeInViewport();
  await location
    .getByRole("button", { name: "Coastal Overlook", exact: true })
    .click();
  await expect(
    page.getByRole("region", { name: "Coastal Overlook environment" }),
  ).toBeVisible();
  await button(page, "Camera").click();
  await button(page, "Location").click();
  await expect(location).toBeInViewport();
});

test("edits a component from the index, then picks it directly on the persistent scene", async ({
  page,
}, info) => {
  await start(page);
  const canvas = page.locator("canvas");
  const view = await canvas.elementHandle();
  expect(
    await canvas.evaluate((el) => [el.clientWidth, el.clientHeight]),
  ).toEqual([
    info.project.use.viewport?.width,
    info.project.use.viewport?.height,
  ]);
  await expect(
    page.getByRole("navigation", { name: "Application modes" }),
  ).toHaveCount(0);
  await button(page, "Parts").press("Enter");
  await part(page, "Wheels & Brakes").press("Enter");
  const menu = activePart(page);
  await expect(menu.getByRole("heading")).toBeFocused();
  await expect(
    menu.getByRole("button", { name: "Seven fork" }),
  ).toHaveAttribute("aria-pressed", "true");
  await button(page, "Turbine five").click();
  await expect(button(page, "Turbine five")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await button(page, "Undo").click();
  await expect(button(page, "Seven fork")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  const anchor = page.locator('.part-overlay[data-anchor="selected"]');
  await expect(anchor).toBeVisible();
  const wheelWhileDocked = await anchor.evaluate((el) => {
    const style = getComputedStyle(el);
    const projection = window.vehicleReading?.().projection;
    if (!projection) throw Error("Missing camera projection");
    return {
      x: parseFloat(style.getPropertyValue("--part-x")),
      y: parseFloat(style.getPropertyValue("--part-y")),
      projection,
    };
  });
  await button(page, "Back to parts").click();
  await expect(part(page, "Wheels & Brakes")).toBeFocused();
  await part(page, "Wheels & Brakes").press("Enter");
  await expect(menu).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(part(page, "Wheels & Brakes")).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(button(page, "Parts")).toBeFocused();
  // Closing Parts restores the projection while retaining the same eye and pivot.
  const wheel = await page.evaluate(({ x, y, projection: before }) => {
    const after = window.vehicleReading?.().projection;
    if (!after) throw Error("Missing camera projection");
    const clipX =
      (((2 * x) / innerWidth - 1 + (before[8] ?? 0)) * (after[0] ?? 1)) /
        (before[0] ?? 1) -
      (after[8] ?? 0);
    const clipY =
      ((1 - (2 * y) / innerHeight + (before[9] ?? 0)) * (after[5] ?? 1)) /
        (before[5] ?? 1) -
      (after[9] ?? 0);
    return {
      x: ((1 + clipX) * innerWidth) / 2,
      y: ((1 - clipY) * innerHeight) / 2,
    };
  }, wheelWhileDocked);
  if (info.project.name === "mobile")
    await page.touchscreen.tap(wheel.x, wheel.y);
  else {
    await page.mouse.move(wheel.x, wheel.y);
    await expect(page.locator('[data-anchor="hover"] .part-pin')).toBeVisible();
    await page.mouse.click(wheel.x, wheel.y);
  }
  await expect(menu.getByRole("heading", { name: /wheels/i })).toBeVisible();
  await button(page, "Wheel finish").click();
  await expect(menu.getByRole("group", { name: "Wheel finish" })).toBeVisible();
  await canvas.click({ position: { x: 24, y: 170 } });
  await expect(menu).toBeHidden();
  await button(page, "Location").click();
  await button(page, "Gallery").click();
  await expect(
    page.getByRole("region", { name: "Gallery environment" }),
  ).toBeVisible();
  expect(
    await view?.evaluate((el) => el === document.querySelector("canvas")),
  ).toBe(true);
});

test("uses the same colour editor for paint, brakes and stitching", async ({
  page,
}, info) => {
  await start(page);
  const color = (slot: string) =>
    page.evaluate((id) => window.vehicleReading?.().colors[id], slot);
  const cases = [
    {
      category: "Exterior",
      section: "Paint colour",
      slot: "finish",
      hex: "#735ad7",
    },
    {
      category: "Wheels & Brakes",
      section: "Brake calipers colour",
      tab: "Brake calipers",
      slot: "calipers",
      hex: "#c76039",
    },
    {
      category: "Interior",
      section: "Contrast stitching colour",
      tab: "Contrast stitching",
      slot: "stitch",
      hex: "#65cba2",
    },
  ];
  for (const { category, section, tab, slot, hex } of cases) {
    await button(page, "Parts").click();
    await part(page, category)
      .and(page.locator(".index-scroll > button"))
      .click();
    if (tab) await button(page, tab).click();
    const launch = button(page, `Custom ${section.toLowerCase()}`);
    const editor = page.getByRole("dialog", { name: section });
    const field = editor.getByRole("textbox", { name: "Hex" });
    const apply = editor.getByRole("button", { name: "Apply" });
    const initial = await color(slot);
    if (slot === "finish") {
      await launch.press("Enter");
      await expect(field).toHaveValue(`#${initial}`);
      await expect(editor).toHaveAttribute("data-positioned", "");
      await expect(activePart(page)).toHaveCSS("opacity", "1");
      const popup = await editor.boundingBox();
      const swatch = await launch.boundingBox();
      if (!popup || !swatch) throw Error("Missing colour picker anchor");
      expect(popup.width).toBeLessThan(250);
      const verticalGap = Math.max(
        swatch.y - popup.y - popup.height,
        popup.y - swatch.y - swatch.height,
      );
      const horizontalGap = Math.max(
        swatch.x - popup.x - popup.width,
        popup.x - swatch.x - swatch.width,
      );
      expect(Math.max(verticalGap, horizontalGap)).toBeCloseTo(8, 0);
      await editor.getByRole("slider", { name: "Hue" }).press("Home");
      const plane = editor.locator(".colour-plane");
      const bounds = await plane.boundingBox();
      if (!bounds) throw Error("Missing colour plane");
      const x = bounds.x + bounds.width * 0.8;
      const y = bounds.y + bounds.height * 0.4;
      if (info.project.use.hasTouch) await page.touchscreen.tap(x, y);
      else await page.mouse.click(x, y);
      await expect(field).not.toHaveValue(`#${initial}`);
      await page.keyboard.press("Escape");
      await expect(launch).toBeFocused();
      expect(await color(slot)).toBe(initial);
      await launch.click();
      await expect(editor).toBeVisible();
      await launch.click();
      await expect(editor).toBeHidden();
    }
    await launch.click();
    await field.fill("invalid");
    await expect(apply).toBeDisabled();
    await field.fill(hex.toUpperCase());
    await field.press("Enter");
    await expect(editor).toHaveCount(0);
    await expect(launch).toBeFocused();
    await expect.poll(() => color(slot)).toBe(hex.slice(1));
    await button(page, "Undo").click();
    await expect.poll(() => color(slot)).toBe(initial);
    await button(page, "Redo").click();
    await expect.poll(() => color(slot)).toBe(hex.slice(1));
    await button(page, "Close component controls").click();
  }
});

test("fits the full vehicle inside each exterior photo preset", async ({
  page,
}) => {
  const { bounds } = parseVehicle(sr1);
  await start(page);
  await button(page, "Camera").click();
  const perspective = page.getByRole("combobox", { name: "Perspective" });
  const viewfinder = page.locator(".viewfinder");
  const projection = new PerspectiveCamera();
  for (const name of ["Profile", "Rear quarter", "Front quarter"]) {
    const before = await page.evaluate(
      () => window.vehicleReading?.().position,
    );
    await perspective.click();
    await button(page, name).click();
    await expect
      .poll(() => page.evaluate(() => window.vehicleReading?.().position))
      .not.toEqual(before);
    await expect
      .poll(async () => {
        const view = await page.evaluate(() => window.vehicleReading?.());
        const frame = await viewfinder.boundingBox();
        const canvas = await page.locator("canvas").boundingBox();
        if (!view?.cameraTarget || !frame || !canvas) return -1;
        projection.position.fromArray(view.position);
        projection.lookAt(...(view.cameraTarget as [number, number, number]));
        projection.updateMatrixWorld();
        projection.projectionMatrix.fromArray(view.projection);
        const car = projectBounds(bounds, projection);
        return Math.min(
          car.min.x * canvas.width + canvas.x - frame.x,
          car.min.y * canvas.height + canvas.y - frame.y,
          frame.x + frame.width - canvas.x - car.max.x * canvas.width,
          frame.y + frame.height - canvas.y - car.max.y * canvas.height,
        );
      })
      .toBeGreaterThan(3);
  }
});

test("photographs a configured, exploded car with an open door", async ({
  page,
}) => {
  await start(page);
  const read = () => page.evaluate(() => window.vehicleReading?.());
  await button(page, "Parts").click();
  await part(page, "Left door").click();
  await button(page, "Open door").click();
  await expect
    .poll(async () => (await read())?.angles.release_left ?? 0)
    .toBeGreaterThan(0);
  await button(page, "Close component controls").click();
  await button(page, "Assemblies").click();
  await page.getByRole("slider", { name: "Assembly separation" }).fill("100");
  const separation = (await read())?.centers.body?.[1] ?? 0;
  await button(page, "Parts").click();
  await part(page, "Exterior").click();
  const blue = (await read())?.colors.finish;
  await button(page, "Atlantic Blue").click();
  await expect.poll(async () => (await read())?.colors.finish).not.toBe(blue);
  await button(page, "Camera").click();
  await expect(
    page.getByRole("complementary", { name: "Photography settings" }),
  ).toBeVisible();
  expect((await read())?.centers.body?.[1]).toBe(separation);
  expect((await read())?.angles.release_left ?? 0).toBeGreaterThan(0);
  await button(page, "Output").click();
  await page.getByRole("combobox", { name: "Export focus" }).click();
  await button(page, "Shallow focus").click();
  await page.getByRole("combobox", { name: "Image size" }).click();
  await page.getByRole("button", { name: /^2048 px/ }).click();
  const frame = await page.locator(".viewfinder").boundingBox();
  if (!frame) throw Error("Missing viewfinder");
  const downloads: unknown[] = [];
  page.on("download", (file) => downloads.push(file));
  await button(page, "Take photograph").click();
  const photograph = page.getByRole("dialog", { name: "Photograph" });
  await expect(
    photograph.getByRole("img", { name: "Captured vehicle photograph" }),
  ).toBeVisible();
  const dimensions = await photograph.getByRole("img").evaluate(async (img) => {
    const photo = img as HTMLImageElement;
    await photo.decode();
    return [photo.naturalWidth, photo.naturalHeight] as const;
  });
  expect(Math.max(...dimensions)).toBeGreaterThan(2048);
  expect(dimensions[0] / dimensions[1]).toBeCloseTo(
    frame.width / frame.height,
    2,
  );
  const crop = photograph.getByRole("group", { name: /^Photo crop/ });
  const horizontal = () =>
    crop.evaluate((node) =>
      Number.parseFloat(
        (node as HTMLElement).style.getPropertyValue("--crop-left"),
      ),
    );
  const initialCrop = await horizontal();
  const picture = await crop.boundingBox();
  if (!picture) throw Error("Missing crop surface");
  const x = picture.x + picture.width / 2;
  const y = picture.y + picture.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 35, y - 20, { steps: 4 });
  await page.mouse.up();
  await expect.poll(horizontal).toBeGreaterThan(initialCrop);
  await button(page, "Reset crop").click();
  await expect.poll(horizontal).toBe(initialCrop);
  await crop.press("ArrowRight");
  await expect.poll(horizontal).toBeGreaterThan(initialCrop);
  await page.getByRole("slider", { name: "Crop zoom" }).fill("2");
  expect(downloads).toHaveLength(0);
  const pending = page.waitForEvent("download");
  await button(page, "Download JPEG").click();
  const download = await pending;
  expect(download.suggestedFilename()).toBe("sr1-photograph.jpg");
  const path = await download.path();
  if (!path) throw Error("Missing JPEG");
  const saved = await page.evaluate(
    async (encoded) => {
      const image = new Image();
      image.src = `data:image/jpeg;base64,${encoded}`;
      await image.decode();
      return [image.naturalWidth, image.naturalHeight] as const;
    },
    (await readFile(path)).toString("base64"),
  );
  expect(Math.max(...saved)).toBe(2048);
  expect(saved[0] / saved[1]).toBeCloseTo(frame.width / frame.height, 2);
  await page.keyboard.press("Escape");
  await expect(photograph).toBeHidden();
  await expect(button(page, "Take photograph")).toBeFocused();
  await button(page, "Garage").click();
  await button(page, "Save build").click();
  await page.getByLabel("Build name").fill("Night test");
  await button(page, "Save current build").click();
  await expect(button(page, "Night test")).toBeVisible();
  await button(page, "Share link").click();
  const link = await page.getByLabel("Build link").inputValue();
  await page.goto(link);
  await expect(
    page.getByText("Build restored.", { exact: true }),
  ).toBeVisible();
  await expect(button(page, "Parts")).toBeEnabled();
});

test("Garage separates the current build from saved builds and comparison", async ({
  page,
}) => {
  await start(page);
  const garage = page.getByRole("complementary", {
    name: "Garage",
    exact: true,
  });
  const paint = () =>
    page.evaluate(() => window.vehicleReading?.().colors.finish);
  const green = await paint();
  async function save(name: string) {
    await button(page, "Save build").click();
    const field = garage.getByLabel("Build name");
    await expect(field).toBeFocused();
    await field.fill(name);
    await button(page, "Save current build").click();
    await expect(button(page, name)).toHaveAttribute("aria-expanded", "true");
    await expect(field).toBeHidden();
  }

  await button(page, "Garage").click();
  await expect(
    garage.getByText("No builds saved on this device."),
  ).toBeVisible();
  await expect(garage.getByLabel("Build name")).toBeHidden();
  await save("Racing Green build");
  await button(page, "Close garage").click();
  await button(page, "Parts").click();
  await part(page, "Exterior").click();
  await button(page, "Atlantic Blue").click();
  await expect.poll(paint).not.toBe(green);
  const blue = await paint();
  await button(page, "Garage").click();
  await expect(button(page, "Racing Green build")).toHaveAttribute(
    "aria-expanded",
    "false",
  );
  await button(page, "Racing Green build").click();
  expect(await paint()).toBe(blue);

  await button(page, "Manage Racing Green build").click();
  const options = page.getByRole("dialog", {
    name: "Options for Racing Green build",
  });
  await expect(options).toBeVisible();
  await expect(
    options.getByRole("button", { name: "Share saved build" }),
  ).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(options).toBeHidden();
  await expect(button(page, "Manage Racing Green build")).toBeFocused();
  await button(page, "Manage Racing Green build").click();
  await options.getByRole("button", { name: "Share saved build" }).click();
  const url = await garage.getByLabel("Build link").inputValue();
  const shared = JSON.parse(
    Buffer.from(new URL(url).hash.slice(7), "base64url").toString("utf8"),
  );
  expect(shared.materials.finish.color.toLowerCase()).toBe(`#${green}`);
  expect(await paint()).toBe(blue);

  await save("Atlantic Edition");
  await button(page, "Compare").click();
  const back = button(page, "Back to saved builds");
  await expect(back).toBeInViewport();
  await expect(back).toBeFocused();
  const previews = garage.getByRole("group", { name: "Build preview" });
  await previews.getByRole("button", { name: /Racing Green build/ }).click();
  await expect.poll(paint).toBe(green);
  await expect(
    garage
      .getByRole("table")
      .getByRole("columnheader", { name: "Racing Green build" }),
  ).toBeVisible();
  await back.click();
  await expect.poll(paint).toBe(blue);
  await expect(button(page, "Compare")).toBeFocused();

  await button(page, "Manage Atlantic Edition").click();
  await button(page, "Duplicate").click();
  await expect(button(page, "Atlantic Edition copy")).toHaveAttribute(
    "aria-expanded",
    "true",
  );
  await button(page, "Manage Atlantic Edition copy").click();
  await button(page, "Rename").click();
  await expect(garage.getByLabel("New name")).toBeFocused();
  await garage.getByLabel("New name").fill("Temporary build");
  await button(page, "Apply name").click();
  await button(page, "Manage Temporary build").click();
  await button(page, "Delete").click();
  await button(page, "Delete build").click();
  await expect(button(page, "Temporary build")).toHaveCount(0);
  await button(page, "Racing Green build").click();
  await button(page, "Load build").click();
  await expect.poll(paint).toBe(green);
  await expect(garage).toBeHidden();
});

test("exposes the supported categories of a replacement vehicle in the same exhibition", async ({
  page,
}) => {
  await page.goto("/?fixtures&measure");
  await expect(page.getByLabel("Vehicle", { exact: true })).toBeEnabled();
  await page.getByLabel("Vehicle", { exact: true }).selectOption("rill");
  await page.waitForFunction(() => window.vehicleReading?.().id === "rill");
  await button(page, "Parts").click();
  await expect(part(page, /coachwork/i)).toBeVisible();
  await expect(part(page, /wheels & brakes/i)).toHaveCount(0);
  await part(page, /coachwork/i).click();
  await expect(activePart(page)).toBeVisible();
});

test("keeps exterior framing as focal length changes and treats distance as a separate control", async ({
  page,
}) => {
  await start(page);
  const read = () =>
    page.evaluate(() => {
      const data = window.vehicleReading?.();
      if (!data?.cameraTarget) throw Error("Missing orbit");
      return {
        lens: data.focalLength,
        eye: data.position,
        distance: Math.hypot(
          ...data.position.map((v, i) => v - (data.cameraTarget?.[i] ?? 0)),
        ),
      };
    });
  await button(page, "Camera").click();
  const lens = page.getByRole("slider", { name: "Focal length" });
  const initial = await read();
  const next = Math.round(initial.lens) - 6;
  await lens.fill(String(next));
  await expect.poll(async () => (await read()).lens).toBeCloseTo(next, 2);
  const changed = await read();
  expect(changed.distance).toBeLessThan(initial.distance);
  expect(changed.lens / changed.distance).toBeCloseTo(
    initial.lens / initial.distance,
    4,
  );
  await page.locator("canvas").press("-");
  await expect
    .poll(async () => (await read()).distance)
    .toBeGreaterThan(changed.distance);
  expect((await read()).lens).toBeCloseTo(next, 2);
  const perspective = page.getByRole("combobox", {
    name: "Perspective",
    exact: true,
  });
  await perspective.press("Enter");
  const chooser = page.getByRole("dialog", { name: "Choose perspective" });
  await expect(chooser).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(chooser).toHaveCount(0);
  await expect(perspective).toBeFocused();
  await perspective.click();
  await chooser
    .getByRole("button", { name: "Driver seat", exact: true })
    .press("Enter");
  await expect(perspective).toBeFocused();
  const seated = await read();
  await lens.fill(String(Math.round(seated.lens) + 5));
  await expect
    .poll(async () => (await read()).lens)
    .toBeCloseTo(Math.round(seated.lens) + 5, 2);
  expect((await read()).eye).toEqual(seated.eye);
  if ((page.viewportSize()?.width ?? 0) <= 550) {
    await button(page, "Light").click();
    const exposure = page.getByRole("slider", { name: "Exposure" });
    await exposure.fill("0.5");
    await expect(lens).toHaveCount(0);
    await button(page, "Output").click();
    await expect(page.getByLabel("Image size")).toBeVisible();
    await expect(button(page, "Take photograph")).toBeInViewport();
    await button(page, "Light").click();
    await expect(exposure).toHaveValue("0.5");
  }
});

test("keeps keyboard camera control and restores the Presentation actions", async ({
  page,
}) => {
  await start(page);
  const canvas = page.locator("canvas");
  const eye = () => page.evaluate(() => window.vehicleReading?.().position);
  const home = await eye();
  await canvas.press("+");
  await expect.poll(eye).not.toEqual(home);
  const zoomed = await eye();
  await canvas.press("ArrowLeft");
  await expect.poll(eye).not.toEqual(zoomed);
  await expect(button(page, "Zoom in")).toHaveCount(0);
  await button(page, "Camera").click();
  await button(page, "Presentation").click();
  const exit = button(page, "Exit presentation");
  await expect(exit).toBeFocused();
  await button(page, "Hide controls").click();
  await expect(exit).toBeHidden();
  const beforeOrbit = await eye();
  await canvas.press("ArrowRight");
  await expect.poll(eye).not.toEqual(beforeOrbit);
  await expect(exit).toBeHidden();
  await canvas.click();
  await expect(exit).toBeVisible();
  await button(page, "Hide controls").click();
  await page.keyboard.press("h");
  await expect(exit).toBeFocused();
  await button(page, "Hide controls").click();
  await page.keyboard.press("Escape");
  await expect(button(page, "Presentation")).toBeFocused();
});

test("keeps Free composition selectable and resets both lighting values", async ({
  page,
}) => {
  await start(page);
  const orbit = () =>
    page.evaluate(() => ({
      eye: window.vehicleReading?.().position,
      target: window.vehicleReading?.().cameraTarget,
    }));
  const home = await orbit();
  await button(page, "Camera").click();
  const perspective = page.getByRole("combobox", { name: "Perspective" });
  await perspective.click();
  await button(page, "Rear quarter").click();
  await expect.poll(orbit).not.toEqual(home);
  await perspective.click();
  await button(page, "Free composition").click();
  await expect.poll(orbit).toEqual(home);
  await expect(perspective).toHaveValue("");
  await page.locator("canvas").press("ArrowRight");
  await expect.poll(orbit).not.toEqual(home);
  await perspective.click();
  await button(page, "Free composition").click();
  await expect.poll(orbit).toEqual(home);

  const recenter = await button(page, "Recenter").boundingBox();
  const shutter = await button(page, "Take photograph").boundingBox();
  if (!recenter || !shutter) throw Error("Missing camera footer");
  expect(recenter.x).toBeLessThan(shutter.x);
  expect(recenter.y).toBeCloseTo(shutter.y, 0);
  await button(page, "Light").click();
  const exposure = page.getByRole("slider", { name: "Exposure" });
  const reflection = page.getByRole("slider", { name: "Reflected light" });
  await exposure.fill("0.4");
  await reflection.fill("1.25");
  await button(page, "Reset light").click();
  await expect(exposure).toHaveValue("0");
  await expect(reflection).toHaveValue("1");
  await expect(button(page, "Reset light")).toBeDisabled();
  await expect(button(page, "Recenter")).toBeVisible();
  await button(page, "Output").click();
  await page.getByRole("combobox", { name: "Export focus" }).click();
  await expect(button(page, "Shallow focus")).toBeVisible();
});

test("fits part controls around active tools through orientation and camera changes", async ({
  page,
}) => {
  await page.setViewportSize({ width: 740, height: 390 });
  await start(page);
  await button(page, "Assemblies").click();
  const separation = page.getByRole("slider", { name: "Assembly separation" });
  await separation.fill("62");
  await button(page, "Parts").click();
  await part(page, "Exterior").click();
  await expect(activePart(page)).toBeVisible();
  await expect(separation).toBeHidden();
  const check = () =>
    page.evaluate(() => {
      const panel = document
        .querySelector(".part-card")
        ?.getBoundingClientRect();
      if (!panel) return false;
      const fits =
        panel.x >= 0 &&
        panel.y >= 0 &&
        panel.right <= innerWidth &&
        panel.bottom <= innerHeight;
      const blocked = [
        ...document.querySelectorAll("[data-scene-obstacle]"),
      ].some((item) => {
        const r = item.getBoundingClientRect();
        return !!(
          r.width &&
          r.height &&
          r.left < panel.right &&
          r.right > panel.left &&
          r.top < panel.bottom &&
          r.bottom > panel.top
        );
      });
      return fits && !blocked;
    });
  await expect.poll(check).toBe(true);
  await page.setViewportSize({ width: 1280, height: 800 });
  await expect(separation).toBeVisible();
  await expect.poll(check).toBe(true);
  await page.locator("canvas").press("ArrowLeft");
  await expect.poll(check).toBe(true);
  await button(page, "Close component controls").click();
  await expect(separation).toHaveValue("62");
  await button(page, "Camera").click();
  await page.locator("canvas").click({ position: { x: 600, y: 465 } });
  await expect(activePart(page)).toHaveCount(0);
});

test("frames opposing lights on the correct side and keeps the editor still during orbit", async ({
  page,
}) => {
  await start(page);
  const menu = activePart(page);
  for (const [name, side] of [
    ["Taillights", -1],
    ["Headlights", 1],
  ] as const) {
    if (await menu.isVisible()) await button(page, "Back to parts").click();
    else await button(page, "Parts").click();
    await part(page, name).click();
    await menu.getByRole("button", { name: "Focus", exact: true }).click();
    await expect
      .poll(() =>
        page.evaluate((sign) => {
          const r = window.vehicleReading?.();
          if (!r?.cameraTarget) return 0;
          const dz = ((r.position[2] ?? 0) - (r.cameraTarget[2] ?? 0)) * sign;
          return dz > 0 &&
            Math.abs((r.position[1] ?? 0) - (r.cameraTarget[1] ?? 0)) / dz <
              0.25
            ? dz
            : 0;
        }, side),
      )
      .toBeGreaterThan(0.5);
    await expect(
      menu.getByRole("button", { name: "Show vehicle" }),
    ).toHaveCount(0);
    const stable = await menu.boundingBox();
    for (let i = 0; i < 5; i++) await page.locator("canvas").press("ArrowLeft");
    await expect.poll(() => menu.boundingBox()).toEqual(stable);
  }
  await button(page, "Back to parts").click();
  await button(page, "Hotspots").click();
  await button(page, "Close parts").click();
  await expect(page.locator('[data-pin="target/headlights"]')).toHaveCount(1);
  await expect(page.locator('[data-pin="target/door_left"]')).toHaveCount(1);
  await expect(page.locator('[data-pin="target/wing_circuit"]')).toHaveCount(0);
  await expect
    .poll(() => page.locator("[data-pin]:visible").count())
    .toBeGreaterThan(0);
});

test("holds the pan and orbit through tool changes and round-trips the lens at both travel stops", async ({
  page,
}) => {
  await start(page);
  const canvas = page.locator("canvas");
  const pose = () =>
    page.evaluate(() => {
      const r = window.vehicleReading?.();
      if (!r?.cameraTarget) throw Error("Missing camera diagnostics");
      const distance = Math.hypot(
        ...r.position.map((x, i) => x - (r.cameraTarget?.[i] ?? 0)),
      );
      return {
        target: r.cameraTarget,
        eye: r.position,
        distance,
        scale: (r.projection[5] ?? 0) / distance,
        lens: r.focalLength,
        projection: r.projection,
      };
    });
  const home = await pose();
  await canvas.press("Shift+ArrowRight");
  const pan = await pose();
  expect(pan.target).not.toEqual(home.target);
  await canvas.press("ArrowLeft");
  const orbit = await pose();
  expect(orbit.eye).not.toEqual(pan.eye);
  for (let i = 0; i < 3; i++) {
    for (const tool of ["Garage", "Location", "Assemblies", "Camera"]) {
      await button(page, tool).click();
      expect((await pose()).target).toEqual(pan.target);
    }
  }
  await button(page, "Recenter").click();
  await expect.poll(async () => (await pose()).target).toEqual(home.target);
  const fittedProjection = (await pose()).projection;
  const lens = page.getByRole("slider", { name: "Focal length" });
  const setting = await lens.inputValue();
  const track = await lens.evaluate((el) => {
    if (!(el instanceof HTMLInputElement)) throw Error("Missing lens slider");
    return [el.min, el.max, el.style.getPropertyValue("--fill")];
  });
  for (const key of ["+", "-"]) {
    for (let i = 0; i < 60; i++) await canvas.press(key);
    const stop = await pose();
    const original = await lens.inputValue();
    if (key === "-") expect(stop.distance).toBeGreaterThan(14);
    expect(original).toBe(setting);
    expect(stop.lens).toBeCloseTo(home.lens, 7);
    expect(
      await lens.evaluate((el) => {
        if (!(el instanceof HTMLInputElement))
          throw Error("Missing lens slider");
        return [el.min, el.max, el.style.getPropertyValue("--fill")];
      }),
    ).toEqual(track);
    const other = await lens.getAttribute(
      key === "+" ? "aria-valuemax" : "aria-valuemin",
    );
    if (other === null) throw Error("Missing lens limit");
    expect(other).not.toBe(original);
    await expect(lens).toHaveAttribute(
      "aria-valuetext",
      key === "+" ? /minimum at this distance/ : /maximum at this distance/,
    );
    for (let n = 0; n < 3; n++) {
      await lens.fill(other);
      await expect
        .poll(async () => Math.round((await pose()).lens))
        .toBe(Number(other));
      expect((await pose()).scale).toBeCloseTo(stop.scale, 7);
      await lens.fill(original);
      await expect
        .poll(async () => (await pose()).distance)
        .toBeCloseTo(stop.distance, 7);
      expect((await pose()).lens).toBeCloseTo(stop.lens, 7);
    }
    await lens.press(key === "+" ? "Home" : "End");
    await expect(lens).toHaveValue(original);
  }
  // At the far stop a short lens can no longer return to the fitted lens
  // without changing framing. The next zoom step must keep the resulting lens.
  const shortest = await lens.getAttribute("aria-valuemin");
  if (!shortest) throw Error("Missing short lens");
  await lens.fill(shortest);
  await expect
    .poll(async () => Math.round((await pose()).lens))
    .toBe(Number(shortest));
  for (let i = 0; i < 50; i++) await canvas.press("-");
  await button(page, "Output").click();
  await button(page, "Reset photo settings").click();
  await button(page, "Framing").click();
  const limited = await pose();
  await canvas.press("+");
  await expect
    .poll(async () => (await pose()).distance)
    .toBeCloseTo(limited.distance * 0.88, 6);
  expect((await pose()).lens).toBeCloseTo(limited.lens, 6);
  await canvas.press("Home");
  await expect
    .poll(async () => (await pose()).distance)
    .toBeCloseTo(home.distance, 7);
  expect((await pose()).projection).toEqual(fittedProjection);
  await button(page, "Camera").click();
  await expect
    .poll(async () => (await pose()).projection)
    .toEqual(home.projection);
});

test("fits single-line trim options and removes the connector with its owner", async ({
  page,
}) => {
  await start(page);
  const menu = activePart(page);
  for (let i = 0; i < 3; i++) {
    await button(page, "Parts").click();
    await part(page, "Exterior").click();
    await button(page, "Exterior trim").click();
    const options = menu
      .getByRole("group", { name: "Exterior trim" })
      .locator(".options-row button");
    const metrics = await options.evaluateAll((nodes) =>
      nodes.map((node) => {
        const text = [...node.childNodes].find(
          (n) => n.nodeType === Node.TEXT_NODE && n.textContent?.trim(),
        );
        if (!text) throw Error("Missing label");
        const range = document.createRange();
        range.selectNodeContents(text);
        return {
          height: node.getBoundingClientRect().height,
          lines: range.getClientRects().length,
        };
      }),
    );
    expect(metrics).toHaveLength(3);
    expect(new Set(metrics.map((m) => m.height)).size).toBe(1);
    expect(metrics.every((m) => m.lines === 1)).toBe(true);
    await expect(page.locator(".part-leader")).toHaveCount(1);
    if (i === 0) {
      await button(page, "Back to parts").click();
      await expect(page.locator(".part-leader")).toHaveCount(0);
      await button(page, "Close parts").click();
    } else if (i === 1) {
      await button(page, "Camera").click();
      await expect(page.locator(".part-leader, .part-pin")).toHaveCount(0);
      await button(page, "Camera").click();
    } else {
      await button(page, "Close component controls").click();
      await expect(page.locator(".part-leader")).toHaveCount(0);
    }
  }
});

test("airflow follows fitted splitter, diffuser, spoiler and actual wing travel", async ({
  page,
}) => {
  await start(page);
  await button(page, "Assemblies").click();
  await button(page, "Airflow").click();
  const weights = () =>
    page.evaluate(() => window.vehicleReading?.().airflow ?? {});
  const fittedWeights = async () =>
    Object.entries(await weights())
      .filter(([key]) => !key.startsWith("release_"))
      .map(([, weight]) => weight);
  await expect.poll(fittedWeights).toEqual([0, 0, 0, 0, 0]);
  await button(page, "Parts").click();
  await part(page, "Aerodynamics").first().click();
  for (const [name, expected] of [
    ["Sport", [1, 0, 0, 1, 0]],
    ["Circuit", [0, 1, 0, 1, 1]],
    ["Touring", [0, 0, 0, 0, 0]],
    ["Circuit", [0, 1, 0, 1, 1]],
  ] as const) {
    await button(page, name).click();
    await expect.poll(fittedWeights).toEqual(expected);
  }
  await button(page, "Back to parts").click();
  await part(page, "Active wing").click();
  for (const [name, expected] of [
    ["Actuate", 1],
    ["Return to rest", 0],
    ["Actuate", 1],
  ] as const) {
    await button(page, name).click();
    await expect
      .poll(async () => (await weights())["wing_circuit/wing_circuit"])
      .toBe(expected);
  }
  await button(page, "Back to parts").click();
  await part(page, "Aerodynamics").first().click();
  await button(page, "Touring").click();
  await expect.poll(fittedWeights).toEqual([0, 0, 0, 0, 0]);
});

test("airflow tracks each door through opening and closing", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.addInitScript(() =>
    localStorage.setItem("averenne.arrival", "seen"),
  );
  await start(page);
  await button(page, "Assemblies").click();
  await button(page, "Airflow").click();
  await button(page, "Parts").click();
  const travel = () =>
    page.evaluate(() => {
      const flow = window.vehicleReading?.().airflow;
      return [flow?.release_left, flow?.release_right];
    });
  await expect.poll(travel).toEqual([0, 0]);
  await part(page, "Left door").click();
  await button(page, "Open door").click();
  await page.waitForFunction(() => {
    const left = window.vehicleReading?.().airflow.release_left ?? 0;
    return left > 0 && left < 1;
  });
  await expect.poll(travel).toEqual([1, 0]);
  await button(page, "Back to parts").click();
  await part(page, "Right door").click();
  await button(page, "Open door").click();
  await expect.poll(travel).toEqual([1, 1]);
  await button(page, "Close door").click();
  await page.waitForFunction(() => {
    const right = window.vehicleReading?.().airflow.release_right ?? 0;
    return right > 0 && right < 1;
  });
  await expect.poll(travel).toEqual([1, 0]);
  await button(page, "Back to parts").click();
  await part(page, "Left door").click();
  await button(page, "Close door").click();
  await expect.poll(travel).toEqual([0, 0]);
});

test("manages active overlays and doors independently after their tools close", async ({
  page,
}) => {
  await start(page);
  const active = page.getByRole("button", { name: /^\d+ Active$/ });
  const panel = page.getByRole("region", { name: "Active inspection" });
  const read = () => page.evaluate(() => window.vehicleReading?.());
  await expect(active).toHaveCount(0);
  for (const door of ["Left door", "Right door"]) {
    await button(page, "Parts").click();
    await part(page, door).click();
    await button(page, "Open door").click();
    await button(page, "Close component controls").click();
  }
  await button(page, "Assemblies").click();
  await button(page, "X-ray").click();
  await button(page, "Airflow").click();
  await button(page, "Close assemblies").click();
  await expect(active).toHaveAccessibleName("4 Active");
  await active.press("Enter");
  await expect(
    panel.getByText("Left door open", { exact: true }),
  ).toBeVisible();
  await expect(
    panel.getByText("Right door open", { exact: true }),
  ).toBeVisible();
  await expect
    .poll(async () => (await read())?.angles.release_left)
    .toBeGreaterThan(0);
  await expect.poll(async () => (await read())?.airflow.release_right).toBe(1);

  await page.keyboard.press("Escape");
  await expect(active).toBeFocused();
  await expect(panel).toBeHidden();
  await active.click();
  await button(page, "Turn off X-ray").click();
  await expect(active).toHaveAccessibleName("3 Active");
  await expect(button(page, "Turn on X-ray")).toBeFocused();
  await button(page, "Turn on X-ray").press("Enter");
  await expect(active).toHaveAccessibleName("4 Active");
  await button(page, "Turn off X-ray").click();

  await button(page, "Close left door").click();
  await expect.poll(async () => (await read())?.airflow.release_left).toBe(0);
  await button(page, "Open left door").click();
  await expect.poll(async () => (await read())?.airflow.release_left).toBe(1);
  await button(page, "Close left door").click();

  await button(page, "Turn off Airflow").click();
  await expect(active).toHaveAccessibleName("1 Active");
  await expect
    .poll(async () => Object.keys((await read())?.airflow ?? {}))
    .toEqual([]);
  await button(page, "Turn on Airflow").click();
  await expect.poll(async () => (await read())?.airflow.release_right).toBe(1);
  await button(page, "Turn off Airflow").click();

  await button(page, "Camera").click();
  await expect(panel).toBeHidden();
  await active.click();
  await expect(panel.locator("li")).toHaveCount(1);
  await button(page, "Close right door").press("Enter");
  await expect(active).toHaveAccessibleName("0 Active");
  await expect(panel).toBeVisible();
  await expect(button(page, "Open right door")).toBeFocused();
  await expect.poll(async () => (await read())?.angles.release_right).toBe(0);
  await page.keyboard.press("Escape");
  await expect(active).toHaveCount(0);
  await expect(panel).toBeHidden();
  await expect(page.locator("canvas")).toBeFocused();

  await button(page, "Assemblies").click();
  await expect(button(page, "X-ray")).toHaveAttribute("aria-pressed", "false");
  await button(page, "Airflow").click();
  await expect(active).toHaveAccessibleName("1 Active");
  await page.getByRole("slider", { name: "Assembly separation" }).fill("30");
  await expect(active).toHaveCount(0);
});

test("drags the cockpit view and exits or returns to the seat from Active", async ({
  page,
}, info) => {
  await start(page);
  const canvas = page.locator("canvas");
  const read = () =>
    page.evaluate(() => {
      const r = window.vehicleReading?.();
      if (!r?.cameraTarget) throw Error("Missing camera");
      const direction = r.cameraTarget.map(
        (value, i) => value - (r.position[i] ?? 0),
      );
      const length = Math.hypot(...direction);
      const [x, y, z] = direction;
      if (x === undefined || y === undefined || z === undefined || !length)
        throw Error("Missing camera direction");
      return {
        eye: r.position,
        direction: [x / length, y / length, z / length] as const,
      };
    });
  const distance = (a: number[], b: number[]) =>
    Math.hypot(...a.map((value, i) => value - (b[i] ?? 0)));
  const exterior = await read();
  await button(page, "Camera").click();
  await page
    .getByRole("combobox", { name: "Perspective", exact: true })
    .click();
  await button(page, "Passenger seat").press("Enter");
  await button(page, "Camera").click();
  const active = button(page, "1 Active");
  await expect(active).toBeVisible();
  await expect(canvas).toHaveAccessibleName(/Cockpit view/);
  const seated = await read();
  const box = await canvas.boundingBox();
  if (!box) throw Error("Missing viewport");
  const x = Math.round(box.x + box.width * 0.4);
  const y = Math.round(box.y + box.height * 0.4);
  if (info.project.use.hasTouch) {
    const session = await page.context().newCDPSession(page);
    await session.send("Input.dispatchTouchEvent", {
      type: "touchStart",
      touchPoints: [{ x, y }],
    });
    await session.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: [{ x: x + 65, y: y + 48 }],
    });
    await session.send("Input.dispatchTouchEvent", {
      type: "touchEnd",
      touchPoints: [],
    });
    await session.detach();
  } else {
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + 65, y + 48, { steps: 6 });
    await page.mouse.up();
  }
  const dragged = await read();
  const [sx, sy, sz] = seated.direction;
  const [dx, dy, dz] = dragged.direction;
  expect(-sz * dx + sx * dz).toBeLessThan(-0.05);
  expect(dy).toBeGreaterThan(sy + 0.05);
  expect(distance(dragged.eye, seated.eye)).toBeLessThan(1e-6);
  await canvas.press("ArrowDown");
  expect((await read()).direction[1]).toBeLessThan(dy);

  await active.click();
  await button(page, "Exit cockpit").click();
  await expect(button(page, "0 Active")).toBeVisible();
  await expect
    .poll(async () => distance((await read()).eye, exterior.eye))
    .toBeLessThan(1e-6);
  await expect(button(page, "Enter cockpit")).toBeFocused();
  await button(page, "Enter cockpit").press("Enter");
  await expect(active).toBeVisible();
  await expect
    .poll(async () => distance((await read()).eye, seated.eye))
    .toBeLessThan(1e-6);
  await button(page, "Exit cockpit").click();
  await button(page, "Close active inspection").click();
  await expect(button(page, "0 Active")).toHaveCount(0);
  await expect(canvas).toBeFocused();
});

test("leaves the cockpit before separating assemblies and blocks seated views until reassembly", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.addInitScript(() =>
    localStorage.setItem("averenne.arrival", "seen"),
  );
  await start(page);
  const seat = async () => {
    await button(page, "Camera").click();
    await page
      .getByRole("combobox", { name: "Perspective", exact: true })
      .click();
    await button(page, "Driver seat").press("Enter");
    await page.waitForFunction(() =>
      (window.vehicleReading?.().position ?? []).every(
        (coordinate, i) =>
          Math.abs(coordinate - ([0.338, 0.895, -0.04][i] ?? 0)) < 0.01,
      ),
    );
    await button(page, "Assemblies").click();
  };
  const separation = page.getByRole("slider", { name: "Assembly separation" });
  const read = () => page.evaluate(() => window.vehicleReading?.());
  await seat();
  const restHeight = (await read())?.centers.body?.[1] ?? 0;
  const trace = await button(page, "Disassemble").evaluate(async (trigger) => {
    const height = window.vehicleReading?.().centers.body?.[1] ?? 0;
    const frames: { raised: boolean; distance: number }[] = [];
    (trigger as HTMLButtonElement).click();
    const end = performance.now() + 3000;
    do {
      await new Promise<void>((resolve) =>
        requestAnimationFrame(() => resolve()),
      );
      const r = window.vehicleReading?.();
      if (!r) throw Error("Missing vehicle");
      frames.push({
        raised: (r.centers.body?.[1] ?? 0) > height + 0.001,
        distance: Math.hypot(...r.position),
      });
    } while (!frames.at(-1)?.raised && performance.now() < end);
    return frames;
  });
  expect(trace.some(({ raised, distance }) => !raised && distance < 2)).toBe(
    true,
  );
  expect(trace.at(-1)?.raised).toBe(true);
  expect(trace.at(-1)?.distance ?? 0).toBeGreaterThan(8);
  await separation.fill("35");
  await button(page, "Camera").click();
  await page
    .getByRole("combobox", { name: "Perspective", exact: true })
    .click();
  await expect(button(page, "Driver seat")).toBeDisabled();
  await expect(button(page, "Passenger seat")).toBeDisabled();
  await page.keyboard.press("Escape");
  await button(page, "Camera").click();

  await button(page, "Assemblies").click();
  await separation.fill("0");
  await expect
    .poll(async () => (await read())?.centers.body?.[1])
    .toBeCloseTo(restHeight, 5);
  await button(page, "Close assemblies").click();
  await seat();
  await separation.fill("50");
  await expect(separation).toHaveValue("50");
  await expect
    .poll(async () => (await read())?.centers.body?.[1] ?? 0)
    .toBeGreaterThan(restHeight + 0.1);
  expect(Math.hypot(...((await read())?.position ?? []))).toBeGreaterThan(8);
});

test("closing a moving focus releases its composition and keeps subsequent selections stationary", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.addInitScript(() =>
    localStorage.setItem("averenne.arrival", "seen"),
  );
  await start(page);
  const read = () =>
    page.evaluate(() => {
      const r = window.vehicleReading?.();
      if (!r) throw Error("Missing camera");
      return {
        target: r.cameraTarget,
        eye: r.position,
        x: r.projection[8],
        y: r.projection[9],
      };
    });
  await button(page, "Parts").click();
  const viewport = page.viewportSize();
  const list = await page
    .getByRole("region", { name: "Parts", exact: true })
    .boundingBox();
  const header = await page.locator(".exhibition-header").boundingBox();
  if (!viewport || !list || !header) throw Error("Missing Parts layout");
  const portrait = viewport.width < 580;
  const center = portrait
    ? (header.height + list.y - 10) / 2
    : (list.x + list.width + viewport.width) / 2;
  const expectPartsFraming = () =>
    expect
      .poll(async () => {
        const view = await read();
        return portrait
          ? ((1 + (view.y ?? 0)) * viewport.height) / 2
          : ((1 - (view.x ?? 0)) * viewport.width) / 2;
      })
      .toBeCloseTo(center, 0);
  await expectPartsFraming();
  await part(page, "Taillights").click();
  const before = await read();
  await button(page, "Focus").click();
  await expect
    .poll(async () => (await read()).target)
    .not.toEqual(before.target);
  await button(page, "Back to parts").click();
  const stopped = await read();
  await expectPartsFraming();
  await part(page, "Exterior").click();
  await expect(activePart(page)).toBeVisible();
  await button(page, "Garage").click();
  const end = await read();
  expect(end.target).toEqual(stopped.target);
  await button(page, "Garage").click();
  await expect
    .poll(async () => {
      const view = await read();
      return [view.x, view.y];
    })
    .toEqual([0, 0]);
  for (const [i, from] of stopped.eye.entries())
    expect(end.eye[i]).toBeCloseTo(from, 9);
});

test("Location frames the car beside its animated list and reveals the latest room", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.addInitScript(() =>
    localStorage.setItem("averenne.arrival", "seen"),
  );
  await start(page);
  const pose = () =>
    page.evaluate(() => {
      const r = window.vehicleReading?.();
      if (!r) throw Error("Missing camera");
      return {
        target: r.cameraTarget,
        position: r.position,
        shift: r.projection[8] ?? 0,
      };
    });
  const home = await pose();
  await button(page, "Location").click();
  const panel = page.getByRole("region", { name: "Location gallery" });
  const choices = panel.getByRole("button", {
    name: /Architectural|Gallery|Coastal Overlook/,
  });
  const boxes = await choices.evaluateAll((nodes) =>
    nodes.map((n) => {
      if (!(n instanceof HTMLElement)) throw Error("Missing location choice");
      return { left: n.offsetLeft, top: n.offsetTop };
    }),
  );
  expect(boxes.map((b) => b.left)).toEqual([
    boxes[0]?.left,
    boxes[0]?.left,
    boxes[0]?.left,
  ]);
  expect(boxes[2]?.top).toBeGreaterThan(boxes[1]?.top ?? 0);
  const width = page.viewportSize()?.width ?? 0;
  await expect
    .poll(() =>
      panel.evaluate((node) =>
        Number(getComputedStyle(node).getPropertyValue("--location-travel")),
      ),
    )
    .toBe(1);
  const box = await panel.boundingBox();
  if (!box || !width) throw Error("Missing location dimensions");
  expect(box.x).toBeLessThan(50);
  await expect
    .poll(async () => ((1 - (await pose()).shift) * width) / 2)
    .toBeCloseTo((box.x + box.width + width) / 2, 0);
  expect((await pose()).target).toEqual(home.target);

  const dissolve = page.locator(".scene-dissolve");
  const opacity = () =>
    dissolve.evaluate((layer) => Number(getComputedStyle(layer).opacity));
  await button(page, "Gallery").click();
  expect(await opacity()).toBeGreaterThan(0);
  await button(page, "Coastal Overlook").click();
  await expect(
    page.getByRole("region", { name: "Coastal Overlook environment" }),
  ).toBeVisible();
  await page.waitForFunction(() => {
    const layer = document.querySelector("[data-room-reveal]");
    if (!layer) return false;
    const edge = parseFloat(getComputedStyle(layer).maskPosition);
    return edge > 1 && edge < 99;
  });
  expect((await pose()).position).toEqual(home.position);
  await expect.poll(opacity).toBe(0);
  await expect(button(page, "Coastal Overlook")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await page.keyboard.press("Escape");
  await expect(panel).toHaveCount(0);
  await expect(page.locator(".location-surface")).toHaveCount(0);
  await expect(button(page, "Location")).toBeFocused();
  await expect.poll(async () => (await pose()).shift).toBe(0);
  await expect
    .poll(async () =>
      Math.hypot(
        ...(await pose()).position.map(
          (value, i) => value - (home.position[i] ?? 0),
        ),
      ),
    )
    .toBeLessThan(1e-7);
  const restored = await pose();
  expect(restored.target).toEqual(home.target);
  for (const [i, value] of home.position.entries())
    expect(restored.position[i]).toBeCloseTo(value, 8);

  await page.emulateMedia({ reducedMotion: "reduce" });
  await button(page, "Location").click();
  await button(page, "Gallery").click();
  await expect(
    page.getByRole("region", { name: "Gallery environment" }),
  ).toBeVisible();
  await expect.poll(opacity).toBe(0);
});

test("Location and the rendered subject retrace the same path after idle and on reversal", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.addInitScript(() =>
    localStorage.setItem("averenne.arrival", "seen"),
  );
  await start(page);
  const trace = await page.evaluate(async () => {
    const trigger = document.querySelector<HTMLButtonElement>(
      ".exhibition-header nav button",
    );
    if (!trigger) throw Error("Missing Location trigger");
    const sample = () => {
      const r = window.vehicleReading?.();
      const panel = document.querySelector<HTMLElement>(".location-gallery");
      if (!r) throw Error("Missing camera");
      return {
        shift: r.projection[8] ?? 0,
        scale: r.projection[0] ?? 0,
        panel: panel?.getBoundingClientRect().left ?? null,
      };
    };
    const next = () =>
      new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
    async function collect(done: () => boolean) {
      const frames = [sample()];
      while (!done()) {
        await next();
        frames.push(sample());
      }
      frames.push(sample());
      return frames;
    }
    // The renderer is on demand. An idle interval longer than the entire travel
    // reproduces the previous single-frame jump.
    await new Promise((resolve) => setTimeout(resolve, 1100));
    const start = sample();
    trigger.click();
    const progress = () =>
      Number(
        document
          .querySelector<HTMLElement>(".location-gallery")
          ?.style.getPropertyValue("--location-travel") || 0,
      );
    const open = await collect(() => progress() === 1);
    await new Promise((resolve) => setTimeout(resolve, 1100));
    trigger.click();
    const retreat = await collect(() => progress() < 0.55);
    trigger.click();
    const returnTrip = await collect(() => progress() === 1);
    trigger.click();
    const close = await collect(
      () => !document.querySelector(".location-gallery"),
    );
    return { start, open, retreat, returnTrip, close };
  });
  const end = trace.open.at(-1);
  const off = trace.open.find((f) => f.panel !== null);
  if (!end || end.panel === null || !off || off.panel === null)
    throw Error("Missing drawer endpoints");
  for (const leg of [
    trace.open,
    trace.retreat,
    trace.returnTrip,
    trace.close,
  ]) {
    for (let i = 1; i < leg.length; i++) {
      const prev = leg[i - 1],
        frame = leg[i];
      if (!frame || !prev) throw Error("Missing transition sample");
      const fraction = frame.shift / end.shift;
      expect(
        Math.abs(frame.shift - prev.shift) / Math.abs(end.shift),
      ).toBeLessThan(0.2);
      expect(
        (frame.scale - trace.start.scale) / (end.scale - trace.start.scale),
      ).toBeCloseTo(fraction, 3);
      if (frame.panel !== null)
        expect((frame.panel - off.panel) / (end.panel - off.panel)).toBeCloseTo(
          fraction,
          2,
        );
    }
  }
  expect(trace.close.at(-1)?.shift).toBe(trace.start.shift);
  expect(trace.close.at(-1)?.scale).toBe(trace.start.scale);
});

test("shares the drawer slot and holds the camera framing through tool handoffs", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.addInitScript(() =>
    localStorage.setItem("averenne.arrival", "seen"),
  );
  await start(page);
  const trace = await page.evaluate(async () => {
    const navigation = document.querySelectorAll<HTMLButtonElement>(
      ".exhibition-header nav button",
    );
    const sample = () => {
      const rig = window.vehicleReading?.();
      const drawers =
        document.querySelectorAll<HTMLElement>(".showroom-drawer");
      const drawer = drawers[0];
      if (!rig) throw Error("Missing camera");
      return {
        name: drawer?.className ?? "",
        dock: drawer
          ?.querySelector(".drawer-body")
          ?.getBoundingClientRect()
          .toJSON(),
        progress: Number(
          drawer?.style.getPropertyValue("--drawer-travel") ?? 0,
        ),
        count: drawers.length,
        chromeOpacity: [...document.querySelectorAll(".location-chrome")].map(
          (element) => Number(getComputedStyle(element).opacity),
        ),
        eye: rig.position,
        projection: rig.projection,
      };
    };
    const next = () =>
      new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
    const open = async (name: string) => {
      while (true) {
        await next();
        const frame = sample();
        if (frame.name.includes(name) && frame.progress === 1) return frame;
      }
    };
    const settled = async (
      record?: (frame: ReturnType<typeof sample>) => void,
    ) => {
      let previous = sample(),
        steady = 0;
      while (steady < 4) {
        await next();
        const frame = sample();
        record?.(frame);
        steady = frame.projection.every((v, i) => v === previous.projection[i])
          ? steady + 1
          : 0;
        previous = frame;
      }
      return previous;
    };
    const home = sample();
    navigation[2]?.click();
    await open("camera-surface");
    const camera = await settled();
    navigation[3]?.click();
    const handoff = [];
    let garage = sample();
    do {
      await next();
      garage = sample();
      handoff.push(garage);
    } while (!garage.name.includes("garage-surface") || garage.progress !== 1);
    garage = await settled((frame) => handoff.push(frame));
    // From the shared slot, the camera should travel directly to Location.
    navigation[0]?.click();
    const across = [];
    let location = sample();
    do {
      await next();
      location = sample();
      across.push(location);
    } while (
      !location.name.includes("location-surface") ||
      location.progress !== 1
    );
    // Rapid selection still takes the direct path out of Location.
    navigation[2]?.click();
    navigation[1]?.click();
    const departure = [];
    let assembly = sample();
    do {
      await next();
      assembly = sample();
      departure.push(assembly);
    } while (
      !assembly.name.includes("assemblies-surface") ||
      assembly.progress !== 1
    );
    assembly = await settled();
    navigation[1]?.click();
    while (sample().count) await next();
    const restored = sample();
    return {
      home,
      camera,
      garage,
      location,
      assembly,
      handoff,
      across,
      departure,
      restored,
    };
  });

  expect(trace.camera.projection).not.toEqual(trace.home.projection);
  for (const drawer of [trace.garage, trace.assembly]) {
    expect(drawer.dock).toEqual(trace.camera.dock);
    expect(drawer.eye).toEqual(trace.home.eye);
  }
  expect(trace.assembly.projection).toEqual(trace.garage.projection);
  expect(trace.garage.projection).not.toEqual(trace.camera.projection);
  for (const frame of trace.handoff) {
    expect(frame.count).toBe(1);
    expect(frame.progress).toBe(1);
    for (const i of [0, 5, 8, 9]) {
      const start = trace.camera.projection[i] ?? 0;
      const end = trace.garage.projection[i] ?? 0;
      expect(frame.projection[i] ?? 0).toBeGreaterThanOrEqual(
        Math.min(start, end) - 0.00001,
      );
      expect(frame.projection[i] ?? 0).toBeLessThanOrEqual(
        Math.max(start, end) + 0.00001,
      );
    }
  }
  expect(
    trace.handoff.some((frame) =>
      [0, 5, 8, 9].some((i) => {
        const start = trace.camera.projection[i] ?? 0;
        const end = trace.garage.projection[i] ?? 0;
        const fraction = ((frame.projection[i] ?? 0) - start) / (end - start);
        return fraction > 0.2 && fraction < 0.8;
      }),
    ),
  ).toBe(true);
  const x = (projection: number[]) => projection[8] ?? 0;
  const startShift = x(trace.garage.projection);
  const endShift = x(trace.across.at(-1)?.projection ?? []);
  // Samples advance in one direction from the right/bottom dock to the left dock.
  for (const [i, frame] of trace.across.entries()) {
    expect(frame.count).toBeLessThanOrEqual(1);
    expect(frame.chromeOpacity.every((value) => value === 0)).toBe(true);
    expect(x(frame.projection)).toBeLessThanOrEqual(
      x(trace.across[i - 1]?.projection ?? trace.garage.projection) + 0.00001,
    );
  }
  expect(
    trace.across.some((frame) => {
      const fraction =
        (x(frame.projection) - startShift) / (endShift - startShift);
      return fraction > 0.2 && fraction < 0.8;
    }),
  ).toBe(true);
  for (const [i, frame] of trace.departure.entries()) {
    expect(frame.count).toBeLessThanOrEqual(1);
    expect(frame.name).not.toContain("camera-surface");
    expect(x(frame.projection)).toBeGreaterThanOrEqual(
      x(trace.departure[i - 1]?.projection ?? trace.location.projection) -
        0.00001,
    );
  }
  expect(
    trace.departure.some((frame) => {
      const fraction =
        (x(frame.projection) - endShift) / (startShift - endShift);
      return fraction > 0.2 && fraction < 0.8;
    }),
  ).toBe(true);
  expect(trace.restored.projection).toEqual(trace.home.projection);
  await expect(button(page, "Assemblies")).toBeFocused();
});

test("keeps drawer titles plain and limits airflow to an assembled vehicle", async ({
  page,
}) => {
  await start(page);
  for (const [tool, title] of [
    ["Location", "Location"],
    ["Camera", "Photography"],
    ["Garage", "Garage"],
    ["Assemblies", "Assemblies"],
  ] as const) {
    await button(page, tool).click();
    const heading = page.getByRole("heading", { name: title, exact: true });
    await expect(heading).toBeVisible();
    await expect(heading.locator("..").locator(":scope > svg")).toHaveCount(0);
  }

  const slider = page.getByRole("slider", { name: "Assembly separation" });
  const airflow = button(page, "Airflow");
  const flow = () =>
    page.evaluate(
      () => Object.keys(window.vehicleReading?.().airflow ?? {}).length,
    );
  await airflow.click();
  await expect.poll(flow).toBeGreaterThan(0);
  await slider.fill("1");
  await expect(slider).toHaveAttribute("aria-valuetext", "1%");
  await expect(airflow).toBeDisabled();
  await expect(airflow).toHaveAttribute("aria-pressed", "false");
  await expect.poll(flow).toBe(0);
  const aligned = await slider.evaluate((input) => {
    const label = input.closest("label");
    const output = label?.querySelector("output");
    const text = label?.firstChild;
    if (!label || !output || !text) return false;
    const range = document.createRange();
    range.selectNodeContents(text);
    const a = range.getBoundingClientRect();
    const b = output.getBoundingClientRect();
    return (
      a.right < b.left &&
      a.top < b.bottom &&
      b.top < a.bottom &&
      Math.abs(
        input.getBoundingClientRect().width -
          label.getBoundingClientRect().width,
      ) < 1
    );
  });
  expect(aligned).toBe(true);

  await slider.fill("0");
  await expect(airflow).toBeEnabled();
  await expect.poll(flow).toBe(0);
  await airflow.click();
  await button(page, "Disassemble").click();
  await expect(slider).toHaveValue("100");
  await expect(airflow).toBeDisabled();
  await expect.poll(flow).toBe(0);
  await button(page, "Reassemble").click();
  await expect(slider).toHaveValue("0");
  await expect(airflow).toBeEnabled();
  await expect(airflow).toHaveAttribute("aria-pressed", "false");
});

test("opens Parts selections in the list dock and hotspot selections at the bottom right", async ({
  page,
}, info) => {
  await start(page);
  const viewport = page.viewportSize();
  if (!viewport) throw Error("Missing viewport");
  const model = await page.locator(".vehicle-title").boundingBox();
  const partsButton = await button(page, "Parts").boundingBox();
  if (!model || !partsButton) throw Error("Missing showroom labels");
  expect(partsButton.x).toBeLessThan(viewport.width / 2);
  expect(model.x).toBeGreaterThan(viewport.width / 2);
  await button(page, "Parts").click();
  const list = page.getByRole("region", { name: "Parts", exact: true });
  const editor = activePart(page);
  const listBounds = await list.boundingBox();
  if (!listBounds) throw Error("Missing Parts placement");

  for (const label of ["Exterior", "Taillights"]) {
    await part(page, label).click();
    await expect(
      page.locator('.part-overlay[data-part-dock="left"][data-positioned]'),
    ).toBeVisible();
    const box = await editor.boundingBox();
    if (!box) throw Error("Missing part editor");
    expect(box.x).toBeCloseTo(listBounds.x, 0);
    expect(box.y + box.height).toBeCloseTo(listBounds.y + listBounds.height, 0);
    await button(page, "Back to parts").click();
    await expect(part(page, label)).toBeFocused();
  }

  if (info.project.name === "desktop") {
    await button(page, "Assemblies").click();
  }
  await button(page, "Hotspots").click();
  const hotspot = page.locator(".discovery-pin:not([hidden])").first();
  await expect(hotspot).toBeVisible();
  const grouped = await hotspot.evaluate(
    (node) => (node.getAttribute("data-members") ?? "").split(" ").length > 1,
  );
  await hotspot.click();
  if (grouped)
    await page
      .getByRole("region", { name: "Nearby parts", exact: true })
      .locator(".index-scroll button")
      .first()
      .click();
  await expect(
    page.locator('.part-overlay[data-part-dock="right"][data-positioned]'),
  ).toBeVisible();
  const box = await editor.boundingBox();
  if (!box) throw Error("Missing hotspot placement");
  expect(viewport.height - box.y - box.height).toBeLessThan(50);
  expect(viewport.width - box.x - box.width).toBeLessThan(50);
  if (info.project.name === "desktop") {
    await expect(list).toBeVisible();
    const assembly = await page
      .getByRole("region", { name: "Assembly instrument" })
      .boundingBox();
    const left = await list.boundingBox();
    if (!assembly || !left) throw Error("Missing concurrent controls");
    expect(box.x).toBeGreaterThan(viewport.width / 2);
    expect(box.x).toBeGreaterThan(left.x + left.width);
    expect(box.y).toBeGreaterThanOrEqual(assembly.y + assembly.height);
    const middle = (left.x + left.width + assembly.x) / 2;
    await expect
      .poll(() =>
        page.evaluate(
          () =>
            ((1 - (window.vehicleReading?.().projection[8] ?? 0)) *
              innerWidth) /
            2,
        ),
      )
      .toBeCloseTo(middle, 0);
  } else {
    await expect(list).toBeHidden();
  }
  await button(page, "Close component controls").click();
  await expect(list).toBeVisible();
});

test("keeps an existing Parts list through Assemblies and closes a list opened inside it", async ({
  page,
}) => {
  await start(page);
  const list = page.getByRole("region", { name: "Parts", exact: true });
  const assemblies = page.getByRole("region", { name: "Assembly instrument" });
  await button(page, "Parts").click();
  await button(page, "Assemblies").click();
  await expect(page.locator(".assemblies-surface")).toHaveCSS(
    "--drawer-travel",
    "1",
  );
  const left = await list.boundingBox();
  const right = await assemblies.boundingBox();
  if (!left || !right) throw Error("Expected both docks");
  expect(
    left.x + left.width <= right.x || left.y + left.height <= right.y,
  ).toBe(true);
  await button(page, "Close assemblies").click();
  await expect(assemblies).toBeHidden();
  await expect(list).toBeVisible();

  await button(page, "Assemblies").click();
  await button(page, "Camera").click();
  await expect(list).toBeHidden();
  await button(page, "Camera").click();

  await button(page, "Assemblies").click();
  await expect(list).toBeHidden();
  await button(page, "Parts").click();
  await expect(list).toBeVisible();
  await button(page, "Close assemblies").click();
  await expect(assemblies).toBeHidden();
  await expect(list).toBeHidden();
});

test("clears Parts before Location enters while framing the car continuously", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.addInitScript(() =>
    localStorage.setItem("averenne.arrival", "seen"),
  );
  await start(page);
  const list = page.getByRole("region", { name: "Parts", exact: true });
  const assemblies = page.getByRole("region", { name: "Assembly instrument" });
  const location = page.getByRole("region", { name: "Location gallery" });
  for (const shared of [false, true]) {
    await button(page, "Parts").click();
    if (shared) await button(page, "Assemblies").click();
    await expect(list).toBeVisible();
    await expect
      .poll(() => list.evaluate((el) => getComputedStyle(el).clipPath))
      .toBe("inset(0px round 13px)");
    if (shared)
      await expect
        .poll(() =>
          assemblies.evaluate((el) =>
            getComputedStyle(
              el.closest(".showroom-drawer") ?? el,
            ).getPropertyValue("--drawer-travel"),
          ),
        )
        .toBe("1");
    const trace = await button(page, "Location").evaluate(async (trigger) => {
      function panel(selector: string) {
        const el = document.querySelector(selector);
        if (!el) return null;
        const style = getComputedStyle(el);
        if (style.visibility !== "visible" || Number(style.opacity) < 0.01)
          return null;
        const rect = el.getBoundingClientRect();
        return rect.right > 0 &&
          rect.bottom > 0 &&
          rect.left < innerWidth &&
          rect.top < innerHeight
          ? rect
          : null;
      }
      function sample() {
        const parts = panel(".parts-surface .part-library");
        const incoming = panel(".location-gallery");
        return {
          parts: !!parts,
          location: !!incoming,
          overlap: !!(
            parts &&
            incoming &&
            parts.left < incoming.right &&
            incoming.left < parts.right &&
            parts.top < incoming.bottom &&
            incoming.top < parts.bottom
          ),
          projection: window.vehicleReading?.().projection.slice(8, 10) ?? [],
        };
      }
      const frames = [sample()];
      (trigger as HTMLButtonElement).click();
      const start = performance.now();
      do {
        await new Promise<void>((resolve) =>
          requestAnimationFrame(() => resolve()),
        );
        frames.push(sample());
      } while (performance.now() - start < 800);
      return frames;
    });
    expect(trace[0]?.parts).toBe(true);
    expect(trace.at(-1)?.location).toBe(true);
    expect(trace.some((frame) => frame.overlap)).toBe(false);
    expect(
      new Set(trace.map((frame) => frame.projection.join(","))).size,
    ).toBeGreaterThan(3);
    await expect(location).toBeVisible();
    await expect(list).toBeHidden();
    await button(page, "Close location").click();
    await expect(location).toBeHidden();
  }
});

test("holds the brake editor dock steady while its content grows and shrinks", async ({
  page,
}) => {
  await start(page);
  await button(page, "Assemblies").click();
  await button(page, "Parts").click();
  await part(page, "Left rear brake").click();
  const editor = activePart(page);
  await expect(
    editor.getByRole("heading", { name: "Left rear brake" }),
  ).toBeVisible();
  await expect(page.locator(".part-overlay[data-positioned]")).toHaveCount(1);

  const trace = await editor.evaluate(async (panel) => {
    const overlay = panel.closest<HTMLElement>(".part-overlay");
    const note = panel.querySelector(".part-note");
    if (!overlay || !note) throw Error("Missing brake note");
    const nextFrame = () =>
      new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
    const alignTop = !!panel.closest("[data-parts-at-top]");
    const sample = () => {
      const b = panel.getBoundingClientRect();
      return {
        x: b.x,
        edge: alignTop ? b.top : b.bottom,
        height: b.height,
        limit: overlay.style.getPropertyValue("--panel-limit"),
      };
    };
    const initial = sample();
    const original = note.textContent;
    note.textContent = Array(16).fill(original).join(" ");
    const expanded = [];
    for (let i = 0; i < 12; i++) {
      await nextFrame();
      expanded.push(sample());
    }
    note.textContent = original;
    const restored = [];
    for (let i = 0; i < 12; i++) {
      await nextFrame();
      restored.push(sample());
    }
    return { initial, expanded, restored };
  });

  expect(trace.expanded.at(-1)?.height).toBeGreaterThan(trace.initial.height);
  for (const frame of [...trace.expanded, ...trace.restored]) {
    expect(frame.x).toBeCloseTo(trace.initial.x, 1);
    expect(frame.edge).toBeCloseTo(trace.initial.edge, 1);
    expect(frame.limit).toBe(trace.initial.limit);
  }
  expect(trace.restored.at(-1)?.height).toBeCloseTo(trace.initial.height, 1);
});

test("keeps component controls available through focus, isolation, and visibility changes", async ({
  page,
}) => {
  await start(page);
  const editor = activePart(page);
  const focus = editor.getByRole("button", { name: "Focus", exact: true });
  const selectBrake = async () => {
    await button(page, "Parts").click();
    await part(page, "Left rear brake").click();
  };

  await selectBrake();
  await expect(button(page, "Isolate")).toBeVisible();
  await expect(button(page, "Hide part")).toBeVisible();
  await focus.click();
  await expect(button(page, "Isolate")).toHaveAttribute(
    "aria-pressed",
    "false",
  );
  await expect(button(page, "Hide part")).toBeVisible();

  await button(page, "Isolate").click();
  await expect(button(page, "Show vehicle")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await button(page, "Show vehicle").click();
  await expect(button(page, "Isolate")).toBeVisible();
  await button(page, "Hide part").click();
  await expect(focus).toBeDisabled();
  await expect(button(page, "Show part")).toBeVisible();

  await button(page, "Close component controls").click();
  await selectBrake();
  const show = button(page, "Show part");
  await expect(show).toBeVisible();
  await show.press("Enter");
  await expect(button(page, "Hide part")).toBeFocused();
  await expect(focus).toBeEnabled();
});

test("zooms beyond the previous limit in every public location", async ({
  page,
}) => {
  await start(page);
  const canvas = page.locator("canvas");
  const read = () =>
    page.evaluate(() => {
      const reading = window.vehicleReading?.();
      if (!reading?.cameraTarget) throw Error("Missing camera diagnostics");
      const target = reading.cameraTarget;
      return {
        radius: Math.hypot(
          ...reading.position.map(
            (value, index) => value - (target[index] ?? 0),
          ),
        ),
        lens: reading.focalLength,
      };
    });
  for (const [room, minimum] of [
    ["Architectural", 20],
    ["Gallery", 12],
    ["Coastal Overlook", 20],
  ] as const) {
    if (room !== "Architectural") {
      await button(page, "Location").click();
      await button(page, room).click();
      await expect(
        page.getByRole("region", { name: `${room} environment`, exact: true }),
      ).toBeVisible();
      await button(page, "Close location").click();
    }
    const initial = await read();
    for (let i = 0; i < 10; i++) await canvas.press("-");
    const wide = await read();
    expect(wide.radius).toBeGreaterThan(minimum);
    expect(wide.lens).toBe(initial.lens);
    await canvas.press("-");
    expect((await read()).radius).toBeCloseTo(wide.radius, 6);
    await canvas.press("Home");
    expect((await read()).radius).toBeCloseTo(initial.radius, 6);
  }
});

test("clears foreground architecture without changing the wide orbit or pan", async ({
  page,
}) => {
  await start(page);
  const canvas = page.locator("canvas");
  const read = () =>
    page.evaluate(() => {
      const r = window.vehicleReading?.();
      if (!r?.cameraTarget) throw Error("Missing camera diagnostics");
      return {
        target: r.cameraTarget,
        radius: Math.hypot(
          ...r.position.map((value, i) => value - (r.cameraTarget?.[i] ?? 0)),
        ),
        cutaways: r.foregroundCutaways,
        lens: r.focalLength,
      };
    });
  const home = await read();
  expect(home.cutaways).toBe(0);
  for (let i = 0; i < 16; i++) await canvas.press("-");
  const wide = await read();
  expect(wide.radius).toBeGreaterThan(14);
  for (let i = 0; i < 52 && (await read()).cutaways === 0; i++) {
    await canvas.press("ArrowLeft");
    await page.evaluate(() => new Promise(requestAnimationFrame));
  }
  const cutaway = await read();
  expect(cutaway.cutaways).toBeGreaterThan(0);
  expect(cutaway.radius).toBeCloseTo(wide.radius, 6);
  expect(cutaway.target).toEqual(wide.target);
  expect(cutaway.lens).toBe(wide.lens);
  await canvas.press("Shift+ArrowRight");
  const pan = await read();
  expect(pan.target).not.toEqual(wide.target);
  expect(pan.radius).toBeCloseTo(wide.radius, 6);
  await canvas.press("Home");
  await expect.poll(async () => (await read()).cutaways).toBe(0);
  expect((await read()).radius).toBeCloseTo(home.radius, 6);
});

test("zooming out after component focus returns to a stable vehicle orbit", async ({
  page,
}) => {
  await start(page);
  const target = () =>
    page.evaluate(() => window.vehicleReading?.().cameraTarget);
  const home = await target();
  await button(page, "Parts").click();
  await part(page, "Left rear brake").click();
  await activePart(page)
    .getByRole("button", { name: "Focus", exact: true })
    .click();
  await expect.poll(target).not.toEqual(home);
  const canvas = page.locator("canvas");
  for (let i = 0; i < 32; i++) await canvas.press("-");
  await expect
    .poll(async () => {
      const current = await target();
      if (!current || !home) throw Error("Missing orbit target");
      return Math.hypot(...current.map((v, i) => v - (home[i] ?? 0)));
    })
    .toBeLessThan(0.000001);
  const centered = await target();
  await canvas.press("ArrowRight");
  expect(await target()).toEqual(centered);
  await canvas.press("Shift+ArrowRight");
  const panned = await target();
  expect(panned).not.toEqual(centered);
  await canvas.press("ArrowLeft");
  expect(await target()).toEqual(panned);
});

test("Parts centers the vehicle beside the list or above it on compact screens", async ({
  page,
}) => {
  await start(page);
  const viewport = page.viewportSize();
  if (!viewport) throw Error("Missing viewport");
  const read = () =>
    page.evaluate(() => {
      const r = window.vehicleReading?.();
      if (!r) throw Error("Missing camera");
      return {
        projection: r.projection,
        eye: r.position,
        pivot: r.cameraTarget,
      };
    });
  const home = await read();
  await button(page, "Parts").click();
  const list = page.getByRole("region", { name: "Parts", exact: true });
  const box = await list.boundingBox();
  const header = await page.locator(".exhibition-header").boundingBox();
  if (!box || !header) throw Error("Missing Parts layout");
  if (viewport.width < 580) {
    await expect
      .poll(
        async () =>
          ((1 + ((await read()).projection[9] ?? 0)) * viewport.height) / 2,
      )
      .toBeCloseTo((header.height + box.y - 10) / 2, 0);
  } else {
    await expect
      .poll(
        async () =>
          ((1 - ((await read()).projection[8] ?? 0)) * viewport.width) / 2,
      )
      .toBeCloseTo((box.x + box.width + viewport.width) / 2, 0);
  }

  const open = await read();
  expect(open.eye).toEqual(home.eye);
  expect(open.pivot).toEqual(home.pivot);
  await part(page, "Left rear brake").click();
  await expect(activePart(page)).toBeVisible();
  expect(await read()).toEqual(open);

  await button(page, "Close component controls").click();
  await expect.poll(read).toEqual(home);
});

test("expands the Parts button into its panel and reverses to the same footprint", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.addInitScript(() =>
    localStorage.setItem("averenne.arrival", "seen"),
  );
  await start(page);
  const trigger = button(page, "Parts");
  const corner = await trigger.boundingBox();
  if (!corner) throw Error("Missing Parts button");
  await trigger.click();
  const list = page.getByRole("region", { name: "Parts", exact: true });
  await expect(trigger).toHaveCount(0);
  await expect
    .poll(() => list.evaluate((node) => getComputedStyle(node).clipPath))
    .toBe("inset(0px round 13px)");
  const panel = await list.boundingBox();
  if (!panel) throw Error("Missing Parts panel");
  expect(panel.x).toBeCloseTo(corner.x, 1);
  expect(panel.y + panel.height).toBeCloseTo(corner.y + corner.height, 1);
  const close = await list
    .getByRole("button", { name: "Close parts" })
    .evaluate(async (node) => {
      const panel = node.closest(".part-library");
      if (!panel || !(node instanceof HTMLButtonElement))
        throw Error("Missing Parts close control");
      const frames = [];
      node.click();
      const start = performance.now();
      do {
        await new Promise<void>((resolve) =>
          requestAnimationFrame(() => resolve()),
        );
        const style = getComputedStyle(panel);
        frames.push([style.visibility, style.clipPath] as const);
      } while (
        frames.at(-1)?.[0] === "visible" &&
        performance.now() - start < 1000
      );
      return frames;
    });
  expect(new Set(close.map(([, clip]) => clip)).size).toBeGreaterThan(2);
  expect(close.at(-1)?.[1]).toContain("100% - 44px");
  await expect(trigger).toBeFocused();
  expect(await trigger.boundingBox()).toEqual(corner);
});
