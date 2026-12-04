import { chromium, firefox, webkit, expect } from "@playwright/test";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { performance } from "node:perf_hooks";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const url = process.env.STUDY_URL ?? "http://127.0.0.1:4368";
const dir = process.env.REVIEW_DIR ?? "docs/reviews/readiness";
const name = process.env.ENGINE ?? "chromium";
const engine = { chromium, firefox, webkit }[name];
if (!engine) throw Error("Unknown engine");
await mkdir(dir, { recursive: true });
const browser = await engine.launch(
  name === "chromium"
    ? {
        channel: "chromium",
        args:
          process.platform === "darwin"
            ? ["--enable-gpu", "--use-angle=metal"]
            : [],
      }
    : { headless: name !== "firefox" },
);
const result = {
  engine: name,
  version: browser.version(),
  checks: [],
  accessibility: [],
  errors: [],
};
const page = await browser.newPage({
  viewport: { width: 1440, height: 900 },
  acceptDownloads: true,
  reducedMotion: "reduce",
  deviceScaleFactor: 1.5,
});
page.setDefaultTimeout(20000);
page.on("pageerror", (e) => result.errors.push(e.message));
const btn = (text) => page.getByRole("button", { name: text, exact: true });
const click = (text) => btn(text).click();
const read = () => page.evaluate(() => window.vehicleReading?.());
async function audit(mode) {
  if (name !== "chromium") return;
  if (!(await page.evaluate(() => !!window.axe)))
    await page.addScriptTag({ path: require.resolve("axe-core/axe.min.js") });
  const finding = await page.evaluate(async () => {
    const { violations, incomplete } = await window.axe.run(document, {
      runOnly: {
        type: "tag",
        values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"],
      },
    });
    return {
      violations: violations.map((v) => ({
        id: v.id,
        targets: v.nodes.map((n) => n.target),
      })),
      incomplete: incomplete.map((v) => ({
        id: v.id,
        targets: v.nodes.map((n) => n.target),
      })),
    };
  });
  result.accessibility.push({ mode, ...finding });
}
async function record(label, fn) {
  await fn();
  result.checks.push(label);
}
try {
  await page.goto(`${url}/?classic&measure`);
  await page.waitForFunction(
    () => window.vehicleReading?.().frames > 0,
    undefined,
    { timeout: 90000 },
  );
  const first = await read();
  result.first = {
    ms: first.firstFrameMs,
    glbBytes: first.assetBytes,
    decodeMs: first.decodeMs,
    geometryBytes: first.geometryBytes,
    triangles: first.triangles,
    draws: first.draws,
  };
  await audit("Showroom");
  await record("Room change, material edits and history", async () => {
    await click("Gallery");
    await click("Configure");
    await click("Atlantic Blue");
    const blue = (await read()).colors.finish;
    await click("Undo");
    expect((await read()).colors.finish).not.toBe(blue);
    await click("Redo");
    expect((await read()).colors.finish).toBe(blue);
  });
  await audit("Configure");
  await record("Assembly playback, isolation and restoration", async () => {
    await click("Inspect");
    await click("Assemblies");
    await click("Disassemble");
    await expect(page.getByLabel("Assembly separation")).toHaveValue("100");
    await click("Powertrain & drive");
    await click("Isolate");
    await click("Restore inspection");
    await expect(page.getByLabel("Assembly separation")).toHaveValue("0");
  });
  await audit("Inspect");
  await record(
    "Saved build, duplicate, compare, share and restart",
    async () => {
      await click("Builds");
      await page.getByLabel("Build name").fill("Release blue");
      await click("Save current build");
      await btn("Release blue").waitFor();
      await click("Duplicate");
      await btn("Release blue copy").waitFor();
      await click("Compare builds");
      await click("Exit comparison");
      await click("Share current build");
      const link = await page.getByLabel("Build link").inputValue();
      await page.reload();
      await click("Builds");
      await click("Release blue");
      await click("Restore build");
      await expect(btn("Gallery")).toHaveAttribute("aria-pressed", "true");
      const color = (await read()).colors.finish;
      await page.goto(link.replace("/#", "/?classic&measure#"));
      await expect(
        page.getByText("Build restored.", { exact: true }),
      ).toBeVisible();
      expect((await read()).colors.finish).toBe(color);
      await click("Builds");
      await audit("Builds");
    },
  );
  await record("Native JPEG download and decoded image", async () => {
    await click("Photography");
    await audit("Photography");
    const start = performance.now(),
      before = await read(),
      pending = page.waitForEvent("download");
    await click("Export JPEG");
    const download = await pending;
    const bytes = await readFile(await download.path());
    const dims = await page.evaluate(async (data) => {
      const i = new Image();
      i.src = `data:image/jpeg;base64,${data}`;
      await i.decode();
      return [i.naturalWidth, i.naturalHeight];
    }, bytes.toString("base64"));
    expect(Math.max(...dims)).toBe(3840);
    const after = await read();
    expect(after.geometries).toBe(before.geometries);
    expect(after.textures).toBe(before.textures);
    result.export = {
      dimensions: dims,
      bytes: bytes.length,
      ms: Math.round(performance.now() - start),
      textures: after.textures,
      geometries: after.geometries,
    };
  });
  await record(
    "Portrait tablet, short landscape and narrow phone reflow",
    async () => {
      for (const [width, height] of [
        [820, 1180],
        [640, 400],
        [320, 680],
      ]) {
        await page.setViewportSize({ width, height });
        await click("Configure");
        await page.getByRole("radio", { name: "Wheels & Brakes" }).check();
        await click("Collapse");
        await click("Expand");
        expect(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
        ).toBe(true);
      }
      await audit("Phone configuration");
      const wheels = page.getByRole("radio", { name: "Wheels & Brakes" });
      await wheels.focus();
      await wheels.press("ArrowRight");
      await expect(page.getByRole("radio", { name: "Interior" })).toBeChecked();
      result.categoryFocus = await page.evaluate(() => {
        const ring = getComputedStyle(
          document.activeElement.nextElementSibling,
        );
        return {
          category: document.activeElement.value,
          outline: ring.outline,
        };
      });
      expect(result.categoryFocus.category).toBe("interior");
      expect(result.categoryFocus.outline).toContain("2px solid");
      await page.screenshot({
        path: `${dir}/${name}_phone.jpg`,
        quality: 86,
        scale: "css",
      });
    },
  );
  await record("Invalid link and development vehicle recovery", async () => {
    await page.goto(`${url}/?classic&measure#build=invalid`);
    await expect(page.getByText(/link is invalid/)).toBeVisible();
    await page.getByLabel("Vehicle", { exact: true }).selectOption("rill");
    await expect.poll(async () => (await read())?.id).toBe("rill");
    await click("Showroom");
    await click("Cape Road");
    await click("Configure");
    await click("Mineral blue");
    await click("Showroom");
  });

  expect(result.errors).toEqual([]);
  expect(result.accessibility.flatMap((a) => a.violations)).toEqual([]);
} catch (e) {
  result.failure = String(e.message).slice(0, 1700);
  process.exitCode = 1;
} finally {
  await writeFile(
    `${dir}/${name}.json`,
    `${JSON.stringify(result, null, 2)}\n`,
  );
  await browser.close();
}
