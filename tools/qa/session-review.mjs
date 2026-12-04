import { chromium, expect } from "@playwright/test";
import { mkdir, writeFile, stat } from "node:fs/promises";

const base = process.env.STUDY_URL ?? "http://127.0.0.1:4368";
const directory = process.env.REVIEW_DIR ?? "docs/reviews/readiness";
const browser = await chromium.launch({
  channel: "chromium",
  args:
    process.platform === "darwin" ? ["--enable-gpu", "--use-angle=metal"] : [],
});
const page = await browser.newPage({
  viewport: { width: 1440, height: 900 },
  deviceScaleFactor: 1.5,
  reducedMotion: "reduce",
  acceptDownloads: true,
});
const cdp = await page.context().newCDPSession(page);
const result = {
  engine: browser.version(),
  cycles: 0,
  samples: [],
  exports: [],
  errors: [],
};
page.on("pageerror", (e) => result.errors.push(e.message));
const click = (name) => page.getByRole("button", { name, exact: true }).click();
async function sample() {
  await cdp.send("HeapProfiler.collectGarbage");
  const { usedSize } = await cdp.send("Runtime.getHeapUsage");
  const gpu = await page.evaluate(() => {
    const { geometries, textures, programs, geometryBytes } =
      window.vehicleReading();
    return { geometries, textures, programs, geometryBytes };
  });
  return { cycle: result.cycles, liveHeapBytes: usedSize, ...gpu };
}
try {
  await page.goto(`${base}/?classic&measure`);
  await page.waitForFunction(() => window.vehicleReading?.().frames > 0);
  result.firstFrameMs = await page.evaluate(() =>
    Math.round(window.vehicleReading().firstFrameMs),
  );
  const start = performance.now();
  do {
    for (const room of ["Coastal Overlook", "Gallery", "Architectural"])
      await click(room);
    await click("Configure");
    await click("Atlantic Blue");
    await click("Undo");
    await click("Inspect");
    await click("Assemblies");
    await page.getByLabel("Assembly separation").fill("74");
    await click("Restore inspection");
    if (result.cycles % 6 === 0) {
      await click("Photography");
      const short = result.exports.length % 2 === 1;
      if (short) {
        await page.getByLabel("Export focus").selectOption("shallow");
        await page.getByLabel("Image size").selectOption("2048");
      }
      const pending = page.waitForEvent("download");
      await click("Export JPEG");
      const file = await pending;
      result.exports.push({
        cycle: result.cycles,
        edge: short ? 2048 : 3840,
        bytes: (await stat(await file.path())).size,
      });
      await file.delete();
    }
    await click("Showroom");
    await page.locator("canvas").press("ArrowRight");
    await click("Reset camera");
    await page.waitForTimeout(450);
    result.cycles++;
    if (result.cycles === 1 || result.cycles % 6 === 0)
      result.samples.push(await sample());
  } while (performance.now() - start < 300000);
  result.elapsedSeconds = Math.round((performance.now() - start) / 1000);
  result.samples.push(await sample());
  expect(result.errors).toEqual([]);
  for (const key of ["geometries", "textures", "programs"])
    expect(new Set(result.samples.slice(-4).map((s) => s[key])).size).toBe(1);
} finally {
  await mkdir(directory, { recursive: true });
  await writeFile(
    `${directory}/session.json`,
    `${JSON.stringify(result, null, 2)}\n`,
  );
  await browser.close();
}
