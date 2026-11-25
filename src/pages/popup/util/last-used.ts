import { Command } from "~/commands/general";

let store: string[] = JSON.parse(localStorage.lastUsed || "[]");

export function resetHistory() {
  store = [];
  localStorage.lastUsed = JSON.stringify(store);
}
export function storeLastUsed(command: Command) {
  let nextTimeStore = store.slice();
  nextTimeStore.unshift(command.title);
  nextTimeStore = [...new Set(nextTimeStore)];
  nextTimeStore = nextTimeStore.slice(0, 50);
  localStorage.lastUsed = JSON.stringify(nextTimeStore);
}
// Recently used first (in order of use), then the rest in their original
// order. One pass over the list: only the few used ones get sorted.
export function sortByUsed(commands: Command[]): Command[] {
  const rank = new Map<string, number>();
  store.forEach((title, i) => rank.set(title, i));
  const used: Command[] = [];
  const rest: Command[] = [];
  for (const c of commands) (rank.has(c.title) ? used : rest).push(c);
  used.sort((a, b) => rank.get(a.title)! - rank.get(b.title)!);
  return used.concat(rest);
}
