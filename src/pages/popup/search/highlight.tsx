import { JSX } from "solid-js";

import type { Indexes } from "./protocol";

// Wraps the matched characters (sorted indexes from fuzzysort) in <b>.
export function highlight(text: string, indexes?: Indexes): JSX.Element {
  if (!indexes?.length) return text;
  const parts: JSX.Element[] = [];
  let i = 0;
  let last = 0;
  while (i < indexes.length) {
    const start = indexes[i];
    let end = start + 1;
    while (indexes[++i] === end) end++;
    if (start > last) parts.push(text.slice(last, start));
    parts.push(<b>{text.slice(start, end)}</b>);
    last = end;
  }
  if (last < text.length) parts.push(text.slice(last));
  return parts;
}
