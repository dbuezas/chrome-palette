import { defineConfig } from "vitest/config";

// The tests drive the built extension (dist/) in Chrome for Testing, so they
// need no Vite plugins. Each test file starts its own Chrome.
export default defineConfig({
  test: {
    include: ["tests/*.test.mjs"],
    testTimeout: 30_000,
    hookTimeout: 300_000, // the first run downloads Chrome
  },
});
