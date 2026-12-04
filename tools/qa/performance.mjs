import { chromium, expect } from "@playwright/test";
import { mkdir, writeFile } from "node:fs/promises";
import { sampleOrbit } from "../vehicles/orbit.mjs";

const base = process.env.STUDY_URL ?? "http://127.0.0.1:4368";
const out = process.env.REVIEW_DIR ?? "docs/reviews/readiness";
await mkdir(out, { recursive: true });
const browser = await chromium.launch({
  channel: "chromium",
  args:
    process.platform === "darwin" ? ["--enable-gpu", "--use-angle=metal"] : [],
});
const report = { version: browser.version(), measurements: [] };
try {
  for (const [layout, width, height] of [
    ["desktop", 1440, 900],
    ["tablet", 820, 1180],
    ["phone", 390, 844],
  ]) {
    const mobile = layout !== "desktop";
    const page = await browser.newPage({
      viewport: { width, height },
      hasTouch: mobile,
      isMobile: mobile,
      deviceScaleFactor: mobile ? 2 : 1.5,
      reducedMotion: "reduce",
    });
    const press = (name) =>
      page.getByRole("button", { name, exact: true }).click();
    const snapshot = () =>
      page.evaluate(() => {
        const {
          textures,
          geometries,
          programs,
          geometryBytes,
          dpr,
          frames,
          tier,
        } = window.vehicleReading();
        return {
          textures,
          geometries,
          programs,
          geometryBytes,
          dpr,
          frames,
          tier,
        };
      });
    const size = async () =>
      page.evaluate(() => {
        const entries = [
          ...performance.getEntriesByType("navigation"),
          ...performance.getEntriesByType("resource"),
        ];
        return {
          transfer: entries.reduce((sum, r) => sum + r.transferSize, 0),
          decoded: entries.reduce((sum, r) => sum + r.decodedBodySize, 0),
          models: entries
            .map((r) => new URL(r.name).pathname)
            .filter((s) => s.startsWith("/models/")),
        };
      });
    const row = { layout };
    report.measurements.push(row);
    await page.goto(`${base}/?classic`);
    await expect(
      page.getByRole("button", { name: "Present", exact: true }),
    ).toBeEnabled();
    row.publicCold = await size();
    expect(
      row.publicCold.models.every((s) => s.startsWith("/models/sr1/")),
    ).toBe(true);
    await page.reload();
    await expect(
      page.getByRole("button", { name: "Present", exact: true }),
    ).toBeEnabled();
    row.publicReload = await size();
    await page.goto(`${base}/?classic&measure`);
    await page.waitForFunction(() => window.vehicleReading?.().frames > 0);
    const sample = await page.evaluate(sampleOrbit, mobile);
    row.orbit = {
      fps: +sample.fps.toFixed(2),
      p95: +sample.p95.toFixed(1),
      p99: +sample.p99.toFixed(1),
      triangles: sample.peakTriangles,
      draws: sample.peakDraws,
      dpr: sample.dpr,
    };
    await page.waitForTimeout(1300);
    const before = await snapshot();
    await page.waitForTimeout(1800);
    row.idleFrames = (await snapshot()).frames - before.frames;

    if (layout !== "tablet") {
      const vehicle = async (id) => {
        await page.getByLabel("Vehicle", { exact: true }).selectOption(id);
        await page.waitForFunction(
          (id) =>
            window.vehicleReading?.().id === id &&
            window.vehicleReading().frames > 0,
          id,
        );
      };
      const room = async (name) => {
        await press(name);
        await expect(
          page.getByRole("button", { name, exact: true }),
        ).toHaveAttribute("aria-pressed", "true");
      };
      await room("Cape Road");
      await vehicle("rill");
      row.cycles = [];
      for (let n = 0; n < 8; n++) {
        await room("Gallery");
        await vehicle("carrier");
        await room("Cape Road");
        await vehicle("rill");
        await page.waitForTimeout(270);
        row.cycles.push(await snapshot());
      }
      const warmed = row.cycles.slice(-4);
      for (const value of ["textures", "geometries", "programs"])
        expect(new Set(warmed.map((r) => r[value])).size).toBe(1);
      await vehicle("sr1");
      await room("Architectural");
    }
    if (layout === "desktop") {
      row.adaptive = await page.evaluate(async () => {
        const el = document.querySelector("canvas"),
          read = () => window.vehicleReading().dpr;
        const raf = () =>
          new Promise((resolve) => requestAnimationFrame(resolve));
        const start = read();
        for (let i = 0; i < 65; i++) {
          el.dispatchEvent(
            new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }),
          );
          const until = performance.now() + 32;
          while (performance.now() < until) {
            /* Simulate a constrained main thread. */
          }
          await raf();
        }
        const stressed = read();
        const until = performance.now() + 18000;
        while (performance.now() < until && read() < start) {
          el.dispatchEvent(
            new KeyboardEvent("keydown", { key: "ArrowLeft", bubbles: true }),
          );
          await raf();
        }
        return { start, stressed, recovered: read() };
      });
    }
    await page.close();
  }
} finally {
  await writeFile(
    `${out}/performance.json`,
    `${JSON.stringify(report, null, 2)}\n`,
  );
  await browser.close();
}
