import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { chromium, firefox, webkit } from "playwright";
import { sampleOrbit } from "../vehicles/orbit.mjs";

const origin = process.env.AUDIT_URL ?? "http://127.0.0.1:4368";
const engine = process.env.ENGINE ?? "chromium";
const measure = process.argv.includes("--orbit");
const reducedMotion =
  process.env.MOTION === "normal" ? "no-preference" : "reduce";
const Browser = { chromium, firefox, webkit }[engine];
if (!Browser) throw Error(`Unknown engine ${engine}`);
const require = createRequire(import.meta.url);
const browser = await Browser.launch(
  engine === "chromium"
    ? {
        channel: "chromium",
        args:
          process.platform === "darwin"
            ? ["--enable-gpu", "--use-angle=metal"]
            : ["--enable-unsafe-swiftshader"],
      }
    : { headless: engine !== "firefox" },
);

const results = { engine, version: browser.version(), samples: [] };
try {
  const sizes = measure
    ? [
        { width: 1440, height: 900, scale: 1.5 },
        { width: 820, height: 1180, scale: 2 },
        { width: 390, height: 844, scale: 2 },
      ]
    : [{ width: 1440, height: 900, scale: 1.5 }];
  for (const { width, height, scale } of sizes) {
    const compact = width < 1000;
    const page = await browser.newPage({
      viewport: { width, height },
      deviceScaleFactor: scale,
      hasTouch: compact,
      isMobile: compact,
      reducedMotion,
      acceptDownloads: true,
    });
    await page.addInitScript(() =>
      localStorage.setItem("averenne.arrival", "seen"),
    );
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.goto(`${origin}/?measure`);
    await page.waitForFunction(
      () => window.vehicleReading?.().frames > 0,
      undefined,
      { timeout: 90000 },
    );
    const reading = () => page.evaluate(() => window.vehicleReading());
    const first = await reading();
    const resources = () =>
      page.evaluate(() =>
        performance.getEntriesByType("resource").map((entry) => ({
          url: entry.name,
          transfer: entry.transferSize,
        })),
      );
    const initialResources = await resources();
    assert.equal(
      initialResources.some(({ url }) =>
        /\/models\/(rill|carrier|meridian)\//.test(url),
      ),
      false,
    );
    const button = (name) => page.getByRole("button", { name, exact: true });
    const region = (name) => page.getByRole("region", { name, exact: true });
    const sample = {
      viewport: [width, height],
      tier: first.tier,
      firstFrameMs: first.firstFrameMs,
      decodeMs: first.decodeMs,
      transferBytes: initialResources.reduce(
        (total, entry) => total + entry.transfer,
        0,
      ),
    };
    if (measure) {
      const { end, ...orbit } = await page.evaluate(
        `(${sampleOrbit.toString()})(${compact})`,
      );
      sample.orbit = orbit;
      sample.geometryBytes = end.geometryBytes;
      await page.waitForTimeout(450);
      const idle = (await reading()).frames;
      await page.waitForTimeout(1000);
      sample.idleFrames = (await reading()).frames - idle;
      await button("Location").click();
      sample.switches = [];
      for (let index = 0; index < 6; index++) {
        for (const room of ["Gallery", "Coastal Overlook", "Architectural"]) {
          await button(room).click();
          await region(`${room} environment`).waitFor();
          await page.waitForFunction(() => window.vehicleReading().frames > 1);
        }
        await page.waitForTimeout(250);
        const { geometries, textures, programs } = await reading();
        assert.equal(await page.locator("canvas").count(), 1);
        sample.switches.push({ geometries, textures, programs });
      }
      assert.deepEqual(sample.switches.at(-1), sample.switches.at(-2));
    } else {
      sample.axe = [];
      const scan = async (tool) => {
        if (engine !== "chromium") return;
        if (!(await page.evaluate(() => Boolean(window.axe))))
          await page.addScriptTag({
            path: require.resolve("axe-core/axe.min.js"),
          });
        const issues = await page.evaluate(async () => {
          const result = await window.axe.run(document, {
            runOnly: {
              type: "tag",
              values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"],
            },
          });
          const detail = (issue) => ({
            id: issue.id,
            nodes: issue.nodes.map((node) => node.target),
          });
          return {
            violations: result.violations.map(detail),
            incomplete: result.incomplete.map(detail),
          };
        });
        sample.axe.push({ tool, ...issues });
      };
      await scan("Showroom");
      await button("Location").click();
      await button("Gallery").click();
      await region("Gallery environment").waitFor();
      await scan("Location");
      await button("Close location").click();
      await button("Parts").click();
      await region("Parts")
        .getByRole("button", { name: "Exterior", exact: true })
        .click();
      await button("Atlantic Blue").click();
      await page.waitForFunction(
        () => window.vehicleReading().colors.finish === "244d73",
      );
      await button("Undo").click();
      await page.waitForFunction(
        () => window.vehicleReading().colors.finish === "194b37",
      );
      await button("Redo").click();
      await scan("Exterior");
      await button("Assemblies").click();
      const slider = page.getByRole("slider", { name: "Assembly separation" });
      await slider.fill("100");
      await page.waitForFunction(
        () => window.vehicleReading().centers.body[1] > 0.5,
      );
      await slider.fill("0");
      await scan("Assemblies");
      await button("Camera").click();
      await scan("Photography");
      await button("Take photograph").click();
      const photo = page.getByRole("img", {
        name: "Captured vehicle photograph",
      });
      await photo.waitFor();
      sample.jpeg = await photo.evaluate(async (img) => {
        await img.decode();
        return [img.naturalWidth, img.naturalHeight];
      });
      const nextDownload = page.waitForEvent("download");
      await button("Download JPEG").click();
      assert.match((await nextDownload).suggestedFilename(), /\.jpg$/);
      await page.keyboard.press("Escape");
      await button("Garage").click();
      await button("Save build").click();
      await page.getByLabel("Build name").fill("Audit Blue");
      await button("Save current build").click();
      await button("Audit Blue").waitFor();
      await scan("Garage");
      await button("Share link").click();
      const link = await page.getByLabel("Build link").inputValue();
      await page.reload();
      await button("Garage").click();
      await button("Audit Blue").waitFor();
      const shared = new URL(link);
      shared.search = "?measure";
      await page.goto(shared.href);
      await region("Gallery environment").waitFor();
      await page.waitForFunction(
        () => window.vehicleReading()?.colors.finish === "244d73",
      );
      await page.goto(`${origin}/?measure#build=bad`);
      await page
        .getByText(
          "This build link is invalid or uses an unsupported version.",
          {
            exact: true,
          },
        )
        .waitFor();
    }
    assert.deepEqual(errors, []);
    results.samples.push(sample);
    await page.close();
  }
} finally {
  await browser.close();
}
console.log(JSON.stringify(results, null, 2));
