import fuzzysort, {
  type Prepared as FuzzyPrepared,
  type Result,
} from "fuzzysort";

import type { FromWorker, ToWorker } from "./protocol";

type Prepared = FuzzyPrepared | undefined;
type Target = {
  pos: number;
  t: Prepared;
  s: Prepared;
  u: Prepared;
  e: Prepared;
};

const prepare = (text?: string) => (text ? fuzzysort.prepare(text) : undefined);

const corpus = new Map<number, [Prepared, Prepared, Prepared, Prepared]>();
let version = 0;
let targets: Target[] = [];

// The search runs in chunks, newest items first (the list is newest first),
// and sends partial results as it goes, so results show up at once even for a
// huge list. Between chunks it yields, so a newer request (a keystroke, a
// longer list) is seen and replaces the running search.
const CHUNK = 5000;
const POST_MS = 50; // at most one partial answer per this many ms

type Request = Extract<ToWorker, { type: "search" }>;
type Row = FromWorker["results"][number];
let wanted: Request | undefined; // the newest search asked for
let job:
  | {
      req: Request;
      done: number;
      best: { score: number; row: Row }[];
      posted: number;
    }
  | undefined;
// Yield with a MessageChannel, not setTimeout: nested timeouts wait >= 4 ms.
const yielder = new MessageChannel();
yielder.port1.onmessage = () => step();
let scheduled = false;
const schedule = () => {
  if (!scheduled) yielder.port2.postMessage(null);
  scheduled = true;
};

const step = () => {
  scheduled = false;
  if (!wanted || wanted.version !== version) return; // a newer list is coming
  if (job?.req !== wanted)
    job = { req: wanted, done: 0, best: [], posted: -Infinity };
  const { req } = job;
  const end = Math.min(job.done + CHUNK, targets.length);
  const found = fuzzysort.go(req.query, targets.slice(job.done, end), {
    threshold: 0.3, // don't return bad results (0.5 drops abbreviations like "rld tab")
    limit: req.limit,
    keys: ["t", "s", "u", "e"], // e: the English title, never highlighted
  });
  // a key that didn't match has no indexes
  const ix = (r: Result) => (r.indexes.length ? r.indexes : undefined);
  const hits = found.map((r) => ({
    score: r.score,
    row: [r.obj.pos, ix(r[0]), ix(r[1]), ix(r[2])] as Row,
  }));
  // stable sort: on equal scores, newer items stay first
  job.best = job.best
    .concat(hits)
    .sort((a, b) => b.score - a.score)
    .slice(0, req.limit);
  job.done = end;
  const finished = end >= targets.length;
  const now = performance.now();
  if (finished || now - job.posted >= POST_MS) {
    postMessage({
      version,
      results: job.best.map((b) => b.row),
    } satisfies FromWorker);
    job.posted = now;
  }
  if (finished) wanted = job = undefined;
  else schedule();
};

onmessage = ({ data }: MessageEvent<ToWorker>) => {
  if (data.type === "add") {
    for (const [id, t, s, u, e] of data.items)
      corpus.set(id, [prepare(t), prepare(s), prepare(u), prepare(e)]);
  } else if (data.type === "list") {
    version = data.version;
    targets = Array.from(data.ids, (id, pos) => {
      const [t, s, u, e] = corpus.get(id)!;
      return { pos, t, s, u, e };
    });
  } else {
    wanted = data;
  }
  schedule();
};
