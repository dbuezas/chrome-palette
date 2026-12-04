// Commands on the current tab, its window and its groups: copy, zoom,
// sleep, mute, sort, group, merge.
import { inputIsCommand } from "~/util/signals";
import { ensureTabGroups } from "~/util/tab-groups-permission";

import { Command, getActiveTab } from "./general";

const copy = async (text: string) => {
  await navigator.clipboard.writeText(text);
  window.close();
};

// Chrome's own zoom steps (as in its menu), as factors
const ZOOM_STEPS = [
  0.25, 0.33, 0.5, 0.67, 0.75, 0.8, 0.9, 1, 1.1, 1.25, 1.5, 1.75, 2, 2.5, 3, 4,
  5,
];
// zooms one step in (+1) or out (-1); the popup stays open to repeat it
const zoomStep = async (direction: 1 | -1) => {
  const tab = await getActiveTab();
  const zoom = await chrome.tabs.getZoom(tab.id!);
  const next =
    direction > 0
      ? ZOOM_STEPS.find((z) => z > zoom + 0.001)
      : ZOOM_STEPS.findLast((z) => z < zoom - 0.001);
  if (next) await chrome.tabs.setZoom(tab.id!, next);
};

const site = (url?: string) => {
  try {
    return new URL(url ?? "").hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
};

// the tabs of the current window that can be sorted or grouped:
// not pinned, not in a group
const looseTabs = async () =>
  (await chrome.tabs.query({ currentWindow: true })).filter(
    (t) => !t.pinned && t.groupId === -1 // -1: in no group
  );

const base: Command[] = [
  {
    title: "Copy URL",
    subtitle: "Of the current tab",
    command: async () => copy((await getActiveTab()).url ?? ""),
  },
  {
    title: "Copy Title",
    subtitle: "Of the current tab",
    command: async () => copy((await getActiveTab()).title ?? ""),
  },
  {
    title: "Copy as Markdown Link",
    subtitle: "[title](url) of the current tab",
    command: async () => {
      const { title = "", url = "" } = await getActiveTab();
      await copy(`[${title.replace(/[[\]]/g, "\\$&")}](${url})`);
    },
  },
  {
    title: "Zoom In",
    shortcut: "⌘ +",
    command: () => zoomStep(1),
  },
  {
    title: "Zoom Out",
    shortcut: "⌘ -",
    command: () => zoomStep(-1),
  },
  {
    title: "Reset Zoom",
    shortcut: "⌘ 0",
    command: async () => {
      const tab = await getActiveTab();
      await chrome.tabs.setZoom(tab.id!, 0); // 0: the default zoom
    },
  },
  {
    title: "Sleep Other Tabs",
    subtitle:
      "Frees their memory, in every window; each reloads when you open it",
    command: async () => {
      const tabs = await chrome.tabs.query({
        active: false,
        discarded: false,
        audible: false,
      });
      // a tab can refuse (e.g. a chrome:// page): skip it
      await Promise.allSettled(tabs.map((t) => chrome.tabs.discard(t.id!)));
      window.close();
    },
  },
  {
    title: "Mute Other Tabs",
    subtitle: "Every tab but this one, in every window",
    command: async () => {
      const current = await getActiveTab();
      const tabs = await chrome.tabs.query({});
      await Promise.all(
        tabs
          .filter((t) => t.id !== current.id && !t.mutedInfo?.muted)
          .map((t) => chrome.tabs.update(t.id!, { muted: true }))
      );
      window.close();
    },
  },
  {
    title: "Sort Tabs by Site",
    subtitle: "In this window; pinned and grouped tabs stay where they are",
    command: async () => {
      const tabs = await looseTabs();
      // stable: tabs of one site keep their order
      const sorted = tabs
        .map((t, i) => ({ t, i, site: site(t.url) }))
        .sort((a, b) => a.site.localeCompare(b.site) || a.i - b.i);
      await chrome.tabs.move(
        sorted.map(({ t }) => t.id!),
        { index: -1 }
      );
    },
  },
  {
    title: "Group Tabs by Site",
    subtitle: "In this window: a group for each site with 2 or more tabs",
    command: async () => {
      if (!(await ensureTabGroups())) return;
      const bySite = new Map<string, number[]>();
      for (const t of await looseTabs()) {
        const s = site(t.url);
        if (s) bySite.set(s, [...(bySite.get(s) ?? []), t.id!]);
      }
      for (const [s, tabIds] of bySite) {
        const [first, ...rest] = tabIds;
        if (first === undefined || !rest.length) continue; // 2 or more
        const groupId: number = await chrome.tabs.group({
          tabIds: [first, ...rest],
        });
        await chrome.tabGroups.update(groupId, { title: s });
      }
      window.close();
    },
  },
  {
    title: "Ungroup Tab",
    subtitle: "Takes the current tab out of its group",
    command: async () => {
      // chrome.tabs.ungroup needs no permission (chrome.tabGroups does)
      await chrome.tabs.ungroup((await getActiveTab()).id!);
    },
  },
  {
    title: "Collapse All Groups",
    subtitle: "In this window",
    command: () => setGroupsCollapsed(true),
  },
  {
    title: "Expand All Groups",
    subtitle: "In this window",
    command: () => setGroupsCollapsed(false),
  },
  {
    title: "Open Page in Incognito",
    subtitle: "The current tab's page, in a new incognito window",
    command: async () => {
      const { url } = await getActiveTab();
      await chrome.windows.create({ url, incognito: true });
    },
  },
  {
    title: "Merge All Windows",
    subtitle: "Moves the tabs of every window into this one",
    command: async () => {
      const current = await chrome.windows.getCurrent({ populate: true });
      const others = (
        await chrome.windows.getAll({ populate: true, windowTypes: ["normal"] })
      ).filter(
        // a tab can't move between incognito and normal windows
        (w) => w.id !== current.id && w.incognito === current.incognito
      );
      let pinned = current.tabs!.filter((t) => t.pinned).length;
      const grouped = await chrome.permissions.contains({
        permissions: ["tabGroups"],
      });
      for (const w of others) {
        // groups move whole (when allowed); pinned tabs stay with the pinned
        if (grouped)
          for (const g of await chrome.tabGroups.query({ windowId: w.id }))
            await chrome.tabGroups.move(g.id, {
              windowId: current.id,
              index: -1,
            });
        const tabs = await chrome.tabs.query({ windowId: w.id });
        for (const t of tabs.filter((t) => t.pinned))
          await chrome.tabs.move(t.id!, {
            windowId: current.id,
            index: pinned++,
          });
        const rest = tabs.filter((t) => !t.pinned).map((t) => t.id!);
        if (rest.length)
          await chrome.tabs.move(rest, { windowId: current.id, index: -1 });
      }
      window.close();
    },
  },
];

async function setGroupsCollapsed(collapsed: boolean) {
  if (!(await ensureTabGroups())) return;
  const windowId = chrome.windows.WINDOW_ID_CURRENT;
  for (const g of await chrome.tabGroups.query({ windowId }))
    await chrome.tabGroups.update(g.id, { collapsed });
}

export default function tabToolSuggestions(): Command[] {
  if (inputIsCommand()) return [];
  return base;
}
