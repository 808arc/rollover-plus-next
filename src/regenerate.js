// LLM work over the whole log: phrases for wins; areas, subjects and links for tasks. Requests run side by side.
import { Notice } from "obsidian";
import { categorize, linkOf, ownTag, topicPath } from "./categories";
import { count } from "./defaults";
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
  // Keeps what the LLM found about a task. A subject keeps its place unless everything is redone (`since`);
  // what the user corrected (`fixed`) always stays. So does the place of every subject a hand-placed one sits under
  // or was merged into: moving that would move the user's subject too.
  learn(key, { area, spends, subjects, action = null, short = "" }, topics, related = [], since = 0) {
    this.invalidateGraph(); // labelTask can read the graph before saveSoon
    const at = Date.now();
    const { links, topics: known } = this.state;
    const pinned = new Set(Object.keys(known).filter((id) => known[id].fixed).flatMap((id) => topicPath(id, known)?.chain || []));
    for (const [id, t] of Object.entries(topics)) {
      const old = Object.hasOwn(known, id) ? known[id] : null;
      const orphan = old && !old.parent && t.parent; // its broader subject was found only now
      if (old && ((old.at >= since && !orphan) || pinned.has(id))) continue;
      const loop = t.parent && topicPath(t.parent, known)?.chain.includes(id);
      known[id] = { ...t, ...(loop && { parent: null }), at, ...(old?.fixed && { fixed: old.fixed }) };
    }
    const fixed = Object.hasOwn(links, key) && links[key].fixed;
    links[key] = { area, spends, subjects: subjects.filter((id) => Object.hasOwn(known, id)), action, short, related, at, ...(fixed && { fixed }) };
  }

  // Changes when the log is cleared or an earlier graph is brought back: an answer asked for before is then dropped.
  graphMark() { return `${this.state.cleared || 0}|${this.state.graphReset || 0}`; }

  // Writes the phrase and the buff. A task's own outcome (%%fx%%) stays. `wins` have different keys.
  async describeWins(wins, cleared = this.graphMark()) {
    const { links, topics } = this.state;
    const known = wins.map((w) => Boolean(ownTag(w.title) || linkOf(links, w.key)));
    const answers = await this.llm.describeWins(wins.map((w, i) => ({ title: w.title, times: this.state.wins.filter((x) => x.key === w.key).length, steps: w.steps?.map((x) => x.title), path: known[i] ? categorize(w.title, w.key, links, topics).path : [] })), topics);
    if (!answers || this.graphMark() !== cleared) return false;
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
    this.stateChanged();
    return true;
  }

  async connectTasks(tasks, from, size, cleared, since) {
    const answers = await this.llm.connect(tasks.map((t) => t.title), from, size, this.state.topics);
    if (!answers || this.graphMark() !== cleared) return false;
    answers.tasks.forEach((a, i) => {
      if (!a) return;
      const { key } = tasks[from + i];
      this.learn(key, a, answers.topics, a.related.map((n) => tasks[n].key).filter((k) => k !== key), since);
    });
    this.stateChanged();
    return true;
  }

  // What a run would cover. all = redo instead of only filling gaps; keys = only these tasks.
  regenPlan({ tags = false, wins = false, all = false, keys = null } = {}) {
    const { links } = this.state;
    const wanted = (key) => !keys || keys.includes(key);
    const tasks = buildGraph(this.state).nodes.filter((n) => n.type === "Task").map((n) => ({ key: n.id.slice("task:".length), title: n.label }));
    const targets = tags ? tasks.filter(({ key }) => wanted(key) && (all || !linkOf(links, key)?.subjects || links[key].short === undefined || links[key].action === undefined)).slice(-MAX_TASKS) : [];
    const rest = tasks.filter((t) => !targets.includes(t)).slice(-MAX_TASKS); // only to link to
    const latest = [...new Map(this.state.wins.map((w) => [w.key, w])).values()];
    const phrases = wins && this.settings.winPhrases ? latest.filter((w) => wanted(w.key) && (all || !(w.buff || w.describedAt))).slice(-MAX_TASKS) : [];
    return { list: [...targets, ...rest].slice(0, MAX_TASKS), tags: targets.length, wins: phrases };
  }

  async regenerate(options = { tags: true, wins: true }, onProgress) {
    if (!this.llm.enabled) return new Notice("Turn on an LLM in the Rollover Plus Next settings to regenerate.");
    if (this.regenerating) return new Notice("Already regenerating.");
    this.regenerating = true;
    try {
      await this.commitGraph("before regenerating");
      const { list, tags, wins } = this.regenPlan(options);
      const since = options.all && !options.keys ? Date.now() : 0; // subjects move only when everything is redone
      const cleared = this.graphMark(); // nothing is written if the log is cleared or the graph brought back meanwhile
      const connect = chunks(list.slice(0, tags), TASKS_PER_REQUEST).map((c, i) => () => this.connectTasks(list, i * TASKS_PER_REQUEST, c.length, cleared, since));
      const describe = chunks(wins, WINS_PER_REQUEST).map((c) => () => this.graphMark() === cleared && this.describeWins(c, cleared));
      const all = connect.length + describe.length;
      if (!all) return new Notice("Nothing to regenerate.");
      onProgress?.(0, all);
      const results = await runParallel(connect, AT_ONCE, (n) => onProgress?.(n, all));
      results.push(...await runParallel(describe, AT_ONCE, (n) => onProgress?.(connect.length + n, all))); // second: phrases follow the new tags
      await this.renameGraph(); // new tags, in the language of the graph
      await this.checkDuplicates();
      const failed = results.filter((ok) => !ok).length;
      const what = [tags && `tags of ${count(tags, "task")}`, wins.length && count(wins.length, "win phrase")].filter(Boolean).join(" and ");
      new Notice(failed ? `Regenerated, but ${failed} of ${all} requests failed. What they cover was left as it was.` : `Regenerated ${what}.`);
    } finally { this.regenerating = false; }
  }
};
