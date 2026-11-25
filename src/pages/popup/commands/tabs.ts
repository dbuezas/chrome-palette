import niceUrl from "~/util/nice-url";
import {
  createLazyResource,
  defineMode,
  matchCommand,
  setInput,
} from "~/util/signals";

import { faviconURL } from "../Entry";
import { Command } from "./general";

const KEYWORD = defineMode("t", "Tabs");

const commands = createLazyResource<Command[]>(undefined, async () => {
  const allTabs = await chrome.tabs.query({});
  return allTabs.map(({ title, url, id, windowId }) => {
    url ||= "";
    return {
      title: title || "Untitled",
      subtitle: niceUrl(url),
      icon: faviconURL(url),
      command: () => {
        chrome.tabs.update(id!, { highlighted: true });
        chrome.windows.update(windowId!, { focused: true });
        window.close();
      },
    } satisfies Command;
  });
});

const base: Command[] = [
  {
    title: "Search Tabs",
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
