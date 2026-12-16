// All tasks or all wins in a window: what the number at the top of a list opens.
import { Modal } from "obsidian";
import { count } from "./defaults";
import { BUSY, EDITING, TITLES, focusIn, giveFocusBack } from "./queue";

class ListModal extends Modal {
  constructor(app, plugin, label) { super(app); Object.assign(this, { plugin, label }); }
  onOpen() {
    this.titleEl?.setText(TITLES[this.label] || this.label);
    const { queueSort, winSort } = this.plugin.settings;
    const view = { sorts: { queueSort, winSort }, sortedAt: {} }; // sorting here leaves the blocks as they are
    this.entry = { el: this.contentEl, fn: () => this.plugin.renderFullList(this.contentEl, this.label, view) };
    this.plugin.renderers.add(this.entry); // redrawn together with the blocks
    void this.entry.fn();
  }
  // Escape in a task's text ends the edit, not the window.
  close() {
    const text = this.contentEl.querySelector(EDITING);
    if (!text) return super.close();
    text.removeAttribute("contenteditable");
    void this.entry.fn();
  }
  onClose() {
    this.plugin.renderers.delete(this.entry);
    this.contentEl.empty();
  }
}

export const withFullList = (Base) => class extends Base {
  openFullList(label) { new ListModal(this.app, this, label).open(); }

  async renderFullList(el, label, view) {
    const file = await this.queueFile();
    const queue = label === "Queue" ? await this.queueTasks(file, view.sorts.queueSort) : [];
    if (el.querySelector(BUSY)) return;
    const focus = focusIn(el); // a tick or a sort by keyboard keeps its place in the window
    el.empty();
    const fold = (key) => () => {
      if (!this.unfolded.delete(key)) this.unfolded.add(key);
      this.refresh();
    };
    const grid = el.createDiv({ cls: "rp-dash rp-single" });
    if (label === "Queue") {
      const list = this.panel(grid, count(queue.length, "task"), { sort: queue.length > 1 && "queueSort", view });
      for (const task of queue) this.taskRow(list, file, task, this.unfolded.has(task.key), fold(task.key), view);
      return giveFocusBack(el, focus);
    }
    const wins = this.latestWins(view.sorts.winSort);
    const list = this.panel(grid, count(wins.length, "win"), { sort: wins.length > 1 && "winSort", view });
    for (const w of wins) this.winRow(list, w, this.unfolded.has(`win:${w.key}`), fold(`win:${w.key}`));
    giveFocusBack(el, focus);
  }
};
