// The language of the popup and the settings page: Chrome's, like other
// extensions, unless the settings force one. English is the source of truth:
// commands keep their English title (the usage order is stored by it), and
// t() only changes what is shown. Each language is its own file, loaded only
// when used: English loads nothing.
//
// In src/pages/popup/locales/ each language maps the English texts to its
// own. The build (vite.config.ts) turns each file into a plain list, in the
// order of a shared list of the English texts, so they are a lot smaller.
import { createStoredSignal } from "./signals";

// "auto": Chrome's language (English if there is no translation for it)
export const LANGUAGES: Record<string, string> = {
  auto: "Chrome's language",
  en: "English",
  de: "Deutsch",
  es: "Español",
  fr: "Français",
  it: "Italiano",
  pl: "Polski",
  "pt-BR": "Português (Brasil)",
  tr: "Türkçe",
  ru: "Русский",
  ja: "日本語",
  ko: "한국어",
  "zh-CN": "简体中文",
  "zh-TW": "繁體中文",
};

export const [language, setLanguage] = createStoredSignal("language", "auto");

const files = import.meta.glob<string[]>("../locales/*.json", {
  import: "default",
});
const file = (code: string) => files[`../locales/${code}.json`];

// "auto": Chrome's language, like "pt-BR", "ja", "zh-TW" or "de-AT"
const chromeLanguage = () => {
  const ui = chrome.i18n.getUILanguage();
  return file(ui) ? ui : ui.split("-")[0];
};

// the language in use: "en", "ja", "pt-BR"...
export let lang = "en";
let strings: Record<string, string> = {};

// The texts are also kept in localStorage, so the popup reads them at once
// instead of loading their file (~2ms on a slow computer): a cache whose key
// holds all it depends on, the language and the extension's version.
async function loadLanguage() {
  const code = language() === "auto" ? chromeLanguage() : language();
  const load = file(code);
  if (!load) return; // English
  lang = document.documentElement.lang = code; // also picks the font (theme.css)
  const key = code + " " + chrome.runtime.getManifest().version;
  try {
    const cache = JSON.parse(localStorage.languageCache);
    if (cache.key === key) return void (strings = cache.strings);
  } catch {
    // no cache yet
  }
  const [{ default: english }, texts] = await Promise.all([
    import("virtual:locale-keys"),
    load(),
  ]);
  strings = Object.fromEntries(english.map((en, i) => [en, texts[i]]));
  localStorage.languageCache = JSON.stringify({ key, strings });
}

// Top-level await: every module that imports this one (the commands, the
// search) runs after the texts are in, so all of them see the language.
await loadLanguage();

// the shown text of a fixed English one; other texts (page titles...) stay
export const t = <T extends string | undefined>(text: T): T =>
  ((text && strings[text]) ?? text) as T;

// a text with parts that change: tf("Search {}", "Google"); each {} in turn
export const tf = (template: string, ...parts: (string | number)[]) => {
  let i = 0;
  return t(template).replace(/\{\}/g, () => String(parts[i++]));
};

// "1 tab", "5 tabs"
export const tabCount = (n: number) =>
  n === 1 ? t("1 tab") : tf("{} tabs", n);
