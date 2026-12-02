// Compare two registered revisions using the public controls on the production preview.
import { mkdir, writeFile } from "node:fs/promises";
import { chromium } from "@playwright/test";
import { sampleOrbit } from "./orbit.mjs";

const revision = process.env.REVISION ?? "after",
  out = process.env.REVIEW_DIR ?? `docs/reviews/interior/${revision}`;
await mkdir(out, { recursive: true });
const browser = await chromium.launch({
  channel: "chromium",
  args:
    process.platform === "darwin" ? ["--enable-gpu", "--use-angle=metal"] : [],
});
try {
  for (const mobile of process.env.BENCH
    ? [false, true]
    : [Boolean(process.env.MOBILE || process.env.FITMENT)]) {
    const p = await browser.newPage({
      viewport: mobile
        ? { width: 390, height: 844 }
        : { width: 1440, height: 900 },
      deviceScaleFactor: mobile ? 3 : 1.5,
      isMobile: mobile,
      hasTouch: mobile,
      reducedMotion: "reduce",
    });
    await p.route("**/models/sr1/*/definition.json", (r) =>
      r.fulfill({
        contentType: "application/json",
        path: `public/models/sr1/${revision === "before" ? "1.3.0" : "1.4.0"}/definition.json`,
      }),
    );
    await p.goto(
      `${process.env.STUDY_URL ?? "http://127.0.0.1:4183"}/?measure`,
    );
    await p.waitForFunction(() => window.vehicleReading?.().frames > 0);
    const click = (name) =>
        p.getByRole("button", { name, exact: true }).click(),
      shot = async (name) => {
        await p.waitForTimeout(350);
        await p.screenshot({
          path: `${out}/${name}.jpg`,
          quality: 93,
          scale: "css",
        });
      };
    if (process.env.FITMENT) {
      await click("Configure");
      for (const [category, option] of [
        ["interior", "Club bucket"],
        ["wheels", "Turbine five"],
        ["aero", "Circuit"],
      ]) {
        await p.getByLabel("Configuration category").selectOption(category);
        await click(option);
      }
      await click("Showroom");
      const rooms = [];
      for (const room of ["Architectural", "Gallery", "Blackbox"]) {
        await click(room);
        await p
          .getByRole("button", { name: room, exact: true, pressed: true })
          .waitFor();
        await p.waitForTimeout(650);
        // Sample a subsequent orbit frame, after regenerating the room shadow.
        const previous = await p.evaluate(() => window.vehicleReading().frames);
        await p.locator("canvas").press("ArrowRight");
        await p.waitForFunction(
          (f) => window.vehicleReading().frames > f,
          previous,
        );
        const { triangles, draws } = await p.evaluate(() =>
          window.vehicleReading(),
        );
        rooms.push({ room, triangles, draws });
      }
      await writeFile(
        `${out}/circuit_compact.json`,
        `${JSON.stringify(rooms, null, 2)}\n`,
      );
      await p.close();
      continue;
    }
    await click("Gallery");
    if (mobile && !process.env.BENCH) {
      await click("Configure");
      await p.getByLabel("Configuration category").selectOption("interior");
      await shot("interior_mobile");
      await click("Inspect");
      await click("Cockpit");
      await shot("cockpit_mobile");
      await click("Assemblies");
      await p.getByLabel("Assembly separation").fill("100");
      await shot("exploded_mobile");
      await p.close();
      continue;
    }
    if (!process.env.BENCH) {
      await click("Configure");
      await p.getByLabel("Configuration category").selectOption("interior");
      await shot("interior_configuration");
      await click("Saddle");
      await shot("seat_matched");
      await p
        .getByRole("group", { name: "Dashboard trim", exact: true })
        .getByRole("button", { name: "Microsuede" })
        .click();
      await click("Club bucket");
      await shot("club_seat");
    }
    await click("Inspect");
    if (!process.env.BENCH) {
      await click("Cockpit");
      await shot("cockpit");
      await click("Dashboard");
      await shot("dashboard");
      await click("Passenger seat");
      await shot("passenger");
    }
    await click("Assemblies");
    await p.getByLabel("Assembly separation").fill("100");
    const timings = [];
    const measure = async (area) => {
      const r = await p.evaluate(sampleOrbit, mobile);
      const { draws, triangles, assetBytes, geometries, textures, dpr } = r.end;
      timings.push({
        area,
        browser: browser.version(),
        fps: +r.fps.toFixed(2),
        p95: +r.p95.toFixed(1),
        draws,
        triangles,
        assetBytes,
        geometries,
        textures,
        dpr,
      });
    };
    if (process.env.BENCH) await measure("exploded");
    else {
      await shot("exploded");
      await click("Powertrain & drive");
      await click("Isolate");
      await shot("powertrain");
      await click("Chassis");
      await click("Frame part");
      await shot("chassis");
      await click("Brakes");
      await click("Left front brake");
      await shot("brake");
      await click("Suspension");
      await click("Left front links");
      await shot("suspension");
    }
    await click("Technical");
    if (!process.env.BENCH)
      await p.getByLabel("Camera perspective").selectOption("rear");
    await click("X-ray bodywork");
    await click("Airflow paths");
    await click("Powertrain & drive");
    await click("Annotations");
    if (process.env.BENCH) {
      await measure("technical");
      await writeFile(
        `${out}/${mobile ? "compact" : "standard"}.json`,
        `${JSON.stringify(timings, null, 2)}\n`,
      );
    } else {
      await shot("technical");
      await click("Photography");
      await p
        .getByRole("complementary", { name: "Photography settings" })
        .getByRole("combobox")
        .first()
        .selectOption("profile");
      const canvas = p.locator("canvas");
      await canvas.hover();
      await p.mouse.wheel(0, -550);
      await canvas.press("ArrowLeft");
      await canvas.press("ArrowUp");
      await p.getByLabel("Focal length", { exact: true }).fill("90");
      await p.waitForTimeout(550);
      await shot("photography");
      const capture = p.waitForEvent("download");
      await click("Export JPEG");
      await (await capture).saveAs(`${out}/photograph.jpg`);
    }
    await p.close();
  }
} finally {
  await browser.close();
}
