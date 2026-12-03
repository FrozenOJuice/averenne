import { releaseAssets } from "./tools/vehicles/release-assets.ts";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    {
      name: "social-preview-url",
      transformIndexHtml(html) {
        const host =
          process.env.VERCEL_ENV === "production"
            ? process.env.VERCEL_PROJECT_PRODUCTION_URL ||
              process.env.VERCEL_URL
            : process.env.VERCEL_URL;
        return host && /^[a-z0-9.-]+$/i.test(host)
          ? html.replace(
              'content="/social-preview.jpg"',
              `content="https://${host}/social-preview.jpg"`,
            )
          : html;
      },
    },
    releaseAssets(),
  ],
  build: {
    copyPublicDir: false,
    license: { fileName: "licenses/dependencies.md" },
  },
  test: { include: ["src/**/*.test.{ts,tsx}"], environment: "node" },
});
