// The ```rollover-plus``` Queue/Wins block.
import { Notice, moment, setIcon } from "obsidian";
import { isoOf, stamp } from "./defaults";
import { splitLines, setField, rank, parseTasks, formatLine, completedLines, rebuildBody, locate } from "./markdown";
import { parseTokens } from "./dates";
import { categorize } from "./categories";
import { finishWithTasks } from "./tasks-plugin";

const MIN_WINS = 4; // a short or empty queue still leaves room for some wins
// The orders the sort button goes through: icon, what the header adds to its label.
const SORTS = { priority: ["arrow-up-down", ""], newest: ["arrow-down", " · newest first"], oldest: ["arrow-up", " · oldest first"] };
const CREATED = /(?:\[created::\s*|➕\uFE0F?\s*)(\d{4}-\d{2}-\d{2})/; // written by the Tasks plugin
export const EDITING = "[contenteditable='true']";

export const withQueue = (Base) => class extends Base {
  refresh() {
    for (const r of [...this.renderers]) {
      if (!r.el.isConnected) this.renderers.delete(r);
      else if (!r.el.querySelector(EDITING)) void r.fn(); // a title being edited is redrawn when the edit ends
    }
    this.refreshGraph();
  }

  async renderQueue(el, limit, create = false) {
    const s = this.settings;
    if (!s.dashboard) return el.empty();
    const file = await this.queueFile(create); // a refresh must not create it: the path may still be being typed
    const queue = await this.queueTasks(file);
    if (el.querySelector(EDITING)) return;
    el.empty(); // after the await, so overlapping renders cannot stack
    if (!file && !this.taskFilePath()) return el.createDiv({ cls: "rp-empty", text: "No daily note for today." });
    const wins = this.latestWins();

    const grid = el.createDiv({ cls: s.winsPanel ? "rp-dash" : "rp-dash rp-single" });
    const hidden = queue.length - limit;
    const qList = this.panel(grid, "Queue", {
      hidden, sortable: queue.length > 1, onReroll: s.queueRotation && hidden > 0 && (() => this.laterAll(file, queue, limit)),
    });
    if (!queue.length) qList.createDiv({ cls: "rp-empty", text: "Clear for today." });
    for (const task of queue.slice(0, limit)) this.taskRow(qList, file, task);

    if (!s.winsPanel) return;
    const rows = Math.min(limit, Math.max(queue.length, MIN_WINS)); // as long as the queue beside it
    const wList = this.panel(grid, "Wins", { hidden: wins.length - rows });
    if (!wins.length) wList.createDiv({ cls: "rp-empty", text: "Nothing yet." });
    const draw = () => {
      const from = wins.length > rows ? (this.winTurn * rows) % wins.length : 0;
      for (const w of [...wins.slice(from), ...wins.slice(0, from)].slice(0, rows)) this.winRow(wList, w);
    };
    draw();
    this.winLists.set(wList, draw);
  }

  // Open tasks that are not held, in the order of the queue.
  async queueTasks(file) {
    const s = this.settings, today = isoOf();
    const content = file ? await this.app.vault.cachedRead(file) : "";
    return parseTasks(content, s.doneStatusMarkers)
      .filter((t) => t.status === "todo" && t.title && !(s.holdScheduled && t.scheduled > today))
      .sort(this.queueOrder((s.queueRotation && this.state.skips[today]) || {}));
  }

  // One entry per task: its latest win and how often it was won.
  latestWins() {
    const stacks = new Map();
    for (const w of this.state.wins) {
      if (w.day !== isoOf() && !this.settings.keepWins) continue;
      const old = stacks.get(w.key);
      stacks.set(w.key, { ...(old?.ts > w.ts ? old : w), count: (old?.count || 0) + 1 });
    }
    return [...stacks.values()].sort((a, b) => b.ts - a.ts);
  }

  // Tasks put off today come last in every order.
  queueOrder(skips) {
    const put = (t) => skips[t.key] || 0;
    const { queueSort } = this.settings;
    if (queueSort !== "newest" && queueSort !== "oldest") {
      return (a, b) => put(a) - put(b) || rank(b.priority) - rank(a.priority)
        || (a.scheduled || "9").localeCompare(b.scheduled || "9") || a.line - b.line;
    }
    const typed = new Map(); // when each task was last added, under the name it has now
    for (const e of this.state.events) {
      if (e.type === "created") typed.set(e.key, e.ts);
      else if (e.type === "edited" && typed.has(e.was)) typed.set(e.key, typed.get(e.was));
    }
    // A task nobody saw being typed counts as older than the others; new ones are added below, so its line decides.
    const since = (t) => typed.get(t.key) || (CREATED.test(t.raw) ? moment(t.raw.match(CREATED)[1]).valueOf() : 0);
    const way = queueSort === "newest" ? -1 : 1;
    return (a, b) => put(a) - put(b) || way * (since(a) - since(b) || a.line - b.line);
  }

  async nextSort() {
    const orders = Object.keys(SORTS);
    this.settings.queueSort = orders[(orders.indexOf(this.settings.queueSort) + 1) % orders.length];
    await this.save();
    this.refresh();
  }

  // Wins that do not fit take turns. Only their list is redrawn, so a task being edited or swiped is left alone.
  turnWins(turn = this.winTurn + 1) {
    this.winTurn = turn;
    this.winsTurnedAt = Date.now();
    for (const [list, draw] of this.shownWinLists()) { list.empty(); draw(); }
  }

  shownWinLists() {
    for (const list of this.winLists.keys()) if (!list.isConnected) this.winLists.delete(list);
    return this.winLists;
  }

  // Runs every minute. Waits while a win is open or the window is hidden.
  autoTurnWins() {
    const lists = [...this.shownWinLists().keys()];
    const every = this.settings.rotateWins * 60000;
    if (!every || !lists.length || document.hidden || Date.now() - this.winsTurnedAt < every) return;
    if (!lists.some((list) => list.querySelector(".rp-details"))) this.turnWins();
  }

  // One line, like a task. A click shows what it was about.
  winRow(list, w) {
    const item = list.createDiv({ cls: "rp-item" });
    const row = item.createDiv({ cls: "rp-win", attr: { title: w.title } });
    setIcon(row.createSpan({ cls: "rp-check" }), "check");
    row.createSpan({ cls: "rp-text", text: w.outcome });
    if (w.count > 1) row.createSpan({ cls: "rp-note", text: `×${w.count}` });
    const date = w.day !== isoOf() && moment(w.day).format("D MMM"), time = stamp(w).slice(11);
    if (date || time) row.createSpan({ cls: "rp-note rp-when", text: date || time });
    const { path } = categorize(w.title, w.key, this.state.links, this.state.topics);
    const details = [
      [w.outcome !== w.title && w.title, date && `${date} ${time}`.trim()].filter(Boolean).join(" · "),
      path.join(" › "),
      w.buff,
    ].filter(Boolean);
    let open = null;
    row.onclick = () => {
      if (open) { open.remove(); open = null; return; }
      open = item.createDiv({ cls: "rp-details" });
      for (const text of details) open.createDiv({ text });
    };
  }

  panel(grid, label, { hidden = 0, onReroll, sortable } = {}) {
    const panel = grid.createDiv({ cls: "rp-panel" });
    const [icon, order] = (sortable && SORTS[this.settings.queueSort]) || SORTS.priority;
    const head = panel.createDiv({ cls: "rp-head", text: label + order });
    if (sortable) {
      const b = head.createEl("button", { cls: order ? "clickable-icon rp-sort is-active" : "clickable-icon rp-sort", attr: { "aria-label": "Sort by priority, newest or oldest" } });
      setIcon(b, icon);
      b.onclick = () => this.nextSort();
    }
    if (onReroll) {
      const b = head.createEl("button", { cls: "clickable-icon rp-reroll", attr: { "aria-label": "Later for all shown" } });
      setIcon(b, "rotate-cw");
      b.onclick = onReroll;
    }
    if (hidden > 0) {
      head.createEl("button", { cls: "clickable-icon rp-more", text: `+${hidden}`, attr: { "aria-label": "Show all" } }).onclick = () => this.openFullList(label);
    }
    return panel.createDiv({ cls: "rp-list" });
  }

  taskRow(list, file, task) {
    const s = this.settings;
    const item = list.createDiv({ cls: "rp-item" });
    if (s.queueRotation && s.swipeGestures) this.attachSwipe(item, () => this.later(file, task));
    const row = item.createDiv({ cls: "rp-row" });
    row.createEl("input", { type: "checkbox", cls: "task-list-item-checkbox" }).onchange = () => this.complete(file, task);
    const text = row.createSpan({ cls: rank(task.priority) >= 4 ? "rp-text rp-high" : "rp-text", text: task.title });
    if (s.inlineEditing) this.attachEdit(text, file, task);
    const actions = row.createDiv({ cls: "rp-actions" });
    const buttons = [
      s.queueRotation && ["rotate-cw", "Later", () => this.later(file, task)],
      s.dropTasks && ["x", "Drop", () => this.drop(file, task)],
    ].filter(Boolean);
    for (const [icon, label, fn] of buttons) {
      const b = actions.createEl("button", { cls: icon === "x" ? "clickable-icon rp-drop" : "clickable-icon", attr: { "aria-label": label } });
      setIcon(b, icon);
      b.onclick = (e) => { e.stopPropagation(); fn(); };
    }
    for (const sub of task.children) {
      const subRow = item.createDiv({ cls: sub.status === "done" ? "rp-sub is-done" : "rp-sub" });
      const cb = subRow.createEl("input", { type: "checkbox", cls: "task-list-item-checkbox" });
      cb.checked = sub.status === "done";
      cb.onchange = () => this.toggleSub(file, task, sub, cb.checked);
      subRow.createSpan({ text: sub.title });
    }
  }

  // Click a title to edit it. Enter or leaving the field saves, Escape cancels.
  attachEdit(text, file, task) {
    const editing = () => text.matches(EDITING);
    const finish = (save) => {
      if (!editing()) return;
      const value = text.textContent.replace(/\s+/g, " ").trim();
      text.removeAttribute("contenteditable");
      if (save && value && value !== task.title) void this.editTitle(file, task, value);
      else this.refresh();
    };
    text.addEventListener("click", () => {
      if (editing()) return;
      text.setAttribute("contenteditable", "true");
      text.focus();
    });
    text.addEventListener("keydown", (e) => {
      if (e.isComposing || (e.key !== "Enter" && e.key !== "Escape")) return;
      e.preventDefault();
      finish(e.key === "Enter");
    });
    text.addEventListener("blur", () => finish(true));
  }

  // Typed @dates and ! work here too. An edit can raise the priority, never lower it.
  async editTitle(file, task, raw) {
    const today = isoOf();
    const p = this.parseTyped(raw, today);
    if (rank(p.priority) <= rank(task.priority)) p.priority = null;
    const change = await this.editLine(file, task, [formatLine(task, task.mark, rebuildBody(task.body, p.title, p))]);
    if (!change) return;
    const key = p.title.toLowerCase();
    const skips = this.state.skips[today];
    if (skips?.[task.key]) skips[key] = skips[task.key]; // keeps its place in the queue
    this.renameLinks(task.key, key);
    this.log("edited", { key, title: p.title }, file, { was: task.key });
    if (p.scheduled > today) this.notify(`Held until ${p.scheduled}: ${p.title}`, [change]);
    this.refresh();
  }

  parseTyped(raw, today) {
    const s = this.settings;
    return s.typeToSchedule ? parseTokens(raw, today, { implicit: s.implicitDates, languages: s.dateLanguages }) : { title: raw, changed: false };
  }

  // Horizontal swipe = Later. Ignores 28px screen edges (system gestures) and vertical scrolls.
  attachSwipe(el, onSwipe) {
    let sx = 0, sy = 0, dx = 0, active = false, horizontal = false;
    el.addEventListener("pointerdown", (e) => {
      if (e.target.closest(`input, button, ${EDITING}`) || e.clientX < 28 || e.clientX > window.innerWidth - 28) return;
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

  // Replaces the task's line with `lines`, wherever it is now. Returns an undo change, or null if the line is gone.
  async replaceLine(file, task, lines) {
    let change = null;
    await this.app.vault.process(file, (c) => {
      const { lines: all, nl } = splitLines(c);
      const at = locate(all, [task.raw], task.line);
      if (at < 0) return c;
      all.splice(at, 1, ...lines);
      change = { file, content: c, after: all.join(nl) };
      return change.after;
    });
    return change;
  }

  // The same for an edit the user asked for: says so when the line is gone.
  async editLine(file, task, lines) {
    const change = await this.replaceLine(file, task, lines);
    if (!change) {
      new Notice("Rollover Plus Next: that task changed meanwhile. Nothing was edited.");
      this.refresh();
    }
    return change;
  }

  // A subtask never repeats on its own (recur = false).
  finishedLines(file, task, recur) {
    const s = this.settings;
    const viaTasks = s.tasksHandover && (recur || !task.repeat) && finishWithTasks(this.app, file, task, s.doneStatusMarkers);
    return viaTasks || completedLines(task, isoOf(), recur && s.recurringTasks, s.completionStamp);
  }

  // `earlier` = changes that led to this one; Undo takes them back too.
  async complete(file, task, earlier = []) {
    const change = await this.editLine(file, task, this.finishedLines(file, task, true));
    if (!change) return;
    this.addWin(file, task);
    this.notify(`✓ ${this.winText(task)}`, [...earlier, change]);
  }

  async toggleSub(file, parent, sub, checked) {
    const s = this.settings;
    if (!checked) {
      const change = await this.editLine(file, sub, [formatLine(sub, " ", setField(sub.body, "completion", null))]);
      if (change) this.dropWin(file, this.state.wins.filter((w) => w.key === sub.key && w.path === file.path).pop());
      return this.refresh();
    }
    const change = await this.editLine(file, sub, this.finishedLines(file, sub, false));
    if (!change) return;
    this.addWin(file, sub);
    this.refresh();
    // Last open subtask done → the parent is done too.
    const now = s.completeParent && parseTasks(await this.app.vault.read(file), s.doneStatusMarkers).filter((t) => t.raw === parent.raw).sort((a, b) => Math.abs(a.line - parent.line) - Math.abs(b.line - parent.line))[0];
    if (!now || now.status !== "todo" || now.children.some((c) => c.status === "todo")) return;
    await this.complete(file, now, [change]);
  }

  async drop(file, task) {
    const change = await this.editLine(file, task, [formatLine(task, "-", setField(task.body, "cancelled", isoOf()))]);
    if (!change) return;
    this.log("dropped", task, file);
    this.notify(`Dropped "${task.title}"`, [change]);
  }

  // Later for every task shown, so the hidden ones take their place.
  async laterAll(file, queue, limit) {
    const counts = this.skipsToday();
    const last = Math.max(...queue.map((t) => counts[t.key] || 0)) + 1; // behind all others, however often those were put off
    for (const task of queue.slice(0, limit)) {
      this.log("skipped", task, file);
      counts[task.key] = last;
    }
    await this.save();
    this.refresh();
  }

  // How often each task was put off today; earlier days are dropped.
  skipsToday() {
    const day = isoOf();
    return (this.state.skips = { [day]: this.state.skips[day] || {} })[day];
  }

  async later(file, task) {
    this.log("skipped", task, file);
    const counts = this.skipsToday();
    counts[task.key] = (counts[task.key] || 0) + 1;
    await this.save();
    this.refresh();
  }
};
