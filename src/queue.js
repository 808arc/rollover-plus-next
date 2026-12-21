// The ```rollover-plus``` Queue/Wins block.
import { Notice, moment, setIcon } from "obsidian";
import { count, isoOf, stamp } from "./defaults";
import { nested, splitLines, setField, rank, parseTasks, formatLine, completedLines, rebuildBody, locate, splitSubtasks } from "./markdown";
import { parseTokens } from "./dates";
import { categorize } from "./categories";
import { finishWithTasks } from "./tasks-plugin";
import { attachDrag } from "./drag";
import { GRAINS, sandTimer, still } from "./sand-timer";

const EMPTY = "The Inbox is clear for today."; // a command found nothing to act on
const MIN_WINS = 4; // a short or empty queue still leaves room for some wins
// The orders each sort button goes through, its setting first. The usual order has no mark.
const SORTS = { queueSort: ["priority", "newest", "oldest", "custom"], winSort: ["newest", "oldest", "priority"] };
const ICONS = { newest: "arrow-down", oldest: "arrow-up", custom: "grip-vertical" };
export const TITLES = { Queue: "Inbox" }; // what the block calls it
const ORDERS = { priority: "by priority", newest: "newest first", oldest: "oldest first", custom: "your order" };
const ORDER_CAP = 500;
const IN_BLOCK = 50; // a block holds this many, scrolled; the window has all
const SAID = 2500; // ms the new order is shown for
const CREATED = /(?:\[created::\s*|➕\uFE0F?\s*)(\d{4}-\d{2}-\d{2})/; // written by the Tasks plugin
// A task's text is always editable (UX-15); it is being edited while it has the focus.
export const EDITING = ".rp-text.is-editing";
const NO_GRAB = `input, button, ${EDITING}`; // the note around a block is editable too
const CANCELS = new WeakMap(); // text → what Escape does in it
export const cancelEdit = (text) => CANCELS.get(text)?.();
export const BUSY = `${EDITING}, .is-dragging, .rp-swipe-on`; // not redrawn until that ends
// Swipe on a touch screen (UX-05), in px and ms.
const DECIDE = 12, SIDEWAYS = 1.5, COMMIT = 48, SWIPE_MS = 600, SWIPE_MAX = 96, SCREEN_EDGE = 28;
const TABBABLE = "button:not([tabindex='-1']), input, [tabindex='0']";

// Enter and Space press a control, as they press a button. The browser's own click is cancelled, so it runs once.
// `kind` names the control, so the focus can find it again after a redraw whatever state its classes show.
export function pressable(el, kind) {
  el.dataset.control = kind;
  el.addEventListener("keydown", (e) => {
    if (e.target !== el || e.isComposing || e.ctrlKey || e.metaKey || e.altKey || (e.key !== "Enter" && e.key !== " ")) return;
    e.preventDefault();
    e.stopPropagation(); // not to the note around the block
    el.click();
  });
  return el;
}

// A row or title that Tab can reach keeps no focus from a click or a tap, as before it could be reached: the focus goes
// back to what had it (the note), or nowhere if that was in the block. Mousedown is not cancelled, so text can still be
// selected, and a title being edited still blurs and saves. A title that a click starts editing keeps its focus.
export function noClickFocus(el) {
  let before = null;
  const back = () => {
    const doc = el.ownerDocument;
    if (!before || doc.activeElement !== el) return;
    const outside = before.isConnected && before !== doc.body && !el.closest(".rp-dash")?.contains(before);
    if (outside) before.focus({ preventScroll: true });
    else el.blur();
    before = null;
  };
  el.addEventListener("pointerdown", () => {
    before = el.ownerDocument.activeElement;
    el.ownerDocument.addEventListener("pointerup", back, { once: true }); // a mouse focuses on mousedown
  });
  el.addEventListener("click", (e) => { if (e.detail) back(); }); // a tap focuses after pointerup; a key press has detail 0
  return el;
}

// Which control of a block had the keyboard focus: its panel, the place of its row and its kind.
// Only focus the browser shows (:focus-visible) is kept: after a click or a tap nothing new lights up.
export function focusIn(el) {
  const now = el.ownerDocument.activeElement;
  if (!now || now === el || !el.contains(now) || now.matches(EDITING) || !now.matches(":focus-visible")) return null;
  const box = now.closest(".rp-item, .rp-head");
  if (!box) return null;
  const rows = box.matches(".rp-item") ? [...box.parentElement.children] : [];
  return {
    panel: [...el.querySelectorAll(".rp-panel")].indexOf(now.closest(".rp-panel")),
    at: rows.indexOf(box), control: [...box.querySelectorAll(TABBABLE)].indexOf(now), kind: now.dataset.control,
  };
}

// After a redraw: the same control in the row now at that place (the next task, when it was ticked or put off),
// else the first control of that row or panel.
export function giveFocusBack(el, was) {
  if (!was) return;
  const panel = el.querySelectorAll(".rp-panel")[was.panel];
  if (!panel) return;
  const rows = [...panel.querySelectorAll(".rp-list > .rp-item")];
  const box = was.at < 0 ? panel.querySelector(".rp-head") : rows[Math.min(was.at, rows.length - 1)];
  const controls = box ? [...box.querySelectorAll(TABBABLE)] : [];
  const same = controls[was.control]?.dataset.control === was.kind ? controls[was.control] : controls.find((c) => c.dataset.control === was.kind);
  (same || controls[0] || panel.querySelector(TABBABLE))?.focus();
}

// The order of a Wins list after `turn` turns (UX-17); its first `rows` are the slots shown. Turn t puts the next win
// into slot (t - 1) % rows. Wins come in their order, round and round, so the one coming in is never shown already.
// The others follow, the next to come first.
export function winSlots(wins, turn, rows) {
  const n = wins.length;
  if (!turn || n <= rows) return wins;
  const last = rows - 1 + turn; // how many came in before the one put in last, counting the first rows
  const slots = Array.from({ length: rows }, (_, s) => wins[(last - ((last - s) % rows)) % n]);
  return [...slots, ...Array.from({ length: n - rows }, (_, i) => wins[(last + 1 + i) % n])];
}

export const withQueue = (Base) => class extends Base {
  refresh() {
    for (const r of [...this.renderers]) {
      if (!r.el.isConnected) this.renderers.delete(r);
      else if (!r.el.querySelector(BUSY)) void r.fn(); // a title being edited is redrawn when the edit ends
    }
    this.refreshGraph();
  }

  async renderQueue(el, limit, create = false) {
    const s = this.settings;
    if (!s.dashboard) return el.empty();
    const file = await this.queueFile(create); // a refresh must not create it: the path may still be being typed
    const queue = await this.queueTasks(file);
    if (el.querySelector(BUSY)) return;
    const places = this.places.get(el) || {}; // how far each view of a list was scrolled
    this.places.set(el, places);
    for (const list of el.querySelectorAll(".rp-list")) places[list.dataset.view] = list.scrollTop;
    const focus = focusIn(el);
    el.empty(); // after the await, so overlapping renders cannot stack
    this.drawQueue(el, file, queue, limit, places);
    giveFocusBack(el, focus);
  }

  drawQueue(el, file, queue, limit, places) {
    const s = this.settings;
    if (!file && !this.taskFilePath()) return void el.createDiv({ cls: "rp-empty", text: "No daily note for today." });
    const wins = this.latestWins();

    const grid = el.createDiv({ cls: s.winsPanel ? "rp-dash rp-block" : "rp-dash rp-block rp-single" });
    const hidden = queue.length - limit;
    const focus = this.focusedTask(queue);
    const qList = this.panel(grid, "Queue", {
      hidden: focus ? queue.length - 1 : hidden, sort: queue.length > 1 && "queueSort", onReroll: s.queueRotation && hidden > 0 && (() => this.laterAll(file, queue, limit)),
    });
    if (!queue.length) qList.createDiv({ cls: "rp-empty", text: "Clear for today." });
    const look = (key) => { this.focused = key; this.refresh(); };
    const view = { sorts: s, sortedAt: this.sortedAt };
    this.shownTasks(queue).forEach((task, i) => {
      const item = this.taskRow(qList, file, task, task === focus, () => look(focus ? null : task.key), !focus && view);
      item.toggleClass("is-more", i >= limit);
    });

    const rows = Math.min(limit, IN_BLOCK, Math.max(queue.length, MIN_WINS)); // as long as the queue beside it
    this.keepHeight(qList, rows, places, `queue ${focus?.key || ""}`, focus);
    if (!s.winsPanel) return;
    const turns = wins.length > rows; // they do not all fit
    const win = wins.find((w) => w.key === this.focusedWin);
    const wList = this.panel(grid, "Wins", {
      hidden: wins.length - (win ? 1 : rows), sort: wins.length > 1 && "winSort", timer: s.winSeconds > 0 && turns,
    });
    if (!wins.length) wList.createDiv({ cls: "rp-empty", text: "Nothing yet." });
    const lookAt = (key) => { this.focusedWin = key; this.refresh(); };
    const draw = () => {
      if (win) return this.winRow(wList, win, true, () => lookAt(null));
      for (const [i, w] of winSlots(wins, turns ? this.winTurn : 0, rows).slice(0, IN_BLOCK).entries()) {
        this.winRow(wList, w, false, () => lookAt(w.key)).toggleClass("is-more", i >= rows);
      }
    };
    draw();
    this.keepHeight(wList, rows, places, `wins ${win?.key || ""}`, win);
    const glass = wList.parentElement.querySelector(".rp-sand");
    this.winLists.set(wList, { draw, rows, turns, timer: glass && sandTimer(glass) });
    this.drawTimers();
  }

  // The task the block shows alone, with its subtasks, or undefined.
  focusedTask(queue) { return queue.find((t) => t.key === this.focused && t.children.length); }

  // The rows a block shows, top first.
  shownTasks(queue) {
    const focus = this.focusedTask(queue);
    return focus ? [focus] : queue.slice(0, IN_BLOCK);
  }

  // Commands for the keyboard (A11Y-02). No default hotkeys: users assign them.
  registerInboxCommands() {
    this.addCommand({ id: "complete-top-inbox-task", name: "Complete top Inbox task", callback: () => this.onTopTask((file, task) => this.complete(file, task)) });
    this.addCommand({
      id: "later-top-inbox-task", name: "Later top Inbox task",
      checkCallback: (checking) => {
        if (!this.settings.queueRotation) return false; // as the Later button
        if (!checking) void this.onTopTask((file, task) => this.later(file, task));
        return true;
      },
    });
    this.addCommand({ id: "open-inbox-task-file", name: "Open Inbox task file", callback: () => this.openInboxFile() });
  }

  // Runs `fn` on the first row the Inbox shows, as its own button would; an empty Inbox says so.
  async onTopTask(fn) {
    const file = await this.queueFile(false); // showing must not create the task file
    const [task] = this.shownTasks(await this.queueTasks(file));
    if (!task) return void new Notice(EMPTY);
    await fn(file, task);
  }

  async openInboxFile() {
    const file = await this.queueFile();
    if (!file) return void new Notice("No daily note for today.");
    await this.app.workspace.getLeaf(false).openFile(file);
    if (!(await this.queueTasks(file)).length) new Notice(EMPTY);
  }

  // Both lists are `rows` high, whatever they hold. The rest can be scrolled to.
  keepHeight(list, rows, places, view, focus) {
    list.toggleClass("is-focus", Boolean(focus));
    list.style.setProperty("--rp-rows", String(rows));
    list.dataset.view = view;
    list.scrollTop = places[view] || 0;
    // Only a list that overflows keeps the scroll at its end (UX-20): over a short one a finger scrolls the note.
    const overflows = () => list.toggleClass("is-overflowing", list.scrollHeight > list.clientHeight + 1);
    overflows();
    window.requestAnimationFrame(overflows); // the block may be laid out only after this
  }

  // Open tasks that are not held, in the order of the queue.
  async queueTasks(file, order) {
    const s = this.settings, today = isoOf();
    const content = file ? await this.app.vault.cachedRead(file) : "";
    return parseTasks(content, s.doneStatusMarkers)
      .filter((t) => t.status === "todo" && t.title && !(s.holdScheduled && t.scheduled > today))
      .sort(this.queueOrder((s.queueRotation && this.state.skips[today]) || {}, order));
  }

  // One entry per task: its latest win and how often it was won. Subtasks are behind the count of their task.
  latestWins(order = this.settings.winSort) {
    const stacks = new Map();
    for (const w of this.state.wins) {
      if (w.day !== isoOf() && !this.settings.keepWins) continue;
      if (w.parent && this.state.wins.some((p) => p.key === w.parent && p.path === w.path && p.steps && p.ts >= w.ts)) continue;
      const old = stacks.get(w.key);
      stacks.set(w.key, { ...(old?.ts > w.ts ? old : w), count: (old?.count || 0) + 1 });
    }
    const way = order === "oldest" ? -1 : 1;
    const first = order === "priority" ? (a, b) => rank(b.priority) - rank(a.priority) : () => 0; // UX-18; ties: newest
    return [...stacks.values()].sort((a, b) => first(a, b) || way * (b.ts - a.ts));
  }

  // Tasks put off today come last in every order.
  queueOrder(skips, queueSort = this.settings.queueSort) {
    const put = (t) => skips[t.key] || 0;
    if (queueSort === "custom" && this.state.order) {
      const { keys, day, back } = this.state.order;
      const placed = new Map(keys.map((key, i) => [key, i]));
      // New tasks come below those with a place, but the most urgent come first until they are dragged.
      const at = (t) => placed.get(t.key) ?? (t.priority === "highest" ? -1 : keys.length);
      const later = (t) => (day === isoOf() && put(t) <= back[t.key] ? 0 : put(t)); // dragged after it was put off
      return (a, b) => later(a) - later(b) || at(a) - at(b) || a.line - b.line;
    }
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

  // view = {sorts, sortedAt}: the blocks share one, in the settings; a window has its own.
  async nextSort(setting, view) {
    const orders = SORTS[setting].filter((x) => x !== "custom" || this.state.order);
    await this.useSort(setting, orders[(orders.indexOf(view.sorts[setting]) + 1) % orders.length], view);
  }

  async useSort(setting, order, view) {
    view.sorts[setting] = order;
    view.sortedAt[setting] = Date.now();
    if (view.sorts === this.settings) {
      this.places = new WeakMap(); // from the top
      if (setting === "winSort") { this.winTurn = 0; this.focusedWin = null; }
      else this.focused = null;
      await this.save();
    }
    this.refresh();
  }

  // The user's own order, as `keys` are shown now that `key` was moved. It stays until it is changed.
  async reorder(keys, key, view) {
    const day = isoOf(), skips = this.state.skips[day] || {}, old = this.state.order;
    const was = (view.sorts.queueSort === "custom" && old?.keys) || [];
    const kept = new Set(was);
    // Tasks that are put off stand last only for today: those with a place keep it. So do tasks that are not shown.
    const next = keys.filter((k) => k === key || !skips[k] || !kept.has(k));
    was.forEach((k, i) => { if (!next.includes(k)) next.splice(i ? next.indexOf(was[i - 1]) + 1 : 0, 0, k); });
    const back = { ...(old?.day === day && old.back), ...(skips[key] && { [key]: skips[key] }) };
    this.state.order = { keys: next.slice(0, ORDER_CAP), at: Date.now(), day, back };
    if (view.sorts.queueSort !== "custom") view.sortedAt.queueSort = Date.now();
    view.sorts.queueSort = "custom";
    await this.save();
    this.refresh();
  }

  // Wins that do not fit take turns, one slot at a time (UX-17): the win in that slot fades out and the next one fades in.
  // Only their list is redrawn, so a task being edited or swiped is left alone.
  turnWins(turn = this.winTurn + 1) {
    this.winTurn = turn;
    this.winsTurnedAt = Date.now();
    for (const [list, { draw, rows, turns }] of this.shownWinLists()) {
      if (!turns) continue;
      const slot = (turn - 1) % rows;
      const redraw = () => { list.empty(); draw(); };
      const old = list.children[slot];
      if (!old?.animate) { redraw(); continue; }
      const out = old.animate({ opacity: [1, 0] }, { duration: 350, easing: "ease-in", fill: "forwards" });
      out.onfinish = () => {
        redraw();
        list.children[slot]?.animate({ opacity: [0, 1] }, { duration: 550, easing: "ease-out" });
        out.cancel();
      };
    }
    this.drawTimers(true);
  }

  // The grains fall until the next win comes up.
  drawTimers(turned = false) {
    const every = this.settings.winSeconds * 1000;
    const fallen = Math.min(GRAINS, Math.floor(((Date.now() - this.winsTurnedAt) / every) * GRAINS));
    for (const { timer } of this.shownWinLists().values()) timer?.(fallen, turned);
  }

  async pauseWins() {
    this.settings.winsPaused = !this.settings.winsPaused;
    this.winsTurnedAt = Date.now(); // starts over when it goes on
    await this.save();
    this.refresh();
  }

  shownWinLists() {
    for (const list of this.winLists.keys()) if (!list.isConnected) this.winLists.delete(list);
    return this.winLists;
  }

  // Runs every second. Time stands still while a win is open, the list is scrolled or the window is hidden. The pointer does not
  // count: a phone has none, and it may just have been left there.
  autoTurnWins() {
    const now = Date.now(), passed = now - (this.winsTickedAt || now);
    this.winsTickedAt = now;
    const lists = [...this.shownWinLists().keys()];
    const every = this.settings.winSeconds * 1000;
    if (!every || !lists.length || this.settings.winsPaused) return;
    const held = (list) => list.matches(".is-focus") || list.scrollTop > 0 || list.contains(list.ownerDocument.activeElement); // or read by keyboard
    if (document.hidden || lists.some(held)) {
      this.winsTurnedAt = Math.min(now, this.winsTurnedAt + passed);
    } else if (now - this.winsTurnedAt >= every) this.turnWins();
    else this.drawTimers();
  }

  // One line, like a task. A click on it (onFold) shows or hides what it was about and its subtasks.
  // The row is the button; its count does the same, so Tab stops once.
  winRow(list, w, open, onFold) {
    const text = this.winLabel(w);
    const date = w.day !== isoOf() && moment(w.day).format("D MMM"), time = stamp(w).slice(11);
    const item = list.createDiv({ cls: "rp-item" });
    const row = noClickFocus(pressable(item.createDiv({
      cls: "rp-win", attr: { title: w.title, role: "button", tabindex: "0", "aria-expanded": String(Boolean(open)) },
    }), "win"));
    setIcon(row.createSpan({ cls: "rp-check" }), "check");
    row.createSpan({ cls: "rp-text", text });
    if (w.count > 1) row.createSpan({ cls: "rp-note", text: `×${w.count}` });
    if (w.steps) this.foldButton(row, w.steps.length, open, onFold, { tabindex: "-1", "aria-hidden": "true" });
    if (date || time) row.createSpan({ cls: "rp-note rp-when", text: date || time });
    row.onclick = onFold;
    if (!open) return item;
    const about = item.createDiv({ cls: "rp-details" });
    // What it was good for comes first. Its time stands under its date.
    const gain = w.buff || this.winProgress(w), first = about.createDiv({ cls: "rp-gain" });
    first.createSpan({ text: gain });
    if (date && time) first.createSpan({ cls: "rp-note rp-when", text: time });
    const { path, area } = categorize(w.title, w.key, this.state.links, this.state.topics);
    const what = [text !== w.title && w.title, !gain.includes(` ${area} `) && area].filter(Boolean).join(" · ");
    if (what) about.createDiv({ cls: "rp-what", text: what, attr: { title: path.join(" › ") } });
    for (const { title, depth } of w.steps || []) {
      const step = item.createDiv({ cls: "rp-sub" });
      step.style.setProperty("--rp-depth", String(depth));
      setIcon(step.createSpan({ cls: "rp-check" }), "check");
      step.createSpan({ text: title });
    }
    return item;
  }

  panel(grid, label, { hidden = 0, sort, timer, onReroll, view = { sorts: this.settings, sortedAt: this.sortedAt } } = {}) {
    const panel = grid.createDiv({ cls: "rp-panel" });
    const order = sort && view.sorts[sort];
    const head = panel.createDiv({ cls: "rp-head", text: TITLES[label] || label });
    const ago = Date.now() - (view.sortedAt[sort] || 0);
    if (ago < SAID) { // says the new order, then fades; a redraw meanwhile goes on where it was
      const said = head.createSpan({ cls: "rp-said", text: ` · ${ORDERS[order] || ORDERS.priority}` });
      said.style.animationDelay = `${-ago}ms`;
    }
    if (sort) {
      const b = pressable(head.createEl("button", { cls: "clickable-icon rp-sort", attr: { "aria-label": `Sorted ${ORDERS[order] || ORDERS.priority}. Click to change` } }), "sort");
      if (ICONS[order]) setIcon(b, ICONS[order]);
      else b.setText("!"); // by priority, as it is typed
      b.onclick = () => this.nextSort(sort, view);
      if (order !== this.settings[sort]) { // only in a window
        const pin = pressable(head.createEl("button", { cls: "clickable-icon rp-pin", attr: { "aria-label": "Use this order in the dashboard too" } }), "pin");
        setIcon(pin, "pin");
        pin.onclick = () => this.useSort(sort, order, { sorts: this.settings, sortedAt: this.sortedAt });
      }
    }
    if (timer) {
      const { winsPaused, winSeconds } = this.settings;
      const b = pressable(head.createEl("button", {
        cls: "clickable-icon rp-timer",
        attr: { "aria-label": winsPaused ? "Show other wins again" : `The next win comes up every ${count(winSeconds, "second")}. Click to pause` },
      }), "timer");
      if (winsPaused) setIcon(b, "play");
      else b.addClass("rp-sand");
      b.onclick = () => this.pauseWins();
    }
    const reroll = () => {
      const b = pressable(head.createEl("button", { cls: "clickable-icon rp-reroll", attr: { "aria-label": "Put off all shown until tomorrow" } }), "reroll");
      setIcon(b, "rotate-cw"); // the same icon as Later for one task; the label tells them apart (UX-21)
      b.onclick = onReroll;
    };
    // Later for all stands over each task's Later (UX-16): as many buttons right of it as right of Later, which is
    // Drop, or nothing when Drop is off. Then the count goes before it.
    const countFirst = onReroll && !this.settings.dropTasks;
    if (onReroll && !countFirst) reroll();
    if (hidden > 0) { // the only count in a head: it brings up the ones not shown
      const more = `Show ${count(hidden, label === "Wins" ? "more win" : "more task")} in the full list`;
      pressable(head.createEl("button", { cls: "clickable-icon rp-more", text: `+${hidden}`, attr: { "aria-label": more } }), "more").onclick = () => this.openFullList(label);
    }
    if (countFirst) reroll();
    return panel.createDiv({ cls: "rp-list" });
  }

  // `open` = its subtasks are shown, onFold = its count was clicked.
  // view = where it can be dragged to another place.
  taskRow(list, file, task, open, onFold, view) {
    const s = this.settings;
    const item = list.createDiv({ cls: "rp-item" });
    item.dataset.key = task.key;
    if (view) {
      attachDrag(item, NO_GRAB,
        () => void this.reorder([...list.children].map((x) => x.dataset.key), task.key, view), () => this.refresh());
    }
    if (s.queueRotation && s.swipeGestures) this.attachSwipe(item, () => this.later(file, task), () => this.complete(file, task));
    const row = item.createDiv({ cls: "rp-row" });
    const box = pressable(row.createEl("input", { type: "checkbox", cls: "task-list-item-checkbox", attr: { "aria-label": task.title } }), "tick");
    box.onchange = () => this.complete(file, task);
    const text = row.createSpan({ cls: rank(task.priority) >= 4 ? "rp-text rp-high" : "rp-text", text: task.title, attr: { title: task.title } });
    item.toggleClass("is-folded", !open);
    if (task.children.length) { // one line per task: the subtasks are behind their count
      const done = task.children.filter((c) => c.status !== "todo").length;
      this.foldButton(row, `${done}/${task.children.length}`, open, onFold);
    }
    if (s.inlineEditing) this.attachEdit(text, file, task);
    const actions = row.createDiv({ cls: "rp-actions" });
    const buttons = [
      s.queueRotation && ["rotate-cw", "Later", () => this.later(file, task), "Put off until tomorrow"],
      s.dropTasks && ["x", "Drop", () => this.drop(file, task)],
    ].filter(Boolean);
    for (const [icon, label, fn, tip] of buttons) {
      const b = pressable(actions.createEl("button", { cls: icon === "x" ? "clickable-icon rp-drop" : "clickable-icon", attr: { "aria-label": label, ...(tip && { title: tip }) } }), label.toLowerCase());
      setIcon(b, icon);
      b.onclick = (e) => { e.stopPropagation(); fn(); };
    }
    for (const { sub, depth } of nested(task.children)) {
      const subRow = item.createDiv({ cls: sub.status === "done" ? "rp-sub is-done" : "rp-sub" });
      subRow.style.setProperty("--rp-depth", String(depth));
      const cb = pressable(subRow.createEl("input", { type: "checkbox", cls: "task-list-item-checkbox", attr: { "aria-label": sub.title } }), "sub");
      cb.checked = sub.status === "done";
      cb.onchange = () => this.toggleSub(file, task, sub, cb.checked);
      subRow.createSpan({ text: sub.title });
    }
    return item;
  }

  // The count of finished subtasks, such as 1/6, or 6 for a win. A click shows or hides them.
  foldButton(row, text, open, onFold, attr = {}) {
    const b = pressable(row.createEl("button", {
      cls: open ? "rp-fold is-open" : "rp-fold", text: String(text),
      attr: { "aria-label": open ? "Hide subtasks" : "Show subtasks", "aria-expanded": String(Boolean(open)), ...attr },
    }), "fold");
    b.onclick = (e) => { e.stopPropagation(); onFold(); };
  }

  // The task's text is editable where it stands (UX-15): a click or a tap places the caret, Tab reaches it.
  // Enter or leaving the field saves, Escape restores; empty text is never saved. While it has the focus the block
  // is not redrawn. After Enter from a keyboard or a mouse the focus comes back into the task's text; after a tap it
  // does not, so a phone's keyboard goes away.
  attachEdit(text, file, task) {
    text.setAttribute("contenteditable", "true");
    text.setAttribute("role", "textbox");
    text.setAttribute("aria-label", `Edit ${task.title}`);
    text.spellcheck = false;
    let touch = false, stay = false;
    text.addEventListener("pointerdown", (e) => { touch = e.pointerType === "touch"; });
    text.addEventListener("focus", () => text.addClass("is-editing"));
    const finish = (save) => {
      if (!text.matches(EDITING)) return;
      const value = text.textContent.replace(/\s+/g, " ").trim();
      text.removeClass("is-editing");
      if (!save || !value) text.textContent = task.title;
      const changed = save && value && value !== task.title;
      this.refocus = stay ? { key: task.key, at: Date.now() } : null;
      stay = false;
      if (text.ownerDocument.activeElement === text) text.blur();
      if (changed) void this.editTitle(file, task, value);
      else this.refresh();
    };
    text.addEventListener("keydown", (e) => {
      if (e.isComposing || !text.matches(EDITING) || (e.key !== "Enter" && e.key !== "Escape")) return;
      e.preventDefault();
      e.stopPropagation(); // not to the note around the block
      stay = !touch;
      finish(e.key === "Enter");
    });
    text.addEventListener("blur", () => { touch = false; finish(true); });
    CANCELS.set(text, () => finish(false));
    if (this.refocus?.key === task.key && Date.now() - this.refocus.at < SAID) { // the task just saved by Enter
      this.refocus = null;
      text.focus();
    }
  }

  // Typed @dates and ! work here too. A `!` marker sets the priority, up or down (UX-19); without one it stays.
  async editTitle(file, task, raw) {
    const today = isoOf();
    const p = this.parseTyped(raw, today);
    // "X: a, b" makes subtasks, as typing in a note does (BUG-174); they go after the ones the task already has.
    const [title, ...split] = (this.settings.splitSubtasks && !task.indent && splitSubtasks(p.title)) || [p.title];
    const subs = split.filter((x) => !task.children.some((c) => c.title.toLowerCase() === x.toLowerCase()));
    const under = task.children[0] || { indent: `${task.indent}    `, bullet: task.bullet };
    const change = await this.editLine(file, task, [formatLine(task, task.mark, rebuildBody(task.body, title, p))],
      subs.map((x) => `${under.indent}${under.bullet} [ ] ${x}`));
    if (!change) return;
    p.title = title;
    const key = p.title.toLowerCase();
    const skips = this.state.skips[today];
    if (skips?.[task.key]) skips[key] = skips[task.key]; // keeps its place in the queue
    if (this.unfolded.delete(task.key)) this.unfolded.add(key);
    if (this.focused === task.key) this.focused = key;
    if (this.refocus?.key === task.key) this.refocus.key = key;
    const { order } = this.state;
    if (order?.keys.includes(task.key)) this.state.order = { ...order, keys: order.keys.map((k) => (k === task.key ? key : k)), at: Date.now() };
    this.renameLinks(task.key, key);
    this.log("edited", { key, title: p.title }, file, { was: task.key, ...(p.priority && { priority: p.priority }) });
    for (const sub of subs) this.log("created", { key: sub.toLowerCase(), title: sub }, file, { parent: key });
    if (p.scheduled > today) this.notify(`Held until ${p.scheduled}: ${p.title}`, [change]);
    this.refresh();
  }

  parseTyped(raw, today) {
    const s = this.settings;
    return s.typeToSchedule ? parseTokens(raw, today, { implicit: s.implicitDates, languages: s.dateLanguages }) : { title: raw, changed: false };
  }

  // On a touch screen, a swipe left runs Later and a swipe right runs Done, the same as their buttons (and Undo).
  // The side is decided after DECIDE px, only for a clearly sideways move; a vertical one is left to scroll the note.
  // It acts when the finger lifts at least COMMIT px aside within SWIPE_MS of touching; otherwise the row snaps back.
  // A hold (HOLD ms, src/drag.js) drags or edits instead: both give up after 8 px, before a swipe is decided.
  attachSwipe(item, onLeft, onRight) {
    let start = null, side = 0, icon = null;
    const show = (dx) => {
      const now = dx < 0 ? -1 : 1;
      if (now !== side || !icon) {
        side = now;
        icon?.remove();
        icon = item.createDiv({ cls: side < 0 ? "rp-swipe-icon is-later" : "rp-swipe-icon is-done", attr: { "aria-hidden": "true" } });
        setIcon(icon, side < 0 ? "rotate-cw" : "check");
        item.addClass("rp-swipe");
      }
      icon.toggleClass("is-ready", Math.abs(dx) >= COMMIT);
      if (still()) return; // reduced motion: the row does not slide
      item.addClass("rp-swipe-on");
      item.style.setProperty("--rp-swipe-x", `${Math.max(-SWIPE_MAX, Math.min(SWIPE_MAX, dx))}px`);
    };
    const reset = () => {
      icon?.remove();
      icon = null; side = 0;
      item.removeClass("rp-swipe", "rp-swipe-on");
      item.style.removeProperty("--rp-swipe-x");
    };
    item.addEventListener("pointerdown", (e) => {
      if (start && e.pointerId !== start.id) return; // a second finger: the first one's swipe goes on
      start = null;
      reset();
      if (e.pointerType !== "touch" || e.button > 0 || e.target.closest(NO_GRAB)) return;
      if (e.clientX < SCREEN_EDGE || e.clientX > window.innerWidth - SCREEN_EDGE) return; // the system's back gesture
      start = { x: e.clientX, y: e.clientY, id: e.pointerId, at: Date.now(), sideways: false };
    });
    item.addEventListener("pointermove", (e) => {
      if (!start || e.pointerId !== start.id || item.classList.contains("is-dragging")) return;
      const dx = e.clientX - start.x, dy = e.clientY - start.y;
      if (!start.sideways) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) < DECIDE) return;
        if (Math.abs(dx) < SIDEWAYS * Math.abs(dy)) { start = null; reset(); return; } // a scroll: not a swipe for this touch
        start.sideways = true;
      }
      show(dx);
    });
    item.addEventListener("touchmove", (e) => {
      if (!start?.sideways) return;
      e.preventDefault(); // no scroll while swiping
      e.stopPropagation(); // nor Obsidian's sidebar swipe
    }, { passive: false });
    const end = (e, cancelled) => {
      if (!start || e.pointerId !== start.id) return;
      const { x, at, sideways } = start, dx = e.clientX - x;
      start = null;
      reset();
      if (!sideways) return;
      // The click that ends a swipe does nothing more.
      const stop = (c) => { c.stopPropagation(); c.preventDefault(); };
      item.addEventListener("click", stop, true);
      window.setTimeout(() => item.removeEventListener("click", stop, true), 0);
      if (cancelled || Math.abs(dx) < COMMIT || Date.now() - at > SWIPE_MS) return;
      if (dx < 0) onLeft();
      else onRight();
    };
    item.addEventListener("pointerup", (e) => end(e, false));
    item.addEventListener("pointercancel", (e) => end(e, true));
  }

  // Replaces the task's line with `lines`, wherever it is now. Returns an undo change, or null if the line is gone.
  // `subs` go after the task's own indented lines.
  async replaceLine(file, task, lines, subs = []) {
    let change = null;
    await this.app.vault.process(file, (c) => {
      const { lines: all, nl } = splitLines(c);
      const at = locate(all, [task.raw], task.line);
      if (at < 0) return c;
      let end = at + 1;
      while (subs.length && end < all.length && all[end].search(/\S/) > task.indent.length) end++;
      all.splice(end, 0, ...subs);
      all.splice(at, 1, ...lines);
      change = { file, content: c, after: all.join(nl) };
      return change.after;
    });
    return change;
  }

  // The same for an edit the user asked for: says so when the line is gone.
  async editLine(file, task, lines, subs) {
    const change = await this.replaceLine(file, task, lines, subs);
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
    this.focused = null;
    this.places = new WeakMap(); // from the top
    await this.save();
    this.refresh();
  }

  // How often each task was put off today; earlier days are dropped.
  skipsToday() {
    const day = isoOf();
    return (this.state.skips = { [day]: this.state.skips[day] || {} })[day];
  }

  // Behind every task put off today, however often those were (UX-21): one more than its own count could tie with
  // another task's and leave it where it was, above that task by priority, date, place or line.
  async later(file, task) {
    this.log("skipped", task, file);
    const counts = this.skipsToday();
    counts[task.key] = Math.max(0, ...Object.values(counts)) + 1;
    this.focused = null;
    await this.save();
    this.refresh();
  }
};
