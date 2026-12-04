// Commands on the current tab and window, and the palette's own settings.
import assert from "node:assert/strict";
import { afterAll, beforeAll, test } from "vitest";

import {
  badge,
  launch,
  openPopup,
  setInput,
  titles,
  wait,
} from "./helpers.mjs";

let ctx;
beforeAll(async () => (ctx = await launch()));
afterAll(() => ctx.browser.close());

// records copies, closes and opened tabs instead of doing them
const stubs = `window.__copied = []; window.__closed = false; window.__created = [];
  navigator.clipboard.writeText = async (t) => { window.__copied.push(t); };
  window.close = () => { window.__closed = true; };`;
const closed = (page) => page.evaluate(() => window.__closed);
const run = async (page, title) => {
  await setInput(page, title.toLowerCase());
  assert.equal((await titles(page))[0], title);
  await page.keyboard.press("Enter");
  await wait(400);
};
const currentTab = (page) => page.evaluate(() => chrome.tabs.getCurrent());
const url = (t) => "data:text/html,<title>" + t + "</title>x";
// a few background tabs in the popup's window
const addTabs = (page, urls) =>
  page.evaluate(async (urls) => {
    const ids = [];
    for (const url of urls)
      ids.push((await chrome.tabs.create({ url, active: false })).id);
    return ids;
  }, urls);

test("moving the tab keeps the popup open", async () => {
  const page = await openPopup(ctx, { script: stubs });
  await addTabs(page, [url("A"), url("B")]);
  await wait(300);
  await page.bringToFront();
  const before = (await currentTab(page)).index;
  await run(page, "Move Tab Right");
  assert.equal((await currentTab(page)).index, before + 1);
  await run(page, "Move Tab Left");
  assert.equal((await currentTab(page)).index, before);
  assert.equal(await closed(page), false);
  await page.close();
});

test("detaching and reattaching the tab keep the popup open", async () => {
  const page = await openPopup(ctx, { script: stubs });
  await addTabs(page, [url("Stays")]);
  await wait(300);
  await page.bringToFront();
  const home = (await currentTab(page)).windowId;
  await run(page, "Deattach Tab (Move to New Window)");
  const away = (await currentTab(page)).windowId;
  assert.notEqual(away, home);
  await run(page, "Reattach Tab (Move Tab to Previous Window)");
  assert.notEqual((await currentTab(page)).windowId, away);
  assert.equal(await closed(page), false);
  await page.close();
});

test("copy the URL, the title, or both as a Markdown link", async () => {
  const page = await openPopup(ctx, { script: stubs });
  const { title, url } = await currentTab(page);
  await run(page, "Copy URL");
  await run(page, "Copy Title");
  await run(page, "Copy as Markdown Link");
  assert.deepEqual(await page.evaluate(() => window.__copied), [
    url,
    title,
    `[${title}](${url})`,
  ]);
  await page.close();
});

test("zoom in, out and reset, with the popup open", async () => {
  const page = await openPopup(ctx, { script: stubs });
  const zoom = () =>
    page.evaluate(async () =>
      chrome.tabs.getZoom((await chrome.tabs.getCurrent()).id)
    );
  await run(page, "Zoom In");
  assert.equal(await zoom(), 1.1);
  await run(page, "Zoom Out");
  await run(page, "Zoom Out");
  assert.equal(await zoom(), 0.9);
  await run(page, "Reset Zoom");
  assert.equal(await zoom(), 1);
  assert.equal(await closed(page), false);
  await page.close();
});

test("Sort Tabs by Site puts each site's tabs together", async () => {
  const page = await openPopup(ctx, { script: stubs });
  await addTabs(page, [
    "http://b.test/1",
    "http://a.test/1",
    "http://b.test/2",
    "http://a.test/2",
  ]);
  await wait(500);
  await page.bringToFront();
  await run(page, "Sort Tabs by Site");
  const order = await page.evaluate(async () =>
    (await chrome.tabs.query({ currentWindow: true }))
      .map((t) => t.url || t.pendingUrl)
      .filter((u) => u.includes(".test/"))
  );
  assert.deepEqual(order, [
    "http://a.test/1",
    "http://a.test/2",
    "http://b.test/1",
    "http://b.test/2",
  ]);
  await page.close();
});

test("Mute Other Tabs mutes every tab but this one", async () => {
  const page = await openPopup(ctx, { script: stubs });
  const [other] = await addTabs(page, [url("Loud")]);
  await wait(300);
  await page.bringToFront();
  await run(page, "Mute Other Tabs");
  const muted = await page.evaluate(
    async (id) => [
      (await chrome.tabs.get(id)).mutedInfo.muted,
      (await chrome.tabs.getCurrent()).mutedInfo.muted,
    ],
    other
  );
  assert.deepEqual(muted, [true, false]);
  await page.close();
});

test("Merge All Windows moves every tab into this window", async () => {
  const page = await openPopup(ctx, { script: stubs });
  const other = await page.evaluate(
    async (urls) => (await chrome.windows.create({ url: urls })).id,
    [url("Far one"), url("Far two")]
  );
  await wait(500);
  await page.bringToFront();
  await run(page, "Merge All Windows");
  const state = await page.evaluate(async () => {
    const here = (await chrome.tabs.getCurrent()).windowId;
    const tabs = await chrome.tabs.query({ windowId: here });
    const windows = await chrome.windows.getAll();
    return {
      titles: tabs.map((t) => t.title),
      windows: windows.map((w) => w.id),
    };
  });
  assert.ok(
    state.titles.includes("Far one") && state.titles.includes("Far two")
  );
  assert.ok(!state.windows.includes(other));
  await page.close();
});

test("⌘+Enter opens a page in the background and keeps the popup open", async () => {
  const page = await openPopup(ctx, {
    script:
      stubs +
      `chrome.tabs.create = async (o) => { window.__created.push(o); return {}; };`,
  });
  await setInput(page, "g>cats");
  await page.keyboard.down("Meta");
  await page.keyboard.press("Enter");
  await page.keyboard.up("Meta");
  await wait(200);
  const created = await page.evaluate(() => window.__created);
  assert.deepEqual(created, [
    { url: "https://www.google.com/search?q=cats", active: false },
  ]);
  assert.equal(await closed(page), false);
  await page.close();
});

test("settings: open in a mode, compact rows; import a settings file", async () => {
  const options = await ctx.browser.newPage();
  await options.goto(ctx.url("options"));
  await options.waitForSelector("#start-mode");
  await options.select("#start-mode", "t");
  await options.click("#compact");
  await wait(200);

  const page = await openPopup(ctx, { script: stubs });
  assert.equal(await badge(page), "Tabs >");
  assert.ok(
    await page.evaluate(() => document.body.classList.contains("compact"))
  );
  await page.close();

  // import: a file with other values; the page reloads with them
  const file = "/tmp/chrome-palette-settings-test.json";
  const fs = await import("node:fs");
  fs.writeFileSync(file, JSON.stringify({ startMode: "", compactRows: false }));
  const input = await options.$("label.button input[type=file]");
  await input.uploadFile(file);
  await options.waitForNavigation().catch(() => {});
  await options.waitForSelector("#start-mode");
  assert.equal(await options.$eval("#start-mode", (s) => s.value), "");
  assert.equal(await options.$eval("#compact", (c) => c.checked), false);
  fs.unlinkSync(file);
  await options.close();
});

test("Group Tabs by Site groups each site with 2 or more tabs", async () => {
  // a fake chrome.tabGroups, as if allowed; the grouping itself is real
  const fake = `chrome.permissions.contains = async () => true;
    window.__titled = [];
    chrome.tabGroups = { update: async (id, o) => { window.__titled.push(o.title); } };`;
  const page = await openPopup(ctx, { script: stubs + fake });
  const ids = await addTabs(page, [
    "http://c.test/1",
    "http://d.test/1",
    "http://c.test/2",
  ]);
  await wait(500);
  await page.bringToFront();
  await run(page, "Group Tabs by Site");
  const groups = await page.evaluate(
    async (ids) =>
      Promise.all(ids.map(async (id) => (await chrome.tabs.get(id)).groupId)),
    ids
  );
  assert.ok(groups[0] !== -1 && groups[0] === groups[2], groups);
  assert.equal(groups[1], -1); // one tab of d.test: no group
  // named after the site (earlier tests' tabs in this window get groups too)
  const named = await page.evaluate(() => window.__titled);
  assert.ok(named.includes("c.test") && !named.includes("d.test"), named);
  await page.close();
});

test("Sleep Other Tabs discards the tabs in the background", async () => {
  const page = await openPopup(ctx, { script: stubs });
  await addTabs(page, [url("Sleepy")]);
  await wait(500);
  await page.bringToFront();
  await run(page, "Sleep Other Tabs");
  // by title: a discarded tab can get a new id
  const sleeping = await page.evaluate(async () =>
    (await chrome.tabs.query({ discarded: true })).map((t) => t.title)
  );
  assert.ok(sleeping.includes("Sleepy"), sleeping);
  const awake = await page.evaluate(
    async () => (await chrome.tabs.getCurrent()).discarded
  );
  assert.equal(awake, false);
  await page.close();
});
