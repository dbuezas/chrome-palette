// The options page: custom website searches.
import assert from "node:assert/strict";
import { afterAll, beforeAll, test } from "vitest";

import {
  badge,
  launch,
  openPopup,
  recordOpenedUrls,
  setInput,
  titles,
  wait,
} from "./helpers.mjs";

let ctx;
beforeAll(async () => (ctx = await launch()));
afterAll(() => ctx.browser.close());

const click = (page, text) =>
  page.evaluate(
    (text) =>
      [...document.querySelectorAll("button")]
        .find((b) => b.textContent === text)
        .click(),
    text
  );
const errors = (page) =>
  page.$$eval("tr.error", (l) => l.map((e) => e.textContent));
const saveButton = (page) =>
  page.evaluate(() => {
    const b = [...document.querySelectorAll("button")].find(
      (b) => b.textContent === "Save"
    );
    return b ? (b.disabled ? "disabled" : "enabled") : "saved";
  });
const lastRowInput = async (page, n) =>
  (await (await page.$$("tbody tr:not(.error)")).at(-1).$$("input"))[n];

test("the palette command opens the options page", async () => {
  const popup = await openPopup(ctx);
  await setInput(popup, "configure website searches");
  await popup.keyboard.press("Enter");
  const target = await ctx.browser.waitForTarget(
    (t) => t.url() === ctx.url("options"),
    { timeout: 5000 }
  );
  await (await target.page()).close();
  await popup.close();
});

test("the cog opens the options page; the shortcut keys open Chrome's shortcuts page", async () => {
  const popup = await openPopup(ctx, { script: recordOpenedUrls });
  await popup.click(".Shortcut");
  assert.deepEqual(await popup.evaluate(() => window.__opened), [
    "chrome://extensions/shortcuts",
  ]);
  await popup.click("button.settings");
  const target = await ctx.browser.waitForTarget(
    (t) => t.url() === ctx.url("options"),
    { timeout: 5000 }
  );
  await (await target.page()).close();
  await popup.close();
});

test("add a search, with checks, save it, and use it in the palette", async () => {
  const page = await ctx.browser.newPage();
  await page.goto(ctx.url("options"));
  await page.waitForSelector("tbody tr");
  assert.equal(await saveButton(page), "saved");

  await click(page, "Add a search");
  await (await lastRowInput(page, 0)).type("GitHub");
  await (await lastRowInput(page, 1)).type("h");
  await (await lastRowInput(page, 2)).type("https://github.com/search?q=");
  assert.deepEqual(await errors(page), [
    'The keyword "h" is already used by History.',
  ]);
  assert.equal(await saveButton(page), "disabled");

  await (await lastRowInput(page, 1)).type("ub");
  assert.deepEqual(await errors(page), [
    "The URL needs %s where the search text goes.",
  ]);
  await (await lastRowInput(page, 2)).type("%s");
  assert.deepEqual(await errors(page), []);
  await click(page, "Save");
  await wait(50);
  assert.equal(await saveButton(page), "saved");

  const popup = await openPopup(ctx, { script: recordOpenedUrls });
  await setInput(popup, "HUB>solid js");
  assert.equal(await badge(popup), "GitHub >");
  assert.equal((await titles(popup))[0], "Search GitHub: solid js");
  await popup.keyboard.press("Enter");
  assert.deepEqual(await popup.evaluate(() => window.__opened), [
    "https://github.com/search?q=solid%20js",
  ]);
  await popup.close();

  await click(page, "Reset to defaults");
  await click(page, "Save");
  await wait(50);
  assert.equal(await page.$$eval("tbody tr:not(.error)", (l) => l.length), 3);
  await page.close();
});

test("bad URLs are refused", async () => {
  const page = await ctx.browser.newPage();
  await page.goto(ctx.url("options"));
  await page.waitForSelector("tbody tr");
  await click(page, "Add a search");
  await (await lastRowInput(page, 0)).type("FTP");
  await (await lastRowInput(page, 1)).type("ftp");
  await (await lastRowInput(page, 2)).type("ftp://example.com/?q=%s");
  assert.deepEqual(await errors(page), [
    "The URL must start with https:// or http://.",
  ]);
  await page.close();
});

test("settings: shows the shortcut, links to change it, follows the theme", async () => {
  const page = await ctx.browser.newPage();
  await page.evaluateOnNewDocument(recordOpenedUrls);
  await page.evaluateOnNewDocument(() =>
    localStorage.setItem("theme", JSON.stringify("Light"))
  );
  await page.goto(ctx.url("options"));
  await page.waitForSelector("tbody tr");
  assert.equal(
    await page.$eval("body", (b) => b.getAttribute("theme")),
    "Light"
  );
  assert.ok(await page.$("p.shortcut .Shortcut kbd"), "shows the keys");
  await click(page, "Change shortcut");
  assert.deepEqual(await page.evaluate(() => window.__opened), [
    "chrome://extensions/shortcuts",
  ]);
  await page.evaluate(() => localStorage.removeItem("theme"));
  await page.close();
});

test("pick a theme in the settings; the palette lists the same themes", async () => {
  const page = await ctx.browser.newPage();
  await page.goto(ctx.url("options"));
  await page.waitForSelector(".theme");
  // one name per button ("Set by OS" shows two previews, Dark and Light)
  const names = await page.$$eval(".theme", (l) =>
    l.map((b) => b.querySelector(".name").textContent)
  );
  const autoPreviews = await page.$$eval(".theme:first-child .preview", (l) =>
    l.map((e) => e.getAttribute("theme"))
  );
  assert.deepEqual(autoPreviews, ["Dark", "Light"]);
  await page.evaluate(() =>
    [...document.querySelectorAll(".theme")]
      .find((b) => b.textContent.startsWith("Dracula"))
      .click()
  );
  await wait(50);
  assert.equal(
    await page.$eval("body", (b) => b.getAttribute("theme")),
    "Dracula"
  );
  assert.equal(
    await page.$eval(".theme.selected .name", (e) => e.textContent),
    "Dracula"
  );

  const popup = await openPopup(ctx);
  assert.equal(
    await popup.$eval("body", (b) => b.getAttribute("theme")),
    "Dracula"
  );
  await setInput(popup, "theme>");
  assert.deepEqual(await titles(popup), names);
  await popup.close();
  await page.evaluate(() => localStorage.removeItem("theme"));
  await page.close();
});

test("saved searches whose keyword became a mode are dropped, the rest kept", async () => {
  const page = await ctx.browser.newPage();
  await page.goto(ctx.url("options"));
  await page.evaluate(() =>
    localStorage.setItem(
      "websiteSearches",
      JSON.stringify([
        {
          name: "Wikipedia",
          keyword: "w",
          url: "https://en.wikipedia.org/w/index.php?search=%s",
        },
        {
          name: "GitHub",
          keyword: "hub",
          url: "https://github.com/search?q=%s",
        },
      ])
    )
  );
  await page.reload();
  await page.waitForSelector("tbody tr");
  const names = await page.$$eval("tbody tr", (l) =>
    l.map((r) => r.querySelector("input").value)
  );
  assert.deepEqual(names, ["GitHub"]);
  await page.evaluate(() => localStorage.removeItem("websiteSearches"));
  await page.close();
});

test("custom theme: its tile picks the background and accent; the popup uses them", async () => {
  const page = await ctx.browser.newPage();
  await page.goto(ctx.url("options"));
  await page.waitForSelector(".theme .pickers input");
  const pick = (i, value) =>
    page.$$eval(
      ".theme .pickers input",
      (l, i, value) => {
        l[i].click(); // opens the picker; the click also selects Custom
        l[i].value = value;
        l[i].dispatchEvent(new Event("input", { bubbles: true }));
      },
      i,
      value
    );
  await pick(0, "#444840");
  await pick(1, "#9ccc65");
  assert.equal(
    await page.$eval(".theme.selected .name", (e) => e.firstChild.textContent),
    "Custom"
  );
  const popup = await openPopup(ctx);
  await setInput(popup, "rld tab");
  const colors = await popup.evaluate(() => ({
    theme: document.body.getAttribute("theme"),
    bg: getComputedStyle(document.body).backgroundColor,
    matched: getComputedStyle(document.querySelector("li.Entry .title b"))
      .color,
  }));
  assert.deepEqual(colors, {
    theme: "Custom",
    bg: "rgb(68, 72, 64)",
    matched: "rgb(156, 204, 101)",
  });
  await page.evaluate(() =>
    ["theme", "customBackground", "customAccent"].forEach((k) =>
      localStorage.removeItem(k)
    )
  );
  await popup.close();
  await page.close();
});
