import { Accessor, createEffect, createMemo, createSignal } from "solid-js";

import type { Command } from "~/commands/general";
import { t } from "~/util/i18n";

import type { FromWorker, Indexes, ToWorker } from "./protocol";

export type Match = {
  command: Command;
  highlights: (Indexes | undefined)[]; // title, subtitle, url
};

// Fuzzy search runs in a worker, so a big list (history) never blocks typing.
// An empty query needs no search: the first `limit` commands show at once.
export function createSearch(
  list: Accessor<Command[] | undefined>, // undefined: loading, keep what we have
  query: Accessor<string>,
  limit: Accessor<number>
): Accessor<Match[]> {
  const worker = new Worker(new URL("./search.worker.ts", import.meta.url), {
    type: "module",
  });
  const post = (msg: ToWorker, transfer: Transferable[] = []) =>
    worker.postMessage(msg, transfer);
  const [response, setResponse] = createSignal<FromWorker>();
  worker.onmessage = (e: MessageEvent<FromWorker>) => setResponse(e.data);

  // Keeps the worker's copy of the list in step with list(). It is a memo, not
  // an effect, so the list always reaches the worker before a search for it.
  const ids = new WeakMap<Command, number>();
  let nextId = 0;
  let nextVersion = 0;
  const version = createMemo((prev: number) => {
    const commands = list();
    if (!commands) return prev;
    const order = new Int32Array(commands.length);
    const added: Extract<ToWorker, { type: "add" }>["items"] = [];
    commands.forEach((c, i) => {
      let id = ids.get(c);
      if (id === undefined) {
        ids.set(c, (id = nextId++));
        // the shown (translated) texts; the English title matches too
        const title = t(c.title);
        added.push([
          id,
          title,
          t(c.subtitle),
          c.url,
          title === c.title ? undefined : c.title,
        ]);
      }
      order[i] = id;
    });
    const v = ++nextVersion;
    if (added.length) post({ type: "add", items: added });
    post({ type: "list", version: v, ids: order }, [order.buffer]);
    return v;
  }, 0);

  // Ask for the search that is wanted now; the worker drops older requests.
  createEffect(() => {
    const q = query();
    if (q)
      post({ type: "search", version: version(), query: q, limit: limit() });
  });

  return createMemo<Match[]>((prev) => {
    const commands = list();
    if (!commands) return prev; // a mode is loading: keep showing what we had
    if (!query())
      return commands
        .slice(0, limit())
        .map((command) => ({ command, highlights: [] }));
    const res = response();
    // Answer for an older list: keep showing what we had until the new one.
    if (!res || res.version !== version()) return prev;
    return res.results.map(([pos, ...highlights]) => ({
      command: commands[pos],
      highlights,
    }));
  }, []);
}
