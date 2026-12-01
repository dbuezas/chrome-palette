import { createMemo } from "solid-js";

import { calc } from "~/util/calc";
import { BuiltinKeyword } from "~/util/modes";
import { matchCommand, parsedInput, setInput } from "~/util/signals";

import { Command } from "./general";

const KEYWORD: BuiltinKeyword = "=";

const base: Command[] = [
  {
    title: "Calculator",
    subtitle:
      "Type a calculation, like 12*7 (or =12*7); Enter copies the result",
    command: async function () {
      setInput(KEYWORD);
    },
    keyword: KEYWORD,
  },
];

// the Calculator row in the normal list; the results come from calcRows
export default function calculatorSuggestions(): Command[] {
  const { isCommand } = matchCommand(KEYWORD);
  return isCommand ? [] : base;
}

const copyRow = (text: string): Command => ({
  title: text,
  subtitle: "Enter copies it",
  transient: true,
  command: async () => {
    await navigator.clipboard.writeText(text);
    window.close();
  },
});

// math in the normal list, not just a number: "3*3", "sqrt(2)", not "2024"
const looksLikeMath = (text: string) =>
  /\d/.test(text) && !/^\s*[-+]?[\d.]+\s*$/.test(text);

// The calculator's rows, shown above the search results (they don't go
// through the search: "9" would never match "3*3"). In "=" mode always;
// in the normal list when what is typed is a calculation.
export const calcRows = createMemo((): Command[] => {
  const { keyword, isCommand, query } = parsedInput();
  const inMode = keyword === KEYWORD;
  if (isCommand && !inMode) return [];
  if (!inMode && !looksLikeMath(query)) return [];
  if (inMode && !query.trim())
    return [
      { title: "Type a calculation, like 12*7 or sqrt(2)", transient: true },
    ];
  try {
    const result = String(calc(query));
    const whole = `${query.trim()} = ${result}`;
    return [copyRow(result), copyRow(whole)];
  } catch (e) {
    if (!inMode) return []; // not math after all: just a search
    return [
      {
        title: `${query} = ?`,
        subtitle: (e as Error).message,
        transient: true,
      },
    ];
  }
});
