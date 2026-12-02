import { sampleOrbit } from "./orbit.mjs";
// Run against the built static preview. Each tier starts in a fresh browser context.
import { mkdir, writeFile } from "node:fs/promises";
import { chromium } from "@playwright/test";
const base = process.env.STUDY_URL ?? "http://127.0.0.1:4173";
const out = process.env.REVIEW_DIR ?? "assets/generated/rendering-review";
await mkdir(out, { recursive: true });
const browser = await chromium.launch({
  channel: "chromium",
  args:
    process.platform === "darwin"
      ? ["--enable-gpu", "--use-angle=metal"]
      : ["--enable-gpu"],
});
const evidence = [];
try {
  for (const mobile of [false, true]) {
    const viewport = mobile
      ? { width: 390, height: 844 }
      : { width: 1440, height: 900 };
    const context = await browser.newContext({
      viewport,
      isMobile: mobile,
      hasTouch: mobile,
      deviceScaleFactor: mobile ? 3 : 1.5,
      reducedMotion: "reduce",
    });
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text());
    });
    await page.goto(`${base}/study?measure`);
    const ready = (id) =>
      page.waitForFunction(
        (id) =>
          window.vehicleReading?.().id === id &&
          window.vehicleReading().frames > 0,
        id,
      );
    const read = () => page.evaluate(() => window.vehicleReading());
    const key = mobile ? "mobile" : "desktop";
    await ready("sr1");
    const initial = await read();
    await page.evaluate(() => document.fonts.ready.then(() => true));
    const network = await page.evaluate(() =>
      [
        ...performance.getEntriesByType("navigation"),
        ...performance.getEntriesByType("resource"),
      ].map((r) => ({
        url: new URL(r.name).pathname,
        body: r.encodedBodySize,
        transfer: r.transferSize,
      })),
    );
    const gpu = await page.evaluate(() => {
      const gl = document.querySelector("canvas").getContext("webgl2");
      const ext = gl.getExtension("WEBGL_debug_renderer_info");
      return ext
        ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)
        : gl.getParameter(gl.RENDERER);
    });
    const shot = (name) =>
      page.locator("canvas").screenshot({
        path: `${out}/${name}.jpg`,
        type: "jpeg",
        quality: 92,
      });
    await page.screenshot({
      path: `${out}/${key}_study.jpg`,
      type: "jpeg",
      quality: 89,
      fullPage: true,
    });
    await page.goto(`${base}/study?measure&plate`);
    await ready("sr1");
    if (!mobile) {
      await shot("front_browser");
      await page.getByRole("button", { name: "Rear quarter" }).click();
      await page.waitForFunction(() => window.vehicleReading().position[2] < 0);
      await shot("rear_browser");
      await page.getByRole("button", { name: "Front quarter" }).click();
      await page.waitForFunction(() => window.vehicleReading().position[2] > 0);
    }
    await page.locator("canvas").scrollIntoViewIfNeeded();
    const sample = await page.evaluate(sampleOrbit, mobile);
    const counts = [];
    for (let cycle = 0; cycle < 3; cycle++) {
      for (const [name, id] of [
        ["Carrier fixture", "carrier"],
        ["Averenne SR1", "sr1"],
      ]) {
        await page.getByLabel("Vehicle asset").selectOption({ label: name });
        await ready(id);
        await page.locator("canvas").press("ArrowRight");
        const r = await read();
        counts.push({
          id,
          geometries: r.geometries,
          textures: r.textures,
          programs: r.programs,
        });
        if (cycle === 0 && !mobile && id === "carrier") await shot("fixture");
      }
    }
    for (const item of counts) {
      const baseline = counts.find((entry) => entry.id === item.id);
      if (
        item.geometries !== baseline.geometries ||
        item.textures !== baseline.textures ||
        item.programs !== baseline.programs
      )
        throw new Error(
          `Resources grew across replacements: ${JSON.stringify(counts)}`,
        );
    }
    evidence.push({
      environment: key,
      viewport,
      deviceScaleFactor: mobile ? 3 : 1.5,
      browser: browser.version(),
      gpu,
      initial,
      network,
      sample,
      counts,
      errors,
    });
    console.log(
      key,
      JSON.stringify({
        fps: sample.fps,
        p95: sample.p95,
        initial: initial.firstFrameMs,
        counts,
        errors,
      }),
    );
    if (errors.length) throw new Error(errors.join("\n"));
    await context.close();
  }
  await writeFile(
    `${out}/measurements.json`,
    `${JSON.stringify(evidence, null, 2)}\n`,
  );
} finally {
  await browser.close();
}
