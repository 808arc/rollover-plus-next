// Notices with undo, event log, wins and export.
import { Notice, TFile, normalizePath } from "obsidian";
import { isoOf, LOG_CAP } from "./defaults";
import { parseTasks, flatTasks } from "./markdown";
import { tonePhrase } from "./llm";
import { winKey } from "./sync";

export const winId = () => `w-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

export const withHistory = (Base) => class extends Base {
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

  async undo(changes) {
    for (const { file, content } of [...changes].reverse()) await this.app.vault.modify(file, content);
    // Drop today's wins whose task is no longer done after the restore.
    const day = isoOf();
    for (const { file, content } of changes) {
      const done = new Set(flatTasks(parseTasks(content, this.settings.doneStatusMarkers)).filter((t) => t.status === "done").map((t) => t.key));
      this.state.wins = this.state.wins.filter((w) => {
        if (w.day !== day || w.path !== file.path || done.has(w.key)) return true;
        (this.state.gone ||= {})[winKey(w)] = Date.now(); // other devices drop it too
        this.log("reopened", w, file);
        return false;
      });
    }
    await this.save();
    this.refresh();
    new Notice("Undone.");
  }

  // ------------------------------------------------------------------- log & wins
  log(type, task, file, extra = {}) {
    if (!this.settings.eventLog) return;
    this.state.events.push({ ts: Date.now(), day: isoOf(), type, key: task.key, title: task.title, path: file?.path || null, ...extra });
    if (this.state.events.length > LOG_CAP) this.state.events.splice(0, this.state.events.length - LOG_CAP);
    this.saveSoon();
  }

  // What a win shows: the task's %%fx%% effect, a fixed phrase for the chosen tone, or the task text.
  winText(task) {
    const s = this.settings;
    if (!s.winPhrases) return task.title;
    return task.effect || (s.tonePhrases ? tonePhrase(task.title, s.winTone) : task.title);
  }

  addWin(file, task) {
    const day = isoOf();
    if (this.state.wins.some((w) => w.day === day && w.key === task.key && w.path === file.path)) return;
    const win = { id: winId(), day, key: task.key, title: task.title, outcome: this.winText(task), path: file.path, ts: Date.now() };
    this.state.wins.push(win);
    if (this.state.wins.length > LOG_CAP) this.state.wins.splice(0, this.state.wins.length - LOG_CAP);
    this.log("completed", task, file, task.parentKey ? { parent: task.parentKey } : {});
    this.saveSoon();
    this.refresh();
    if (this.settings.winPhrases && !task.effect && this.llm.enabled) void this.phraseWin(win);
  }

  // The win is already listed; the LLM phrase replaces its text when it arrives.
  async phraseWin(win) {
    const outcome = await this.llm.winOutcome(win.title);
    const now = outcome && this.state.wins.find((w) => winKey(w) === winKey(win)); // a merge may have replaced it
    if (!now) return;
    now.outcome = outcome;
    now.phrased = true;
    this.saveSoon();
    this.refresh();
  }

  async clearLog() {
    Object.assign(this.state, { events: [], wins: [], gone: {}, cleared: Date.now() });
    await this.save();
    this.refresh();
  }

  exportLog() {
    return this.writeExport(`rollover-plus-log-${isoOf()}.json`, { exportedAt: new Date().toISOString(), events: this.state.events, wins: this.state.wins });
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
