// Looks for tags and tasks that mean the same. It only proposes: the user merges them, or says they are different.
import { resolveTopic, topicPath } from "./categories";
import { buildGraph, tidyGraph } from "./graph-data";

const NEW_ENOUGH = 5; // the LLM is asked again after this many new or changed tags and tasks
const MAX_TASKS = 300;
const FILLER = new Set("a an the for to of with my some in on at".split(" "));

export const pairId = (a, b) => [a, b].sort().join(" = ");

const singular = (word) => word.replace(/ies$/, "y").replace(/(s|x|ch|sh)es$/, "$1").replace(/([^s])s$/, "$1");
const sameTag = (a, b) => {
  const [x, y] = [a, b].map((id) => singular(id.replace(/-/g, "")));
  return x === y || (Math.min(x.length, y.length) >= 6 && x[0] === y[0] && oneTypo(x, y));
};
// One letter more, less or different.
function oneTypo(x, y) {
  if (Math.abs(x.length - y.length) > 1) return false;
  let i = 0;
  while (i < x.length && x[i] === y[i]) i++;
  return [[1, 1], [1, 0], [0, 1]].some(([p, q]) => x.slice(i + p) === y.slice(i + q));
}
const wordsOf = (title) => new Set((title.toLowerCase().match(/[\p{L}\p{N}]+/gu) || []).filter((w) => !FILLER.has(w)).map(singular));
// Nearly all words are the same. "pay rent" and "pay rent for the garage" are not.
function sameTask(a, b) {
  if (!a.size || !b.size) return false;
  const common = [...a].filter((w) => b.has(w)).length;
  const numbers = (set) => [...set].filter((w) => /\d/.test(w)).sort().join();
  return common / (a.size + b.size - common) >= 0.75 && numbers(a) === numbers(b);
}

// What can be compared: [{id, kind, name, links, status}], tags first.
export function comparable(state) {
  const { nodes, edges } = tidyGraph(buildGraph(state));
  const links = new Map();
  for (const e of edges) for (const id of [e.source, e.target]) links.set(id, (links.get(id) || 0) + 1);
  const item = (kind) => (n) => ({ id: n.id, kind, name: n.label, links: links.get(n.id) || 0, status: n.meta.status, keys: n.meta.tasks?.map((t) => t.key), path: n.meta.path, source: n.meta.source });
  return [...nodes.filter((n) => n.id.startsWith("topic:")).map(item("tag")), ...nodes.filter((n) => n.type === "Task").slice(-MAX_TASKS).map(item("task"))];
}

// [{id, from, into}]: open questions. Looks the same here, or was found by the LLM (`state.pairs`), and was not turned down.
export function findDuplicates(state) {
  const items = comparable(state), { topics, pairs } = state;
  const byId = new Map(items.flatMap((i) => [[i.id, i], ...(i.keys || []).map((key) => [`task:${key}`, i])]));
  const found = new Map();
  const add = (a, b) => {
    const id = a && b && pairId(a.id, b.id);
    if (!id || a === b || a.kind !== b.kind || a.status !== b.status || found.has(id) || pairs[id]?.no) return;
    if (a.kind === "tag") { // one inside the other is not a duplicate
      const [x, y] = [a, b].map((t) => t.id.slice("topic:".length));
      if (resolveTopic(x, topics) === resolveTopic(y, topics) || topicPath(x, topics)?.chain.includes(y) || topicPath(y, topics)?.chain.includes(x)) return;
    }
    const [from, into] = [a, b].sort((x, y) => x.links - y.links || y.name.length - x.name.length || (x.id < y.id ? 1 : -1)); // the better linked one stays
    found.set(id, { id, from, into });
  };
  const tags = items.filter((i) => i.kind === "tag"), tasks = items.filter((i) => i.kind === "task").map((i) => ({ i, words: wordsOf(i.name) }));
  tags.forEach((a, n) => tags.slice(n + 1).forEach((b) => sameTag(a.name, b.name) && add(a, b)));
  tasks.forEach((a, n) => { for (let m = n + 1; m < tasks.length; m++) if (sameTask(a.words, tasks[m].words)) add(a.i, tasks[m].i); });
  for (const { a, b, no } of Object.values(pairs)) if (!no) add(byId.get(a), byId.get(b));
  return [...found.values()];
}

export const withDuplicates = (Base) => class extends Base {
  // Asks the LLM about words that only mean the same ("luggage", "baggage"), once enough is new.
  // approved: part of an action the person already let send (Regenerate).
  async checkDuplicates(force = false, approved = false) {
    const { state } = this;
    if (!this.llm.enabled || this.checking) return false;
    const fresh = [state.links, state.topics].flatMap((map) => Object.values(map)).filter((x) => x.at > (state.checkedAt || 0)).length;
    if (!force && fresh < NEW_ENOUGH) return false;
    this.checking = true;
    try {
      const startedAt = Date.now(), { cleared, graphReset } = state;
      const items = comparable(state).filter((i) => i.kind !== "task" || (i.keys || [i.id.slice("task:".length)]).every((key) => this.llm.allows({ title: i.name, key, path: i.path, source: i.source })));
      const tasks = items.filter((i) => i.kind === "task").map((i) => i.name);
      // On its own (after a typed task) it never opens the preview, which would come up while the person types:
      // more than one task waits for Check now in Trail, or for Regenerate.
      if (items.length > 1 && !approved && tasks.length > 1 && (!force || !await this.llm.approve(tasks))) return false;
      const answer = items.length > 1 && await this.llm.duplicates(items.map((i) => `${i.kind}: ${i.name}`));
      if (!answer || state.cleared !== cleared || state.graphReset !== graphReset) return false;
      for (const [x, y] of answer) {
        const a = items[x], b = items[y];
        if (a && b && a !== b && a.kind === b.kind) state.pairs[pairId(a.id, b.id)] ||= { a: a.id, b: b.id, at: Date.now() };
      }
      state.checkedAt = startedAt;
      this.stateChanged();
      return true;
    } finally { this.checking = false; }
  }

  mergePair({ from, into }) {
    void this.commitGraph(`before merging ${from.name} into ${into.name}`);
    if (from.kind === "tag") return this.mergeTopic(from.id.slice("topic:".length), into.id.slice("topic:".length));
    const key = into.keys[0];
    for (const k of from.keys) this.fixTask(k, k, { same: key });
  }

  keepBoth(a, b) {
    this.state.pairs[pairId(a, b)] = { a, b, no: true, at: Date.now() };
    this.stateChanged();
  }

  // A task that was merged by hand gets its own node again.
  splitTask(key) {
    const into = this.state.links[key]?.fixed?.same;
    if (!into) return;
    this.keepBoth(`task:${key}`, `task:${into}`);
    this.fixTask(key, key, { same: null });
  }
};
