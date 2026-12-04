import { BuiltinKeyword } from "~/util/modes";
import niceUrl from "~/util/nice-url";
import { createLazyResource, matchCommand, setInput } from "~/util/signals";

import { faviconURL } from "../Entry";
import { Command } from "./general";

const KEYWORD: BuiltinKeyword = "t";

const commands = createLazyResource<Command[]>(undefined, async () => {
  const allTabs = await chrome.tabs.query({});
  return allTabs.map(({ title, url, id, windowId }) => {
    url ||= "";
    return {
      title: title || "Untitled",
      subtitle: niceUrl(url),
      icon: faviconURL(url),
      command: async () => {
        // active, not highlighted: highlighted only adds the tab to the
        // selection, and that doesn't always switch to it. Wait for both
        // before the popup closes.
        await chrome.tabs.update(id!, { active: true });
        await chrome.windows.update(windowId!, { focused: true });
        window.close();
      },
      removeLabel: "Close tab",
      remove: async () => {
        await chrome.tabs.remove(id!);
        await commands.refetch(); // the list always comes from Chrome
      },
    } satisfies Command;
  });
});

const base: Command[] = [
  {
    title: "Search Tabs",
    subtitle: "⇧⌫ closes the selected tab",
    command: async function () {
      setInput(KEYWORD + ">");
    },
    keyword: KEYWORD + ">",
    icon: faviconURL("about:blank"),
  },
];

export default function switchTabSuggestions(): Command[] | undefined {
  const { isMatch, isCommand } = matchCommand(KEYWORD);
  if (isMatch) return commands();
  if (isCommand) return [];
  return base;
}
