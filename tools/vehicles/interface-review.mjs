import { chromium } from "@playwright/test";
import { mkdir, writeFile } from "node:fs/promises";
import { sampleOrbit } from "./orbit.mjs";
const url = process.env.STUDY_URL ?? "http://127.0.0.1:4194";
const out = process.env.REVIEW_DIR ?? "docs/reviews/interface/after";
await mkdir(out, { recursive: true });
const browser = await chromium.launch({
  channel: "chromium",
  args:
    process.platform === "darwin" ? ["--enable-gpu", "--use-angle=metal"] : [],
});
try {
  if (process.env.LAYOUT) {
    const rows = [];

    const p = await browser.newPage({ reducedMotion: "reduce" });
    for (const [width, height] of [
      [320, 680],
      [640, 400],
      [820, 1180],
      [1024, 768],
      [1120, 780],
      [1440, 900],
    ]) {
      await p.setViewportSize({ width, height });
      await p.goto(`${url}/?classic`);
      for (const mode of [
        "Showroom",
        "Configure",
        "Inspect",
        "Photography",
        "Builds",
      ]) {
        await p.getByRole("button", { name: mode, exact: true }).click();
        await p.getByRole("button", { name: "Present", exact: true }).waitFor();
        await p.waitForFunction(
          () => !document.querySelector(".present")?.disabled,
        );
        await p.evaluate(
          () =>
            new Promise((r) =>
              requestAnimationFrame(() => requestAnimationFrame(r)),
            ),
        );
        const metric = await p.evaluate(() => {
          const stage = document
            .querySelector(".salon-scene")
            .getBoundingClientRect();
          const elements = [
            ...document.querySelectorAll(
              ".panel-content,.salon-console,.salon-header, .mode-link",
            ),
          ];
          const clipped = elements
            .filter(
              (el) => el.clientWidth && el.scrollWidth > el.clientWidth + 1,
            )
            .map((el) => el.className);
          return {
            stageWidth: Math.round(stage.width),
            stageHeight: Math.round(stage.height),
            clipped,
            overflow: document.documentElement.scrollWidth > innerWidth,
          };
        });
        rows.push({ width, height, mode, ...metric });
        if (width === 640 && mode === "Configure")
          await p.screenshot({
            path: `${out}/short_landscape.jpg`,
            quality: 90,
            scale: "css",
          });
      }
    }
    await writeFile(`${out}/layout.json`, `${JSON.stringify(rows, null, 2)}\n`);
    const invalid = rows.filter(
      (row) =>
        row.clipped.length ||
        row.overflow ||
        row.stageHeight < Math.min(150, row.height * 0.32),
    );
    if (invalid.length) throw Error(JSON.stringify(invalid));
  } else {
    for (const [layout, width, height] of [
      ["desktop", 1440, 900],
      ["tablet", 820, 1180],
      ["mobile", 390, 844],
    ]) {
      const p = await browser.newPage({
        viewport: { width, height },
        deviceScaleFactor: layout === "desktop" ? 1.5 : 2,
        isMobile: layout !== "desktop",
        hasTouch: layout !== "desktop",
        reducedMotion: "reduce",
      });
      const errors = [];
      p.on("pageerror", (e) => errors.push(e.message));
      const click = (name) =>
        p.getByRole("button", { name, exact: true }).click();
      async function shot(name) {
        await p.waitForTimeout(360);
        await p.screenshot({
          path: `${out}/${layout}_${name}.jpg`,
          quality: 90,
          scale: "css",
        });
        if (
          await p.evaluate(
            () => document.documentElement.scrollWidth > innerWidth,
          )
        )
          throw Error(`Overflow ${layout} ${name}`);
      }
      await p.goto(
        url + (process.env.BENCH ? "/?classic&measure" : "/?classic"),
      );
      await p.getByRole("button", { name: "Configure", exact: true }).waitFor();
      if (process.env.BENCH) {
        await p.waitForFunction(() => window.vehicleReading?.().frames > 0);
        const result = await p.evaluate(sampleOrbit, layout !== "desktop");
        await writeFile(
          `${out}/${layout}_orbit.json`,
          `${JSON.stringify(
            {
              fps: +result.fps.toFixed(2),
              p95: +result.p95.toFixed(1),
              triangles: result.peakTriangles,
              draws: result.peakDraws,
            },
            null,
            2,
          )}\n`,
        );
      } else {
        await click("Architectural");
        await shot("showroom");
        await click("Configure");
        await shot("configure");
        await click("Inspect");
        await click("Assemblies");
        await p.getByLabel("Assembly separation").fill("63");
        await shot("inspect");
        await click("Photography");
        await shot("photography");
        await click("Builds");
        await p.getByLabel("Build name").fill("Racing Green");
        await click("Save current build");
        await p
          .getByRole("button", { name: "Racing Green", exact: true })
          .waitFor();
        await shot("builds");
      }
      if (errors.length) throw Error(errors.join("\n"));
      await p.close();
    }
  }
} finally {
  await browser.close();
}
