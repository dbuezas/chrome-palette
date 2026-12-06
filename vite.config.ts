import { crx } from "@crxjs/vite-plugin";
import { readFileSync, readdirSync } from "fs";
import { resolve } from "path";
import { type Plugin, defineConfig } from "vite";
import solidPlugin from "vite-plugin-solid";

import manifest from "./src/manifest.ts";

// The language files (src/pages/popup/locales/*.json) map English texts to
// their translation. The extension gets them as plain lists instead, in the
// order of one shared list of the English texts ("virtual:locale-keys"):
// without the English in every file they are about 40% smaller. The build
// fails if a file misses a text, or has one the others don't.
const LOCALES = resolve(import.meta.dirname, "src/pages/popup/locales");
function localeLists(): Plugin {
  const read = (f: string): Record<string, string> =>
    JSON.parse(readFileSync(resolve(LOCALES, f), "utf8"));
  const english = () => {
    const files = readdirSync(LOCALES).filter((f) => f.endsWith(".json"));
    const keys = Object.keys(read(files[0])).sort();
    for (const f of files) {
      const own = Object.keys(read(f)).sort();
      if (own.join("\n") !== keys.join("\n"))
        throw new Error(`locales/${f} doesn't have the same texts as ${files[0]}`);
    }
    return keys;
  };
  return {
    name: "locale-lists",
    enforce: "pre",
    resolveId: (id) => (id === "virtual:locale-keys" ? "\0" + id : undefined),
    load(id) {
      if (id !== "\0virtual:locale-keys") return;
      for (const f of readdirSync(LOCALES)) this.addWatchFile(resolve(LOCALES, f));
      return `export default ${JSON.stringify(english())};`;
    },
    transform(code, id) {
      if (!id.startsWith(LOCALES) || !id.endsWith(".json")) return;
      const texts: Record<string, string> = JSON.parse(code);
      return JSON.stringify(english().map((en) => texts[en]));
    },
  };
}

export default defineConfig(({ mode }) => ({
  plugins: [localeLists(), solidPlugin(), crx({ manifest })],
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
