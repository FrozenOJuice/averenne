import { selectCategory } from "./select-category.mjs";
// Capture the active vehicle's own variants with its authored component cameras.

import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { chromium } from "@playwright/test";
import catalog from "../../src/vehicles/catalog.json" with { type: "json" };

const browser = await chromium.launch({
  channel: "chromium",
  args:
    process.platform === "darwin" ? ["--enable-gpu", "--use-angle=metal"] : [],
});
try {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 900 },
    reducedMotion: "reduce",
  });
  await page.goto(
    `${process.env.STUDY_URL ?? "http://127.0.0.1:4183"}/?classic&measure`,
  );
  await page.waitForFunction(() => window.vehicleReading?.().frames > 0);
  await page.getByRole("button", { name: "Gallery", exact: true }).click();
  await page.getByRole("button", { name: "Configure", exact: true }).click();
  for (const entry of catalog) {
    if (process.env.VEHICLE_ID && entry.id !== process.env.VEHICLE_ID) continue;
    const v = JSON.parse(
      await readFile(path.join("public", entry.definition), "utf8"),
    );
    await page
      .getByLabel("Vehicle", { exact: true })
      .selectOption({ label: entry.label });
    await page.waitForFunction(
      (id) => window.vehicleReading?.().id === id,
      v.id,
    );
    for (const category of v.studio?.categories ?? []) {
      await selectCategory(page, category.id);
      for (const id of category.variants) {
        const group = v.variants.find((g) => g.id === id);
        for (const option of group.options.filter((o) => o.preview)) {
          await page
            .getByRole("button", { name: option.label, exact: true })
            .click();
          await page.evaluate(
            () =>
              new Promise((resolve) =>
                requestAnimationFrame(() => requestAnimationFrame(resolve)),
              ),
          );
          const source = await page
            .locator("canvas")
            .screenshot({ type: "jpeg", quality: 95 });
          // Resample using the browser's native image pipeline. The crop centres on the authored target.
          const jpeg = await page.evaluate(async (data) => {
            const bitmap = await createImageBitmap(
              await (await fetch(`data:image/jpeg;base64,${data}`)).blob(),
            );
            const canvas = document.createElement("canvas");
            canvas.width = 280;
            canvas.height = 168;
            const w = bitmap.width * 0.87,
              h = Math.min(bitmap.height, w * 0.6);
            canvas
              .getContext("2d")
              .drawImage(
                bitmap,
                (bitmap.width - w) / 2,
                (bitmap.height - h) / 2,
                w,
                h,
                0,
                0,
                280,
                168,
              );
            bitmap.close();
            return canvas.toDataURL("image/jpeg", 0.9).split(",")[1];
          }, source.toString("base64"));
          const dest = path.join("public", option.preview);
          await mkdir(path.dirname(dest), { recursive: true });
          await writeFile(dest, Buffer.from(jpeg, "base64"));
        }
      }
    }
  }
} finally {
  await browser.close();
}
