// Notices with undo, event log, wins and export.
import { Notice, TFile, normalizePath } from "obsidian";
import { isoOf, minuteOf, LOG_CAP } from "./defaults";
import { parseTasks, flatTasks, nested } from "./markdown";
import { ordinal } from "./dates";
import { AREA_BUFFS, categorize } from "./categories";
import { takeBack } from "./diff";
import { noteTagsOf, tonePhrase } from "./llm";
import { keepPlaces, mergeOrigins, winKey } from "./sync";
// The items a subtask sits inside, when they say more than its parent: kept so the LLM never gets a subtask of a #private task (SEC-08).
const aboveOf = (task, parent) => (task.above?.length && !(task.above.length === 1 && task.above[0] === parent) ? { above: task.above } : {});

// Exports show the time to the minute. The exact one stays inside: it decides what came first when devices sync.
const readable = ({ ts, describedAt, phrased, ...entry }) => ({ time: minuteOf(ts), ...entry });

export const winId = () => `w-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;


export const withHistory = (Base) => class extends Base {
  // Where a task moved out of its note came from (SEC-08): the note's path, its frontmatter tags, and whether the task was
  // left out of LLM requests there. A task that started private stays private wherever it moves. Paths and tags only.
  rememberOrigin(task, from) {
    if (!task?.key || typeof from !== "string" || !from) return;
    const origins = (this.state.origins ||= {});
    const old = Object.hasOwn(origins, task.key) ? origins[task.key] : null;
    // Sticky: `allows` reads this key's current origin, so a task already marked private stays so.
    const left = !this.llm.allows({ title: task.title, key: task.key, path: from, above: task.above });
    const tags = [...new Set([...(old?.tags || []), ...noteTagsOf(this.app, from)])];
    origins[task.key] = { from: old?.from || from, at: Date.now(), ...(old?.also && { also: old.also }), ...(tags.length && { tags }), ...(left && { private: true }) };
    this.state.origins = keepPlaces(origins);
  }

  // A task's key changed (an edit in the Inbox): its origin goes along, joined with any the new key already has.
  carryOrigin(from, to) {
    const origins = this.state.origins;
    if (from === to || !origins || !Object.hasOwn(origins, from)) return;
    const here = { [to]: { ...origins[from], at: Date.now() } };
    const merged = mergeOrigins(here, Object.hasOwn(origins, to) ? { [to]: origins[to] } : {}, 0);
    this.state.origins = keepPlaces({ ...origins, [to]: merged[to] });
  }

  // A note or folder was renamed: kept so a task logged under the old path is checked against Excluded folders where it is now.
  noteRenamed(file, oldPath) {
    if (!file?.path || !oldPath || file.path === oldPath) return;
    const renamed = (this.state.renamed ||= {});
    renamed[oldPath] = { to: file.path, at: Date.now() };
    this.state.renamed = keepPlaces(renamed);
    this.saveSoon();
  }

  notify(message, changes = []) {
    if (!changes.length || !this.settings.undoToast) return new Notice(message, 5000);
    const frag = document.createDocumentFragment();
    frag.createSpan({ text: `${message} ` });
    let notice = null;
    frag.createEl("a", { text: "Undo", href: "#" }).addEventListener("click", (event) => {
      event.preventDefault();
      notice?.hide();
      void this.run("Undo", () => this.undo(changes));
    });
    return (notice = new Notice(frag, 8000));
  }

  // changes: [{file, content: before, after}]. Only these changes are taken back; later edits stay.
  async undo(changes) {
    const texts = new Map(); // file → {now, next}
    for (const { file, content, after } of [...changes].reverse()) {
      const { now, next } = texts.get(file) || {};
      const text = next ?? await this.app.vault.read(file);
      const back = takeBack(content, after ?? text, text);
      if (back === null) return new Notice("Rollover Plus Next: those lines were edited since. Nothing was undone.");
      texts.set(file, { now: now ?? text, next: back });
    }
    const day = isoOf();
    const done = (text, key) => flatTasks(parseTasks(text, this.settings.doneStatusMarkers)).filter((t) => t.status === "done" && t.key === key).length;
    for (const [file, { now, next }] of texts) {
      if (!(await this.writeIfUnchanged(file, now, next))) return new Notice(`Rollover Plus Next: ${file.path} changed meanwhile and was left as it is.`);
      // Today's wins go if their task is open again.
      for (const w of this.state.wins.filter((x) => x.day === day && x.path === file.path && done(next, x.key) < done(now, x.key))) this.dropWin(file, w);
    }
    await this.save();
    this.refresh();
    new Notice("Undone.");
  }

  // ------------------------------------------------------------------- log & wins
  log(type, task, file, extra = {}) {
    if (!this.settings.eventLog) return;
    this.state.events.push({ ts: Date.now(), day: isoOf(), type, key: task.key, title: task.title, path: file?.path || null, ...aboveOf(task, extra.parent), ...extra });
    if (this.state.events.length > LOG_CAP) this.state.events.splice(0, this.state.events.length - LOG_CAP);
    this.saveSoon();
  }

  // What a win shows: the task's %%fx%% effect, a fixed phrase for the chosen tone, or the task text.
  winText(task) {
    const s = this.settings;
    if (!s.winPhrases) return task.title;
    return task.effect || (s.tonePhrases ? tonePhrase(task.title, s.winTone) : task.title);
  }

  // The text of a win in the list. One that still has only its task's text shows what its area in the graph gained.
  winLabel(w) {
    const s = this.settings;
    if (!s.winPhrases || w.outcome !== w.title || !/^[^\p{L}]*\p{Script=Latin}/u.test(w.title)) return w.outcome; // the phrases are English
    return AREA_BUFFS[categorize(w.title, w.key, this.state.links, this.state.topics).area] || w.outcome;
  }

  // A true, encouraging fact about a win, for when there is no sentence about it: how it adds up.
  winProgress(w) {
    const { links, topics } = this.state;
    const until = this.state.wins.filter((x) => !x.parent && x.ts <= w.ts);
    const week = until.filter((x) => x.ts > w.ts - 7 * 86400000);
    const again = week.filter((x) => x.key === w.key).length;
    if (again > 1) return `${ordinal(again)} time in a week`;
    const { area } = categorize(w.title, w.key, links, topics);
    const alike = area ? week.filter((x) => categorize(x.title, x.key, links, topics).area === area).length : 0;
    if (alike > 1) return `${ordinal(alike)} ${area} win in a week`;
    const day = Math.max(1, until.filter((x) => x.day === w.day).length);
    return day > 1 ? `${ordinal(day)} win of the day` : "First win of the day";
  }

  addWin(file, task) {
    const day = isoOf();
    if (this.state.wins.some((w) => w.day === day && w.key === task.key && w.path === file.path)) return;
    const steps = nested((task.children || []).filter((c) => c.status === "done")).map(({ sub, depth }) => ({ title: sub.title, depth }));
    const before = this.settings.winPhrases && this.state.wins.filter((w) => w.key === task.key && w.buff).pop(); // a repeated task keeps its buff
    const win = { id: winId(), day, key: task.key, title: task.title, outcome: task.effect || !before ? this.winText(task) : before.outcome, path: file.path, ts: Date.now(), ...(task.parentKey && { parent: task.parentKey }), ...(steps.length && { steps }), ...aboveOf(task, task.parentKey), ...(before ? { buff: before.buff, phrased: !task.effect && Boolean(before.phrased), describedAt: Date.now() } : {}) };
    this.state.wins.push(win);
    this.winTurn = 0; // the new win is on top
    this.focusedWin = null;
    this.winsTurnedAt = Date.now();
    if (this.state.wins.length > LOG_CAP) this.state.wins.splice(0, this.state.wins.length - LOG_CAP);
    this.log("completed", task, file, task.parentKey ? { parent: task.parentKey } : {});
    this.stateChanged();
    if (!before && this.settings.winPhrases && this.llm.enabled) void this.describeWins([win]); // added when it arrives
  }

  // The task is open again: takes back `win`.
  dropWin(file, win) {
    if (!win) return;
    (this.state.gone ||= {})[winKey(win)] = Date.now(); // other devices drop it too
    this.state.wins = this.state.wins.filter((w) => w !== win);
    this.log("reopened", win, file);
    this.saveSoon();
  }

  async clearLog() {
    Object.assign(this.state, { events: [], wins: [], links: {}, topics: {}, names: {}, pairs: {}, origins: {}, renamed: {}, checkedAt: 0, gone: {}, order: null, cleared: Date.now() });
    await this.clearVersions(); // they name tasks too
    await this.save();
    this.refresh();
  }

  exportLog() {
    return this.writeExport(`rollover-plus-log-${isoOf()}.json`, { exportedAt: new Date().toISOString(), events: this.state.events.map(readable), wins: this.state.wins.map(readable) });
  }

  async writeExport(name, data) {
    const dir = normalizePath(this.settings.exportFolder || "RolloverPlus");
    if (!this.app.vault.getAbstractFileByPath(dir)) await this.app.vault.createFolder(dir);
    const path = normalizePath(`${dir}/${name}`);
    const json = JSON.stringify(data, null, 2);
    const existing = this.app.vault.getAbstractFileByPath(path);
    if (existing instanceof TFile) await this.app.vault.modify(existing, json);
    else await this.app.vault.create(path, json);
    new Notice(`Exported ${path}`);
  }
};
