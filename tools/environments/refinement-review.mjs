import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { chromium } from "playwright";
import { sampleOrbit } from "../vehicles/orbit.mjs";

const [url, out, pass = "after"] = process.argv.slice(2);
if (!url || !out)
  throw Error("Pass a local showroom URL and an output directory");
const baseline = pass === "before";
const measure = pass === "measure";
const browser = await chromium.launch({
  channel: "chromium",
  args:
    process.platform === "darwin"
      ? ["--enable-gpu", "--use-angle=metal"]
      : ["--enable-unsafe-swiftshader"],
});
const results = [];
await mkdir(out, { recursive: true });
try {
  for (const mobile of baseline ? [false] : [false, true]) {
    const page = await browser.newPage({
      viewport: mobile
        ? { width: 390, height: 844 }
        : { width: 1440, height: 900 },
      hasTouch: mobile,
      isMobile: mobile,
      deviceScaleFactor: mobile ? 2 : 1.5,
      reducedMotion: "reduce",
    });
    page.on("pageerror", (e) => console.error(e));
    await page.addInitScript(() =>
      localStorage.setItem("averenne.arrival", "seen"),
    );
    await page.goto(`${url}/?measure`);
    await page.waitForFunction(
      () => window.vehicleReading?.().frames > 0,
      undefined,
      { timeout: 90000 },
    );
    const button = (name) => page.getByRole("button", { name, exact: true });
    const shot = async (name) => {
      await page.waitForTimeout(550);
      await page.screenshot({
        path: join(out, `${name}.jpg`),
        quality: 89,
        scale: "css",
      });
    };
    for (const [id, name] of [
      ["pavilion", "Architectural"],
      ["gallery", "Gallery"],
      ["coast", baseline ? "Blackbox" : "Coastal Overlook"],
    ]) {
      if (id !== "pavilion") {
        await button("Location").click();
        await button(name).click();
        await page
          .getByRole("region", { name: `${name} environment`, exact: true })
          .waitFor();
        await button("Close location").click();
      }
      await page.waitForTimeout(650);
      const reading = await page.evaluate(() => window.vehicleReading());
      const tag = mobile ? "mobile" : "desktop";
      if (measure) {
        const { end, ...orbit } = await page.evaluate(
          `(${sampleOrbit.toString()})(${mobile})`,
        );
        const transferBytes = await page.evaluate(() =>
          performance
            .getEntriesByType("resource")
            .reduce((sum, entry) => sum + entry.transferSize, 0),
        );
        results.push({
          cumulativeTransferBytes: transferBytes,
          id,
          tag,
          ...(id === "pavilion"
            ? { firstVehicleFrameMs: reading.firstFrameMs }
            : {}),
          geometryBytes: end.geometryBytes,
          orbit,
        });
        await writeFile(
          join(out, "measurements.json"),
          `${JSON.stringify(results, null, 2)}\n`,
        );
      } else {
        await shot(`${pass}-${id}-${tag}`);
        if (!baseline && !mobile) {
          const canvas = page.locator("canvas");
          for (const [index, drag] of [
            [1, 225],
            [2, 225],
            [3, 225],
            [0, 225],
          ]) {
            await page.mouse.move(600, 420);
            await page.mouse.down();
            await page.mouse.move(600 + drag, 420, { steps: 12 });
            await page.mouse.up();
            if (index) await shot(`orbit-${id}-${index}`);
          }
          await button("Camera").click();
          await page.getByRole("combobox", { name: "Perspective" }).click();
          await button("Front quarter").click();
          await button("Camera").click();
          await canvas.waitFor();
        }
      }
    }
    if (!measure && !baseline && !mobile) {
      await button("Camera").click();
      await page.getByRole("combobox", { name: "Perspective" }).click();
      await button("Front quarter").click();
      await page.mouse.move(480, 440);
      await page.mouse.wheel(0, 240);
      await page.waitForTimeout(900);
      await button("Take photograph").click();
      const download = page.waitForEvent("download");
      await button("Download JPEG").click();
      await (await download).saveAs(join(out, "coastal-photograph.jpg"));
      await page.keyboard.press("Escape");
      await button("Camera").click();
      await button("Parts").click();
      await page
        .getByRole("region", { name: "Parts", exact: true })
        .getByRole("button", { name: "Exterior", exact: true })
        .click();
      await button("Atlantic Blue").click();
      await button("Pearlescent").click();
      await shot("pearl-paint");
      await button("Camera").click();
      await page.getByRole("combobox", { name: "Perspective" }).click();
      await button("Driver seat").click();
      await shot("cockpit");
    }
    await page.close();
  }
} finally {
  await browser.close();
}
