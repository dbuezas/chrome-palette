// The language setting: Chrome's by default, or the one picked.
import assert from "node:assert/strict";
import { afterAll, beforeAll, test } from "vitest";

import { launch, openPopup, setInput, titles, wait } from "./helpers.mjs";

let ctx;
beforeAll(async () => (ctx = await launch()));
afterAll(() => ctx.browser.close());

const pick = async (code) => {
  const options = await ctx.browser.newPage();
  await options.goto(ctx.url("options"));
  await options.waitForSelector("#language");
  await options.select("#language", code);
  await wait(200);
  return options;
};

test("Chrome's language by default: English here", async () => {
  const page = await openPopup(ctx);
  assert.equal((await titles(page))[0], "New Tab");
  await page.close();
});

test("a picked language: commands, badge and settings in it; English still finds", async () => {
  const options = await pick("ja");
  await options.reload();
  await options.waitForSelector("#language");
  assert.equal(
    await options.$eval("h1", (h) => h.textContent),
    "Chrome Palette の設定"
  );

  const page = await openPopup(ctx);
  assert.equal((await titles(page))[0], "新しいタブ");
  // the English name finds it, and nothing is highlighted in the Japanese one
  await setInput(page, "new tab");
  assert.equal((await titles(page))[0], "新しいタブ");
  assert.equal(
    await page.$eval("li.Entry .title", (e) => e.querySelectorAll("b").length),
    0
  );
  // the Japanese name finds it too, highlighted
  await setInput(page, "新しいタブ");
  assert.equal((await titles(page))[0], "新しいタブ");
  assert.ok(
    (await page.$eval(
      "li.Entry .title",
      (e) => e.querySelectorAll("b").length
    )) > 0
  );
  await page.close();

  // back to English
  await options.select("#language", "en");
  await wait(200);
  await options.close();
  const again = await openPopup(ctx);
  assert.equal((await titles(again))[0], "New Tab");
  await again.close();
});
