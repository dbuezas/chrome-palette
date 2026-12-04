import assert from "node:assert/strict";
import { afterAll, beforeAll, test } from "vitest";

import {
  launch,
  manyVisits,
  openPopup,
  recordOpenedUrls,
  setInput,
  titles,
  wait,
} from "./helpers.mjs";

let ctx;
beforeAll(async () => (ctx = await launch()));
afterAll(() => ctx.browser.close());

test("recently used commands come first, in order of use", async () => {
  const page = await openPopup(ctx);
  await page.evaluate(
    () =>
      (localStorage.lastUsed = JSON.stringify([
        "Open Settings",
        "Search History",
        "Toggle Pin",
      ]))
  );
  await page.reload();
  await page.waitForSelector("li.Entry");
  assert.deepEqual((await titles(page)).slice(0, 4), [
    "Open Settings",
    "Search History",
    "Toggle Pin",
    "New Tab",
  ]);
  await page.close();
});

test("fuzzy search: results and highlighted letters", async () => {
  const page = await openPopup(ctx);
  const html = () =>
    page.$$eval("li.Entry", (l) =>
      l
        .slice(0, 2)
        .map((e) => e.querySelector(".title").innerHTML.replace(/<!---->/g, ""))
    );
  await setInput(page, "rld tab");
  assert.deepEqual(await html(), [
    "<b>R</b>e<b>l</b>oa<b>d Tab</b>",
    "<b>R</b>e<b>l</b>oa<b>d</b> All <b>Tab</b>s",
  ]);
  await setInput(page, "settings priv");
  assert.equal(
    await page.$eval("li.Entry .subtitle:last-child", (e) =>
      e.innerHTML.replace(/<!---->/g, "")
    ),
    "chrome://<b>settings</b>/<b>priv</b>acy"
  );
  await page.close();
});

test("bad matches are left out, abbreviations still match", async () => {
  const page = await openPopup(ctx);
  await setInput(page, "mute");
  assert.deepEqual((await titles(page)).sort(), [
    "Mute Other Tabs",
    "Mute/Unmute Tab",
  ]);
  await setInput(page, "dl");
  assert.ok((await titles(page)).includes("Open Downloads"));
  await page.close();
});

test("arrow keys move, Shift+arrow does nothing, up from the top wraps", async () => {
  const page = await openPopup(ctx);
  const selected = () =>
    page.$eval("li.Entry.selected .title", (e) => e.textContent);
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowDown");
  const second = await selected();
  await page.keyboard.down("Shift");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.up("Shift");
  assert.equal(await selected(), second);
  await page.keyboard.press("ArrowUp", { delay: 10 });
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("ArrowUp");
  assert.equal(await selected(), (await titles(page)).at(-1));
  await page.close();
});

test("Enter runs the selected command", async () => {
  const page = await openPopup(ctx);
  await setInput(page, "theme>");
  await page.keyboard.press("ArrowDown"); // "Dark"
  await page.keyboard.press("Enter");
  await wait(100);
  assert.equal(
    await page.evaluate(() => document.body.getAttribute("theme")),
    "Dark"
  );
  await page.evaluate(() => localStorage.removeItem("theme"));
  await page.close();
});

test("scrolling to the end shows more rows", async () => {
  const page = await openPopup(ctx, { history: manyVisits(3000) });
  await setInput(page, "h>");
  await wait(300);
  const before = (await titles(page)).length;
  await page.$eval("ul.list", (u) => (u.scrollTop = u.scrollHeight));
  await wait(300);
  assert.ok((await titles(page)).length > before, "more rows after scrolling");
  await page.close();
});

test("rows show a favicon and how long ago", async () => {
  const page = await openPopup(ctx, { history: manyVisits(10, 1.5) });
  await setInput(page, "h>");
  await wait(200);
  const rows = await page.$$eval("li.Entry", (l) =>
    l.slice(0, 3).map((e) => ({
      img: e.querySelector("img")?.naturalWidth,
      ago: e.querySelector(".time_ago")?.textContent,
    }))
  );
  assert.deepEqual(
    rows.map((r) => r.ago),
    ["just now", "2 minutes ago", "3 minutes ago"]
  );
  assert.ok(
    rows.every((r) => r.img > 0),
    "favicons load"
  );
  await page.close();
});

test("website searches encode the query", async () => {
  const page = await openPopup(ctx, { script: recordOpenedUrls });
  await setInput(page, "g>c&a b#");
  await page.keyboard.press("Enter");
  assert.deepEqual(await page.evaluate(() => window.__opened), [
    "https://www.google.com/search?q=c%26a%20b%23",
  ]);
  await page.close();
});

test("Configure Search engine opens the search engine settings", async () => {
  const page = await openPopup(ctx);
  await setInput(page, "configure search engine");
  assert.equal(
    await page.$eval("li.Entry .subtitle:last-child", (e) => e.textContent),
    "chrome://settings/search"
  );
  await page.close();
});

test("web pages can't load files of the extension (can't detect it)", async () => {
  const page = await ctx.browser.newPage();
  await page.setRequestInterception(true);
  page.on("request", (r) =>
    r.url().startsWith("http://some-website.test/")
      ? r.respond({
          status: 200,
          contentType: "text/html",
          body: "<p>a website</p>",
        })
      : r.continue()
  );
  await page.goto("http://some-website.test/");
  const result = await page.evaluate(
    (id) =>
      new Promise((resolve) => {
        const img = new Image();
        img.onload = () => resolve("loaded");
        img.onerror = () => resolve("blocked");
        img.src = `chrome-extension://${id}/_favicon/?pageUrl=https%3A%2F%2Fgoogle.com&size=16`;
      }),
    ctx.id
  );
  assert.equal(result, "blocked");
  await page.close();
});

test("Close Duplicate Tabs keeps one tab per URL", async () => {
  const page = await openPopup(ctx, { script: "window.close = () => {};" });
  const url = (t) => "data:text/html,<title>" + t + "</title>" + t;
  await page.evaluate(
    async (urls) => {
      for (const u of urls) await chrome.tabs.create({ url: u, active: false });
    },
    [url("A"), url("A"), url("A"), url("B"), url("B"), url("C")]
  );
  await wait(500);
  await page.bringToFront();
  await setInput(page, "close duplicate");
  assert.equal((await titles(page))[0], "Close Duplicate Tabs");
  await page.keyboard.press("Enter");
  await wait(400);
  const left = await page.evaluate(async () =>
    (await chrome.tabs.query({})).map((t) => t.title)
  );
  for (const t of ["A", "B", "C"])
    assert.equal(left.filter((x) => x === t).length, 1, `${t} in ${left}`);
  assert.ok(left.includes("Popup"), "the current tab stays");
  await page.close();
});

test("Close Other Tabs keeps pinned tabs, like Chrome's own", async () => {
  const page = await openPopup(ctx, { script: "window.close = () => {};" });
  await page.evaluate(async () => {
    const url = (t) => "data:text/html,<title>" + t + "</title>x";
    await chrome.tabs.create({
      url: url("Pinned one"),
      pinned: true,
      active: false,
    });
    await chrome.tabs.create({ url: url("Other one"), active: false });
  });
  await wait(500);
  await page.bringToFront();
  await setInput(page, "close other tabs");
  assert.equal((await titles(page))[0], "Close Other Tabs");
  await page.keyboard.press("Enter");
  await wait(400);
  const left = await page.evaluate(async () =>
    (await chrome.tabs.query({ currentWindow: true })).map((t) => t.title)
  );
  assert.ok(left.includes("Pinned one"), left);
  assert.ok(!left.includes("Other one"), left);
  await page.close();
});

test("Close Tabs To Left and To Right keep pinned tabs", async () => {
  // records what would be closed, so the test's own tab stays open
  const stub = `window.close = () => {};
    window.__removed = [];
    chrome.tabs.remove = async (ids) => { window.__removed.push(...[ids].flat()); };`;
  const page = await openPopup(ctx, { script: stub });
  const url = (t) => "data:text/html,<title>" + t + "</title>x";
  const middle = await page.evaluate(
    async (urls) => {
      const ids = [];
      for (const [u, pinned] of urls)
        ids.push(
          (await chrome.tabs.create({ url: u, pinned, active: false })).id
        );
      return ids[2];
    },
    [
      [url("Pinned A"), true],
      [url("Left"), false],
      [url("Middle"), false],
      [url("Right"), false],
      [url("Pinned B"), true],
    ]
  );
  await wait(500);
  const run = async (command) => {
    // the command acts on the active tab: make Middle active
    await page.evaluate(
      (id) => chrome.tabs.update(id, { active: true }),
      middle
    );
    await wait(200);
    await page.evaluate(() => (window.__removed = []));
    await setInput(page, command.toLowerCase());
    assert.equal((await titles(page))[0], command);
    await page.keyboard.press("Enter");
    await wait(300);
    return page.evaluate(async () => {
      const all = await chrome.tabs.query({});
      return all
        .filter((t) => window.__removed.includes(t.id))
        .map((t) => t.title);
    });
  };
  const right = await run("Close Tabs To Right");
  assert.ok(right.includes("Right"), right);
  const left = await run("Close Tabs To Left");
  assert.ok(left.includes("Left"), left);
  for (const closed of [right, left])
    assert.ok(!closed.some((t) => t.startsWith("Pinned")), closed);
  await page.close();
});
