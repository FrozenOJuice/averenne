import { chromium } from "@playwright/test";
import { writeFile, mkdir } from "node:fs/promises";
import { sampleOrbit } from "./orbit.mjs";
const output = process.env.REVIEW_DIR ?? "assets/generated/showroom";
await mkdir(output, { recursive: true });
const browser = await chromium.launch({
  channel: "chromium",
  args:
    process.platform === "darwin"
      ? ["--enable-gpu", "--use-angle=metal"]
      : ["--enable-gpu"],
});
const results = [];
try {
  for (const mobile of [false, true]) {
    const context = await browser.newContext({
      viewport: mobile
        ? { width: 390, height: 844 }
        : { width: 1440, height: 900 },
      deviceScaleFactor: mobile ? 3 : 1.5,
      isMobile: mobile,
      hasTouch: mobile,
      reducedMotion: "reduce",
    });
    const p = await context.newPage();
    p.on("pageerror", (e) => console.error(e));
    p.on("console", (m) => {
      if (m.type() === "error") console.error(m.text());
    });
    await p.goto(
      `${process.env.STUDY_URL ?? "http://127.0.0.1:4183"}/?classic&measure`,
    );
    await p.waitForFunction(() => window.vehicleReading?.().frames > 0);
    const read = () => p.evaluate(() => window.vehicleReading());
    const shot = (name) =>
      p.screenshot({
        path: `${output}/${name}.jpg`,
        type: "jpeg",
        quality: 91,
        scale: "css",
      });
    const initial = await read();
    const telemetry = await p.evaluate(() => {
      const gl = document.querySelector("canvas").getContext("webgl2");
      const ext = gl.getExtension("WEBGL_debug_renderer_info");
      return {
        gpu: ext
          ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)
          : gl.getParameter(gl.RENDERER),
        transfer: [
          ...performance.getEntriesByType("navigation"),
          ...performance.getEntriesByType("resource"),
        ].reduce((sum, r) => sum + r.transferSize, 0),
      };
    });
    for (const room of ["Architectural", "Gallery", "Coastal Overlook"]) {
      await p.getByRole("button", { name: room, exact: true }).click();
      await p.waitForTimeout(350);
      await shot(room.toLowerCase() + (mobile ? "_mobile" : "_desktop"));
      if (!process.env.QUICK) {
        await p.getByRole("button", { name: "Present", exact: true }).click();
        await p.locator("nav").waitFor({ state: "hidden" });
        const sample = await p.evaluate(sampleOrbit, mobile);
        await p.keyboard.press("Escape");
        await p.locator("nav").waitFor({ state: "visible" });
        results.push({
          room,
          mobile,
          browser: browser.version(),
          viewport: p.viewportSize(),
          telemetry,
          initial,
          sample,
        });
        console.log(room, mobile, sample.fps, sample.p95, sample.end.draws);
        await p.getByRole("button", { name: "Reset camera" }).click();
      }
      await p.getByLabel("Camera perspective").selectOption({ index: 1 });
      await p.waitForTimeout(200);
      await shot(room.toLowerCase() + (mobile ? "_mobile_rear" : "_rear"));
      await p.getByLabel("Camera perspective").selectOption({ index: 2 });
      await p.waitForTimeout(200);
      await shot(
        room.toLowerCase() + (mobile ? "_mobile_profile" : "_profile"),
      );
      await p.getByLabel("Camera perspective").selectOption({ index: 0 });
    }
    await p.getByRole("button", { name: "Present", exact: false }).click();
    await p.waitForTimeout(2600);
    await shot(mobile ? "presentation_mobile" : "presentation");
    await p.keyboard.press("Escape");
    await p
      .getByLabel("Vehicle", { exact: true })
      .selectOption({ label: "Carrier fixture" });
    await p.waitForFunction(
      () =>
        window.vehicleReading?.().id === "carrier" &&
        window.vehicleReading().frames > 0,
    );
    await shot(mobile ? "fixture_mobile" : "fixture_desktop");
    await p.emulateMedia({ reducedMotion: "no-preference" });
    await p.evaluate(() => localStorage.removeItem("averenne.arrival"));
    let release;
    const gate = new Promise((resolve) => {
      release = resolve;
    });
    await p.route("**/*.glb", async (route) => {
      await gate;
      await route.continue();
    });
    await p.reload();
    await p.getByText("Preparing showroom").waitFor();
    await shot(mobile ? "loading_mobile" : "loading");
    release();
    await p.waitForFunction(() => window.vehicleReading?.().frames > 0);
    await shot(mobile ? "reveal_mobile" : "reveal");
    await p
      .getByRole("button", { name: "Skip introduction" })
      .waitFor({ state: "hidden" });
    await context.close();
  }
  if (results.length)
    await writeFile(
      `${output}/measurements.json`,
      `${JSON.stringify(results, null, 2)}\n`,
    );
} finally {
  await browser.close();
}
