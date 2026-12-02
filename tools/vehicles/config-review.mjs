import { selectCategory } from "./select-category.mjs";
// Exercise the public studio and measure its configured vehicle with the Phase 2 orbit.
import { chromium } from "@playwright/test";
import { mkdir, writeFile } from "node:fs/promises";
import { sampleOrbit } from "./orbit.mjs";
const output = process.env.REVIEW_DIR ?? "assets/generated/configuration";
await mkdir(output, { recursive: true });
const browser = await chromium.launch({
  channel: "chromium",
  args:
    process.platform === "darwin" ? ["--enable-gpu", "--use-angle=metal"] : [],
});
const results = [];
const panelOrbit = Boolean(process.env.PANEL_ORBIT);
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
    const p = await context.newPage();
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text());
    });
    const click = (name) =>
      p.getByRole("button", { name, exact: true }).click();
    const category = (id) => selectCategory(p, id);
    const shot = async (name) => {
      await p.getByLabel("Configuration category").waitFor();
      await p.locator("canvas").waitFor();
      await p.evaluate(
        () =>
          new Promise((resolve) =>
            requestAnimationFrame(() => requestAnimationFrame(resolve)),
          ),
      );
      await p.screenshot({
        path: `${output}/${name}_${mobile ? "mobile" : "desktop"}.jpg`,
        type: "jpeg",
        quality: 91,
        scale: "css",
      });
    };
    await p.goto(
      `${process.env.STUDY_URL ?? "http://127.0.0.1:4183"}/?measure`,
    );
    await p.waitForFunction(() => window.vehicleReading?.().frames > 0);
    const initial = await p.evaluate(() => {
      const { firstFrameMs, assetBytes, decodeMs, tier } =
        window.vehicleReading();
      const gl = document.querySelector("canvas").getContext("webgl2"),
        debug = gl.getExtension("WEBGL_debug_renderer_info");
      return {
        firstFrameMs,
        assetBytes,
        decodeMs,
        tier,
        gpu: debug && gl.getParameter(debug.UNMASKED_RENDERER_WEBGL),
        coldTransfer: [
          ...performance.getEntriesByType("navigation"),
          ...performance.getEntriesByType("resource"),
        ].reduce((n, r) => n + r.transferSize, 0),
      };
    });
    await click("Configure");
    await click("Atlantic Blue");
    await click("Pearlescent");
    await click("Exposed carbon");
    const top = () =>
      p.locator(".panel-content").evaluate((el) => (el.scrollTop = 0));
    await top();
    await shot("exterior");
    await p.getByText("Advanced material", { exact: true }).click();
    await p
      .getByRole("slider", { name: "Clearcoat", exact: true })
      .scrollIntoViewIfNeeded();
    await shot("advanced");
    await category("wheels");
    await click("Turbine five");
    await click("Champagne");
    await click("Corsa");
    await top();
    await shot("wheels");
    await category("interior");
    await click("Club bucket");
    await click("Chalk");
    await click("Grained leather");
    await click("Crimson");
    await top();
    await shot("interior");
    await category("aero");
    await click("Circuit");
    await top();
    await shot("aero");
    await category("exterior");
    for (const room of ["Architectural", "Gallery", "Blackbox"]) {
      if (mobile) await click("View controls");
      await click(room);
      if (mobile) await click("Close view controls");
      await shot(room.toLowerCase());
      if (!process.env.QUICK) {
        if (!panelOrbit) {
          await click("Present");
          await p.locator("nav").waitFor({ state: "hidden" });
        }
        const sample = await p.evaluate(sampleOrbit, mobile);
        const {
          draws,
          triangles,
          geometries,
          textures,
          programs,
          geometryBytes,
        } = sample.end;
        const { end, ...timing } = sample;
        results.push({
          room,
          mobile,
          viewport,
          initial,
          browser: browser.version(),
          ...timing,
          draws,
          triangles,
          geometries,
          textures,
          programs,
          geometryBytes,
        });
        await writeFile(
          `${output}/${panelOrbit ? "panel_measurements" : "measurements"}.json`,
          `${JSON.stringify(results, null, 2)}\n`,
        );
        console.log(room, mobile, sample.fps, sample.p95, draws, triangles);
        if (!panelOrbit) {
          await p.keyboard.press("Escape");
          await p.locator("nav").waitFor({ state: "visible" });
        }
        if (mobile) await click("View controls");
        await click("Reset camera");
        if (mobile) await click("Close view controls");
      }
    }
    if (mobile) await click("View controls");
    await p
      .getByLabel("Vehicle", { exact: true })
      .selectOption({ label: "Carrier fixture" });
    await p.waitForFunction(() => window.vehicleReading?.().id === "carrier");
    if (mobile) await click("Close view controls");
    await shot("carrier");
    if (errors.length) throw Error(errors.join("\n"));
    await context.close();
  }
} finally {
  await browser.close();
}
