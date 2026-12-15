// Notices with undo, event log, wins and export.
import { Notice, TFile, normalizePath } from "obsidian";
import { isoOf, LOG_CAP } from "./defaults";
import { parseTasks, flatTasks } from "./markdown";

export const withHistory = (Base) => class extends Base {
  notify(message, changes = []) {
    if (!changes.length) return new Notice(message, 5000);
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
      this.state.wins = this.state.wins.filter((w) => w.day !== day || w.path !== file.path || done.has(w.key));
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

  addWin(file, task) {
    const day = isoOf();
    if (this.state.wins.some((w) => w.day === day && w.key === task.key && w.path === file.path)) return;
    this.state.wins.push({ day, key: task.key, title: task.title, outcome: task.effect || task.title, path: file.path, ts: Date.now() });
    if (this.state.wins.length > LOG_CAP) this.state.wins.splice(0, this.state.wins.length - LOG_CAP);
    this.log("completed", task, file);
    this.saveSoon();
    this.refresh();
  }

  async exportLog() {
    const dir = normalizePath(this.settings.exportFolder || "RolloverPlus");
    if (!this.app.vault.getAbstractFileByPath(dir)) await this.app.vault.createFolder(dir);
    const path = `${dir}/rollover-plus-log-${isoOf()}.json`;
    const json = JSON.stringify({ exportedAt: new Date().toISOString(), events: this.state.events, wins: this.state.wins }, null, 2);
    const existing = this.app.vault.getAbstractFileByPath(path);
    if (existing instanceof TFile) await this.app.vault.modify(existing, json);
    else await this.app.vault.create(path, json);
    new Notice(`Exported ${path}`);
  }
};
