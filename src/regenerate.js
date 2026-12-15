// LLM work over the whole log: phrases for wins; areas, subjects and links for tasks. Requests run side by side.
import { Notice } from "obsidian";
import { categorize, linkOf, ownTag } from "./categories";
import { buildGraph } from "./graph-data";
import { tonePhrase } from "./llm";

const AT_ONCE = 5; // requests in flight
const WINS_PER_REQUEST = 10;
const TASKS_PER_REQUEST = 20;
const MAX_TASKS = 300; // the newest ones; every request lists them all so links can cross requests

const chunks = (list, size) => Array.from({ length: Math.ceil(list.length / size) }, (_, i) => list.slice(i * size, (i + 1) * size));

// Runs the jobs with at most `limit` at a time. A job that throws counts as false.
export async function runParallel(jobs, limit, onDone = () => {}) {
  const results = new Array(jobs.length).fill(false);
  let next = 0, done = 0;
  const worker = async () => {
    while (next < jobs.length) {
      const i = next++;
      try { results[i] = await jobs[i](); }
      catch (error) { console.error("Rollover Plus Next: regeneration step failed", error); }
      onDone(++done, jobs.length);
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, jobs.length) }, worker));
  return results;
}

export const withRegenerate = (Base) => class extends Base {
  // Keeps what the LLM found about a task. A subject keeps its place unless this is a new regeneration (`since`).
  learn(key, { area, spends, subjects }, topics, related = [], since = 0) {
    const at = Date.now();
    for (const [id, t] of Object.entries(topics)) {
      if (!Object.hasOwn(this.state.topics, id) || this.state.topics[id].at < since) this.state.topics[id] = { ...t, at };
    }
    this.state.links[key] = { area, spends, subjects: subjects.filter((id) => Object.hasOwn(this.state.topics, id)), related, at };
  }

  // Writes the phrase and the buff. A task's own outcome (%%fx%%) stays. `wins` have different keys.
  async describeWins(wins, cleared = this.state.cleared) {
    const { links, topics } = this.state;
    const known = wins.map((w) => Boolean(ownTag(w.title) || linkOf(links, w.key)));
    const answers = await this.llm.describeWins(wins.map((w, i) => ({ title: w.title, path: known[i] ? categorize(w.title, w.key, links, topics).path : [] })), topics);
    if (!answers || this.state.cleared !== cleared) return false;
    wins.forEach(({ key }, i) => {
      const { outcome, buff } = answers.wins[i];
      if (!outcome && !buff) return;
      if (!known[i] && !linkOf(this.state.links, key)) this.learn(key, answers.wins[i], answers.topics);
      for (const w of this.state.wins) { // looked up again: a merge may have replaced the objects
        if (w.key !== key) continue;
        if (outcome && (w.phrased || [w.title, tonePhrase(w.title, this.settings.winTone)].includes(w.outcome))) Object.assign(w, { outcome, phrased: true });
        if (buff) w.buff = buff;
        w.describedAt = Date.now();
      }
    });
    this.saveSoon();
    this.refresh();
    return true;
  }

  async connectTasks(tasks, from, size, cleared, since) {
    const answers = await this.llm.connect(tasks.map((t) => t.title), from, size, this.state.topics);
    if (!answers || this.state.cleared !== cleared) return false;
    answers.tasks.forEach((a, i) => {
      if (!a) return;
      const { key } = tasks[from + i];
      this.learn(key, a, answers.topics, a.related.map((n) => tasks[n].key).filter((k) => k !== key), since);
    });
    this.saveSoon();
    this.refresh();
    return true;
  }

  async regenerate(onProgress) {
    if (!this.llm.enabled) return new Notice("Turn on an LLM in the Rollover Plus Next settings to regenerate connections.");
    if (this.regenerating) return;
    this.regenerating = true;
    try {
      const unique = new Map(this.state.wins.map((w) => [w.key, w]));
      const since = Date.now();
      const tasks = buildGraph(this.state).nodes.filter((n) => n.type === "Task")
        .map((n) => ({ key: n.id.slice("task:".length), title: n.label })).slice(-MAX_TASKS);
      const { cleared } = this.state; // nothing is written if the log is cleared meanwhile
      const connect = chunks(tasks, TASKS_PER_REQUEST).map((c, i) => () => this.connectTasks(tasks, i * TASKS_PER_REQUEST, c.length, cleared, since));
      const describe = this.settings.winPhrases ? chunks([...unique.values()].slice(-MAX_TASKS), WINS_PER_REQUEST).map((c) => () => this.state.cleared === cleared && this.describeWins(c, cleared)) : [];
      const all = connect.length + describe.length;
      if (!all) return new Notice("Nothing to regenerate yet.");
      onProgress?.(0, all);
      const results = await runParallel(connect, AT_ONCE, (n) => onProgress?.(n, all));
      results.push(...await runParallel(describe, AT_ONCE, (n) => onProgress?.(connect.length + n, all))); // second: phrases follow the new categories
      const failed = results.filter((ok) => !ok).length;
      new Notice(failed ? `Regenerated, but ${failed} of ${all} requests failed. What they cover was left as it was.` : "Connections and win descriptions regenerated.");
    } finally { this.regenerating = false; }
  }
};
