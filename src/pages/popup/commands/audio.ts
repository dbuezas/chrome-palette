import { t, tf } from "~/util/i18n";
import { createLazyResource, inputIsCommand } from "~/util/signals";

import { faviconURL } from "../Entry";
import { Command } from "./general";

const baseCommands = [
  {
    title: "Sound/Audio tab: [none]",
    command: () => {},
  },
];
const commands = createLazyResource(baseCommands, async () => {
  const allTabs = await chrome.tabs.query({ audible: true });
  const actions: Command[] = allTabs.map(({ title, url, id, windowId }) => ({
    title: tf("Sound/Audio tab: {}", title || t("Untitled")),
    icon: faviconURL(url),
    command: async () => {
      // active, as in t> (highlighted doesn't always switch)
      await chrome.tabs.update(id!, { active: true });
      await chrome.windows.update(windowId!, { focused: true });
      window.close();
    },
  }));
  if (actions.length === 0) return baseCommands;
  return actions;
});

export default function audibleTabSuggestions(): Command[] {
  if (inputIsCommand()) return [];
  return commands() ?? baseCommands;
}
