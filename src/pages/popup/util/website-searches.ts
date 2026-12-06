import { t, tf } from "./i18n";
// Website searches ("g>cats" searches Google), editable in the options page.
// Used by the popup and the options page; stored in localStorage, which both
// pages share (same extension origin).
import { BUILTIN_MODES } from "./modes";

export type WebsiteSearch = {
  name: string;
  keyword: string; // letters, lowercase
  url: string; // %s is replaced by what the user types
};

export const DEFAULT_SEARCHES: WebsiteSearch[] = [
  {
    name: "Google Drive",
    keyword: "gd",
    url: "https://drive.google.com/drive/search?q=%s",
  },
  {
    name: "Youtube",
    keyword: "y",
    url: "https://www.youtube.com/results?search_query=%s",
  },
  { name: "Google", keyword: "g", url: "https://www.google.com/search?q=%s" },
];

const KEY = "websiteSearches";

export function loadSearches(): WebsiteSearch[] {
  try {
    let stored = JSON.parse(localStorage.getItem(KEY) ?? "null");
    // a keyword that became a built-in mode (like w, once Wikipedia's) can't
    // work any more: drop that search, keep the others
    if (Array.isArray(stored))
      stored = stored.filter(
        (s) => !(s?.keyword?.toLowerCase() in BUILTIN_MODES)
      );
    if (Array.isArray(stored) && validateSearches(stored).every((e) => !e))
      return stored;
  } catch (e) {
    console.error("Bad website searches in storage, using the defaults", e);
  }
  return DEFAULT_SEARCHES;
}

export const saveSearches = (searches: WebsiteSearch[]) =>
  localStorage.setItem(
    KEY,
    JSON.stringify(
      searches.map((s) => ({
        ...s,
        name: s.name.trim(),
        keyword: s.keyword.toLowerCase(),
      }))
    )
  );

export const resetSearches = () => localStorage.removeItem(KEY);

export const searchUrl = (search: WebsiteSearch, query: string) =>
  search.url.replaceAll("%s", encodeURIComponent(query));

// One error message per search, or undefined when it is fine.
export function validateSearches(searches: WebsiteSearch[]) {
  const keywords = searches.map((s) => s.keyword.toLowerCase());
  return searches.map((s, i): string | undefined => {
    const keyword = keywords[i];
    if (!s.name?.trim()) return t("The name is empty.");
    if (!/^[a-z]+$/.test(keyword))
      return t("The keyword can only have letters.");
    const builtin = BUILTIN_MODES[keyword as keyof typeof BUILTIN_MODES];
    if (builtin)
      return tf('The keyword "{}" is already used by {}.', keyword, t(builtin));
    if (keywords.indexOf(keyword) !== i)
      return tf('The keyword "{}" is used twice.', keyword);
    if (!s.url?.includes("%s"))
      return t("The URL needs %s where the search text goes.");
    try {
      const url = new URL(s.url.replaceAll("%s", "x"));
      if (url.protocol !== "https:" && url.protocol !== "http:")
        return t("The URL must start with https:// or http://.");
    } catch {
      return t("The URL is not valid.");
    }
    return undefined;
  });
}
