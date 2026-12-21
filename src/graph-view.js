// The Trail tab: filters, canvas with a small force layout, inspector and insights.
import { ItemView, Menu, Notice, moment } from "obsidian";
import { AREAS, categorize, ownTag, resolveTopic, subjectId, subjectsOf, topicPath } from "./categories";
import { count } from "./defaults";
import { findDuplicates } from "./duplicates";
import { buildGraph, tidyGraph } from "./graph-data";
import { short } from "./llm";
import { pick } from "./pick";

export const VIEW_TYPE_GRAPH = "rollover-plus-graph";

const DUPLICATES_SHOWN = 5;
let nextListId = 0; // several Trail tabs can share a document
const typeName = (type) => (type === "Category" ? "Tag" : type);
const kindOf = (n) => (n.type === "Task" && n.meta?.status === "completed" ? "Win" : n.type); // a finished task is drawn as a win
// How an edge reads from each end, as on a wiki page: [at its source, at its target].
const LINK_TITLES = {
  SUBCATEGORY_OF: ["Part of", "Includes"], ABOUT: ["About", "Tasks"], BELONGS_TO: ["About", "Tasks"], RELATED_TO: ["Related", "Related"],
  SAME_TASK: ["Seen with", "Seen with"], DOES: ["Action", "Tasks"], SUBTASK_OF: ["Part of", "Subtasks"], CREATED_AT: ["Added", "Tasks"], WITHIN: ["Part of", "Includes"],
};
const TREE = new Set(["SUBCATEGORY_OF", "WITHIN"]); // what is inside what: drawn stronger
// A few words are enough in the drawing; the page at the side has the whole text.
export function labelOf({ type, label, name, meta = {} }) {
  if (name) return capital(name); // in the language of the graph
  if (type !== "Task") return capital(label);
  const text = bare(meta.short || label), few = short(text, 3, 24);
  return capital(few === text ? few : `${few}…`);
}
// Without #tags, which are nodes of their own, and without articles.
const bare = (text) => text.replace(/(^|\s)#[^\s#]*\p{L}[^\s#]*/gu, "$1").replace(/(^|\s)(?:the|an?)(?=\s+\S)/giu, "$1").replace(/\s+/g, " ").trim() || text;
const capital = (text) => text.replace(/^\p{L}/u, (letter) => letter.toLocaleUpperCase());
const fullName = (node) => node.meta?.full || (node.type === "Task" ? node.label : capital(node.name || node.label));

export class SelfStudyGraphView extends ItemView {
  constructor(leaf, plugin) {
    super(leaf);
    this.plugin = plugin;
    this.filters = { Task: true, Category: true, Action: true, Win: true, Time: plugin.settings.graphTime };
    this.showsTime = plugin.settings.graphTime;
    this.graph = { nodes: [], edges: [], insights: null };
    this.pos = new Map();
    this.selectedId = null;
    this.dragNode = null;
    this.raf = null;
    this.heat = 0; // how much the layout still moves; it cools down to a standstill
    this.view = { x: 0, y: 0, k: 1 }; // pan and zoom; shows everything until the user moves it
    this.moved = false;
    this.pointers = new Map();
  }

  getViewType() { return VIEW_TYPE_GRAPH; }
  getDisplayText() { return "Trail"; }
  getIcon() { return "git-fork"; }
  async onOpen() { this.buildDOM(); this.refresh(); }
  async onClose() { if (this.raf) cancelAnimationFrame(this.raf); this.raf = null; }

  buildDOM() {
    const root = this.containerEl.children[1];
    root.empty();
    root.addClass("rp-graph");

    const bar = root.createDiv({ cls: "rp-toolbar" });
    this.chips = {};
    for (const type of Object.keys(this.filters)) {
      const chip = bar.createEl("button", { cls: this.filters[type] ? "rp-chip is-active" : "rp-chip", attr: { "aria-pressed": String(this.filters[type]) } });
      this.chips[type] = chip;
      chip.createSpan({ cls: `rp-dot rp-dot-${type.toLowerCase()}` });
      chip.createSpan({ text: typeName(type) });
      chip.addEventListener("click", () => {
        this.filters[type] = !this.filters[type];
        chip.toggleClass("is-active", this.filters[type]);
        chip.setAttribute("aria-pressed", String(this.filters[type]));
        this.renderList();
        this.kick(0.6);
      });
    }
    bar.createEl("button", { text: "Reset layout" }).addEventListener("click", () => { this.pos.clear(); this.shape = null; this.moved = false; this.refresh(); });
    this.regenEl = bar.createEl("button", { text: "Regenerate…", attr: { "aria-label": "Let the LLM sort and link tasks, and describe wins" } });
    this.regenEl.addEventListener("click", () => this.regenMenu());
    bar.createEl("button", { text: "History…", attr: { "aria-label": "Go back to an earlier version" } }).addEventListener("click", () => void this.plugin.chooseVersion());
    bar.createEl("button", { text: "Export JSON", cls: "mod-cta" }).addEventListener("click", () => this.plugin.exportGraph());

    const body = root.createDiv({ cls: "rp-graph-body" });
    this.canvas = body.createEl("canvas", { cls: "rp-canvas", attr: { role: "img", "aria-label": "Trail graph. The list after it says the same in words." } });
    this.listEl = body.createEl("ul", { cls: "rp-sr-only", attr: {
      id: `rp-trail-${++nextListId}`, "aria-label": "Trail. Use the up and down arrows to browse. Enter opens details.",
    } });
    this.listEl.addEventListener("focus", () => {
      this.selectNode(this.nodeOptions.get(this.selectedId)?.node || this.nodeOptions.values().next().value?.node);
    });
    this.listEl.addEventListener("keydown", (e) => this.browseNodes(e));
    this.listEl.addEventListener("click", (e) => {
      const item = e.target.closest('[role="option"]');
      if (item) this.selectNode(this.nodeOptions.get(item.dataset.node)?.node);
    });
    const side = body.createDiv({ cls: "rp-graph-side" });
    this.inspectorEl = side.createDiv({ cls: "rp-side-box" });
    this.duplicatesEl = side.createDiv({ cls: "rp-side-box" });
    this.insightsEl = side.createDiv({ cls: "rp-side-box" });

    const toCanvas = (e) => { const r = this.canvas.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
    const nodeAt = ({ x, y }) => [...this.visibleNodes()].reverse().find((n) => { const p = this.onScreen(n.id); return p && Math.hypot(p.x - x, p.y - y) <= 16; });
    // Drag a node, drag the background to pan, pinch or scroll to zoom.
    this.canvas.addEventListener("pointerdown", (e) => {
      this.pointers.set(e.pointerId, toCanvas(e));
      this.dragNode = null;
      const hit = this.pointers.size === 1 && nodeAt(toCanvas(e));
      if (!hit) return;
      this.dragNode = hit;
      this.moved = true; // the view must not move under the finger
      this.selectNode(hit);
    });
    this.registerDomEvent(window, "pointermove", (e) => {
      const from = this.pointers.get(e.pointerId);
      if (!from) return;
      const to = toCanvas(e);
      this.pointers.set(e.pointerId, to);
      const { view } = this;
      this.moved = true;
      if (this.dragNode) {
        const p = this.pos.get(this.dragNode.id);
        if (p) Object.assign(p, { x: (to.x - view.x) / view.k, y: (to.y - view.y) / view.k });
        return this.kick(0.5);
      }
      const other = [...this.pointers].find(([id]) => id !== e.pointerId)?.[1];
      if (other) this.zoom(other, Math.hypot(to.x - other.x, to.y - other.y) / (Math.hypot(from.x - other.x, from.y - other.y) || 1));
      else { view.x += to.x - from.x; view.y += to.y - from.y; }
      this.kick(0);
    });
    for (const type of ["pointerup", "pointercancel"]) this.registerDomEvent(window, type, (e) => { this.pointers.delete(e.pointerId); this.dragNode = null; });
    this.canvas.addEventListener("wheel", (e) => {
      e.preventDefault();
      this.moved = true;
      this.zoom(toCanvas(e), Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.002))); // ctrl = a trackpad pinch
      this.kick(0);
    }, { passive: false });
    this.canvas.addEventListener("dblclick", (e) => this.openNote(nodeAt(toCanvas(e))));
  }

  // Zooms around a point of the canvas. Nodes and labels keep their size, so zooming in spreads them out.
  zoom({ x, y }, factor) {
    const { view } = this;
    const k = Math.max(0.05, Math.min(8, view.k * factor));
    view.x = x - ((x - view.x) * k) / view.k;
    view.y = y - ((y - view.y) * k) / view.k;
    view.k = k;
  }

  onScreen(id) {
    const p = this.pos.get(id), { x, y, k } = this.view;
    return p && { x: p.x * k + x, y: p.y * k + y };
  }

  // Zooms so that all nodes are on the canvas, with room for the labels on their right.
  fit(nodes, width, height) {
    if (!nodes.length) return;
    const xs = nodes.map((n) => this.pos.get(n.id).x), ys = nodes.map((n) => this.pos.get(n.id).y);
    const left = Math.min(...xs), top = Math.min(...ys), w = Math.max(...xs) - left, h = Math.max(...ys) - top;
    const room = Math.min(110, width * 0.3), edge = 20;
    const k = Math.min(1.5, (width - edge - room) / (w || 1), (height - edge * 2) / (h || 1));
    this.view = { k, x: edge + (width - edge - room - w * k) / 2 - left * k, y: (height - h * k) / 2 - top * k };
  }

  // The note of a task, or the daily note of a day.
  notePath({ meta = {} } = {}) {
    return meta.path || (meta.date && this.plugin.dailyNote(moment(meta.date))?.path) || null;
  }

  openNote(node) {
    const path = this.notePath(node);
    if (path) return this.plugin.app.workspace.openLinkText(path, "", "tab");
  }

  regenMenu() {
    if (!this.plugin.llm.enabled) return new Notice("Turn on an LLM in the Rollover Plus Next settings to regenerate.");
    const menu = new Menu();
    for (const [title, icon, options] of [
      ["Fill in what's missing", "sparkles", { tags: true, wins: true }],
      ["Redo tags and links", "tags", { tags: true, all: true }],
      ["Redo win phrases", "trophy", { wins: true, all: true }],
      ["Redo everything", "refresh-cw", { tags: true, wins: true, all: true }],
    ]) {
      const { tags, wins } = this.plugin.regenPlan(options);
      const size = [tags && count(tags, "task"), wins.length && count(wins.length, "win")].filter(Boolean).join(", ");
      menu.addItem((item) => item.setTitle(`${title} (${size || "nothing"})`).setIcon(icon).setDisabled(!size).onClick(() => this.regenerate(options)));
    }
    const { left, bottom } = this.regenEl.getBoundingClientRect();
    menu.showAtPosition({ x: left, y: bottom }, this.regenEl.ownerDocument);
  }

  async regenerate(options) {
    if (this.plugin.regenerating) return new Notice("Already regenerating.");
    this.regenEl.disabled = true;
    try { await this.plugin.regenerate(options, (done, all) => this.regenEl.setText(`Regenerating ${done}/${all}`)); }
    finally { this.regenEl.disabled = false; this.regenEl.setText("Regenerate…"); }
  }

  visibleNodes() { return (this.graph.nodes || []).filter((n) => this.filters[kindOf(n)]); }

  refresh() {
    const { graphTime } = this.plugin.settings;
    if (graphTime !== this.showsTime) { // changed in the settings
      this.showsTime = this.filters.Time = graphTime;
      this.chips.Time.toggleClass("is-active", graphTime);
      this.chips.Time.setAttribute("aria-pressed", String(graphTime));
      this.shape = null;
    }
    this.graph = tidyGraph(buildGraph(this.plugin.state));
    for (const n of this.graph.nodes) n.name = this.plugin.nameOf(n);
    const w = this.canvas.clientWidth || 640, h = this.canvas.clientHeight || 420;
    const spread = 25 * Math.sqrt(this.graph.nodes.length);
    for (const n of this.graph.nodes) {
      if (this.pos.has(n.id)) continue;
      const a = Math.random() * Math.PI * 2, r = 40 + Math.random() * spread;
      this.pos.set(n.id, { x: w / 2 + Math.cos(a) * r, y: h / 2 + Math.sin(a) * r, vx: 0, vy: 0 });
    }
    this.renderInsights();
    this.renderDuplicates();
    this.renderList();
    const shape = [...this.graph.nodes.map((n) => n.id), ...this.graph.edges.map((e) => `${e.source}|${e.target}`)].join("\n");
    this.kick(shape === this.shape && w === this.canvasWidth ? 0 : 1); // nothing new: draw only
    this.shape = shape;
    this.canvasWidth = w;
  }

  // A small wiki page: what the node is, and everything linked to it. Links open the page of the other node.
  renderInspector(node) {
    const el = this.inspectorEl;
    el.empty();
    el.createEl("h4", { text: node ? fullName(node) : "Details", attr: { tabindex: "-1" } });
    if (!node) { el.createDiv({ cls: "rp-muted", text: "Select a point or use the up and down arrows to see its links." }); return; }
    const m = node.meta || {};
    const facts = [m.status, m.since && `added ${m.since}`, m.rolled + m.skipped > 0 && `put off ${m.rolled + m.skipped} times`].filter(Boolean);
    el.createDiv({ cls: "rp-muted", text: [typeName(kindOf(node)), ...facts].join(" · ") });
    if (m.tasks?.length > 1) el.createDiv({ text: `Also: ${m.tasks.slice(1).map((t) => t.title).join(", ")}` });
    for (const w of [...(m.wins || [])].reverse()) el.createDiv({ text: [`✓ ${w.done}`, w.outcome !== node.label && w.outcome, w.buff].filter(Boolean).join(" · ") });
    const byId = new Map(this.graph.nodes.map((n) => [n.id, n]));
    for (const [title, ids] of this.linkMap().get(node.id) || []) {
      const line = el.createDiv({ cls: "rp-links" });
      line.createSpan({ cls: "rp-muted", text: `${title}: ` });
      [...ids].forEach((id, i) => {
        if (i) line.createSpan({ text: ", " });
        const link = line.createEl("a", { text: fullName(byId.get(id)), href: "#" });
        link.addEventListener("click", (e) => {
          e.preventDefault();
          const focused = link.ownerDocument.activeElement === link;
          this.selectNode(byId.get(id));
          if (focused) this.inspectorEl.querySelector("h4").focus();
        });
      });
    }
    const buttons = [...(this.notePath(node) ? [["Open note", () => this.openNote(node)]] : []), ...this.actions(node)];
    if (!buttons.length) return;
    const row = el.createDiv({ cls: "rp-page-actions" });
    for (const [text, run] of buttons) row.createEl("button", { text }).addEventListener("click", () => void run());
  }

  // What each node is linked to, by how the link reads from it: id → (title → ids). One pass over the edges.
  linkMap() {
    const map = new Map();
    const add = (from, title, to) => {
      if (!title) return;
      if (!map.has(from)) map.set(from, new Map());
      const groups = map.get(from);
      if (!groups.has(title)) groups.set(title, new Set());
      groups.get(title).add(to);
    };
    for (const e of this.graph.edges) {
      add(e.source, LINK_TITLES[e.type]?.[0], e.target);
      add(e.target, LINK_TITLES[e.type]?.[1], e.source);
    }
    return map;
  }

  // Keep focus on the list as its options change. The canvas and inspector share its selection.
  selectNode(node) {
    const el = this.listEl;
    this.nodeOptions.get(this.selectedId)?.item.setAttribute("aria-selected", "false");
    this.selectedId = node?.id ?? null;
    const item = this.nodeOptions.get(this.selectedId)?.item;
    if (item) {
      item.setAttribute("aria-selected", "true");
      el.setAttribute("aria-activedescendant", item.id);
      // Reveal a keyboard selection after panning, but leave pointer gestures and zoom alone.
      if (this.moved && el.ownerDocument.activeElement === el && !this.pointers.size) {
        const p = this.onScreen(node.id);
        const w = this.canvas.clientWidth || 640, h = this.canvas.clientHeight || 420;
        if (p && (p.x < 16 || p.x > w - 16 || p.y < 16 || p.y > h - 16)) {
          this.view.x += w / 2 - p.x;
          this.view.y += h / 2 - p.y;
        }
      }
    } else el.removeAttribute("aria-activedescendant");
    this.renderInspector(node);
    this.kick(0);
  }

  browseNodes(e) {
    if (e.isComposing || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || !this.nodeOptions.size) return;
    const current = this.nodeOptions.get(this.selectedId)?.item;
    let item;
    switch (e.key) {
      case "ArrowDown": item = current?.nextElementSibling || current || this.listEl.firstElementChild; break;
      case "ArrowUp": item = current?.previousElementSibling || current || this.listEl.lastElementChild; break;
      case "Home": item = this.listEl.firstElementChild; break;
      case "End": item = this.listEl.lastElementChild; break;
      case "Enter": this.inspectorEl.querySelector("h4").focus(); break;
      default: return;
    }
    e.preventDefault();
    e.stopPropagation();
    if (item && item !== current) this.selectNode(this.nodeOptions.get(item.dataset.node).node);
  }

  // The graph in words for a screen reader: one line per node that is shown, with what it is linked to.
  renderList() {
    const el = this.listEl;
    if (!el) return;
    el.empty();
    this.nodeOptions = new Map();
    const shown = this.visibleNodes(), byId = new Map(shown.map((n) => [n.id, n])), linked = this.linkMap();
    el.tabIndex = shown.length ? 0 : -1;
    el.setAttribute("role", shown.length ? "listbox" : "list");
    if (!shown.length) el.createEl("li", { text: "Nothing to show yet." });
    const order = Object.keys(this.filters);
    for (const n of [...shown].sort((a, b) => order.indexOf(kindOf(a)) - order.indexOf(kindOf(b)) || fullName(a).localeCompare(fullName(b)))) {
      const links = [...(linked.get(n.id) || [])].map(([title, ids]) => [title, [...ids].filter((id) => byId.has(id)).map((id) => fullName(byId.get(id)))])
        .filter(([, names]) => names.length).map(([title, names]) => `${title}: ${names.join(", ")}`);
      const item = el.createEl("li", { text: [`${typeName(kindOf(n))}: ${fullName(n)}`, ...links].join(". "),
        attr: { role: "option", id: `${el.id}-${this.nodeOptions.size}`, "aria-selected": "false", "data-node": n.id } });
      this.nodeOptions.set(n.id, { node: n, item });
    }
    const focused = el.ownerDocument.activeElement === el;
    this.selectNode(byId.get(this.selectedId) || (focused ? this.nodeOptions.values().next().value?.node : null));
    if (focused && !shown.length) this.chips.Task.focus();
  }

  // What can be changed on the page of a tag or task: [button text, action].
  actions(node) {
    const { plugin, app } = this;
    const { links, topics } = plugin.state;
    const key = node.id.slice(node.id.indexOf(":") + 1);
    const redo = (text, options) => (plugin.llm.enabled ? [[text, () => this.regenerate({ ...options, all: true })]] : []);
    const tagName = (id) => capital(plugin.nameOf({ id: `topic:${id}`, type: "Category", label: id }) || id);
    const areas = AREAS.map((area) => ({ text: tagName(area), area }));
    const others = (skip) => Object.keys(topics).filter((id) => id !== skip && resolveTopic(id, topics) === id && topicPath(id, topics)).sort();

    if (node.id.startsWith("topic:")) {
      const tasks = this.graph.nodes.filter((n) => n.type === "Task").flatMap((n) => n.meta.tasks)
        .filter((t) => subjectsOf(t.title, t.key, links, topics).some((s) => topicPath(s, topics)?.chain.includes(key))).map((t) => t.key);
      return [
        ["Move to…", async () => {
          const under = others(key).filter((id) => !topicPath(id, topics).chain.includes(key)).map((id) => ({ text: tagName(id), parent: id }));
          const place = await pick(app, [...areas, ...under], `Put ${tagName(key)} under…`);
          if (place) plugin.moveTopic(key, place);
        }],
        ["Merge into…", async () => {
          const into = await pick(app, others(key).map((id) => ({ text: tagName(id), id })), `${tagName(key)} is the same as…`);
          if (!into) return;
          this.selectedId = `topic:${into.id}`;
          plugin.mergeTopic(key, into.id);
        }],
        ...Object.keys(topics).filter((id) => topics[id].fixed?.alias && resolveTopic(id, topics) === key).map((id) => [`Separate ${tagName(id)}`, () => plugin.splitTopic(id)]),
        ...redo("Redo its tasks", { tags: true, wins: true, keys: tasks }),
      ];
    }
    if (node.type === "Task") {
      const same = node.meta.tasks; // tasks that share this node are changed together
      const again = redo("Redo with LLM", { tags: true, wins: true, keys: same.map((t) => t.key) });
      if (node.meta.wins && plugin.settings.winPhrases) again.push(...redo("New phrase", { wins: true, keys: [...new Set(node.meta.wins.map((w) => w.key))] }));
      again.push(...same.filter((t) => links[t.key]?.fixed?.same).map((t) => [`Separate ${t.title}`, () => plugin.splitTask(t.key)]));
      if (ownTag(node.label)) return again; // tagged in the note itself
      const { area, spends } = categorize(node.label, key, links, topics);
      const mine = subjectsOf(node.label, key, links, topics);
      return [
        ["Area…", async () => {
          const to = await pick(app, [...areas, { text: "None", area: null }], "This task is about…");
          if (to) for (const t of same) plugin.fixTask(t.key, t.title, { area: to.area });
        }],
        ["Tags…", async () => {
          const known = others().map((id) => ({ text: `${mine.includes(id) ? "Remove" : "Add"} ${tagName(id)}`, id })).sort((a, b) => mine.includes(b.id) - mine.includes(a.id));
          const tag = await pick(app, known, "Add or remove a tag, or type a new one", (text) => {
            const id = subjectId(text);
            return id && !Object.hasOwn(topics, id) ? { text: `New tag ${id}`, id, isNew: true } : null;
          });
          if (!tag) return;
          const under = tag.isNew && !area ? (await pick(app, areas, `${tag.id} belongs to…`))?.area : area;
          if (!tag.isNew || under) for (const t of same) plugin.toggleSubject(t.key, t.title, tag.id, under);
        }],
        [spends ? "Not an expense" : "Mark as expense", () => same.forEach((t) => plugin.fixTask(t.key, t.title, { spends: !spends }))],
        ...again,
      ];
    }
    return [];
  }

  // What may be the same thing twice. Nothing is merged until the user says so.
  renderDuplicates() {
    const { plugin, duplicatesEl: el } = this;
    const pairs = findDuplicates(plugin.state);
    const nameOf = ({ id, name }) => { const node = this.graph.nodes.find((n) => n.id === id); return node?.type === "Task" ? name : capital(node?.name || name); };
    el.empty();
    el.createEl("h4", { text: pairs.length ? `Same thing? (${pairs.length})` : "Same thing?" });
    if (!pairs.length) el.createDiv({ cls: "rp-muted", text: "No duplicates found." });
    for (const pair of pairs.slice(0, DUPLICATES_SHOWN)) {
      const row = el.createDiv({ cls: "rp-pair" });
      row.createDiv({ text: `${pair.from.kind === "tag" ? "Tag" : "Task"}: ${nameOf(pair.from)} → ${nameOf(pair.into)}` });
      const buttons = row.createDiv({ cls: "rp-page-actions" });
      buttons.createEl("button", { text: "Merge" }).addEventListener("click", () => plugin.mergePair(pair));
      buttons.createEl("button", { text: "Keep both" }).addEventListener("click", () => plugin.keepBoth(pair.from.id, pair.into.id));
    }
    if (!plugin.llm.enabled) return;
    const check = el.createDiv({ cls: "rp-page-actions" }).createEl("button", { text: "Check now" });
    check.addEventListener("click", async () => {
      check.disabled = true;
      check.setText("Checking…");
      if (!await plugin.checkDuplicates(true)) { new Notice("Could not check for duplicates now."); this.renderDuplicates(); }
    });
  }

  renderInsights() {
    const el = this.insightsEl;
    el.empty();
    el.createEl("h4", { text: "Insights" });
    const i = this.graph.insights;
    const kv = (o) => Object.entries(o).map(([k, v]) => `${k}: ${v}`).join(" · ") || "none";
    const hot = i.hotspots.map((h) => `${h.title} (${h.rolled + h.skipped})`).join("; ") || "none";
    [
      `Expenses: ${kv(i.expensesBySub)}`,
      `Done by category: ${kv(i.doneByCategory)}`,
      `Done by weekday: ${kv(i.weekdayDone)}`,
      `Hotspots: ${hot}`,
      `Tasks ${i.totals.tasks} · done ${i.totals.done} · dropped ${i.totals.dropped} · open ${i.totals.open}`,
    ].forEach((text) => el.createDiv({ cls: "rp-ins", text }));
  }

  // Redraws, and warms the layout up to `heat` first (0 = draw once). The loop stops by itself when it has cooled down.
  kick(heat) {
    this.heat = Math.max(this.heat, heat);
    if (!this.raf) this.raf = window.requestAnimationFrame(() => this.tick());
  }

  tick() {
    this.raf = null;
    if (!this.canvas?.isConnected) return;
    const ctx = this.canvas.getContext("2d");
    const dpr = window.devicePixelRatio || 1;
    const cw = this.canvas.clientWidth || 640, ch = this.canvas.clientHeight || 420;
    if (this.canvas.width !== Math.floor(cw * dpr) || this.canvas.height !== Math.floor(ch * dpr)) {
      this.canvas.width = Math.floor(cw * dpr);
      this.canvas.height = Math.floor(ch * dpr);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Theme colours are read once per frame from Obsidian variables.
    const css = getComputedStyle(document.body);
    const v = (name) => css.getPropertyValue(name).trim();
    const typeColor = { Task: v("--interactive-accent"), Category: v("--color-orange"), Action: v("--color-yellow"), Win: v("--color-green"), Time: v("--color-blue") };
    const deadColor = v("--color-red"), edgeColor = v("--background-modifier-border"), treeColor = v("--text-faint"), labelColor = v("--text-muted");
    ctx.font = `12px ${v("--font-interface") || "sans-serif"}`;

    const vis = this.visibleNodes();
    const ids = new Set(vis.map((n) => n.id));
    const edges = (this.graph.edges || []).filter((e) => ids.has(e.source) && ids.has(e.target));
    const P = (id) => this.pos.get(id);
    const pull = (a, b, f) => { a.vx += f.x; a.vy += f.y; b.vx -= f.x; b.vy -= f.y; };

    // Simple O(n^2) force layout (fine for personal task graphs)
    this.heat *= 0.985; // about five seconds from 1 to a standstill, however many nodes there are
    const moving = this.heat > 0.01;
    if (!moving) this.heat = 0;
    for (let i = 0; moving && i < vis.length; i++) {
      for (let j = i + 1; j < vis.length; j++) {
        const a = P(vis[i].id), b = P(vis[j].id);
        const dx = a.x - b.x || Math.random() - 0.5, dy = a.y - b.y || Math.random() - 0.5; // never exactly on top of each other
        const d2 = dx * dx + dy * dy, d = Math.sqrt(d2), f = 1500 / Math.max(d2, 400); // capped, or close nodes shoot to the edges
        pull(a, b, { x: (dx / d) * f, y: (dy / d) * f });
      }
    }
    for (const e of moving ? edges : []) {
      const a = P(e.source), b = P(e.target);
      const dx = b.x - a.x, dy = b.y - a.y, d = Math.sqrt(dx * dx + dy * dy) || 1;
      const f = (d - (TREE.has(e.type) ? 45 : 92)) * 0.015;
      pull(a, b, { x: (dx / d) * f, y: (dy / d) * f }); // towards each other when further apart than the rest length
    }
    for (const n of moving ? vis : []) {
      const p = P(n.id);
      if (this.dragNode?.id === n.id) { p.vx = 0; p.vy = 0; continue; }
      p.vx = (p.vx + (cw / 2 - p.x) * 0.0025) * 0.84;
      p.vy = (p.vy + (ch / 2 - p.y) * 0.0025) * 0.84;
      p.x += p.vx * this.heat;
      p.y += p.vy * this.heat;
    }

    if (!this.moved) this.fit(vis, cw, ch);

    ctx.clearRect(0, 0, cw, ch);
    const near = new Set([this.selectedId]); // the selected node and what it is linked to
    for (const e of edges) {
      const a = this.onScreen(e.source), b = this.onScreen(e.target);
      const mine = e.source === this.selectedId || e.target === this.selectedId;
      if (mine) near.add(e.source).add(e.target);
      ctx.strokeStyle = mine ? labelColor : e.type === "RELATED_TO" ? typeColor.Task : TREE.has(e.type) ? treeColor : edgeColor;
      ctx.lineWidth = mine ? 2 : e.type === "RELATED_TO" || TREE.has(e.type) ? 1.5 : 1;
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    }
    const size = Math.max(0.55, Math.min(1, Math.sqrt(this.view.k) * 1.1)); // smaller dots when everything has to fit a phone
    const radius = (n) => size * (n.meta?.group === "Area" ? 11 : n.type === "Category" || n.type === "Action" ? 8.5 : n.type === "Time" ? 5 : 7);
    for (const n of vis) {
      const p = this.onScreen(n.id);
      const r = radius(n);
      const dead = n.meta?.status === "dropped" || n.meta?.status === "cancelled";
      ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
      ctx.fillStyle = dead ? deadColor : typeColor[kindOf(n)] || labelColor;
      ctx.fill();
      if (this.selectedId === n.id) { ctx.lineWidth = 2; ctx.strokeStyle = labelColor; ctx.stroke(); }
    }
    // Labels, the most useful first. One that would cover another is left out until there is room.
    const weight = (n) => (n.id === this.selectedId ? -1 : near.has(n.id) ? 0 : n.meta?.group === "Area" ? 1 : n.type === "Category" || n.type === "Action" ? 2 : kindOf(n) === "Task" ? 3 : n.type === "Task" ? 4 : 5);
    const taken = [];
    ctx.fillStyle = labelColor;
    for (const n of [...vis].sort((a, b) => weight(a) - weight(b))) {
      const p = this.onScreen(n.id), text = labelOf(n);
      const box = { x: p.x + radius(n) + 5, y: p.y - 8, w: ctx.measureText(text)?.width || 0, h: 16 };
      if (taken.some((t) => box.x < t.x + t.w && t.x < box.x + box.w && box.y < t.y + t.h && t.y < box.y + box.h)) continue;
      taken.push(box);
      ctx.fillText(text, box.x, p.y + 3);
    }

    if (moving) this.raf = window.requestAnimationFrame(() => this.tick());
  }
}
