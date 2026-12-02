import { BuiltinKeyword } from "~/util/modes";
import { createLazyResource, matchCommand, setInput } from "~/util/signals";

import { faviconURL } from "../Entry";
import { Command } from "./general";

const KEYWORD: BuiltinKeyword = "b";

const traverse = (
  nodes: chrome.bookmarks.BookmarkTreeNode[],
  breadcrumb = ""
): Command[] => {
  return nodes
    .sort((a, b) => (b.dateAdded || 0) - (a.dateAdded || 0))
    .flatMap(({ id, children, url, title, dateAdded }) => {
      const path = breadcrumb ? breadcrumb + "/" + title : title;
      if (children) {
        return traverse(children, path);
      }
      url ||= "";
      return {
        title: `${title} > ${breadcrumb}`,
        lastVisitTime: dateAdded,
        url,
        removeLabel: "Delete bookmark",
        remove: async () => {
          await chrome.bookmarks.remove(id);
          await commands.refetch(); // the list always comes from Chrome
        },
      };
    });
};
const commands = createLazyResource<Command[]>(undefined, async () => {
  const root = await chrome.bookmarks.getTree();
  return traverse(root);
});

const base: Command[] = [
  {
    title: "Search Bookmarks",
    command: async function () {
      setInput(KEYWORD + ">");
    },
    icon: faviconURL("chrome://bookmarks/"),
    keyword: KEYWORD + ">",
  },
];
export default function bookmarkSuggestions(): Command[] | undefined {
  const { isMatch, isCommand } = matchCommand(KEYWORD);
  if (isMatch) return commands();
  if (isCommand) return [];
  return base;
}
