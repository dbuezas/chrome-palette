// The "xx>" modes: badge, loading, history, recently closed, tabs, downloads.
import assert from "node:assert/strict";
import { afterAll, beforeAll, test } from "vitest";

import {
  badge,
  inputState,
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

test("a mode shows a badge; Backspace deletes the > like plain text", async () => {
  const page = await openPopup(ctx);
  await setInput(page, "h>");
  assert.equal(await badge(page), "History >");
  assert.deepEqual(await inputState(page), { value: "", caret: 0 });

  await page.keyboard.press("Backspace");
  assert.equal(await badge(page), null);
  assert.deepEqual(await inputState(page), { value: "h", caret: 1 });

  await setInput(page, "h>git");
  await page.keyboard.press("Home");
  await page.keyboard.press("Backspace");
  assert.deepEqual(await inputState(page), { value: "hgit", caret: 1 });

  await page.type("input", ">"); // back into the mode, caret stays before "git"
  assert.equal(await badge(page), "History >");
  assert.deepEqual(await inputState(page), { value: "git", caret: 0 });

  await setInput(page, "foo>bar"); // unknown mode: no badge
  assert.equal(await badge(page), null);
  assert.equal((await inputState(page)).value, "foo>bar");
  await page.close();
});

test("Tab completes the selected row's mode", async () => {
  const page = await openPopup(ctx);
  await setInput(page, "search hist");
  await page.keyboard.press("Tab");
  await wait(100);
  assert.equal(await badge(page), "History >");
  assert.deepEqual(await inputState(page), { value: "", caret: 0 });
  // the first row has no mode: Tab uses the first row that has one
  await setInput(page, "rld tab");
  assert.equal((await titles(page))[0], "Reload Tab");
  await page.keyboard.press("Tab");
  await wait(100);
  assert.equal(await badge(page), "Recently closed >");
  await setInput(page, "zzzzz"); // no row has a mode: Tab does nothing
  await page.keyboard.press("Tab");
  assert.equal(await badge(page), null);
  assert.equal((await inputState(page)).value, "zzzzz");
  await page.close();
});

test("typing a mode never shows an empty list, not even for a frame", async () => {
  for (const mode of ["h>", "t>", "b>", "e>", "bt>", "r>", "d>", "w>", "tg>"]) {
    const page = await openPopup(ctx, { history: manyVisits(50) });
    await page.evaluate(async () => {
      if ((await chrome.bookmarks.search({})).length === 0)
        await chrome.bookmarks.create({
          parentId: "1",
          title: "a bookmark",
          url: "https://example.com/",
        });
      if ((await chrome.sessions.getRecentlyClosed()).length === 0) {
        const tab = await chrome.tabs.create({
          url: "data:text/html,<title>closed</title>",
          active: false,
        });
        await new Promise((r) => setTimeout(r, 300));
        await chrome.tabs.remove(tab.id);
      }
    });
    await wait(300);
    const emptyFrames = await page.evaluate(
      (mode) =>
        new Promise((resolve) => {
          const input = document.querySelector("input");
          input.value = mode;
          input.dispatchEvent(new InputEvent("input", { bubbles: true }));
          let frames = 0;
          let empty = 0;
          const tick = () => {
            frames++;
            if (document.querySelectorAll("li.Entry").length === 0) empty++;
            if (frames > 20) return resolve(empty);
            requestAnimationFrame(tick);
          };
          requestAnimationFrame(tick);
        }),
      mode
    );
    assert.equal(emptyFrames, 0, `empty frames after typing ${mode}`);
    await page.close();
  }
});

test("history: loads all of it, also past empty days and busy days", async () => {
  const busyDay = manyVisits(3000, 0.1); // 3000 visits in 5 hours
  const old = Array.from({ length: 100 }, (_, i) => [
    `Old visit ${i}`,
    `https://old.example/${i}`,
    60 * 24 * 10 + i,
  ]); // 10 days ago
  const page = await openPopup(ctx, { history: [...busyDay, ...old] });
  await setInput(page, "h>");
  await page.waitForFunction(() => window.__history.calls > 2);
  await wait(300);
  await setInput(page, "h>Page 2999");
  assert.equal((await titles(page))[0], "Page 2999 over");
  await setInput(page, "h>old visit 99");
  assert.equal((await titles(page))[0], "Old visit 99");
  await page.close();
});

const shiftBackspace = async (page) => {
  await page.keyboard.down("Shift");
  await page.keyboard.press("Backspace");
  await page.keyboard.up("Shift");
  await wait(300);
};
const removeHint = (page) =>
  page.$eval("li.Entry.selected .Shortcut.remove", (e) => e.textContent);

test("h>: Shift+Backspace deletes the page from the history", async () => {
  const page = await openPopup(ctx, { history: manyVisits(3) });
  await setInput(page, "h>page 1");
  assert.equal((await titles(page))[0], "Page 1 dog");
  assert.equal(await removeHint(page), "Delete from history⇧⌫");
  await shiftBackspace(page);
  assert.deepEqual(await page.evaluate(() => window.__history.deleted), [
    "https://site1.com/quick/1",
  ]);
  await setInput(page, "h>");
  await wait(200);
  assert.deepEqual(await titles(page), ["Page 0 the", "Page 2 brown"]);
  await page.close();
});

test("b>: Shift+Backspace deletes the bookmark", async () => {
  const page = await openPopup(ctx);
  await page.evaluate(async () => {
    for (const t of ["Keep me", "Delete me"])
      await chrome.bookmarks.create({
        parentId: "1",
        title: t,
        url: "https://example.com/" + t.replace(" ", "-"),
      });
  });
  await setInput(page, "b>delete me");
  assert.ok((await titles(page))[0].startsWith("Delete me"));
  assert.equal(await removeHint(page), "Delete bookmark⇧⌫");
  await shiftBackspace(page);
  const left = await page.evaluate(async () =>
    (await chrome.bookmarks.search({})).map((b) => b.title)
  );
  assert.ok(left.includes("Keep me") && !left.includes("Delete me"), left);
  assert.ok(!(await titles(page)).some((t) => t.startsWith("Delete me")));
  await page.close();
});

test("r> lists recently closed tabs and windows, Enter restores one", async () => {
  const page = await openPopup(ctx);
  await page.evaluate(async () => {
    const mk = (t) => "data:text/html,<title>" + t + "</title>" + t;
    for (const t of ["Alpha page", "Beta page"]) {
      const tab = await chrome.tabs.create({ url: mk(t), active: false });
      await new Promise((r) => setTimeout(r, 300));
      await chrome.tabs.remove(tab.id);
    }
    const win = await chrome.windows.create({
      url: [mk("Win one"), mk("Win two")],
    });
    await new Promise((r) => setTimeout(r, 500));
    await chrome.windows.remove(win.id);
  });
  await page.reload();
  await page.waitForSelector("li.Entry");
  await setInput(page, "r>");
  assert.equal(await badge(page), "Recently closed >");
  assert.deepEqual((await titles(page)).slice(0, 3), [
    "Window with 2 tabs",
    "Beta page",
    "Alpha page",
  ]);
  await page.type("input", "beta");
  await wait(150);
  await page.keyboard.press("Enter").catch(() => {}); // the popup closes itself
  await wait(800);
  const open = await Promise.all(
    (await ctx.browser.pages()).map((p) => p.title())
  );
  assert.ok(open.includes("Beta page"), "Beta page is open again");
});

test("t>: Shift+Backspace closes the selected tab and keeps the popup open", async () => {
  const page = await openPopup(ctx);
  await page.evaluate(async () => {
    for (const t of ["Tab one", "Tab two"])
      await chrome.tabs.create({
        url: "data:text/html,<title>" + t + "</title>x",
        active: false,
      });
  });
  await wait(500);
  await page.bringToFront();
  await setInput(page, "t>tab two");
  assert.equal((await titles(page))[0], "Tab two");
  // the selected row (only that one) says what Shift+Backspace does
  assert.deepEqual(
    await page.$$eval("li.Entry .Shortcut.remove.shown", (l) =>
      l.map(
        (e) => e.closest("li").classList.contains("selected") && e.textContent
      )
    ),
    ["Close tab⇧⌫"]
  );
  await page.keyboard.down("Shift");
  await page.keyboard.press("Backspace");
  await page.keyboard.up("Shift");
  await wait(400);
  const open = await page.evaluate(async () =>
    (await chrome.tabs.query({})).map((t) => t.title)
  );
  assert.ok(!open.includes("Tab two") && open.includes("Tab one"));
  assert.equal(await badge(page), "Tabs >");
  assert.deepEqual(await titles(page), []); // the list was fetched again
  await page.close();
});

test("d> without the permission: one row to allow it", async () => {
  const page = await openPopup(ctx);
  await setInput(page, "d>");
  await wait(200);
  assert.equal(await badge(page), "Downloads >");
  assert.deepEqual(await titles(page), ["Allow access to your downloads"]);
  await page.close();
});

test("d> lists downloads: Enter opens, Shift+Backspace forgets one", async () => {
  // a fake chrome.downloads, as if the permission was granted
  const fake = `(() => {
    const t = (min) => new Date(Date.now() - min * 60000).toISOString();
    let items = [
      { id: 1, filename: "/Users/me/Downloads/report.pdf", url: "https://example.com/report.pdf", startTime: t(5), state: "complete", exists: true },
      { id: 2, filename: "/Users/me/Downloads/old.zip", url: "https://example.com/old.zip", startTime: t(60), state: "complete", exists: false },
      { id: 3, filename: "/Users/me/Downloads/big.iso", url: "https://example.com/big.iso", startTime: t(90), state: "interrupted", exists: false },
    ];
    window.__downloads = { opened: [], erased: [] };
    chrome.permissions.contains = async () => true;
    chrome.downloads = {
      search: async () => items.slice(),
      open: async (id) => { window.__downloads.opened.push(id); },
      erase: async ({ id }) => { window.__downloads.erased.push(id); items = items.filter((d) => d.id !== id); return [id]; },
    };
    window.close = () => {};
  })()`;
  const page = await openPopup(ctx, { script: recordOpenedUrls + fake });
  await setInput(page, "d>");
  await wait(200);
  assert.deepEqual(await titles(page), ["report.pdf", "old.zip", "big.iso"]);
  const subtitles = await page.$$eval("li.Entry", (l) =>
    l.map((e) => e.querySelector(".subtitle").textContent)
  );
  assert.ok(subtitles[1].startsWith("Deleted"), subtitles[1]);
  assert.ok(subtitles[2].startsWith("Failed"), subtitles[2]);

  await page.keyboard.press("Enter"); // report.pdf exists: open it
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter"); // old.zip is gone: Chrome's downloads page
  await wait(100);
  assert.deepEqual(await page.evaluate(() => window.__downloads.opened), [1]);
  assert.deepEqual(await page.evaluate(() => window.__opened), [
    "chrome://downloads",
  ]);

  await page.keyboard.down("Shift");
  await page.keyboard.press("Backspace");
  await page.keyboard.up("Shift");
  await wait(200);
  assert.deepEqual(await page.evaluate(() => window.__downloads.erased), [2]);
  assert.deepEqual(await titles(page), ["report.pdf", "big.iso"]);
  // the selection stays at the same place (big.iso); a click removes it too
  await page.click("li.Entry.selected .Shortcut.remove");
  await wait(200);
  assert.deepEqual(await titles(page), ["report.pdf"]);
  await page.close();
});

test("Shift+Backspace is plain Backspace where the row can't be removed; Shift+Delete removes too", async () => {
  const page = await openPopup(ctx);
  await setInput(page, "reload");
  await page.keyboard.down("Shift");
  await page.keyboard.press("Backspace");
  await page.keyboard.up("Shift");
  assert.equal((await inputState(page)).value, "reloa");

  await page.evaluate(() =>
    chrome.tabs.create({
      url: "data:text/html,<title>Shift delete me</title>x",
      active: false,
    })
  );
  await wait(300);
  await page.bringToFront();
  await setInput(page, "t>shift delete me");
  await page.keyboard.down("Shift");
  await page.keyboard.press("Delete");
  await page.keyboard.up("Shift");
  await wait(300);
  const open = await page.evaluate(async () =>
    (await chrome.tabs.query({})).map((t) => t.title)
  );
  assert.ok(!open.includes("Shift delete me"), open);
  await page.close();
});

test("w> lists the other windows; Enter moves the current tab there", async () => {
  const page = await openPopup(ctx, { script: "window.close = () => {};" });
  const other = await page.evaluate(async () => {
    const w = await chrome.windows.create({
      url: [
        "data:text/html,<title>Other one</title>x",
        "data:text/html,<title>Other two</title>x",
      ],
    });
    return w.id;
  });
  await wait(500);
  await page.bringToFront();
  await setInput(page, "w>");
  await wait(200);
  assert.equal(await badge(page), "Move tab to window >");
  const rows = await titles(page);
  assert.ok(
    rows.some((r) => /^Window: Other (one|two)$/.test(r)),
    rows
  );
  assert.equal(rows.at(-1), "New window");
  await setInput(page, "w>other");
  await page.keyboard.press("Enter");
  await wait(500);
  const moved = await page.evaluate(async () => {
    const tab = await chrome.tabs.getCurrent();
    return tab.windowId;
  });
  assert.equal(moved, other);
  await page.close();
});

test("w>: Shift+Backspace closes the selected window", async () => {
  const page = await openPopup(ctx);
  const id = await page.evaluate(
    async () =>
      (
        await chrome.windows.create({
          url: "data:text/html,<title>Close this window</title>x",
        })
      ).id
  );
  await wait(500);
  await page.bringToFront();
  await setInput(page, "w>close this");
  assert.equal((await titles(page))[0], "Window: Close this window");
  assert.equal(await removeHint(page), "Close window⇧⌫");
  await shiftBackspace(page);
  const ids = await page.evaluate(async () =>
    (await chrome.windows.getAll()).map((w) => w.id)
  );
  assert.ok(!ids.includes(id));
  assert.ok(!(await titles(page)).includes("Window: Close this window"));
  await page.close();
});

test("tg> without the permission: one row to allow it", async () => {
  const page = await openPopup(ctx);
  await setInput(page, "tg>");
  await wait(200);
  assert.equal(await badge(page), "Move tab to group >");
  assert.deepEqual(await titles(page), ["Allow access to your tab groups"]);
  await page.close();
});

test("tg> lists tab groups; Enter moves the current tab into one", async () => {
  // real tabs in a real group; a fake chrome.tabGroups, as if allowed
  const fake = `(() => {
    window.__groups = [];
    chrome.permissions.contains = async () => true;
    chrome.tabGroups = { query: async () => window.__groups };
    window.close = () => {};
  })()`;
  const page = await openPopup(ctx, { script: fake });
  const groupId = await page.evaluate(async () => {
    const ids = [];
    for (const t of ["Work one", "Work two"])
      ids.push(
        (
          await chrome.tabs.create({
            url: "data:text/html,<title>" + t + "</title>x",
            active: false,
          })
        ).id
      );
    const id = await chrome.tabs.group({ tabIds: ids });
    const { windowId } = await chrome.tabs.get(ids[0]);
    window.__groups = [
      { id, title: "Work", color: "blue", collapsed: false, windowId },
    ];
    return id;
  });
  await wait(300);
  await page.bringToFront();
  await setInput(page, "tg>");
  await wait(200);
  assert.equal(await badge(page), "Move tab to group >");
  assert.deepEqual(await titles(page), ["Group: Work", "New group"]);
  const subtitle = await page.$eval("li.Entry .subtitle", (e) => e.textContent);
  assert.equal(subtitle, "blue · 2 tabs: Work one, Work two");
  await page.keyboard.press("Enter");
  await wait(300);
  const tab = await page.evaluate(() => chrome.tabs.getCurrent());
  assert.equal(tab.groupId, groupId);
  await page.close();
});

test("calculator: typed math shows the result and the whole line; both copy", async () => {
  const stub = `window.__copied = [];
    navigator.clipboard.writeText = async (t) => { window.__copied.push(t); };
    window.close = () => {};`;
  const page = await openPopup(ctx, { script: stub });
  const copied = () => page.evaluate(() => window.__copied);

  await setInput(page, "3*3"); // no "=" needed
  assert.deepEqual((await titles(page)).slice(0, 2), ["9", "3*3 = 9"]);
  await page.keyboard.press("Enter");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await wait(100);
  assert.deepEqual(await copied(), ["9", "3*3 = 9"]);
  const lastUsed = await page.evaluate(() => localStorage.lastUsed ?? "[]");
  assert.ok(!lastUsed.includes("3*3"), "not in the recently used list");

  for (const text of ["2024", "reload", "7-zip"]) {
    await setInput(page, text); // not math: a normal search
    assert.ok(!(await titles(page)).includes("3*3 = 9"));
    assert.ok(!(await titles(page)).some((t) => t.endsWith(" = ?")), text);
  }

  await setInput(page, "=12*7");
  assert.equal(await badge(page), "Calculator =");
  assert.deepEqual(await inputState(page), { value: "12*7", caret: 4 });
  assert.deepEqual(await titles(page), ["84", "12*7 = 84"]);
  await setInput(page, "=(1+2");
  assert.deepEqual(await titles(page), ["(1+2 = ?"]);

  await setInput(page, "=7");
  await page.keyboard.press("Home");
  await page.keyboard.press("Backspace"); // deletes the "=", like plain text
  assert.equal(await badge(page), null);
  assert.equal((await inputState(page)).value, "7");

  await setInput(page, "calcul");
  await page.keyboard.press("Tab");
  await wait(100);
  assert.equal(await badge(page), "Calculator =");
  await page.close();
});

test("selecting a removable row doesn't reflow it: its hint keeps its room", async () => {
  const page = await openPopup(ctx);
  const long = "A very long tab title ".repeat(6).trim();
  // two rows: the long one, then a short one to move the selection to
  await page.evaluate(async (t) => {
    for (const title of [t, "A very long tab, short"])
      await chrome.tabs.create({
        url: "data:text/html,<title>" + title + "</title>x",
        active: false,
      });
  }, long);
  await wait(300);
  await page.bringToFront();
  await setInput(page, "t>a very long tab");
  assert.equal((await titles(page)).length, 2);
  // the long row's text box, and whether it is the selected row
  const state = () =>
    page.$$eval(
      "li.Entry",
      (rows, t) => {
        const li = rows.find(
          (r) => r.querySelector(".title").textContent === t
        );
        const box = li.querySelector(".text");
        return [
          li.classList.contains("selected"),
          box.offsetWidth,
          box.offsetHeight,
        ];
      },
      long
    );
  const [wasSelected, ...before] = await state();
  await page.keyboard.press("ArrowDown"); // 2 rows: the selection swaps
  const [isSelected, ...after] = await state();
  assert.notEqual(isSelected, wasSelected);
  assert.deepEqual(after, before);
  await page.close();
});

test("t>: Enter switches to the tab, from a tab in a group too", async () => {
  const page = await openPopup(ctx, { script: "window.close = () => {};" });
  const ids = await page.evaluate(async () => {
    const make = async (t) =>
      (
        await chrome.tabs.create({
          url: "data:text/html,<title>" + t + "</title>x",
          active: false,
        })
      ).id;
    const here = (await chrome.tabs.getCurrent()).id;
    const mate = await make("Group mate");
    const target = await make("Switch target");
    const grouped = await make("Grouped target");
    await chrome.tabs.group({ tabIds: [here, mate] });
    await chrome.tabs.group({ tabIds: [grouped] });
    return { here, target, grouped };
  });
  await wait(300);
  const active = () =>
    page.evaluate(
      async () =>
        (await chrome.tabs.query({ active: true, currentWindow: true }))[0].id
    );
  for (const [query, id] of [
    ["t>switch target", ids.target],
    ["t>grouped target", ids.grouped],
    ["t>group mate", null],
  ]) {
    // back to the popup's tab, in its group, then switch
    await page.evaluate(
      (id) => chrome.tabs.update(id, { active: true }),
      ids.here
    );
    await page.bringToFront();
    await wait(200);
    await setInput(page, query);
    await page.keyboard.press("Enter");
    await wait(300);
    if (id) assert.equal(await active(), id, query);
    else assert.notEqual(await active(), ids.here, query);
  }
  await page.close();
});
