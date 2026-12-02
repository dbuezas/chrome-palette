// The "xx>" modes built into the palette: keyword -> name shown in the badge.
// Website searches (website-searches.ts) add their own keywords on top.
export const BUILTIN_MODES = {
  h: "History",
  b: "Bookmarks",
  bt: "Bookmark this tab",
  t: "Tabs",
  r: "Recently closed",
  d: "Downloads",
  e: "Extensions",
  w: "Move tab to window",
  tg: "Move tab to group",
  theme: "Themes",
  "=": "Calculator",
} as const;

export type BuiltinKeyword = keyof typeof BUILTIN_MODES;
