import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import { chromium, webkit } from "playwright";

const [output] = process.argv.slice(2);
if (!output) throw Error("Pass a directory for portfolio media");
const origin = process.env.AUDIT_URL ?? "http://127.0.0.1:4368";
await mkdir(output, { recursive: true });
const videos = join(output, "raw");
await mkdir(videos, { recursive: true });
const desktop = { width: 1440, height: 900 };
const launch = {
  channel: "chromium",
  args:
    process.platform === "darwin"
      ? ["--enable-gpu", "--use-angle=metal"]
      : ["--enable-unsafe-swiftshader"],
};

async function open(page) {
  await page.addInitScript(() =>
    localStorage.setItem("averenne.arrival", "seen"),
  );
  await page.goto(`${origin}/?measure`);
  await page.waitForFunction(() => window.vehicleReading?.().frames > 0);
  const button = (name) => page.getByRole("button", { name, exact: true });
  const shot = async (name) => {
    await page.waitForTimeout(180);
    await page.screenshot({ path: join(output, `${name}.jpg`), quality: 91 });
  };
  const part = async (name) => {
    await button("Parts").click();
    await page
      .getByRole("region", { name: "Parts", exact: true })
      .getByRole("button", { name, exact: true })
      .click();
  };
  const room = async (name) => {
    await button("Location").click();
    await button(name).click();
    await page
      .getByRole("region", { name: `${name} environment`, exact: true })
      .waitFor();
    await button("Close location").click();
  };
  const save = async (name) => {
    await button("Save build").click();
    await page.getByLabel("Build name").fill(name);
    await button("Save current build").click();
    await button(name).waitFor();
  };
  return { button, shot, part, room, save };
}

const browser = await chromium.launch(launch);
try {
  const page = await browser.newPage({
    viewport: desktop,
    reducedMotion: "reduce",
  });
  const { button, shot, part, room, save } = await open(page);
  await shot("hero");
  await button("Garage").click();
  await save("Touring Green");
  await button("Close garage").click();
  await room("Gallery");
  await part("Exterior");
  await button("Atlantic Blue").click();
  await button("Pearlescent").click();
  await shot("configuration");
  await button("Advanced material").click();
  await shot("advanced-material");
  await button("Garage").click();
  await save("Atlantic Edition");
  await button("Compare").click();
  await shot("comparison");
  await button("Close garage").click();
  await button("Camera").click();
  const perspectives = page.getByRole("combobox", { name: "Perspective" });
  await perspectives.click();
  await button("Driver seat").click();
  await page.locator("canvas").press("ArrowLeft");
  await shot("cockpit");
  await button("Assemblies").click();
  await page.getByRole("slider", { name: "Assembly separation" }).fill("100");
  await shot("exploded");
  await page.getByRole("slider", { name: "Assembly separation" }).fill("0");
  await button("X-ray").click();
  await shot("x-ray");
  await button("X-ray").click();
  await room("Coastal Overlook");
  await button("Camera").click();
  await perspectives.click();
  await button("Rear quarter").click();
  await shot("photography");
  await page.close();

  for (const film of ["paint-study", "assembly-motion"]) {
    const record = await browser.newContext({
      viewport: { width: 1280, height: 800 },
      recordVideo: { dir: videos, size: { width: 1280, height: 800 } },
    });
    const demo = await record.newPage();
    const controls = await open(demo);
    if (film === "paint-study") {
      await controls.part("Exterior");
      for (const color of ["Atlantic Blue", "Ivory Mist", "Racing Green"]) {
        await controls.button(color).click();
        await demo.waitForTimeout(1150);
      }
      await controls.button("Advanced material").click();
      await demo
        .getByRole("slider", { name: "Roughness", exact: true })
        .press("ArrowRight");
      await demo.waitForTimeout(1300);
    } else {
      await controls.button("Assemblies").click();
      await demo.waitForTimeout(500);
      await controls.button("Disassemble").click();
      await demo.waitForTimeout(2600);
      await controls.button("Reassemble").click();
      await demo.waitForTimeout(2600);
    }
    const video = demo.video();
    await record.close();
    await video.saveAs(join(videos, `${film}.webm`));
  }
} finally {
  await browser.close();
}

const mobile = await webkit.launch();
try {
  for (const [width, height] of [
    [390, 844],
    [820, 1180],
    [320, 568],
    [812, 375],
  ]) {
    const page = await mobile.newPage({
      viewport: { width, height },
      isMobile: true,
      hasTouch: true,
      reducedMotion: "reduce",
    });
    const { button, part, shot } = await open(page);
    await part("Wheels & Brakes");
    await button("Wheel finish").click();
    if (width === 390) await shot("mobile");
    for (const tool of ["Assemblies", "Camera", "Garage", "Location"]) {
      await button(tool).click();
      await shot(`review-${width}-${tool.toLowerCase()}`);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > innerWidth,
      );
      if (overflow) throw Error(`${width}×${height} overflows in ${tool}`);
    }
    await page.close();
    console.log(`WebKit controls ${width}×${height} captured`);
  }
} finally {
  await mobile.close();
}
