import { BuiltinKeyword } from "~/util/modes";
import { createLazyResource, matchCommand, setInput } from "~/util/signals";

import { faviconURL } from "../Entry";
import { Command, getActiveTab } from "./general";

const KEYWORD: BuiltinKeyword = "tg";

// Optional, asked the first time tg> is used (see downloads.ts for why)
const PERMISSIONS: chrome.permissions.Permissions = {
  permissions: ["tabGroups"],
};

const askPermission: Command = {
  title: "Allow access to your tab groups",
  subtitle: "Chrome asks once; then tg> lists your tab groups",
  icon: faviconURL("chrome://tabs/"),
  command: async () => {
    if (await chrome.permissions.request(PERMISSIONS)) await commands.refetch();
  },
};

// moves the current tab into a group (a new one if none) and stays on it
const moveTabTo = async (group?: chrome.tabGroups.TabGroup) => {
  const tab = await getActiveTab();
  if (!group) {
    await chrome.tabs.group({ tabIds: [tab.id!] });
  } else {
    if (tab.windowId !== group.windowId)
      await chrome.tabs.move(tab.id!, { windowId: group.windowId, index: -1 });
    await chrome.tabs.group({ groupId: group.id, tabIds: [tab.id!] });
    await chrome.tabs.update(tab.id!, { active: true });
    await chrome.windows.update(group.windowId, { focused: true });
  }
  window.close();
};

const commands = createLazyResource<Command[]>(undefined, async () => {
  if (!(await chrome.permissions.contains(PERMISSIONS))) return [askPermission];
  const [groups, tabs, windows, current] = await Promise.all([
    chrome.tabGroups.query({}),
    chrome.tabs.query({}),
    chrome.windows.getAll(),
    chrome.windows.getCurrent(),
  ]);
  // a tab can't move between incognito and normal windows
  const incognito = new Map(windows.map((w) => [w.id, w.incognito]));
  return [
    ...groups
      .filter((g) => incognito.get(g.windowId) === current.incognito)
      .map((g): Command => {
        const titles = tabs
          .filter((t) => t.groupId === g.id)
          .map((t) => t.title);
        return {
          title: `Group: ${g.title || "Unnamed"}`,
          subtitle:
            `${g.color} · ${titles.length} tab${titles.length === 1 ? "" : "s"}: ` +
            titles.slice(0, 3).join(", ") +
            (titles.length > 3 ? ", …" : ""),
          icon: faviconURL(tabs.find((t) => t.groupId === g.id)?.url),
          command: () => moveTabTo(g),
        };
      }),
    {
      title: "New group",
      icon: faviconURL("chrome://tabs/"),
      command: () => moveTabTo(),
    },
  ];
});

const base: Command[] = [
  {
    title: "Move Tab to Group",
    subtitle: "Lists your tab groups; Enter moves the current tab there",
    command: async function () {
      setInput(KEYWORD + ">");
    },
    keyword: KEYWORD + ">",
    icon: faviconURL("chrome://tabs/"),
  },
];

export default function tabGroupSuggestions(): Command[] | undefined {
  const { isMatch, isCommand } = matchCommand(KEYWORD);
  if (isMatch) return commands();
  if (isCommand) return [];
  return base;
}
