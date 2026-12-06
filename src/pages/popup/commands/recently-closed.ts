import { t, tf } from "~/util/i18n";
import { BuiltinKeyword } from "~/util/modes";
import niceUrl from "~/util/nice-url";
import { createLazyResource, matchCommand, setInput } from "~/util/signals";

import { faviconURL } from "../Entry";
import { Command } from "./general";

const KEYWORD: BuiltinKeyword = "r";

const restore = (sessionId?: string) => async () => {
  await chrome.sessions.restore(sessionId);
  window.close();
};

// Chrome keeps up to 25 recently closed tabs and windows, newest first.
// No `url` field: running a command would open the url in a new tab, while
// here it must restore the closed tab (with its history and position).
const commands = createLazyResource<Command[]>(undefined, async () => {
  const sessions = await chrome.sessions.getRecentlyClosed();
  return sessions.flatMap(({ tab, window: win, lastModified }): Command[] => {
    const lastVisitTime = lastModified * 1000; // Chrome gives seconds
    if (tab) {
      const url = tab.url || "";
      return [
        {
          title: tab.title || "Untitled",
          subtitle: niceUrl(url),
          icon: faviconURL(url),
          lastVisitTime,
          command: restore(tab.sessionId),
        },
      ];
    }
    if (win) {
      const tabs = win.tabs ?? [];
      return [
        {
          title:
            tabs.length === 1
              ? t("Window with 1 tab")
              : tf("Window with {} tabs", tabs.length),
          subtitle: tabs.map((tab) => tab.title || t("Untitled")).join(" · "),
          icon: faviconURL(tabs[0]?.url),
          lastVisitTime,
          command: restore(win.sessionId),
        },
      ];
    }
    return [];
  });
});

const base: Command[] = [
  {
    title: "Search Recently Closed Tabs",
    command: async function () {
      setInput(KEYWORD + ">");
    },
    keyword: KEYWORD + ">",
    icon: faviconURL("chrome://history/"),
  },
];

export default function recentlyClosedSuggestions(): Command[] | undefined {
  const { isMatch, isCommand } = matchCommand(KEYWORD);
  if (isMatch) return commands();
  if (isCommand) return [];
  return base;
}
