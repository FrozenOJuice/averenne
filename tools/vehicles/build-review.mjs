import { chromium } from "@playwright/test";
import { mkdir, writeFile } from "node:fs/promises";
import { sampleOrbit } from "./orbit.mjs";
const dir = process.env.REVIEW_DIR ?? "assets/generated/build-review";
await mkdir(dir, { recursive: true });
const browser = await chromium.launch({
  channel: "chromium",
  args:
    process.platform === "darwin" ? ["--enable-gpu", "--use-angle=metal"] : [],
});
const measurements = [];
try {
  for (const mobile of [false, true]) {
    const viewport = mobile
      ? { width: 390, height: 844 }
      : { width: 1440, height: 900 };
    const p = await browser.newPage({
      viewport,
      isMobile: mobile,
      hasTouch: mobile,
      deviceScaleFactor: mobile ? 3 : 1.5,
      reducedMotion: "reduce",
    });
    const click = (name) =>
      p.getByRole("button", { name, exact: true }).click();
    await p.goto(
      `${process.env.STUDY_URL ?? "http://127.0.0.1:4183"}/?classic&measure`,
    );
    await click("Gallery");
    await click("Photography");
    const start = performance.now();
    const file = p.waitForEvent("download");
    await click("Export JPEG");
    await (await file).path();
    const exportMs = Math.round(performance.now() - start);
    for (const mode of ["photography", "comparison"]) {
      if (mode === "comparison") {
        await click("Builds");
        await p.getByLabel("Build name").fill("Touring");
        await click("Save current build");
        await click("Configure");
        await click("Atlantic Blue");
        await click("Builds");
        await p.getByLabel("Build name").fill("Atlantic");
        await click("Save current build");
        await click("Compare builds");
        await click("B Touring");
      }
      const sample = await p.evaluate(sampleOrbit, mobile);
      const { draws, triangles, textures, geometries } = sample.end;
      measurements.push({
        mode,
        mobile,
        viewport,
        browser: browser.version(),
        fps: Number(sample.fps.toFixed(1)),
        p95: Number(sample.p95.toFixed(1)),
        draws,
        triangles,
        textures,
        geometries,
        ...(mode === "photography" ? { exportMs } : {}),
      });
      await writeFile(
        `${dir}/timings.json`,
        `${JSON.stringify(measurements, null, 2)}\n`,
      );
    }
    await p.close();
  }
} finally {
  await browser.close();
}
