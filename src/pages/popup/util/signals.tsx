import { Setter, createEffect, createMemo, createSignal } from "solid-js";

export const inputSignal = createSignal("");

export const [input, setInput] = inputSignal;

export const parsedInput = createMemo(() => {
  const [match, keyword, query] = input().match(/^([a-zA-Z]+)>(.*)/) || [];
  return {
    isCommand: match !== undefined,
    keyword: keyword?.toLowerCase() || "",
    query: match !== undefined ? query : input(),
  };
});

// Separate memos so that code reading only these does not re-run on every
// keystroke of the query (parsedInput() is a new object on every keystroke).
export const inputKeyword = createMemo(() => parsedInput().keyword);
export const inputIsCommand = createMemo(() => parsedInput().isCommand);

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
  return () => {
    if (!fetched) {
      fetched = true;
      // a microtask, not a frame later; and not inside the memo reading it
      queueMicrotask(() => fetcher(setVal).then(setVal));
    }
    return val();
  };
};

export const createStoredSignal = <T,>(key: string, defaultValue: T) => {
  let initial = defaultValue;
  try {
    const stored = localStorage.getItem(key);
    if (stored !== null) initial = JSON.parse(stored);
  } catch (e) {}
  const signal = createSignal(initial);
  createEffect(() => {
    localStorage.setItem(key, JSON.stringify(signal[0]()));
  }, true);
  return signal;
};
