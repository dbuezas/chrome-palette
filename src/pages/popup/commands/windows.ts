import { t, tabCount, tf } from "~/util/i18n";
import { BuiltinKeyword } from "~/util/modes";
import { createLazyResource, matchCommand, setInput } from "~/util/signals";

import { faviconURL } from "../Entry";
import { Command, getActiveTab } from "./general";

const KEYWORD: BuiltinKeyword = "w";

// moves the current tab to a window (a new one if none) and goes there
const moveTabTo = async (windowId?: number) => {
  const tab = await getActiveTab();
  if (windowId === undefined) {
    await chrome.windows.create({ tabId: tab.id });
  } else {
    await chrome.tabs.move(tab.id!, { windowId, index: -1 });
    await chrome.tabs.update(tab.id!, { active: true });
    await chrome.windows.update(windowId, { focused: true });
  }
  window.close();
};

const commands = createLazyResource<Command[]>(undefined, async () => {
  const [current, windows] = await Promise.all([
    chrome.windows.getCurrent(),
    chrome.windows.getAll({ populate: true, windowTypes: ["normal"] }),
  ]);
  const others = windows.filter(
    // a tab can't move between incognito and normal windows
    (w) => w.id !== current.id && w.incognito === current.incognito
  );
  return [
    ...others.map((w): Command => {
      const tabs = w.tabs ?? [];
      const active = tabs.find((t) => t.active) ?? tabs[0];
      const others = tabs.filter((t) => t !== active).map((t) => t.title);
      return {
        title: tf("Window: {}", active?.title || t("Untitled")),
        subtitle:
          tabCount(tabs.length) +
          (others.length
            ? `: ${others.slice(0, 3).join(", ")}${others.length > 3 ? ", …" : ""}`
            : ""),
        icon: faviconURL(active?.url),
        command: () => moveTabTo(w.id),
        removeLabel: "Close window",
        remove: async () => {
          await chrome.windows.remove(w.id!);
          await commands.refetch(); // the list always comes from Chrome
        },
      };
    }),
    {
      title: "New window",
      icon: faviconURL("about:blank"),
      command: () => moveTabTo(),
    },
  ];
});

const base: Command[] = [
  {
    title: "Move Tab to Another Window",
    subtitle: "Lists your windows; Enter moves the current tab there",
    command: async function () {
      setInput(KEYWORD + ">");
    },
    keyword: KEYWORD + ">",
    icon: faviconURL("about:blank"),
  },
];

export default function windowSuggestions(): Command[] | undefined {
  const { isMatch, isCommand } = matchCommand(KEYWORD);
  if (isMatch) return commands();
  if (isCommand) return [];
  return base;
}
