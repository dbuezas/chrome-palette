// The keyboard shortcut that opens the palette, for the popup and the
// options page. Stored, so the popup shows it at once; then asked to Chrome.
import { createStoredSignal } from "./signals";

const [shortcut, setShortcut] = createStoredSignal("_execute_action", "?");
export { shortcut };

chrome.commands.getAll().then((commands) => {
  const main = commands.find(({ name }) => name === "_execute_action");
  setShortcut(main?.shortcut || "?");
});

// Chrome's page to change it (a chrome:// link can't be opened with <a>)
export const openShortcutSettings = () =>
  chrome.tabs.create({ url: "chrome://extensions/shortcuts" });
