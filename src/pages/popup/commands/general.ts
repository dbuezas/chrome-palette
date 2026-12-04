// adapted from https://github.com/ssundarraj/commander/blob/master/src/js/actions.js
import { resetHistory } from "~/util/last-used";
import { inputIsCommand, setInput as setInputValue } from "~/util/signals";

import { isTruthy } from "../util/isTruthy";

export type Command = {
  title: string;
  subtitle?: string;
  shortcut?: string;
  lastVisitTime?: number;
  keyword?: string;
  icon?: string;
  command?: () => unknown;
  url?: string;
  // Shift+Backspace on the selected row; gets that row, so
  // many rows can share one function
  remove?: (row: Command) => unknown;
  transient?: true; // not remembered in the recently used list
  removeLabel?: string; // shown next to the keys on the selected row
};

export const getActiveTab = async () => {
  const windowId = chrome.windows.WINDOW_ID_CURRENT;
  const [currentTab] = await chrome.tabs.query({
    active: true,
    windowId,
  });
  return currentTab;
};
const base: Command[] = [
  {
    title: "New Tab",
    shortcut: "⌘ t",
    command: async function () {
      await chrome.tabs.create({});
    },
  },
  {
    title: "New Window",
    shortcut: "⌘ n",
    command: async function () {
      await chrome.windows.create({});
    },
  },
  {
    title: "Open History Page",
    shortcut: "⌘ y",
    url: "chrome://history",
  },
  {
    title: "Open Passwords Page",
    url: "chrome://password-manager/passwords",
  },
  {
    title: "Open Downloads",
    shortcut: "⌘⇧ d",
    url: "chrome://downloads",
  },
  {
    title: "Open Extensions",
    url: "chrome://extensions",
  },
  {
    title: "Open Extension Shortcuts",
    url: "chrome://extensions/shortcuts",
  },
  {
    title: "Open Bookmark Manager",
    shortcut: "⌘⌥ b",
    url: "chrome://bookmarks",
  },
  {
    title: "Show/hide Bookmarks Bar",
    shortcut: "⌘⇧ b",
    command: async function () {
      setInputValue("Unsupported. Use [⌘⇧ b] instead.");
    },
  },
  {
    title: "Open Settings",
    shortcut: "⌘ ,",
    url: "chrome://settings",
  },
  {
    title: "Close Current Tab",
    shortcut: "⌘ w",
    command: async function () {
      const currentTab = await getActiveTab();
      await chrome.tabs.remove(currentTab.id!);
    },
  },
  // {
  //   title: "Terminate Current Tab",
  //   command: async function () {
  //     const windowId = chrome.windows.WINDOW_ID_CURRENT;
  //     console.log(chrome);
  //     const [currentTab] = await chrome.tabs.query({
  //       active: true,
  //       windowId,
  //     });
  //     debugger;
  //     const processId = await chrome.processes.getProcessIdForTab(
  //       currentTab.id!
  //     );

  //     await chrome.processes.terminate(processId);
  //   },
  // },
  {
    title: "Reload Tab",
    shortcut: "⌘ r",
    command: async function () {
      await chrome.tabs.reload();
      window.close();
    },
  },
  {
    title: "Reload All Tabs",
    command: async function () {
      const windowId = chrome.windows.WINDOW_ID_CURRENT;
      const allTabIds = (await chrome.tabs.query({ windowId }))
        .map(({ id }) => id)
        .filter(isTruthy);
      for (const id of allTabIds) {
        await chrome.tabs.reload(id);
      }
      window.close();
    },
  },
  {
    title: "Clear Cache and Reload Tab",
    shortcut: "⌘⇧ r",
    command: async function () {
      const tab = await getActiveTab();
      await chrome.tabs.reload(tab.id!, { bypassCache: true });
      window.close();
    },
  },
  {
    title: "Toggle Pin",
    command: async function () {
      const currentTab = await getActiveTab();
      await chrome.tabs.update({ pinned: !currentTab.pinned });
      window.close();
    },
  },
  {
    title: "Duplicate Tab",
    command: async function () {
      const currentTab = await getActiveTab();
      await chrome.tabs.duplicate(currentTab.id!);
    },
  },
  {
    title: "New Incognito Window",
    shortcut: "⌘⇧ n",
    command: async function () {
      await chrome.windows.create({ incognito: true });
    },
  },
  {
    title: "Close Other Tabs",
    command: async function () {
      const windowId = chrome.windows.WINDOW_ID_CURRENT;
      const otherTabs = await chrome.tabs.query({
        active: false,
        windowId,
      });
      // pinned tabs stay, like Chrome's own "Close other tabs"
      const otherTabIds = otherTabs
        .filter(({ pinned }) => !pinned)
        .map(({ id }) => id!);
      await chrome.tabs.remove(otherTabIds);
      window.close();
    },
  },
  {
    title: "Close Tabs To Right",
    command: async function () {
      const windowId = chrome.windows.WINDOW_ID_CURRENT;
      const currentTab = await getActiveTab();
      const otherTabs = await chrome.tabs.query({
        active: false,
        windowId,
      });
      const otherTabIds = otherTabs
        // pinned tabs stay, like in Close Other Tabs
        .filter((tab) => tab.index > currentTab.index && !tab.pinned)
        .map(({ id }) => id!);
      await chrome.tabs.remove(otherTabIds);
      window.close();
    },
  },
  {
    title: "Close Tabs To Left",
    command: async function () {
      const currentTab = await getActiveTab();
      const windowId = chrome.windows.WINDOW_ID_CURRENT;
      const otherTabs = await chrome.tabs.query({
        active: false,
        windowId,
      });
      const otherTabIds = otherTabs
        // pinned tabs stay, like in Close Other Tabs
        .filter((tab) => tab.index < currentTab.index && !tab.pinned)
        .map(({ id }) => id!);
      await chrome.tabs.remove(otherTabIds);
      window.close();
    },
  },
  {
    title: "Close Duplicate Tabs",
    subtitle:
      "Same URL, in any window. Keeps the one you're on, or else a pinned one",
    command: async function () {
      const tabs = await chrome.tabs.query({});
      const current = await getActiveTab();
      // which tab of a URL to keep: lower is better
      const rank = (t: chrome.tabs.Tab) =>
        t.id === current.id ? 0 : t.active ? 1 : t.pinned ? 2 : 3;
      const keep = new Map<string, chrome.tabs.Tab>();
      for (const t of tabs) {
        const kept = t.url && keep.get(t.url);
        if (t.url && (!kept || rank(t) < rank(kept))) keep.set(t.url, t);
      }
      const extra = tabs.filter((t) => t.url && keep.get(t.url) !== t);
      if (extra.length) await chrome.tabs.remove(extra.map(({ id }) => id!));
      window.close();
    },
  },
  {
    title: "Mute/Unmute Tab",
    command: async function () {
      const currentTab = await getActiveTab();
      const isMuted = currentTab.mutedInfo!.muted;
      await chrome.tabs.update({ muted: !isMuted });
      window.close();
    },
  },
  {
    title: "Move Tab To Start",
    command: async function () {
      const currentTab = await getActiveTab();
      await chrome.tabs.move(currentTab.id!, { index: 0 });
    },
  },
  {
    title: "Move Tab To End",
    command: async function () {
      const currentTab = await getActiveTab();
      await chrome.tabs.move(currentTab.id!, { index: -1 });
    },
  },
  {
    title: "Move Tab Left",
    command: async function () {
      const currentTab = await getActiveTab();
      await chrome.tabs.move(currentTab.id!, {
        index: Math.max(0, currentTab.index - 1),
      });
    },
  },
  {
    title: "Move Tab Right",
    command: async function () {
      const currentTab = await getActiveTab();
      await chrome.tabs.move(currentTab.id!, {
        index: currentTab.index + 1,
      });
    },
  },
  {
    title: "Reopen/Unclose Tab",
    shortcut: "⌘⇧ t",
    command: async function () {
      return await chrome.sessions.restore();
    },
  },
  {
    title: "Deattach Tab (Move to New Window)",
    command: async function () {
      const [tab] = await chrome.tabs.query({
        currentWindow: true,
        active: true,
      });
      // not focused: the popup stays open (its window keeps the focus)
      await chrome.windows.create({ tabId: tab.id, focused: false });
    },
  },
  {
    title: "Split screen (vertical)",
    command: async function () {
      const [tab] = await chrome.tabs.query({
        currentWindow: true,
        active: true,
      });

      const { availLeft, availTop, availHeight, availWidth } =
        screen as Screen & { availLeft: number; availTop: number };
      const currentWindow = await chrome.windows.getCurrent();
      const halfHeight = Math.floor(availHeight / 2);
      await chrome.windows.update(currentWindow.id!, {
        left: availLeft,
        top: availTop,
        width: availWidth,
        height: halfHeight,
      });
      // Create a new window with the current tab
      await chrome.windows.create({
        tabId: tab.id,
        left: availLeft,
        top: availTop + halfHeight,
        width: availWidth,
        height: halfHeight,
        focused: true,
      });
    },
  },
  {
    title: "Split screen (horizontal)",
    command: async function () {
      const [tab] = await chrome.tabs.query({
        currentWindow: true,
        active: true,
      });
      //@ts-ignore availLeft is missing from screen
      const { availLeft, availTop, availHeight, availWidth } =
        screen as Screen & { availLeft: number; availTop: number };
      const currentWindow = await chrome.windows.getCurrent();
      const halfWidth = Math.floor(availWidth / 2);
      await chrome.windows.update(currentWindow.id!, {
        left: availLeft,
        top: availTop,
        width: halfWidth,
        height: availHeight,
      });
      // Create a new window with the current tab
      await chrome.windows.create({
        tabId: tab.id,
        left: availLeft + halfWidth,
        top: availTop,
        width: halfWidth,
        height: availHeight,
        focused: true,
      });
    },
  },
  {
    title: "Reattach Tab (Move Tab to Previous Window)",
    command: async function () {
      const [currentTab] = await chrome.tabs.query({
        currentWindow: true,
        active: true,
      });
      const currentWindow = await chrome.windows.getCurrent({
        // windowTypes: ["normal"],
      });
      const allWindows = await chrome.windows.getAll({
        windowTypes: ["normal"],
      });
      const otherWindows = allWindows.filter(
        (win) => win.id !== currentWindow.id
      );
      const prevWindow = otherWindows[0];
      if (!prevWindow) return;
      // the other window isn't focused, so the popup stays open
      await chrome.tabs.move(currentTab.id!, {
        windowId: prevWindow.id,
        index: -1,
      });
      await chrome.tabs.update(currentTab.id!, { active: true });
    },
  },
  {
    title: "Toggle full screen",
    shortcut: "⌃⌘ f",
    command: async function () {
      const currWindow = await chrome.windows.getCurrent();
      const state = currWindow.state === "fullscreen" ? "normal" : "fullscreen";
      chrome.windows.update(currWindow.id!, {
        state,
      });
      window.close();
    },
  },
  {
    title: "Clear browsing history, cookies and cache",
    shortcut: "⌘⇧ ⌫",
    url: "chrome://settings/clearBrowserData",
  },
  {
    title: "Open Chrome SignIn internals",
    url: "chrome://signin-internals/",
  },
  {
    title: "Open Chrome Apps",
    url: "chrome://apps/",
  },
  {
    title: "Configure Chrome internal flags",
    url: "chrome://flags/",
  },
  {
    title: "Configure Third-party Cookies",
    url: "chrome://settings/cookies",
  },
  {
    title: "Configure Ad privacy",
    url: "chrome://settings/adPrivacy",
  },
  {
    title: "Configure Sync and Google Services",
    url: "chrome://settings/syncSetup",
  },
  {
    title: "Configure Chrome Profile",
    url: "chrome://settings/manageProfile",
  },
  {
    title: "Import Bookmarks & Settings",
    url: "chrome://settings/importData",
  },
  {
    title: "Configure Addresses",
    url: "chrome://settings/addresses",
  },
  {
    title: "Configure Autofill & Passwords",
    url: "chrome://settings/autofill",
  },
  {
    title: "Configure Payment Methods",
    url: "chrome://settings/payments",
  },
  {
    title: "Configure Site Settings & Permissions",
    url: "chrome://settings/content",
  },
  {
    title: "Configure Security",
    url: "chrome://settings/security",
  },
  {
    title: "Configure Privacy and security",
    url: "chrome://settings/privacy",
  },
  {
    title: "Configure Search engine",
    url: "chrome://settings/search",
  },
  {
    title: "Configure Default browser",
    url: "chrome://settings/defaultBrowser",
  },
  {
    title: "Configure on Start-up",
    url: "chrome://settings/onStartup",
  },
  {
    title: "Configure Languages",
    url: "chrome://settings/languages",
  },
  {
    title: "Configure Accessibility",
    url: "chrome://settings/accessibility",
  },
  {
    title: "Configure System & Proxy",
    url: "chrome://settings/system",
  },
  {
    title: "Configure Performance (Memory Saver)",
    url: "chrome://settings/performance",
  },
  {
    title: "Configure Appearance",
    url: "chrome://settings/appearance",
  },
  {
    title: "Configure Downloads",
    url: "chrome://settings/downloads",
  },
  {
    title: "Chrome Version Details",
    url: "chrome://version",
  },
  {
    title: "Inspect Devices (DevTools)",
    url: "chrome://inspect",
  },
  {
    title: "Reset chrome settings",
    url: "chrome://settings/resetProfileSettings?origin=userclick",
  },
  {
    title: "About chrome",
    url: "chrome://settings/help",
  },
  // {
  //   title: "Print page",
  //   shortcut: "⌘ p",
  //   command: async function () {
  //     const currentTab = await getActiveTab();
  //     chrome.tabs.update(currentTab.id!, { url: "chrome://print" });
  //   },
  // },
  {
    title: "Reset command history",
    subtitle: "Resets the order of commands in this extension",
    command: async function () {
      setTimeout(() => {
        // otherwise this command will be stored
        resetHistory();
        window.location.reload();
      }, 0);
    },
  },
];

export default function generalSuggestions(): Command[] {
  if (inputIsCommand()) return [];
  return base;
}
