import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  copyFile,
  mkdir,
  mkdtemp,
  readFile,
  readdir,
  rm,
  writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { chromium, webkit } from "playwright";
import { build, preview } from "vite";
import catalog from "../../src/vehicles/catalog.json" with { type: "json" };

const [directory = "docs/portfolio/current", operation] = process.argv.slice(2);
const output = resolve(directory);
const reportName = "manifest.json";
const desktop = { width: 1600, height: 1000 };
const launch = {
  channel: "chromium",
  args:
    process.platform === "darwin"
      ? ["--enable-gpu", "--use-angle=metal"]
      : ["--enable-unsafe-swiftshader"],
};

async function digest(files, base = ".") {
  const hash = createHash("sha256");
  for (const name of [...files].sort()) {
    const data = await readFile(join(base, name));
    hash.update(`${name}\0${data.length}\0`).update(data);
  }
  return hash.digest("hex");
}
function git(...args) {
  return execFileSync("git", args, { encoding: "utf8" });
}
const sources = () => [
  ...new Set(
    git(
      "ls-files",
      "-z",
      "--cached",
      "--others",
      "--exclude-standard",
      "--",
      "src",
      "public",
      "package.json",
      "package-lock.json",
      "index.html",
      "tsconfig.build.json",
      "tsconfig.json",
      "vite.config.ts",
      "tools/vehicles/release-assets.ts",
    )
      .split("\0")
      .filter(Boolean),
  ),
];
const currentSource = () => digest(sources());

if (operation === "--verify") {
  const manifest = JSON.parse(await readFile(join(output, reportName), "utf8"));
  assert.equal(
    await currentSource(),
    manifest.source.runtimeSha256,
    "Runtime sources changed. Recapture portfolio media.",
  );
  assert.equal(
    await digest(manifest.files, output),
    manifest.mediaSha256,
    "Portfolio media changed. Recapture the collection.",
  );
  console.log(
    `Verified ${manifest.files.length} files for ${manifest.vehicle.id} ${manifest.vehicle.assetVersion}.`,
  );
  process.exit(0);
}
if (operation) throw Error(`Unknown operation ${operation}`);

async function filesUnder(directory, prefix = "") {
  const entries = await readdir(join(directory, prefix), {
    withFileTypes: true,
  });
  const nested = await Promise.all(
    entries.map((entry) => {
      const path = join(prefix, entry.name);
      return entry.isDirectory() ? filesUnder(directory, path) : [path];
    }),
  );
  return nested.flat().sort();
}

const workspace = await mkdtemp(join(tmpdir(), "averenne-portfolio-"));
const dist = join(workspace, "dist");
const media = join(workspace, "media");
const source = {
  baseCommit: git("rev-parse", "HEAD").trim(),
  runtimeSha256: await currentSource(),
};
const [entry] = catalog;
let server;

async function open(page, origin) {
  page.setDefaultTimeout(20000);
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("response", (response) => {
    if (response.status() >= 400)
      errors.push(`${response.status()} ${response.url()}`);
  });
  await page.goto(`${origin}/?measure`);
  await page.waitForFunction((id) => {
    const reading = window.vehicleReading?.();
    return reading?.id === id && reading.frames > 0;
  }, entry.id);
  assert(
    await page.evaluate(
      (definition) =>
        performance
          .getEntriesByType("resource")
          .some((r) => new URL(r.name).pathname === definition),
      entry.definition,
    ),
  );
  const button = (name) => page.getByRole("button", { name, exact: true });
  await button("Location").waitFor();
  const shot = async (name) => {
    await page.waitForTimeout(180);
    await page.screenshot({ path: join(media, `${name}.jpg`), quality: 94 });
  };
  const part = async (name) => {
    await button("Parts").click();
    await page
      .getByRole("region", { name: "Parts", exact: true })
      .getByRole("button", { name, exact: true })
      .and(page.locator(".index-scroll > button"))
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
  const perspective = async (name) => {
    await page.getByRole("combobox", { name: "Perspective" }).click();
    await button(name).click();
  };
  const photo = async (name) => {
    await button("Take photograph").click();
    const review = page.getByRole("img", {
      name: "Captured vehicle photograph",
    });
    await review.evaluate((image) => image.decode());
    const saving = page.waitForEvent("download");
    await button("Download JPEG").click();
    const saved = await saving;
    assert.match(saved.suggestedFilename(), /\.jpg$/);
    if (name) await saved.saveAs(join(media, `${name}.jpg`));
  };
  return { button, shot, part, room, perspective, photo, errors };
}

try {
  await mkdir(media);
  await build({
    mode: "production",
    build: { outDir: dist },
    logLevel: "warn",
  });
  server = await preview({
    build: { outDir: dist },
    preview: { host: "127.0.0.1", port: 0 },
    logLevel: "warn",
  });
  const origin = `http://127.0.0.1:${server.httpServer.address().port}`;
  const definition = JSON.parse(
    await readFile(join(dist, entry.definition), "utf8"),
  );
  const browser = await chromium.launch(launch);
  const chromiumVersion = browser.version();
  try {
    const page = await browser.newPage({
      viewport: desktop,
      deviceScaleFactor: 1.5,
      reducedMotion: "reduce",
      acceptDownloads: true,
    });
    const { button, shot, part, room, perspective, photo, errors } = await open(
      page,
      origin,
    );
    await shot("hero-architectural");
    await button("Camera").click();
    await perspective("Front quarter");
    await photo("photo-architectural");
    await page.keyboard.press("Escape");
    await page.keyboard.press("Escape");
    await room("Gallery");
    await shot("hero-gallery");
    await part("Exterior");
    await button("Atlantic Blue").click();
    await button("Pearlescent").click();
    await shot("configuration");
    await button("Advanced material").click();
    await shot("advanced-material");
    await button("Close component controls").click();
    await button("Camera").click();
    await perspective("Driver seat");
    await shot("cockpit");
    await button("Assemblies").click();
    const separation = page.getByRole("slider", {
      name: "Assembly separation",
    });
    await separation.fill("100");
    await shot("exploded");
    await page.locator("canvas").press("ArrowLeft");
    await shot("exploded-quarter");
    await separation.fill("0");
    await button("X-ray").click();
    await shot("x-ray");
    await button("X-ray").click();
    await button("Close assemblies").click();
    await button("Camera").click();
    await perspective("Front quarter");
    await page.keyboard.press("Escape");
    await room("Coastal Overlook");
    await shot("hero-coastal");
    await button("Camera").click();
    await perspective("Rear quarter");
    await shot("photography");
    await photo("photo-coastal");
    assert.deepEqual(errors, []);
    await page.close();

    const viewport = { width: 1440, height: 900 };
    const film = await browser.newContext({
      viewport,
      acceptDownloads: true,
      recordVideo: { dir: workspace, size: viewport },
    });
    const demo = await film.newPage();
    const controls = await open(demo, origin);
    const press = (name) => controls.button(name).click();
    await demo.waitForTimeout(1350);
    await demo.locator("canvas").press("ArrowLeft");
    await demo.waitForTimeout(850);
    await controls.room("Gallery");
    await demo.waitForTimeout(1050);
    await controls.part("Exterior");
    await press("Atlantic Blue");
    await demo.waitForTimeout(1000);
    await press("Pearlescent");
    await demo.waitForTimeout(1100);
    await press("Close component controls");
    await press("Assemblies");
    const playback = demo.getByRole("slider", { name: "Assembly separation" });
    await press("Disassemble");
    await playback.waitFor();
    await demo.waitForFunction(
      (slider) => slider.value === "100",
      await playback.elementHandle(),
    );
    await demo.waitForTimeout(1300);
    await press("Reassemble");
    await demo.waitForFunction(
      (slider) => slider.value === "0",
      await playback.elementHandle(),
    );
    await press("Camera");
    await controls.perspective("Profile");
    await demo.waitForTimeout(1250);
    await controls.photo();
    await demo.waitForTimeout(1300);
    assert.deepEqual(controls.errors, []);
    const video = demo.video();
    await film.close();
    execFileSync("ffmpeg", [
      "-hide_banner",
      "-loglevel",
      "error",
      "-i",
      await video.path(),
      "-c:v",
      "libx264",
      "-crf",
      "19",
      "-pix_fmt",
      "yuv420p",
      "-movflags",
      "+faststart",
      join(media, "showroom-journey.mp4"),
    ]);
  } finally {
    await browser.close();
  }

  const mobile = await webkit.launch();
  const webkitVersion = mobile.version();
  try {
    const page = await mobile.newPage({
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 2,
      isMobile: true,
      hasTouch: true,
      reducedMotion: "reduce",
    });
    const { button, shot, part, errors } = await open(page, origin);
    await shot("mobile-showroom");
    await part("Wheels & Brakes");
    await button("Wheel finish").click();
    await shot("mobile-configuration");
    await button("Close component controls").click();
    await button("Assemblies").click();
    await page.getByRole("slider", { name: "Assembly separation" }).fill("100");
    // Frame the outermost separated components inside the portrait viewport.
    for (let step = 0; step < 3; step++)
      await page.locator("canvas").press("-");
    await shot("mobile-inspection");
    assert.deepEqual(errors, []);
  } finally {
    await mobile.close();
  }

  assert.equal(
    await currentSource(),
    source.runtimeSha256,
    "Runtime changed during capture. No media published.",
  );
  const files = await filesUnder(media);
  const report = {
    source,
    capturedAt: new Date().toISOString(),
    node: process.version,
    browsers: { chromium: chromiumVersion, webkit: webkitVersion },
    vehicle: {
      id: definition.id,
      assetVersion: definition.assetVersion,
      definition: entry.definition,
      resourcesSha256: await digest(
        [
          entry.definition.slice(1),
          definition.resources.standard.slice(1),
          definition.resources.compact.slice(1),
        ],
        dist,
      ),
    },
    artifactSha256: await digest(await filesUnder(dist), dist),
    files,
    mediaSha256: await digest(files, media),
  };
  await mkdir(output, { recursive: true });
  await Promise.all(
    files.map((name) => copyFile(join(media, name), join(output, name))),
  );
  await writeFile(
    join(output, reportName),
    `${JSON.stringify(report, null, 2)}\n`,
  );
  console.log(`Captured ${files.length} assets to ${output}`);
} finally {
  await server?.close();
  await rm(workspace, { recursive: true, force: true });
}
