import { selectCategory } from "./select-category.mjs";
import { chromium } from "@playwright/test";
import { mkdir, writeFile } from "node:fs/promises";
import { sampleOrbit } from "./orbit.mjs";
const output = process.env.REVIEW_DIR ?? "assets/generated/inspection-review";
await mkdir(output, { recursive: true });
const browser = await chromium.launch({
  channel: "chromium",
  args:
    process.platform === "darwin" ? ["--enable-gpu", "--use-angle=metal"] : [],
});
const measurements = [];
try {
  for (const mobile of [false, true]) {
    const suffix = mobile ? "mobile" : "desktop",
      viewport = mobile
        ? { width: 390, height: 844 }
        : { width: 1440, height: 900 };
    const context = await browser.newContext({
      viewport,
      isMobile: mobile,
      hasTouch: mobile,
      deviceScaleFactor: mobile ? 3 : 1.5,
      reducedMotion: "reduce",
      ...(!process.env.BENCH
        ? {
            recordVideo: {
              dir: "assets/generated/inspection-movies",
              size: mobile ? viewport : { width: 960, height: 600 },
            },
          }
        : {}),
    });
    const p = await context.newPage();
    p.setDefaultTimeout(8000);
    p.on("pageerror", (e) => console.error(e));
    p.on("console", (m) => {
      if (m.type() === "error") console.error(m.text());
    });
    const click = (name) =>
      p.getByRole("button", { name, exact: true }).click();
    const shot = async (name) => {
      await p.waitForTimeout(550);
      await p.screenshot({
        path: `${output}/${name}_${suffix}.jpg`,
        quality: 90,
        scale: "css",
      });
    };
    await p.goto(
      `${process.env.STUDY_URL ?? "http://127.0.0.1:4183"}/?classic&measure`,
    );
    await click("Gallery");
    await click("Configure");
    await selectCategory(p, "aero");
    await click("Circuit");
    await click("Inspect");
    if (!process.env.BENCH) {
      await p.emulateMedia({ reducedMotion: "no-preference" });
      await click("Open all doors");
      await p.waitForTimeout(800);
      await shot("explore");
      await click("Close all doors");
      await click("Headlights");
      await click("Switch off");
      await p.waitForTimeout(700);
      await click("Switch on");
      await click("Taillights");
      await click("Switch off");
      await p.waitForTimeout(700);
      await click("Switch on");
      await click("Active wing");
      await click("Actuate");
      await p.waitForTimeout(720);
      await click("Return to rest");
      await click("Steering");
      await click("Actuate");
      await p.waitForTimeout(720);
      await click("Return to rest");

      await click("Cockpit");
      await p.waitForTimeout(750);
      await p.locator("canvas").press("ArrowRight");
      await shot("cockpit");
      await click("Passenger seat");
      await p.waitForTimeout(700);
      await click("Assemblies");
      await click("Disassemble");
      await p.waitForTimeout(750);
      await click("Reassemble");
      await p.waitForTimeout(400);
      await click("Disassemble");
      await p.waitForTimeout(2100);
    } else if (process.env.BENCH_AREA === "technical") {
      await click("Technical");
      await click("X-ray bodywork");
      await click("Airflow paths");
      await click("Powertrain & drive");
      await click("Annotations");
    } else {
      await click("Assemblies");
      await p.getByLabel("Assembly separation").fill("100");
    }
    await shot(
      process.env.BENCH_AREA === "technical" ? "technical" : "exploded",
    );
    if (process.env.BENCH) {
      const sample = await p.evaluate(sampleOrbit, mobile);
      const {
        draws,
        triangles,
        geometries,
        textures,
        assetBytes,
        firstFrameMs,
      } = sample.end;
      measurements.push({
        mobile,
        viewport,
        browser: browser.version(),
        fps: sample.fps,
        p95: sample.p95,
        p99: sample.p99,
        dpr: sample.dpr,
        draws,
        triangles,
        geometries,
        textures,
        assetBytes,
        firstFrameMs,
      });
      await writeFile(
        `${output}/measurements.json`,
        `${JSON.stringify(measurements, null, 2)}\n`,
      );
    } else {
      await click("Powertrain & drive");
      await click("Isolate");
      await p.waitForTimeout(750);
      await shot("powertrain");
      await click("Technical");
      await click("X-ray bodywork");
      await click("Airflow paths");
      await click("Powertrain & drive");
      await click("Annotations");
      await shot("technical");
      await click("Showroom");
      await p.waitForTimeout(800);
    }
    const video = p.video();
    await context.close();
    if (video) await video.saveAs(`${output}/inspection_${suffix}.webm`);
  }
} finally {
  await browser.close();
}
