import { selectCategory } from "./select-category.mjs";
// Matched frames use the same production application and swap only the registered definition.

import { mkdir, writeFile } from "node:fs/promises";
import { chromium } from "@playwright/test";
import { sampleOrbit } from "./orbit.mjs";

const stage = process.env.REVISION ?? "after";
const dir = process.env.REVIEW_DIR ?? `docs/reviews/exterior/${stage}`;
await mkdir(dir, { recursive: true });
const browser = await chromium.launch({
  channel: "chromium",
  args:
    process.platform === "darwin" ? ["--enable-gpu", "--use-angle=metal"] : [],
});
try {
  for (const mobile of process.env.BENCH || process.env.RESOURCES
    ? [false, true]
    : [false]) {
    const p = await browser.newPage({
      viewport: mobile
        ? { width: 390, height: 844 }
        : { width: 1440, height: 900 },
      deviceScaleFactor: mobile ? 3 : 1.5,
      isMobile: mobile,
      hasTouch: mobile,
      reducedMotion: "reduce",
    });
    if (stage === "before")
      await p.route("**/models/sr1/*/definition.json", (r) =>
        r.fulfill({
          contentType: "application/json",
          path: "public/models/sr1/1.2.0/definition.json",
        }),
      );
    await p.goto(
      `${process.env.STUDY_URL ?? "http://127.0.0.1:4183"}/?classic&measure`,
    );
    await p.waitForFunction(() => window.vehicleReading?.().frames > 0);
    const click = (name) =>
      p.getByRole("button", { name, exact: true }).click();
    const shot = async (name) => {
      await p.waitForTimeout(500);
      await p.screenshot({
        path: `${dir}/${name}.jpg`,
        quality: 93,
        scale: "css",
      });
    };
    if (process.env.RESOURCES) {
      const transfer = await p.evaluate(() =>
        [
          ...performance.getEntriesByType("navigation"),
          ...performance.getEntriesByType("resource"),
        ].reduce((total, entry) => total + entry.transferSize, 0),
      );
      const rooms = [];
      for (const room of ["Architectural", "Gallery", "Coastal Overlook"]) {
        await click(room);
        await p
          .getByRole("button", { name: room, pressed: true, exact: true })
          .waitFor();
        await p.waitForTimeout(350);
        // A room switch refreshes the shadow map. Measure the following orbit frame.
        const previous = await p.evaluate(() => window.vehicleReading().frames);
        await p.locator("canvas").press("ArrowRight");
        await p.waitForFunction(
          (frames) => window.vehicleReading().frames > frames,
          previous,
        );
        const { triangles, draws, geometries, textures } = await p.evaluate(
          () => window.vehicleReading(),
        );
        rooms.push({ room, triangles, draws, geometries, textures });
      }
      await writeFile(
        `${dir}/resources_${mobile ? "compact" : "standard"}.json`,
        `${JSON.stringify({ browser: browser.version(), transfer, rooms }, null, 2)}\n`,
      );
    } else if (process.env.BENCH) {
      await click("Gallery");
      const r = await p.evaluate(sampleOrbit, mobile);
      const { triangles, draws, dpr, assetBytes, geometries, textures } = r.end;
      await writeFile(
        `${dir}/orbit_${mobile ? "compact" : "standard"}.json`,
        `${JSON.stringify(
          {
            fps: +r.fps.toFixed(2),
            p95: +r.p95.toFixed(1),
            triangles,
            draws,
            dpr,
            assetBytes,
            geometries,
            textures,
          },
          null,
          2,
        )}\n`,
      );
    } else {
      await shot("showroom_architectural");
      await click("Gallery");
      await shot("showroom_gallery");
      await p.getByLabel("Camera perspective").selectOption("profile");
      await shot("showroom_side");
      await click("Coastal Overlook");
      await p.getByLabel("Camera perspective").selectOption("rear");
      await shot("showroom_blackbox");
      await click("Gallery");
      await click("Configure");
      await selectCategory(p, "wheels");
      await shot("configure_wheel");
      await click("Turbine five");
      await shot("configure_turbine");
      await selectCategory(p, "aero");
      await click("Circuit");
      await shot("configure_aero");
      await click("Inspect");
      await click("Open all doors");
      await shot("inspect_doors");
      await click("Close all doors");
      await click("Assemblies");
      await p.getByLabel("Assembly separation").fill("72");
      await shot("inspect_assemblies");
      await click("Photography");
      await shot("photography");
      const done = p.waitForEvent("download");
      await click("Export JPEG");
      await (await done).saveAs(`${dir}/photograph.jpg`);
    }
    await p.close();
  }
} finally {
  await browser.close();
}
