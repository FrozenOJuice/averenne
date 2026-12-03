import { writeFile } from "node:fs/promises";
import { createServer } from "vite";
import { chromium } from "@playwright/test";

const server = await createServer({
  logLevel: "error",
  server: { host: "127.0.0.1", port: 0 },
  // A clean bake reads the original room inputs only. Its output files may
  // not yet exist when Vite evaluates the environment registry.
  plugins: [
    {
      name: "omit-baked-reflections",
      enforce: "pre",
      resolveId(id) {
        if (id.endsWith(".ktx2?url")) return "\0reflection-bake-output";
      },
      load(id) {
        if (id === "\0reflection-bake-output")
          return 'export default "/__bake_output.ktx2"';
      },
    },
  ],
});
await server.listen();
const browser = await chromium.launch({
  channel: "chromium",
  args:
    process.platform === "darwin" ? ["--enable-gpu", "--use-angle=metal"] : [],
});
try {
  const page = await browser.newPage();
  await page.route("**/__bake", (route) =>
    route.fulfill({
      contentType: "text/html",
      body: "<!doctype html><title>Reflection bake</title>",
    }),
  );
  await page.goto(new URL("/__bake", server.resolvedUrls.local[0]).href);
  const outputs = [];
  for (const tier of ["compact", "standard"]) {
    const data = await page.evaluate(async (tier) => {
      const { bake } = await import("/tools/environments/bake.mjs");
      return bake("pavilion", tier);
    }, tier);
    const name = `src/engine/room-assets/pavilion-${tier}.ktx2`;
    outputs.push([name, Buffer.from(data, "base64")]);
  }
  for (const [name, bytes] of outputs) {
    await writeFile(name, bytes);
    console.log(name, bytes.length, "bytes");
  }
} finally {
  await browser.close();
  await server.close();
}
