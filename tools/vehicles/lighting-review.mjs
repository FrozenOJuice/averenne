// Run against a built revision. Cameras, fitted materials and export settings match across runs.
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { chromium } from "@playwright/test";
import { sampleOrbit } from "./orbit.mjs";

const url = process.env.STUDY_URL ?? "http://127.0.0.1:4183";
const output = process.env.REVIEW_DIR ?? "docs/reviews/lighting/after";
await mkdir(output, { recursive: true });
const browser = await chromium.launch({
  channel: "chromium",
  args:
    process.platform === "darwin" ? ["--enable-gpu", "--use-angle=metal"] : [],
});
try {
  for (const mobile of [false, true]) {
    const tier = mobile ? "compact" : "standard";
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
    await p.goto(`${url}/?measure`);
    await p.waitForFunction(() => window.vehicleReading?.().frames > 0);
    const click = (name) =>
      p.getByRole("button", { name, exact: true }).click();
    const shot = async (name) => {
      await p.waitForTimeout(450);
      await p.screenshot({
        path: `${output}/${name}.jpg`,
        quality: 93,
        scale: "css",
      });
    };
    if (process.env.PHOTO) {
      await click("Blackbox");
      await click("Photography");
      const panel = p.getByRole("complementary", {
        name: "Photography settings",
      });
      await panel.getByLabel("Image size").selectOption("2048");
      const results = [];
      for (const ev of [-1, 0, 1]) {
        await panel.getByLabel("Exposure", { exact: true }).fill(String(ev));
        await p.waitForTimeout(450);
        const preview = await p.locator("canvas").screenshot({ scale: "css" });
        const start = performance.now();
        const wait = p.waitForEvent("download");
        await click("Export JPEG");
        const downloaded = await wait;
        const jpg = await readFile(await downloaded.path());
        const elapsed = performance.now() - start;
        const comparison = await p.evaluate(
          async ([preview, photo]) => {
            async function pixels(base64) {
              const img = new Image();
              img.src = base64;
              await img.decode();
              const canvas = document.createElement("canvas");
              canvas.width = 160;
              canvas.height = Math.round(
                (160 * img.naturalHeight) / img.naturalWidth,
              );
              const ctx = canvas.getContext("2d");
              ctx.imageSmoothingQuality = "high";
              ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
              return {
                values: ctx.getImageData(0, 0, canvas.width, canvas.height)
                  .data,
                width: img.naturalWidth,
                height: img.naturalHeight,
              };
            }
            const [a, b] = await Promise.all([pixels(preview), pixels(photo)]);
            if (a.values.length !== b.values.length)
              throw Error("Preview and export differ in aspect");
            let error = 0,
              luma = 0;
            for (let i = 0; i < a.values.length; i += 4) {
              for (let j = 0; j < 3; j++)
                error += Math.abs(a.values[i + j] - b.values[i + j]);
              luma +=
                0.2126 * b.values[i] +
                0.7152 * b.values[i + 1] +
                0.0722 * b.values[i + 2];
            }
            const count = a.values.length / 4;
            return {
              width: b.width,
              height: b.height,
              meanDifference: +(error / (3 * count)).toFixed(2),
              meanLuma: +(luma / count).toFixed(1),
            };
          },
          [
            `data:image/png;base64,${preview.toString("base64")}`,
            `data:image/jpeg;base64,${jpg.toString("base64")}`,
          ],
        );
        results.push({ ev, ...comparison, exportMs: Math.round(elapsed) });
      }
      await writeFile(
        `${output}/photo_${tier}.json`,
        `${JSON.stringify(results, null, 2)}\n`,
      );
      if (
        results.some((r) => r.meanDifference > 5) ||
        results[0].meanLuma >= results[1].meanLuma ||
        results[1].meanLuma >= results[2].meanLuma ||
        errors.length
      )
        throw Error(
          "Photography verification failed: " +
            JSON.stringify({ results, errors }),
        );
      await p.close();
      continue;
    }
    const camera = p.getByLabel("Camera perspective");
    const readings = [];
    const network = await p.evaluate(() => {
      const bytesByExtension = {};
      let total = 0;
      for (const entry of [
        ...performance.getEntriesByType("navigation"),
        ...performance.getEntriesByType("resource"),
      ]) {
        const path = new URL(entry.name).pathname;
        const ext = path.match(/\.([a-z0-9]+)$/i)?.[1] ?? "document";
        bytesByExtension[ext] =
          (bytesByExtension[ext] ?? 0) + entry.transferSize;
        total += entry.transferSize;
      }
      return { total, bytesByExtension };
    });
    const transfer = network.total;
    if (process.env.COLD) {
      await writeFile(
        `${output}/startup_${tier}.json`,
        `${JSON.stringify(network, null, 2)}\n`,
      );
      if (errors.length) throw Error(errors.join("\n"));
      await p.close();
      continue;
    }
    for (const room of ["Architectural", "Gallery", "Blackbox"]) {
      await click(room);
      await p.waitForTimeout(400);
      const name = room.toLowerCase();
      if (process.env.BENCH) {
        const stats = await p.evaluate(sampleOrbit, mobile);
        const { draws, triangles, geometries, textures, dpr } = stats.end;
        readings.push({
          room,
          fps: +stats.fps.toFixed(2),
          p95: +stats.p95.toFixed(1),
          draws,
          triangles,
          peakDraws: stats.peakDraws,
          peakTriangles: stats.peakTriangles,
          minDpr: Math.min(...stats.dpr),
          maxDpr: Math.max(...stats.dpr),
          geometries,
          textures,
          dpr,
        });
        await click("Reset camera");
      } else {
        await shot(name + (mobile ? "_mobile" : "_desktop"));
        if (!mobile) {
          await camera.selectOption("rear");
          await shot(`${name}_rear`);
          await camera.selectOption({ index: 0 });
        }
      }
    }
    if (process.env.BENCH) {
      await writeFile(
        `${output}/${tier}.json`,
        `${JSON.stringify(
          { browser: browser.version(), tier, transfer, rooms: readings },
          null,
          2,
        )}\n`,
      );
    } else {
      if (!mobile) {
        await click("Photography");
        await shot("photography");
        const done = p.waitForEvent("download");
        await click("Export JPEG");
        await (await done).saveAs(`${output}/photograph.jpg`);
        await click("Showroom");
      }
      await click("Gallery");
      await click("Configure");
      await p.getByLabel("Configuration category").selectOption("wheels");
      await shot(`configure${mobile ? "_mobile" : "_wheel"}`);
      if (!mobile) {
        await p.getByLabel("Configuration category").selectOption("interior");
        await shot("configure_seat");
        await p.getByLabel("Configuration category").selectOption("exterior");
        await click("Pearlescent");
        await shot("configure_pearl");
        await click("Reset category");
      }
      await click("Inspect");
      await click("Technical");
      await click("X-ray bodywork");
      await click("Airflow paths");
      if (!mobile) await camera.selectOption("rear");
      await shot(`technical${mobile ? "_mobile" : ""}`);
      if (!mobile) {
        await click("Assemblies");
        await p.getByLabel("Assembly separation").fill("70");
        await shot("exploded");
        await click("Showroom");
        await click("Architectural");
        await p
          .getByLabel("Vehicle", { exact: true })
          .selectOption({ label: "Carrier fixture" });
        await p.waitForFunction(
          () => window.vehicleReading?.()?.id === "carrier",
        );
        await shot("carrier");
      }
    }
    if (errors.length) throw Error(errors.join("\n"));
    await p.close();
  }
} finally {
  await browser.close();
}
