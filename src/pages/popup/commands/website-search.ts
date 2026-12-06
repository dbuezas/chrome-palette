import { tf } from "~/util/i18n";
import {
  defineMode,
  inputIsCommand,
  matchCommand,
  parsedInput,
  setInput,
} from "~/util/signals";
import { loadSearches, searchUrl } from "~/util/website-searches";

import { faviconURL } from "../Entry";
import { Command } from "./general";

const searches = loadSearches();
for (const s of searches) defineMode(s.keyword, s.name);

const base: Command[] = [
  ...searches.map((search) => ({
    title: tf("Search {}", search.name),
    icon: faviconURL(new URL(search.url).origin),
    command: async function () {
      setInput(search.keyword + ">");
    },
    keyword: search.keyword + ">",
  })),
  {
    title: "Configure Website Searches",
    subtitle: "Add your own sites to search, like g> for Google",
    command: () => chrome.runtime.openOptionsPage(),
  },
];

export default function websitesSuggestions(): Command[] {
  for (const search of searches) {
    if (matchCommand(search.keyword).isMatch) {
      // only read the query here, so other modes don't re-run on each keystroke
      const { query } = parsedInput();
      return [
        {
          title: tf("Search {}: {}", search.name, query),
          url: searchUrl(search, query),
        },
      ];
    }
  }

  if (inputIsCommand()) return [];
  return base;
}
