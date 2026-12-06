import { t } from "~/util/i18n";
import { BuiltinKeyword } from "~/util/modes";
import niceUrl from "~/util/nice-url";
import { createLazyResource, matchCommand, setInput } from "~/util/signals";

import { faviconURL } from "../Entry";
import { Command } from "./general";

const KEYWORD: BuiltinKeyword = "d";

// Optional permissions: asked the first time d> is used, not at install or
// update (a new required permission would disable the extension for
// everyone until they accept it).
const PERMISSIONS: chrome.permissions.Permissions = {
  permissions: ["downloads", "downloads.open"],
};

const fileName = (path: string) => path.split(/[\\/]/).pop() || path;

const describe = (d: chrome.downloads.DownloadItem) => {
  const where = niceUrl(d.finalUrl || d.url);
  if (d.state === "in_progress") return `${t("Downloading…")} · ${where}`;
  if (d.state === "interrupted") return `${t("Failed")} · ${where}`;
  if (!d.exists) return `${t("Deleted")} · ${where}`;
  return where;
};

const openDownloadsPage = () =>
  chrome.tabs.create({ url: "chrome://downloads" });

const askPermission: Command = {
  title: "Allow access to your downloads",
  subtitle: "Chrome asks once; then d> lists your downloads",
  icon: faviconURL("chrome://downloads/"),
  command: async () => {
    if (await chrome.permissions.request(PERMISSIONS)) await commands.refetch();
  },
};

const commands = createLazyResource<Command[]>(undefined, async () => {
  if (!(await chrome.permissions.contains(PERMISSIONS))) return [askPermission];
  const items = await chrome.downloads.search({
    orderBy: ["-startTime"],
    limit: 0, // all of them
  });
  return items.map((d): Command => {
    const canOpen = d.exists && d.state === "complete";
    return {
      title: fileName(d.filename) || "Untitled",
      subtitle: describe(d),
      icon: faviconURL(d.finalUrl || d.url),
      lastVisitTime: Date.parse(d.startTime),
      command: async () => {
        if (canOpen) await chrome.downloads.open(d.id);
        else await openDownloadsPage();
        window.close();
      },
      // forgets the download, the file stays
      removeLabel: "Remove from list",
      remove: async () => {
        await chrome.downloads.erase({ id: d.id });
        await commands.refetch();
      },
    };
  });
});

const base: Command[] = [
  {
    title: "Search Downloads",
    subtitle: "Enter opens the file; ⇧⌫ removes it from the list",
    command: async function () {
      setInput(KEYWORD + ">");
    },
    keyword: KEYWORD + ">",
    icon: faviconURL("chrome://downloads/"),
  },
];

export default function downloadSuggestions(): Command[] | undefined {
  const { isMatch, isCommand } = matchCommand(KEYWORD);
  if (isMatch) return commands();
  if (isCommand) return [];
  return base;
}
