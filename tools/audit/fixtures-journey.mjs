import assert from "node:assert/strict";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { chromium, webkit } from "playwright";

const [phase, output] = process.argv.slice(2);
if (!["add", "replace", "remove", "retire"].includes(phase) || !output)
  throw Error("Pass add, replace, remove or retire and an evidence directory");
await mkdir(output, { recursive: true });
const origin = process.env.AUDIT_URL ?? "http://127.0.0.1:4411";
const urlFile = join(output, "restore-link.txt");

async function journey(engine, mode, viewport) {
  const browser = await engine.launch(
    engine === chromium
      ? {
          channel: "chromium",
          args:
            process.platform === "darwin"
              ? ["--enable-gpu", "--use-angle=metal"]
              : ["--enable-unsafe-swiftshader"],
        }
      : {},
  );
  try {
    const page = await browser.newPage({
      viewport,
      isMobile: mode === "phone",
      hasTouch: mode === "phone",
      reducedMotion: "reduce",
      acceptDownloads: true,
    });
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.addInitScript(() =>
      localStorage.setItem("averenne.arrival", "seen"),
    );
    const button = (name) => page.getByRole("button", { name, exact: true });
    const region = (name) => page.getByRole("region", { name, exact: true });
    const select = (name) => page.getByRole("combobox", { name, exact: true });
    const reading = () => page.evaluate(() => window.vehicleReading?.());
    const wait = (id) =>
      page.waitForFunction(
        (id) =>
          window.vehicleReading?.().id === id &&
          window.vehicleReading().frames > 0,
        id,
      );
    const shot = (name) =>
      page.screenshot({
        path: join(output, `${mode}-${name}.jpg`),
        quality: 88,
      });
    async function snapshot(name) {
      await button("Save build").click();
      await page.getByLabel("Build name").fill(name);
      await button("Save current build").click();
      await button(name).waitFor();
    }
    async function pick(name) {
      await button("Parts").click();
      await region("Parts").getByRole("button", { name, exact: true }).click();
    }
    if (phase !== "add") {
      const link = new URL((await readFile(urlFile, "utf8")).trim(), origin);
      link.search = "?measure";
      await page.goto(link.href);
      if (phase === "retire") {
        await page
          .getByText("The shared vehicle is unavailable.", { exact: true })
          .waitFor();
        await wait("sr1");
      } else {
        await wait("meridian");
        const expected =
          phase === "replace" ? "Freight Annex" : "Architectural";
        await region(`${expected} environment`).waitFor();
        await page.waitForFunction(
          () => window.vehicleReading?.().colors.fleet === "cf8839",
        );
        await page
          .getByText(
            phase === "replace"
              ? "Build restored."
              : "Build restored in the default environment.",
            { exact: true },
          )
          .waitFor();
        await shot(phase);
      }
      assert.deepEqual(errors, []);
      console.log(JSON.stringify({ phase, mode, ...(await reading()) }));
      return;
    }
    await page.goto(`${origin}/?measure`);
    await wait("sr1");
    assert.equal(await select("Vehicle").count(), 0);
    await button("Location").click();
    assert.equal(await button("Freight Court").count(), 0);
    await page.goto(`${origin}/?fixtures&measure`);
    await select("Vehicle").selectOption("meridian");
    await wait("meridian");
    const tile = page.waitForResponse(
      (response) =>
        response
          .url()
          .includes(
            `/court-1-${mode === "phone" ? "compact" : "standard"}.png`,
          ) && response.ok(),
    );
    await button("Location").click();
    await button("Freight Court").click();
    await tile;
    await region("Freight Court environment").waitFor();
    await button("Close location").click();
    const before = await reading();
    for (let i = 0; i < 30; i++) await page.locator("canvas").press("-");
    const stop = await reading();
    const distance = Math.hypot(
      ...stop.position.map((x, i) => x - stop.cameraTarget[i]),
    );
    assert(
      distance > 8.5 && distance < 8.9,
      `Unexpected room limit ${distance}`,
    );
    assert.equal(stop.focalLength, before.focalLength);
    await page.locator("canvas").press("Home");
    await pick("Bench cushion");
    await button("Moss").click();
    await page.waitForFunction(
      () => window.vehicleReading?.().colors.loom === "566442",
    );
    await shot("seating");
    await button("Enter cockpit").click();
    assert.match(
      await page.locator("canvas").getAttribute("aria-label"),
      /Cockpit/,
    );
    await button("1 Active").click();
    await button("Exit cockpit").click();
    await button("Close active inspection").click();
    await button("Parts").click();
    await region("Parts")
      .getByRole("button", { name: "Fleet specification", exact: true })
      .click();
    await button("Fleet enamel").click();
    await button("Saffron").click();
    await page.waitForFunction(
      () => window.vehicleReading?.().colors.fleet === "cf8839",
    );
    await button("Design").click();
    await button("Open deck").click();
    await page.waitForFunction(
      () => window.vehicleReading?.().visible.flat_deck === true,
    );
    await button("Undo").click();
    await page.waitForFunction(
      () => window.vehicleReading?.().visible.lid === true,
    );
    await button("Close component controls").click();
    await pick("Service lid");
    await button("Actuate").click();
    await button("Return to rest").waitFor();
    await shot("actuator");
    await button("Return to rest").click();
    await button("Assemblies").click();
    assert.equal(await button("Airflow").count(), 0);
    await page.getByRole("slider", { name: "Assembly separation" }).fill("100");
    await page.waitForFunction(
      () => window.vehicleReading?.().centers.lid[1] > 1.5,
    );
    await shot("assembly");
    await page.getByRole("slider", { name: "Assembly separation" }).fill("0");
    await button("Camera").click();
    await select("Perspective").click();
    await button("Bench view").click();
    assert.match(
      await page.locator("canvas").getAttribute("aria-label"),
      /Cockpit/,
    );
    await select("Perspective").click();
    await button("Utility overview").click();
    await button("Take photograph").click();
    const jpeg = page.getByRole("img", { name: "Captured vehicle photograph" });
    await jpeg.waitFor();
    assert(
      (await jpeg.evaluate(async (img) => {
        await img.decode();
        return img.naturalWidth;
      })) >= 2048,
    );
    const pending = page.waitForEvent("download");
    await button("Download JPEG").click();
    assert.match((await pending).suggestedFilename(), /\.jpg$/);
    await page.keyboard.press("Escape");
    await button("Garage").click();
    await snapshot("Utility saffron");
    await button("Share link").click();
    const share = await page.getByLabel("Build link").inputValue();
    if (mode === "desktop") await writeFile(urlFile, `${share}\n`);
    await shot("garage");
    await button("Close garage").click();
    await select("Vehicle").selectOption("rill");
    await wait("rill");
    await region("Freight Court environment").waitFor();
    await select("Vehicle").selectOption("carrier");
    await wait("carrier");
    await region("Freight Court environment").waitFor();
    assert.deepEqual(errors, []);
    console.log(
      JSON.stringify({
        phase,
        mode,
        zoomLimit: distance,
        viewport,
        source: engine.name(),
        ...(await reading()),
      }),
    );
  } finally {
    await browser.close();
  }
}

await journey(chromium, "desktop", { width: 1280, height: 800 });
if (phase === "add")
  await journey(webkit, "phone", { width: 375, height: 812 });
