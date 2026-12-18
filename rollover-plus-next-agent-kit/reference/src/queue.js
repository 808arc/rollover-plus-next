// The ```rollover-plus``` Queue/Wins block.
import { Notice, setIcon } from "obsidian";
import { isoOf } from "./defaults";
import { splitLines, setField, rank, parseTasks, formatLine, completedLines } from "./markdown";

export const withQueue = (Base) => class extends Base {
  refresh() {
    for (const r of [...this.renderers]) {
      if (r.el.isConnected) void r.fn();
      else this.renderers.delete(r);
    }
  }

  async renderQueue(el, limit) {
    const file = await this.queueFile();
    const today = isoOf();
    const content = file ? await this.app.vault.cachedRead(file) : "";
    el.empty(); // after the await, so overlapping renders cannot stack
    if (!file) return el.createDiv({ cls: "rp-empty", text: "No daily note for today." });
    const skips = this.state.skips[today] || {};
    const queue = parseTasks(content, this.settings.doneStatusMarkers)
      .filter((t) => t.status === "todo" && t.title && !(this.settings.holdScheduled && t.scheduled > today))
      .sort((a, b) => (skips[a.key] || 0) - (skips[b.key] || 0) || rank(b.priority) - rank(a.priority)
        || (a.scheduled || "9").localeCompare(b.scheduled || "9") || a.line - b.line);
    const wins = this.state.wins.filter((w) => w.day === today).sort((a, b) => b.ts - a.ts);

    const grid = el.createDiv({ cls: "rp-dash" });
    const qList = this.panel(grid, "Queue", queue.length - limit, () => this.later(file, queue[0]));
    if (!queue.length) qList.createDiv({ cls: "rp-empty", text: "Clear for today." });
    for (const task of queue.slice(0, limit)) this.taskRow(qList, file, task);

    const wList = this.panel(grid, "Wins", wins.length - limit);
    if (!wins.length) wList.createDiv({ cls: "rp-empty", text: "Nothing yet." });
    for (const w of wins.slice(0, limit)) {
      const row = wList.createDiv({ cls: "rp-item rp-win", attr: { title: w.title } });
      setIcon(row.createSpan({ cls: "rp-check" }), "check");
      row.createSpan({ cls: "rp-text", text: w.outcome });
    }
  }

  panel(grid, label, hidden, onMore) {
    const panel = grid.createDiv({ cls: "rp-panel" });
    const head = panel.createDiv({ cls: "rp-head", text: label });
    if (hidden > 0) {
      const more = head.createEl(onMore ? "button" : "span", { cls: "rp-more", text: `+${hidden}` });
      if (onMore) more.onclick = onMore;
    }
    return panel.createDiv({ cls: "rp-list" });
  }

  taskRow(list, file, task) {
    const item = list.createDiv({ cls: "rp-item" });
    this.attachSwipe(item, () => this.later(file, task));
    const row = item.createDiv({ cls: "rp-row" });
    row.createEl("input", { type: "checkbox", cls: "task-list-item-checkbox" }).onchange = () => this.complete(file, task);
    row.createSpan({ cls: rank(task.priority) >= 4 ? "rp-text rp-high" : "rp-text", text: task.title });
    const actions = row.createDiv({ cls: "rp-actions" });
    for (const [icon, label, fn] of [["rotate-cw", "Later", () => this.later(file, task)], ["x", "Drop", () => this.drop(file, task)]]) {
      const b = actions.createEl("button", { cls: "clickable-icon", attr: { "aria-label": label } });
      setIcon(b, icon);
      b.onclick = (e) => { e.stopPropagation(); fn(); };
    }
    for (const sub of task.children) {
      const subRow = item.createDiv({ cls: sub.status === "done" ? "rp-sub is-done" : "rp-sub" });
      const cb = subRow.createEl("input", { type: "checkbox", cls: "task-list-item-checkbox" });
      cb.checked = sub.status === "done";
      cb.onchange = () => this.toggleSub(file, sub, cb.checked);
      subRow.createSpan({ text: sub.title });
    }
  }

  // Horizontal swipe = Later. Ignores 28px screen edges (system gestures) and vertical scrolls.
  attachSwipe(el, onSwipe) {
    let sx = 0, sy = 0, dx = 0, active = false, horizontal = false;
    el.addEventListener("pointerdown", (e) => {
      if (e.target.closest("input, button") || e.clientX < 28 || e.clientX > window.innerWidth - 28) return;
      sx = e.clientX; sy = e.clientY; dx = 0; active = true; horizontal = false;
    });
    el.addEventListener("pointermove", (e) => {
      if (!active) return;
      const x = e.clientX - sx, y = e.clientY - sy;
      if (!horizontal && Math.abs(y) > 12 && Math.abs(y) > Math.abs(x)) { active = false; return; }
      if (!horizontal && Math.abs(x) > 14 && Math.abs(x) > Math.abs(y) * 1.3) horizontal = true;
      if (!horizontal) return;
      dx = Math.max(-100, Math.min(100, x));
      el.style.transform = `translateX(${dx}px)`;
      el.style.opacity = String(1 - Math.abs(dx) / 160);
    });
    const end = () => {
      if (!active) return;
      active = false;
      if (horizontal && Math.abs(dx) > 55) onSwipe();
      else { el.style.transform = ""; el.style.opacity = ""; }
    };
    el.addEventListener("pointerup", end);
    el.addEventListener("pointercancel", end);
  }

  // Replaces line task.line with `lines` if it is still task.raw. Returns an undo change or null.
  async editLine(file, task, lines) {
    let old = null;
    await this.app.vault.process(file, (c) => {
      const { lines: all, nl } = splitLines(c);
      if (all[task.line] !== task.raw) return c;
      old = c;
      all.splice(task.line, 1, ...lines);
      return all.join(nl);
    });
    if (old === null) {
      new Notice("Rollover Plus: that task changed meanwhile. Nothing was edited.");
      this.refresh();
      return null;
    }
    return { file, content: old };
  }

  async complete(file, task) {
    const change = await this.editLine(file, task, completedLines(task, isoOf(), this.settings.recurringTasks));
    if (!change) return;
    this.addWin(file, task);
    this.notify(`✓ ${task.effect || task.title}`, [change]);
  }

  async toggleSub(file, sub, checked) {
    const lines = checked ? completedLines(sub, isoOf(), false) : [formatLine(sub, " ", setField(sub.body, "completion", null))];
    if ((await this.editLine(file, sub, lines)) && checked) this.addWin(file, sub);
  }

  async drop(file, task) {
    const change = await this.editLine(file, task, [formatLine(task, "-", setField(task.body, "cancelled", isoOf()))]);
    if (!change) return;
    this.log("dropped", task, file);
    this.notify(`Dropped "${task.title}"`, [change]);
  }

  async later(file, task) {
    const day = isoOf();
    const skips = (this.state.skips = { [day]: this.state.skips[day] || {} })[day]; // keep today only
    skips[task.key] = (skips[task.key] || 0) + 1;
    this.log("skipped", task, file);
    await this.save();
    this.refresh();
  }
};
