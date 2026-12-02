import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: { license: { fileName: "licenses/dependencies.md" } },
  test: { include: ["src/**/*.test.{ts,tsx}"], environment: "node" },
});
