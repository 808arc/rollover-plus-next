// All tasks or all wins in a window: what the number at the top of a list opens.
import { Modal } from "obsidian";
import { count } from "./defaults";
import { BUSY, EDITING, TITLES, cancelEdit, focusIn, giveFocusBack } from "./queue";

// The tasks whose title holds what is typed in the Inbox window's search field, in any case (SRCH-01).
const matchingTitles = (tasks, query) => {
  const q = (query || "").trim().toLowerCase();
  return q ? tasks.filter((t) => t.title.toLowerCase().includes(q)) : tasks;
};

// Where the caret is, if the search field has the focus: the redraw puts the field back there.
const searchCaret = (el) => {
  const input = el.querySelector(".rp-search input");
  return input && input.ownerDocument.activeElement === input ? { start: input.selectionStart, end: input.selectionEnd } : null;
};

// The search field at the top of the Inbox window (SRCH-01). It keeps its text, focus and caret through every redraw,
// and it is only in this window: the dashboard block has none. Escape clears it; with nothing typed Escape closes the window.
const searchField = (el, view, caret, redraw) => {
  const label = el.createEl("label", { cls: "rp-search", text: "Search by title" });
  const input = label.createEl("input", { type: "search", attr: { "aria-label": "Search by title", autocomplete: "off", spellcheck: "false" } });
  input.value = view.query || "";
  input.addEventListener("input", () => { view.query = input.value; void redraw(); });
  input.addEventListener("keydown", (e) => {
    if (e.key !== "Escape" || e.isComposing || !input.value) return;
    e.preventDefault();
    e.stopPropagation(); // the window stays open
    view.query = "";
    void redraw();
  });
  if (caret) {
    input.focus();
    input.setSelectionRange(caret.start, caret.end);
  }
};

class ListModal extends Modal {
  constructor(app, plugin, label) { super(app); Object.assign(this, { plugin, label }); }
  onOpen() {
    this.titleEl?.setText(TITLES[this.label] || this.label);
    const { queueSort, winSort } = this.plugin.settings;
    const view = { sorts: { queueSort, winSort }, sortedAt: {}, query: "" }; // sorting here leaves the blocks as they are
    this.entry = { el: this.contentEl, fn: () => this.plugin.renderFullList(this.contentEl, this.label, view) };
    this.plugin.renderers.add(this.entry); // redrawn together with the blocks
    void this.entry.fn();
  }
  // Escape in a task's text restores it and ends the edit, not the window.
  close() {
    const text = this.contentEl.querySelector(EDITING);
    if (!text) return super.close();
    cancelEdit(text);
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
    const caret = searchCaret(el);
    el.empty();
    const fold = (key) => () => {
      if (!this.unfolded.delete(key)) this.unfolded.add(key);
      this.refresh();
    };
    if (label === "Queue") searchField(el, view, caret, () => this.renderFullList(el, label, view));
    const grid = el.createDiv({ cls: "rp-dash rp-single" });
    if (label === "Queue") {
      const shown = matchingTitles(queue, view.query);
      const head = view.query ? `${shown.length} of ${count(queue.length, "task")}` : count(queue.length, "task");
      const list = this.panel(grid, head, { sort: shown.length > 1 && "queueSort", view });
      for (const task of shown) this.taskRow(list, file, task, this.unfolded.has(task.key), fold(task.key), view);
      return giveFocusBack(el, focus);
    }
    const wins = this.latestWins(view.sorts.winSort);
    const list = this.panel(grid, count(wins.length, "win"), { sort: wins.length > 1 && "winSort", view });
    for (const w of wins) this.winRow(list, w, this.unfolded.has(`win:${w.key}`), fold(`win:${w.key}`));
    giveFocusBack(el, focus);
  }
};
