import { Setter, createEffect, createMemo, createSignal } from "solid-js";

import { BUILTIN_MODES } from "./modes";

export const [input, setInput] = createSignal("");

// "h>git": mode "h", query "git". "=12*7": the calculator, query "12*7".
export const parsedInput = createMemo(() => {
  const [match, prefix, letters, query] =
    input().match(/^(([a-zA-Z]+)>|=)(.*)/s) || [];
  return {
    isCommand: match !== undefined,
    keyword: letters?.toLowerCase() ?? prefix ?? "",
    prefix: prefix ?? "", // as typed: "h>", "=" or ""
    query: match !== undefined ? query : input(),
  };
});

// Separate memos so that code reading only these does not re-run on every
// keystroke of the query (parsedInput() is a new object on every keystroke).
export const inputKeyword = createMemo(() => parsedInput().keyword);
export const inputIsCommand = createMemo(() => parsedInput().isCommand);

// Names of the "xx>" modes, for the badge in the input: the built-in ones,
// plus the website searches, which register theirs with defineMode.
const modeNames = new Map<string, string>(Object.entries(BUILTIN_MODES));
export const defineMode = (keyword: string, name: string) => {
  modeNames.set(keyword, name);
  return keyword;
};
// name of the current mode, or undefined (no mode, or an unknown "xx>")
export const inputMode = createMemo(() => modeNames.get(inputKeyword()));

export const matchCommand = (keyword: string) => ({
  isMatch: keyword === inputKeyword(),
  isCommand: inputIsCommand(),
});

// Fetches when first read, not before: opening the popup does no extra work
// and the data is fresh when the "xx>" mode is typed. Until the first answer
// it returns `initialValue`: undefined means "loading", and then the list
// keeps showing what it had instead of going empty for a frame.
export const createLazyResource = <T,>(
  initialValue: T | undefined,
  fetcher: (setVal: Setter<T | undefined>) => Promise<T>
) => {
  const [val, setVal] = createSignal<T | undefined>(initialValue);
  let fetched = false;
  const read = () => {
    if (!fetched) {
      fetched = true;
      // a microtask, not a frame later; and not inside the memo reading it
      queueMicrotask(() => fetcher(setVal).then(setVal));
    }
    return val();
  };
  // fetch again, e.g. after changing what the data comes from
  const refetch = () => fetcher(setVal).then(setVal);
  // read is a getter, tracked wherever it is called
  // oxlint-disable-next-line solid/reactivity
  return Object.assign(read, { refetch });
};

export const createStoredSignal = <T,>(key: string, defaultValue: T) => {
  let initial = defaultValue;
  try {
    const stored = localStorage.getItem(key);
    if (stored !== null) initial = JSON.parse(stored);
  } catch {
    // not valid JSON: use the default
  }
  const [get, set] = createSignal(initial);
  createEffect(() => {
    localStorage.setItem(key, JSON.stringify(get()));
  }, true);
  return [get, set] as const;
};
