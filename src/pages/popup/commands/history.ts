import { BuiltinKeyword } from "~/util/modes";
import { createLazyResource, matchCommand, setInput } from "~/util/signals";

import { faviconURL } from "../Entry";
import { Command } from "./general";

const KEYWORD: BuiltinKeyword = "h";

// Pages through the whole history, newest first. Paging by lastVisitTime (not
// by day) means days without history, or with many visits, don't cut the list
// short. Pages are small so each task is short. Each publish re-sorts the
// whole list and re-sends it to the search worker, so publish only when the
// list has doubled:
// ~log2(n) publishes and ~2x the work of one, on fast and slow machines alike.
const PAGE = 2000;

const commands = createLazyResource<Command[]>(undefined, async (setVal) => {
  const seen = new Set<string>();
  const list: Command[] = [];
  // one function for all rows: deletes every visit to the page in Chrome,
  // then the row from the list (reloading 100k rows would be slow)
  const remove = async (row: Command) => {
    await chrome.history.deleteUrl({ url: row.url! });
    const i = list.indexOf(row);
    if (i >= 0) list.splice(i, 1);
    setVal(list.slice());
  };
  let endTime = Date.now();
  let published = 0;
  for (;;) {
    const page = await chrome.history.search({
      text: "",
      startTime: 0,
      endTime,
      maxResults: PAGE,
    });
    // The next page starts at the oldest time of this one, so items at that
    // exact time can come again: dedupe by id, stop when nothing new comes.
    let fresh = 0;
    for (const { id, url, title, lastVisitTime } of page) {
      if (seen.has(id)) continue;
      seen.add(id);
      fresh++;
      if (url)
        list.push({
          title: title || "Untitled",
          lastVisitTime,
          url, // no icon: Entry makes it from the url, only for rows shown
          removeLabel: "Delete from history",
          remove,
        });
    }
    const oldest = page.at(-1)?.lastVisitTime;
    if (fresh === 0 || oldest === undefined) break;
    endTime = oldest;
    if (list.length >= 2 * published) {
      setVal(list.slice());
      published = list.length;
    }
  }
  return list.slice();
});

const base: Command[] = [
  {
    title: "Search History",
    icon: faviconURL("chrome://history/"),
    command: async function () {
      setInput(KEYWORD + ">");
    },
    keyword: KEYWORD + ">",
  },
];
export default function historySuggestions(): Command[] | undefined {
  const { isMatch, isCommand } = matchCommand(KEYWORD);
  if (isMatch) return commands();
  if (isCommand) return [];
  return base;
}
