import {
  defineMode,
  inputIsCommand,
  matchCommand,
  parsedInput,
  setInput,
} from "~/util/signals";

import { faviconURL } from "../Entry";
import { Command } from "./general";

type Template = {
  title: string;
  url: (query: string) => string;
  icon: string;
  keyword: string;
};
const templates: Template[] = [
  {
    title: "Google Drive",
    url: (query) => `https://drive.google.com/drive/search?q=${query}`,
    icon: "https://drive.google.com",
    keyword: "gd",
  },
  {
    title: "Youtube",
    url: (query) => `https://www.youtube.com/results?search_query=${query}`,
    icon: "https://www.youtube.com",
    keyword: "y",
  },
  {
    title: "Google",
    url: (query) => `https://www.google.com/search?q=${query}`,
    icon: "https://www.google.com",
    keyword: "g",
  },
  {
    title: "Wikipedia",
    url: (query) => `https://en.wikipedia.org/w/index.php?search=${query}`,
    icon: "https://en.wikipedia.org",
    keyword: "w",
  },
];

for (const t of templates) defineMode(t.keyword, t.title);

const base: Command[] = templates.map((template) => ({
  title: `Search ${template.title}`,
  icon: faviconURL(template.icon),
  command: async function () {
    setInput(template.keyword + ">");
  },
  keyword: template.keyword + ">",
}));

export default function websitesSuggestions(): Command[] {
  for (const template of templates) {
    if (matchCommand(template.keyword).isMatch) {
      // only read the query here, so other modes don't re-run on each keystroke
      const { query } = parsedInput();
      return [
        {
          title: `Search ${template.title}: ${query}`,
          url: template.url(encodeURIComponent(query)),
        },
      ];
    }
  }

  if (inputIsCommand()) return [];
  return base;
}
