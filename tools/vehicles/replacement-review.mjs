import { chromium } from "@playwright/test";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { sampleOrbit } from "./orbit.mjs";
const out = process.env.REVIEW_DIR ?? "docs/reviews/replacement";
await mkdir(out, { recursive: true });
const base = process.env.STUDY_URL ?? "http://127.0.0.1:4194";
const previous = JSON.parse(
  await readFile(
    new URL("../../docs/reviews/replacement/legacy.json", import.meta.url),
    "utf8",
  ),
);
const browser = await chromium.launch({
  channel: "chromium",
  args:
    process.platform === "darwin" ? ["--enable-gpu", "--use-angle=metal"] : [],
});
try {
  for (const mobile of [false, true]) {
    const p = await browser.newPage({
      viewport: mobile
        ? { width: 390, height: 844 }
        : { width: 1440, height: 900 },
      deviceScaleFactor: mobile ? 3 : 1.5,
      isMobile: mobile,
      hasTouch: mobile,
      reducedMotion: "reduce",
    });
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text());
    });
    await p.goto(`${base}/?classic&measure`);
    const ready = (id) =>
      p.waitForFunction(
        (id) =>
          window.vehicleReading?.()?.id === id &&
          window.vehicleReading().frames > 0,
        id,
      );
    const btn = (name) => p.getByRole("button", { name, exact: true }).click();
    async function vehicle(id, label) {
      await p.getByLabel("Vehicle", { exact: true }).selectOption({ label });
      await ready(id);
    }
    async function shot(name) {
      await p.waitForTimeout(350);
      await p.screenshot({
        path: `${out}/${name}_${mobile ? "mobile" : "desktop"}.jpg`,
        quality: 91,
        scale: "css",
      });
    }
    await ready("sr1");
    const transfer = () =>
      p.evaluate(() =>
        [
          ...performance.getEntriesByType("navigation"),
          ...performance.getEntriesByType("resource"),
        ].reduce((n, r) => n + r.transferSize, 0),
      );
    const defaultBytes = await transfer();
    await btn("Cape Road");
    await shot("sr1_pass");
    await vehicle("rill", "Averenne Rill");
    await shot("rill_pass");
    if (process.env.DRAFT) {
      await p.close();
      continue;
    }
    const read = () =>
      p.evaluate(() => {
        const r = window.vehicleReading();
        return {
          geometries: r.geometries,
          programs: r.programs,
          textures: r.textures,
          triangles: r.triangles,
          draws: r.draws,
        };
      });
    if (process.env.BENCH) {
      const data = [];
      for (const [id, label] of [
        ["rill", "Averenne Rill"],
        ["sr1", "Averenne SR1"],
        ["carrier", "Carrier fixture"],
      ]) {
        await vehicle(id, label);
        const r = await p.evaluate(sampleOrbit, mobile);
        data.push({
          id,
          fps: r.fps,
          p95: r.p95,
          draws: r.peakDraws,
          triangles: r.peakTriangles,
        });
      }
      await writeFile(
        `${out}/orbit_${mobile ? "compact" : "standard"}.json`,
        `${JSON.stringify(data, null, 2)}\n`,
      );
    } else {
      const first = await read();
      const distances = await p.evaluate(() => {
        const el = document.querySelector("canvas");
        function push(key) {
          for (let i = 0; i < 80; i++)
            el.dispatchEvent(
              new KeyboardEvent("keydown", { key, bubbles: true }),
            );
          const pos = window.vehicleReading().position;
          return Math.hypot(...pos.map((n, i) => n - [0, 0.42, 0][i]));
        }
        return { near: push("+"), far: push("-") };
      });
      if (
        Math.abs(distances.near - 3.687 * 0.42) > 0.01 ||
        distances.far < 3.687 * 1.85 - 0.01
      )
        throw Error(JSON.stringify(distances));
      await btn("Reset camera");
      const cycles = [];
      for (let n = 0; n < 8; n++) {
        await btn("Gallery");
        await vehicle("carrier", "Carrier fixture");
        await btn("Cape Road");
        await vehicle("rill", "Averenne Rill");
        await p.waitForTimeout(300);
        await p.evaluate(
          () =>
            new Promise((resolve) =>
              requestIdleCallback(resolve, { timeout: 1000 }),
            ),
        );
        cycles.push(await read());
      }
      const last = await read();
      if (
        first.geometries !== last.geometries ||
        first.textures !== last.textures ||
        cycles.slice(-3).some((r) => r.programs !== last.programs)
      )
        throw Error(JSON.stringify({ first, last, cycles }));
      await btn("Configure");
      await btn("Mineral blue");
      await btn("Sprint foil");
      await shot("configure");
      await btn("Inspect");
      await btn("Front steering");
      await btn("Actuate");
      await shot("steering");
      await btn("Cockpit");
      await shot("cockpit");
      await btn("Assemblies");
      await p.getByLabel("Assembly separation").fill("78");
      await shot("exploded");
      await btn("Photography");
      await shot("photography");
      const downloaded = p.waitForEvent("download");
      await btn("Export JPEG");
      await (await downloaded).saveAs(
        `${out}/photo_${mobile ? "mobile" : "desktop"}.jpg`,
      );
      await btn("Builds");
      await p.getByLabel("Build name").fill("Pass sprint");
      await btn("Save current build");
      await shot("builds");
      await btn("Share current build");
      const url = await p.getByLabel("Build link").inputValue();
      const classic = new URL(url);
      classic.searchParams.set("classic", "");
      await p.goto(classic.href);
      await readyForBuild();
      async function readyForBuild() {
        await p.getByText("Build restored.", { exact: true }).waitFor();
        if (
          (await p
            .getByRole("button", { name: "Cape Road", exact: true })
            .getAttribute("aria-pressed")) !== "true"
        )
          throw Error("Lost room");
      }
      await writeFile(
        `${out}/switch_${mobile ? "compact" : "standard"}.json`,
        `${JSON.stringify({ first, last, cycles, distances, defaultBytes }, null, 2)}\n`,
      );
    }
    if (!process.env.BENCH) {
      const cold = await browser.newPage({
        viewport: p.viewportSize(),
        hasTouch: mobile,
        isMobile: mobile,
        deviceScaleFactor: mobile ? 3 : 1.5,
        reducedMotion: "reduce",
      });
      await cold.goto(`${base}/?classic&measure${previous.hash}`);
      await cold.getByText("Build restored.", { exact: true }).waitFor();
      await cold.waitForFunction(
        () =>
          window.vehicleReading?.()?.visible.foil &&
          window.vehicleReading().frames > 0,
      );
      const bytes = await cold.evaluate(() =>
        [
          ...performance.getEntriesByType("navigation"),
          ...performance.getEntriesByType("resource"),
        ].reduce((n, r) => n + r.transferSize, 0),
      );
      await writeFile(
        `${out}/cold_${mobile ? "compact" : "standard"}.json`,
        `${JSON.stringify({ defaultShowroom: defaultBytes, restoredRill: bytes }, null, 2)}\n`,
      );
      await cold.close();
    }
    if (errors.length) throw Error(errors.join("\n"));
    await p.close();
  }
} finally {
  await browser.close();
}
