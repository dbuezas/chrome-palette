// Messages between the popup (main thread) and search.worker.ts.
// Commands hold functions, so they can't go to the worker: the worker only
// gets their texts, under a numeric id, and answers with list positions.

export type ToWorker =
  // texts of commands the worker hasn't seen yet: [id, title, subtitle, url,
  // English title if the title shown is a translation (matched, not shown)]
  | { type: "add"; items: [number, string?, string?, string?, string?][] }
  // the current list, in order, as ids
  | { type: "list"; version: number; ids: Int32Array }
  | { type: "search"; version: number; query: string; limit: number };

export type FromWorker = {
  version: number; // list version the positions refer to
  // [position in the list, highlighted indexes of title, subtitle, url]
  results: [number, Indexes?, Indexes?, Indexes?][];
};

export type Indexes = readonly number[];
