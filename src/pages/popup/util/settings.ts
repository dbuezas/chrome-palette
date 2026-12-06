// The palette's own settings, edited in the options page and read by the
// popup (both share localStorage: same extension origin).
import { createStoredSignal } from "./signals";

// the mode the popup opens in: "t", "h", "=" ...; "" for the normal list
export const [startMode, setStartMode] = createStoredSignal("startMode", "");

// shorter rows, so more fit
export const [compactRows, setCompactRows] = createStoredSignal(
  "compactRows",
  false
);

// What Export settings saves: everything the user set, not the usage order.
export const SETTING_KEYS = [
  "theme",
  "customBackground",
  "customAccent",
  "websiteSearches",
  "startMode",
  "compactRows",
  "language",
];

export function exportSettings() {
  const out: Record<string, unknown> = {};
  for (const key of SETTING_KEYS) {
    const value = localStorage.getItem(key);
    if (value !== null) out[key] = JSON.parse(value);
  }
  return JSON.stringify(out, null, 2);
}

// Stores the known keys of an exported file; throws if it isn't one.
export function importSettings(text: string) {
  const data = JSON.parse(text);
  if (!data || typeof data !== "object" || Array.isArray(data))
    throw new Error("This is not a Chrome Palette settings file.");
  const keys = Object.keys(data).filter((k) => SETTING_KEYS.includes(k));
  if (!keys.length)
    throw new Error("This file has no Chrome Palette settings in it.");
  for (const key of keys) localStorage.setItem(key, JSON.stringify(data[key]));
  return keys.length;
}
