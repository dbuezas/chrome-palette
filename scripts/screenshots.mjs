// Makes the pictures in screenshots/ (README and Chrome Web Store) from the
// built extension in dist/: run `bun run build` first, then
// `bun scripts/screenshots.mjs`. Each one is the popup (605px wide), scaled
// to the exact size the Store asks for; its list grows or shrinks to fill
// the height.
import { execFileSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { launch, wait } from "../tests/helpers.mjs";

const OUT = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
  "screenshots"
);
const POPUP_WIDTH = 605;
// the popup's height is fixed: the list fills the rest under the search field
const FILL = `body { height: 100vh !important; }
  .list { height: calc(100vh - 64px) !important; }`;

// [file, theme, width, height, typed text]
const SHOTS = [
  ["dark.png", "Dark", 1210, 760], // 2×, a bit taller than the popup: shows a cut row
  ["light.png", "Light", 1210, 760],
  ["dark-640x400.png", "Dark", 640, 400],
  ["light-640x400.png", "Light", 640, 400],
  ["440x280.png", "Light", 440, 280, "search"],
  ["1400x560.png", "Light", 1400, 560],
];

const ctx = await launch();
const page = await ctx.browser.newPage();
await page.goto(ctx.url("popup"));
for (const [file, theme, width, height, text] of SHOTS) {
  // the settings live in the extension's localStorage
  await page.evaluate((theme) => {
    localStorage.clear();
    localStorage.theme = JSON.stringify(theme);
    localStorage.language = JSON.stringify("en");
  }, theme);
  const scale = width / POPUP_WIDTH;
  await page.setViewport({
    width: POPUP_WIDTH,
    height: Math.round(height / scale),
    deviceScaleFactor: scale,
  });
  await page.reload();
  await page.waitForSelector("li.Entry");
  await page.addStyleTag({ content: FILL });
  if (text) await page.type("input", text);
  await wait(800); // icons and the search
  const out = path.join(OUT, file);
  await page.screenshot({ path: out });
  // the scale can be off by a pixel: make it exact
  execFileSync("sips", ["-z", String(height), String(width), out], {
    stdio: "ignore",
  });
  console.log(file);
}
await ctx.browser.close();
