import { crx } from "@crxjs/vite-plugin";
import { resolve } from "path";
import { defineConfig } from "vite";
import solidPlugin from "vite-plugin-solid";

import manifest from "./src/manifest.ts";

export default defineConfig(({ mode }) => ({
  plugins: [solidPlugin(), crx({ manifest })],
  resolve: {
    alias: { "~": resolve(import.meta.dirname, "src/pages/popup") },
  },
  publicDir: resolve(import.meta.dirname, "public"),
  build: {
    outDir: resolve(import.meta.dirname, "dist"),
    sourcemap: mode === "development",
    target: "esnext",
    modulePreload: { polyfill: false }, // Chrome has modulepreload
  },
}));
