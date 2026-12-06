import { For, Index, JSX, Show, createMemo, createSignal } from "solid-js";

import Shortcut from "~/Shortcut";
import { LANGUAGES, language, setLanguage, t } from "~/util/i18n";
import { BUILTIN_MODES } from "~/util/modes";
import {
  compactRows,
  exportSettings,
  importSettings,
  setCompactRows,
  setStartMode,
  startMode,
} from "~/util/settings";
import { openShortcutSettings, shortcut } from "~/util/shortcut";
import {
  THEMES,
  customAccent,
  customBackground,
  setCustomAccent,
  setCustomBackground,
  setThemeConfig,
  themeConfig,
} from "~/util/theme";
import {
  DEFAULT_SEARCHES,
  WebsiteSearch,
  loadSearches,
  saveSearches,
  validateSearches,
} from "~/util/website-searches";

const copy = (list: WebsiteSearch[]) => list.map((s) => ({ ...s }));

// a translated text with markup in it: each {} gets the next part
const tx = (template: string, ...parts: JSX.Element[]) =>
  t(template)
    .split("{}")
    .flatMap((text, i) => (i < parts.length ? [text, parts[i]] : [text]));

const Options = () => {
  // what is stored, and what is being edited; everything else derives from them
  const initial = loadSearches();
  const [stored, setStored] = createSignal(initial);
  const [rows, setRows] = createSignal(copy(initial));
  const errors = createMemo(() => validateSearches(rows()));
  const hasErrors = () => errors().some(Boolean);
  const changed = () => JSON.stringify(rows()) !== JSON.stringify(stored());

  const edit = (i: number, field: keyof WebsiteSearch, value: string) =>
    setRows((rs) => rs.map((r, j) => (j === i ? { ...r, [field]: value } : r)));
  const save = () => {
    saveSearches(rows());
    setStored(loadSearches());
    setRows(copy(stored()));
  };

  const [importNote, setImportNote] = createSignal("");
  const download = () => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(
      new Blob([exportSettings()], { type: "application/json" })
    );
    a.download = "chrome-palette-settings.json";
    a.click();
    URL.revokeObjectURL(a.href);
  };
  const upload = async (file?: File) => {
    if (!file) return;
    try {
      importSettings(await file.text());
      location.reload(); // every setting is read again from storage
    } catch (e) {
      setImportNote(t((e as Error).message));
    }
  };

  return (
    <main>
      <h1>{t("Chrome Palette settings")}</h1>

      <h2>{t("Shortcut")}</h2>
      <p class="shortcut">
        <span>{t("Open the palette with")}</span>
        <Shortcut keys={shortcut()} onClick={openShortcutSettings} />
        <button onClick={openShortcutSettings}>{t("Change shortcut")}</button>
      </p>

      <h2>{t("Theme")}</h2>
      <div class="themes">
        <For each={THEMES}>
          {(name) => (
            // each tile shows its theme's colors (see theme.css); "Set by OS"
            // shows Dark and Light, split on a diagonal. A div, not a button:
            // the Custom tile holds its two color inputs.
            <div
              class="theme"
              role="button"
              tabIndex={0}
              classList={{ selected: themeConfig() === name }}
              onClick={() => setThemeConfig(name)}
              onKeyDown={(e) => {
                if (e.target !== e.currentTarget) return;
                if (e.key !== "Enter" && e.key !== " ") return;
                e.preventDefault();
                setThemeConfig(name);
              }}
            >
              <For each={name === "Set by OS" ? ["Dark", "Light"] : [name]}>
                {(preview) => (
                  <span class="preview" attr:theme={preview}>
                    <span class="name">
                      {t(name)}
                      <Show when={name === "Custom"}>
                        <span class="pickers">
                          <input
                            type="color"
                            title={t("Background")}
                            value={customBackground()}
                            onInput={(e) =>
                              setCustomBackground(e.currentTarget.value)
                            }
                          />
                          <input
                            type="color"
                            title={t("Accent (matched letters, keys)")}
                            value={customAccent()}
                            onInput={(e) =>
                              setCustomAccent(e.currentTarget.value)
                            }
                          />
                        </span>
                      </Show>
                    </span>
                    <span class="sample">
                      <b>R</b>e<b>l</b>oa<b>d</b> tab <kbd>⌘</kbd>
                      <kbd>R</kbd>
                    </span>
                  </span>
                )}
              </For>
            </div>
          )}
        </For>
      </div>

      <h2>{t("Palette")}</h2>
      <p class="setting">
        <label for="start-mode">{t("Open the palette in")}</label>
        <select
          id="start-mode"
          value={startMode()}
          onChange={(e) => setStartMode(e.currentTarget.value)}
        >
          <option value="">{t("the normal list")}</option>
          <For each={Object.entries(BUILTIN_MODES)}>
            {([keyword, name]) => (
              <option value={keyword}>
                {t(name)} ({keyword === "=" ? "=" : keyword + ">"})
              </option>
            )}
          </For>
        </select>
      </p>
      <p class="setting">
        <input
          id="compact"
          type="checkbox"
          checked={compactRows()}
          onChange={(e) => setCompactRows(e.currentTarget.checked)}
        />
        <label for="compact">{t("Compact rows: more results fit")}</label>
      </p>
      <p class="setting">
        <label for="language">{t("Language")}</label>
        <select
          id="language"
          value={language()}
          onChange={(e) => setLanguage(e.currentTarget.value)}
        >
          <For each={Object.entries(LANGUAGES)}>
            {([code, name]) => <option value={code}>{t(name)}</option>}
          </For>
        </select>
      </p>
      <p class="note">
        {tx(
          "Tip: {} opens a page in the background and keeps the palette open.",
          <>
            <kbd>⌘</kbd>+<kbd>Enter</kbd> (<kbd>Ctrl</kbd>+<kbd>Enter</kbd>)
          </>
        )}
      </p>

      <h2>{t("Website searches")}</h2>
      <p>
        {tx(
          "In the palette, type a keyword and {} to search a site: for example {} searches Google for “cats”. In the URL, {} is replaced by what you type.",
          <kbd>&gt;</kbd>,
          <code>g&gt;cats</code>,
          <code>%s</code>
        )}
      </p>
      <table>
        <thead>
          <tr>
            <th>{t("Name")}</th>
            <th>{t("Keyword")}</th>
            <th>URL</th>
            <th />
          </tr>
        </thead>
        <tbody>
          <Index each={rows()}>
            {(row, i) => (
              <>
                <tr>
                  <td>
                    <input
                      value={row().name}
                      placeholder="GitHub"
                      onInput={(e) => edit(i, "name", e.currentTarget.value)}
                    />
                  </td>
                  <td>
                    <input
                      class="keyword"
                      value={row().keyword}
                      placeholder="gh"
                      onInput={(e) => edit(i, "keyword", e.currentTarget.value)}
                    />
                  </td>
                  <td>
                    <input
                      class="url"
                      value={row().url}
                      placeholder="https://github.com/search?q=%s"
                      onInput={(e) => edit(i, "url", e.currentTarget.value)}
                    />
                  </td>
                  <td>
                    <button
                      title={t("Delete")}
                      onClick={() =>
                        setRows((rs) => rs.filter((_, j) => j !== i))
                      }
                    >
                      ✕
                    </button>
                  </td>
                </tr>
                <Show when={errors()[i]}>
                  {(error) => (
                    <tr class="error">
                      <td colSpan={4}>{error()}</td>
                    </tr>
                  )}
                </Show>
              </>
            )}
          </Index>
        </tbody>
      </table>
      <div class="buttons">
        <button
          onClick={() =>
            setRows((rs) => [...rs, { name: "", keyword: "", url: "" }])
          }
        >
          {t("Add a search")}
        </button>
        <button onClick={() => setRows(copy(DEFAULT_SEARCHES))}>
          {t("Reset to defaults")}
        </button>
        <span class="spacer" />
        <Show
          when={changed()}
          fallback={<span class="note">{t("Saved")}</span>}
        >
          <button class="primary" disabled={hasErrors()} onClick={save}>
            {t("Save")}
          </button>
        </Show>
      </div>

      <h2>{t("Backup")}</h2>
      <p>
        {t(
          "Save your settings to a file (theme, website searches and the rest), or load them from one."
        )}
      </p>
      <div class="buttons">
        <button onClick={download}>{t("Export settings")}</button>
        <label class="button">
          {t("Import settings")}
          <input
            type="file"
            accept="application/json,.json"
            onChange={(e) => upload(e.currentTarget.files?.[0])}
          />
        </label>
        <Show when={importNote()}>
          <span class="error-note">{importNote()}</span>
        </Show>
      </div>
    </main>
  );
};

export default Options;
