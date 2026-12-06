import "./App.css";

import {
  For,
  Show,
  createEffect,
  createMemo,
  createResource,
  createSignal,
  on,
} from "solid-js";

import Entry from "./Entry";
import ScrollThumb from "./ScrollThumb";
import Shortcut from "./Shortcut";
import audibleTabSuggestions from "./commands/audio";
import bookmarkThisSuggestions from "./commands/bookmark-this";
import bookmarkSuggestions from "./commands/bookmarks";
import calculatorSuggestions, { calcRows } from "./commands/calculator";
import downloadSuggestions from "./commands/downloads";
import extenionsSuggestions from "./commands/extensions";
import generalSuggestions, { Command } from "./commands/general";
import historySuggestions from "./commands/history";
import recentlyClosedSuggestions from "./commands/recently-closed";
import tabGroupSuggestions from "./commands/tab-groups";
import tabToolSuggestions from "./commands/tab-tools";
import switchTabSuggestions from "./commands/tabs";
import themeSuggestions from "./commands/themes";
import websitesSuggestions from "./commands/website-search";
import windowSuggestions from "./commands/windows";
import { createSearch } from "./search/search";
import { t } from "./util/i18n";
import { sortByUsed, storeLastUsed } from "./util/last-used";
import { onVisible } from "./util/on-visible";
import { compactRows } from "./util/settings";
import { openShortcutSettings, shortcut } from "./util/shortcut";
import {
  input as inputValue,
  inputMode,
  parsedInput,
  setInput as setInputValue,
} from "./util/signals";

// In a "xx>" mode the input shows a badge with the mode's name and only the
// query; the "h>" part stays in inputValue (the one source of truth).
const modePrefix = () => (inputMode() ? parsedInput().prefix : "");

// undefined while a "xx>" mode waits for its first data (see createLazyResource)
const allCommands = createMemo(() => {
  const sources = [
    generalSuggestions(),
    tabToolSuggestions(),
    audibleTabSuggestions(),
    bookmarkThisSuggestions(),
    switchTabSuggestions(),
    recentlyClosedSuggestions(),
    downloadSuggestions(),
    historySuggestions(),
    bookmarkSuggestions(),
    extenionsSuggestions(),
    windowSuggestions(),
    tabGroupSuggestions(),
    calculatorSuggestions(),
    websitesSuggestions(),
    themeSuggestions(),
  ];
  const commands: Command[] = [];
  for (const source of sources) {
    if (!source) return undefined;
    commands.push(...source);
  }
  return sortByUsed(commands);
});

const commandsLimit = 75;
// The first frame draws only the rows that fit, plus one: the list is 300px
// tall and the smallest row 38px (26px compact), so 8 (12). Each row costs
// time before Chrome shows the popup. The rest come once the page has loaded
// (see App).
const firstPaintRows = compactRows() ? 13 : 9;

const [scrollIndex, setScrollIndex] = createSignal(firstPaintRows);

const matches = createSearch(
  allCommands,
  () => parsedInput().query,
  scrollIndex
);

// The rows shown: the calculator's (if any), then the search results.
const rows = createMemo(() => [
  ...calcRows().map((command) => ({ command, highlights: [] })),
  ...matches(),
]);

const filteredCommands = createMemo(() => {
  /* The filtered commands are contained in matches and are stable references.
   * This means they don't change while you type, and this allows the
   * <For /> component to use them as keys,
   * and not re-create dom elements.
   */
  return rows().map((match) => match.command);
});

const [selectedI_internal, setSelectedI] = createSignal(0);

const selectedI = createMemo(() => {
  const n = filteredCommands().length;
  return ((selectedI_internal() % n) + n) % n;
});

createEffect(() => {
  inputValue();
  setSelectedI(0);
});

// background (⌘+Enter, ⌘+click): a url opens in a tab behind this one and
// the popup stays open, to open more
export const runCommand = async (command: Command, background = false) => {
  if (!command.transient) storeLastUsed(command);
  if ("url" in command)
    chrome.tabs.create({ url: command.url, active: !background });
  command.command?.();
};

const keys: Record<string, () => void> = {
  ArrowUp: () => setSelectedI((i) => i - 1),
  ArrowDown: () => setSelectedI((i) => i + 1),
  Enter: () => runCommand(filteredCommands()[selectedI()]),
  // Tab completes a mode: "hist" + Tab -> "h>". The selected row's mode,
  // or else the first row that has one.
  Tab: () => {
    const rows = filteredCommands();
    const keyword =
      rows[selectedI()]?.keyword ?? rows.find((row) => row.keyword)?.keyword;
    if (keyword) setInputValue(keyword);
  },
};
// Shift+Backspace (or Shift+Delete) removes the selected row, if it can
// (close a tab...). Shift+Backspace is just Backspace in text on every OS,
// so it takes nothing away; Cmd/Ctrl+Backspace delete a line or a word.
// Capture phase: it is decided here, before the input sees the key.
window.addEventListener(
  "keydown",
  (e) => {
    const removeKey = e.key === "Backspace" || e.key === "Delete";
    if (!removeKey || !e.shiftKey || e.metaKey || e.ctrlKey || e.altKey) return;
    const row = filteredCommands()[selectedI()];
    if (!row?.remove) return; // a plain Backspace then
    e.preventDefault();
    e.stopPropagation();
    row.remove(row);
  },
  true
);
window.addEventListener("keydown", (e) => {
  // ⌘+Enter (Ctrl+Enter): open in the background, keep the popup open
  const onlyCmd = (e.metaKey || e.ctrlKey) && !e.shiftKey && !e.altKey;
  if (e.key === "Enter" && onlyCmd) {
    e.preventDefault();
    runCommand(filteredCommands()[selectedI()], true);
    return;
  }
  if (e.shiftKey || e.metaKey || e.altKey || e.ctrlKey) return; // plain keys only
  const action = keys[e.key];
  if (!action) return;
  e.preventDefault();
  action();
});

// true just after the first frame Chrome shows (it shows the popup once the
// page has loaded): the work that can wait until then
const [loaded, setLoaded] = createSignal(false);
addEventListener(
  "load",
  () => requestAnimationFrame(() => setTimeout(() => setLoaded(true))),
  { once: true }
);

const PinWarning = () => {
  // once the page has loaded: chrome.action takes time to set up
  const [userSettings] = createResource(loaded, () =>
    chrome.action.getUserSettings()
  );
  const isNotPinned = createMemo(
    () => userSettings() && userSettings()?.isOnToolbar === false
  );
  return (
    <Show when={isNotPinned()}>
      <div style={{ color: "red", padding: "10px" }}>
        {t("Pin the extension to the toolbar for faster load")}
      </div>
    </Show>
  );
};
const App = () => {
  let list!: HTMLUListElement;
  createEffect(() => document.body.classList.toggle("compact", compactRows()));
  // the other rows only once the page has loaded: Chrome shows the popup
  // then (it waits for every image), and their icons would make it wait
  createEffect(() => {
    if (loaded()) setScrollIndex((i) => Math.max(i, commandsLimit));
  });
  createEffect(
    on(inputValue, () => setScrollIndex(commandsLimit), { defer: true })
  );
  return (
    <>
      <div class="App" onBlur={() => window.close()}>
        <div class="input_wrap">
          <div class="field">
            <svg
              class="magnifier"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2.2"
              stroke-linecap="round"
              aria-hidden="true"
            >
              <circle cx="10.5" cy="10.5" r="6.5" />
              <path d="M15.5 15.5 21 21" />
            </svg>
            <Show when={inputMode()}>
              {(name) => (
                <span class="mode">
                  {t(name())} {modePrefix().at(-1)}
                </span>
              )}
            </Show>
            <input
              class="input"
              autofocus
              placeholder={t("Type to search...")}
              value={modePrefix() ? parsedInput().query : inputValue()}
              onInput={(e) => {
                const el = e.currentTarget;
                const caret = el.selectionStart ?? 0;
                const before = modePrefix();
                setInputValue(before + el.value);
                setSelectedI(0);
                // entering or leaving a mode moves text into or out of the
                // badge: keep the caret where the user is typing
                const after = modePrefix();
                if (after !== before) {
                  const at = Math.max(0, caret + before.length - after.length);
                  el.setSelectionRange(at, at);
                }
              }}
              onKeyDown={(e) => {
                // Backspace at the start of the query deletes the ">" (like
                // plain text would): "h>git" becomes "hgit", out of the mode.
                const el = e.currentTarget;
                const prefix = modePrefix();
                if (
                  e.key === "Backspace" &&
                  !e.metaKey &&
                  !e.ctrlKey &&
                  !e.altKey &&
                  prefix &&
                  el.selectionStart === 0 &&
                  el.selectionEnd === 0
                ) {
                  e.preventDefault();
                  const keyword = prefix.slice(0, -1);
                  setInputValue(keyword + parsedInput().query);
                  el.setSelectionRange(keyword.length, keyword.length);
                }
              }}
            />
            <Shortcut onClick={openShortcutSettings} keys={shortcut()} />
            <button
              class="settings"
              title={t("Settings: website searches")}
              onClick={() => chrome.runtime.openOptionsPage()}
            >
              ⚙
            </button>
          </div>
        </div>
        <div class="list_wrap">
          <ul class="list" ref={(el) => (list = el)}>
            <For each={filteredCommands()}>
              {(command, i) => {
                const isSelected = createMemo(() => i() === selectedI());
                return (
                  <Entry
                    isSelected={isSelected()}
                    highlights={rows()[i()]?.highlights ?? []}
                    command={command}
                  />
                );
              }}
            </For>
            {/* near the end of the list: show more */}
            <div
              class="more"
              ref={(el) =>
                onVisible(el, () => setScrollIndex(scrollIndex() * 2))
              }
            />
          </ul>
          <ScrollThumb list={() => list} />
        </div>
      </div>
      <PinWarning />
    </>
  );
};

export default App;
