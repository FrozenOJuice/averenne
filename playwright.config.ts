import { defineConfig } from "@playwright/test";

const port = Number(process.env.TEST_PORT ?? 4173);
const baseURL = `http://127.0.0.1:${port}`;

export default defineConfig({
  workers: 1,
  timeout: 45000,
  testDir: "./tests/browser",
  use: {
    baseURL,
    browserName: "chromium",
    channel: "chromium",
    launchOptions: {
      args:
        process.platform === "darwin"
          ? ["--enable-gpu", "--use-angle=metal"]
          : ["--enable-unsafe-swiftshader"],
    },
    deviceScaleFactor: 1,
    reducedMotion: "reduce",
  },
  projects: [
    { name: "desktop", use: { viewport: { width: 1280, height: 800 } } },
    {
      name: "mobile",
      use: {
        viewport: { width: 375, height: 812 },
        isMobile: true,
        hasTouch: true,
      },
    },
  ],
  webServer: {
    command: `npm run preview -- --host 127.0.0.1 --port ${port} --strictPort --outDir dist-test --bypass-lock`,
    url: baseURL,
    reuseExistingServer: false,
  },
});
