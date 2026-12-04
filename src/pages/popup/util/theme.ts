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
  "Custom",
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

// the two colors of the Custom theme; theme.css mixes the rest from them
export const [customBackground, setCustomBackground] = createStoredSignal(
  "customBackground",
  "#263b29"
);
export const [customAccent, setCustomAccent] = createStoredSignal(
  "customAccent",
  "#9ccc65"
);

// is a #rrggbb color dark? (its relative luminance, as WCAG defines it)
export function isDark(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b < 0.18;
}

createEffect(() => {
  document.body.setAttribute("theme", theme());
});
createEffect(() => {
  const style = document.documentElement.style;
  style.setProperty("--custom-background", customBackground());
  style.setProperty("--custom-accent", customAccent());
  const dark = isDark(customBackground());
  style.setProperty("--ink", dark ? "#fff" : "#000");
  style.setProperty("--field-shade", dark ? "25%" : "6%");
});
