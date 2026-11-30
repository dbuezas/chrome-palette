// Shared helpers: a Chrome for Testing with the built extension (dist/) loaded,
// and small actions on the popup page, opened as a normal tab.
import path from "node:path";
import { fileURLToPath } from "node:url";
import puppeteer from "puppeteer-core";

import { getChrome } from "../scripts/get-chrome.mjs";

const DIST = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
  "dist"
);

export const wait = (ms) => new Promise((r) => setTimeout(r, ms));

export async function launch() {
  const browser = await puppeteer.launch({
    executablePath: await getChrome(),
    headless: true,
    pipe: true,
    enableExtensions: [DIST],
  });
  const sw = await browser.waitForTarget((t) => t.type() === "service_worker");
  const id = new URL(sw.url()).host;
  return {
    browser,
    id,
    url: (page) => `chrome-extension://${id}/src/pages/${page}/index.html`,
  };
}

// A fake chrome.history.search over `items` (newest first), like Chrome's:
// endTime is inclusive, results are newest first, at most maxResults.
// Each item: [title, url, minutes ago].
export const fakeHistory = (items) => `(() => {
  const now = Date.now();
  let all = ${JSON.stringify(items)}.map(([title, url, minutesAgo], i) =>
    ({ id: String(i), title, url, lastVisitTime: now - minutesAgo * 60000 }));
  window.__history = { calls: 0, deleted: [] };
  chrome.history.deleteUrl = async ({ url }) => {
    window.__history.deleted.push(url);
    all = all.filter((h) => h.url !== url);
  };
  chrome.history.search = async ({ startTime = 0, endTime = Date.now(), maxResults = 100 }) => {
    window.__history.calls++;
    await new Promise((r) => setTimeout(r, 2));
    return all.filter((h) => h.lastVisitTime >= startTime && h.lastVisitTime <= endTime).slice(0, maxResults);
  };
})()`;

// n visits, one every `every` minutes, titles "Page <i> <word>"
export function manyVisits(n, every = 1) {
  const words =
    "the quick brown fox jumps over lazy dog github google react solid".split(
      " "
    );
  return Array.from({ length: n }, (_, i) => [
    `Page ${i} ${words[(i * 7) % words.length]}`,
    `https://site${i % 300}.com/${words[i % words.length]}/${i}`,
    i * every,
  ]);
}

export async function openPopup(ctx, { history, script } = {}) {
  const page = await ctx.browser.newPage();
  if (history) await page.evaluateOnNewDocument(fakeHistory(history));
  if (script) await page.evaluateOnNewDocument(script);
  await page.goto(ctx.url("popup"));
  await page.waitForSelector("li.Entry");
  return page;
}

// Sets the whole input text (leaving any "xx>" mode first).
export async function setInput(page, text) {
  await page.evaluate(() => {
    const input = document.querySelector("input");
    const set = (v) => {
      input.value = v;
      input.dispatchEvent(new InputEvent("input", { bubbles: true }));
    };
    set("");
    input.setSelectionRange(0, 0);
    input.dispatchEvent(
      new KeyboardEvent("keydown", {
        key: "Backspace",
        bubbles: true,
        cancelable: true,
      })
    );
    set("");
  });
  await page.type("input", text);
  await wait(150);
}

export const titles = (page) =>
  page.$$eval("li.Entry .title", (list) => list.map((e) => e.textContent));

export const badge = (page) =>
  page.evaluate(() => document.querySelector(".mode")?.textContent ?? null);

export const inputState = (page) =>
  page.evaluate(() => {
    const i = document.querySelector("input");
    return { value: i.value, caret: i.selectionStart };
  });

// Records the urls the popup opens instead of opening them.
export const recordOpenedUrls = `window.__opened = [];
chrome.tabs.create = (o) => { window.__opened.push(o.url); return Promise.resolve({}); };`;
