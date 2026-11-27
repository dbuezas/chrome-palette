// The theme of the extension's pages (popup and options): the user's choice
// (stored), or the OS one. Importing this module applies it to <body>.
import "../../theme.css"; // here, so both pages share one copy of it

import { createEffect, createMemo, createSignal } from "solid-js";

import { createStoredSignal } from "./signals";

// Each theme is a block of colors in theme.css: no code, no cost.
export const THEMES = [
  "Set by OS",
  "Dark",
  "Light",
  "Dracula",
  "Nord",
  "Gruvbox",
  "Solarized Light",
] as const;
export type Theme = (typeof THEMES)[number];

const darkQuery = window.matchMedia("(prefers-color-scheme: dark)");
const getOsTheme = () => (darkQuery.matches ? "Dark" : "Light");
const [osTheme, setOsTheme] = createSignal(getOsTheme());
darkQuery.addEventListener("change", () => setOsTheme(getOsTheme()));

export const [themeConfig, setThemeConfig] = createStoredSignal<Theme>(
  "theme",
  "Set by OS"
);

export const theme = createMemo(() =>
  themeConfig() === "Set by OS" ? osTheme() : themeConfig()
);

createEffect(() => {
  document.body.setAttribute("theme", theme());
});
