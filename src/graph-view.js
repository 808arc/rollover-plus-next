// The self-study graph tab: filters, canvas with a small force layout, inspector and insights.
import { ItemView, Menu, Notice } from "obsidian";
import { AREAS, categorize, linkOf, ownTag, resolveTopic, subjectId, topicPath } from "./categories";
import { buildGraph } from "./graph-data";
import { pick } from "./pick";
import { count } from "./regenerate";

export const VIEW_TYPE_GRAPH = "rollover-plus-graph";

const typeName = (type) => (type === "Category" ? "Tag" : type);
// How an edge reads from each end, as on a wiki page: [at its source, at its target].
const LINK_TITLES = {
  SUBCATEGORY_OF: ["Part of", "Includes"], ABOUT: ["About", "Tasks"], BELONGS_TO: ["About", "Tasks"], RELATED_TO: ["Related", "Related"],
  YIELDED: ["Wins", "Task"], SUBTASK_OF: ["Part of", "Subtasks"], IN_NOTE: ["Note", "Tasks"], CREATED_IN: ["Written in", "Tasks"],
  CREATED_ON: ["Added", "Added"], DONE_ON: ["Done", "Done"], DROPPED_ON: ["Dropped", "Dropped"], CANCELLED_ON: ["Cancelled", "Cancelled"],
  ROLLED_ON: ["Moved on", "Moved on"], SKIPPED_ON: ["Put off", "Put off"],
};

export class SelfStudyGraphView extends ItemView {
  constructor(leaf, plugin) {
    super(leaf);
    this.plugin = plugin;
    this.filters = { Task: true, Category: true, Win: true, Day: false, Note: false };
    this.graph = { nodes: [], edges: [], insights: null };
    this.pos = new Map();
    this.selectedId = null;
    this.dragNode = null;
    this.raf = null;
    this.heat = 0; // how much the layout still moves; it cools down to a standstill
    this.view = { x: 0, y: 0, k: 1 }; // pan and zoom
    this.pointers = new Map();
  }

  getViewType() { return VIEW_TYPE_GRAPH; }
  getDisplayText() { return "Self-study graph"; }
  getIcon() { return "git-fork"; }
  async onOpen() { this.buildDOM(); this.refresh(); }
  async onClose() { if (this.raf) cancelAnimationFrame(this.raf); this.raf = null; }

  buildDOM() {
    const root = this.containerEl.children[1];
    root.empty();
    root.addClass("rp-graph");

    const bar = root.createDiv({ cls: "rp-toolbar" });
    for (const type of Object.keys(this.filters)) {
      const chip = bar.createEl("button", { cls: this.filters[type] ? "rp-chip is-active" : "rp-chip" });
      chip.createSpan({ cls: `rp-dot rp-dot-${type.toLowerCase()}` });
      chip.createSpan({ text: typeName(type) });
      chip.addEventListener("click", () => {
        this.filters[type] = !this.filters[type];
        chip.toggleClass("is-active", this.filters[type]);
        this.kick(0.6);
      });
    }
    bar.createEl("button", { text: "Reset layout" }).addEventListener("click", () => { this.pos.clear(); this.shape = null; this.view = { x: 0, y: 0, k: 1 }; this.refresh(); });
    this.regenEl = bar.createEl("button", { text: "Regenerate…", attr: { "aria-label": "Let the LLM sort and link tasks, and describe wins" } });
    this.regenEl.addEventListener("click", () => this.regenMenu());
    bar.createEl("button", { text: "Export JSON", cls: "mod-cta" }).addEventListener("click", () => this.plugin.exportGraph());

    const body = root.createDiv({ cls: "rp-graph-body" });
    this.canvas = body.createEl("canvas", { cls: "rp-canvas" });
    const side = body.createDiv({ cls: "rp-graph-side" });
    this.inspectorEl = side.createDiv({ cls: "rp-side-box" });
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
      this.selectedId = hit.id;
      this.renderInspector(hit);
      this.kick(0);
    });
    this.registerDomEvent(window, "pointermove", (e) => {
      const from = this.pointers.get(e.pointerId);
      if (!from) return;
      const to = toCanvas(e);
      this.pointers.set(e.pointerId, to);
      const { view } = this;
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
      this.zoom(toCanvas(e), Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.002))); // ctrl = a trackpad pinch
      this.kick(0);
    }, { passive: false });
    this.canvas.addEventListener("dblclick", (e) => this.openNote(nodeAt(toCanvas(e))));
  }

  // Zooms around a point of the canvas. Nodes and labels keep their size, so zooming in spreads them out.
  zoom({ x, y }, factor) {
    const { view } = this;
    const k = Math.max(0.3, Math.min(8, view.k * factor));
    view.x = x - ((x - view.x) * k) / view.k;
    view.y = y - ((y - view.y) * k) / view.k;
    view.k = k;
  }

  onScreen(id) {
    const p = this.pos.get(id), { x, y, k } = this.view;
    return p && { x: p.x * k + x, y: p.y * k + y };
  }

  openNote(node) {
    if (node?.meta?.path) return this.plugin.app.workspace.openLinkText(node.meta.path, "", "tab");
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

  visibleNodes() { return (this.graph.nodes || []).filter((n) => this.filters[n.type]); }

  refresh() {
    this.graph = buildGraph(this.plugin.state);
    const w = this.canvas.clientWidth || 640, h = this.canvas.clientHeight || 420;
    for (const n of this.graph.nodes) {
      if (this.pos.has(n.id)) continue;
      const a = Math.random() * Math.PI * 2, r = 55 + Math.random() * 140;
      this.pos.set(n.id, { x: w / 2 + Math.cos(a) * r, y: h / 2 + Math.sin(a) * r, vx: 0, vy: 0 });
    }
    this.renderInsights();
    this.renderInspector(this.graph.nodes.find((n) => n.id === this.selectedId) || null);
    const shape = [...this.graph.nodes.map((n) => n.id), ...this.graph.edges.map((e) => `${e.source}|${e.target}`)].join("\n");
    this.kick(shape === this.shape && w === this.canvasWidth ? 0 : 1); // nothing new: draw only
    this.shape = shape;
    this.canvasWidth = w;
  }

  // A small wiki page: what the node is, and everything linked to it. Links open the page of the other node.
  renderInspector(node) {
    const el = this.inspectorEl;
    el.empty();
    el.createEl("h4", { text: node ? node.label : "Details" });
    if (!node) { el.createDiv({ cls: "rp-muted", text: "Click anything in the graph to see what it is linked to." }); return; }
    const m = node.meta || {};
    const facts = [m.status, m.day, m.rolled + m.skipped > 0 && `put off ${m.rolled + m.skipped} times`, m.buff].filter(Boolean);
    el.createDiv({ cls: "rp-muted", text: [typeName(node.type), ...facts].join(" · ") });
    const byId = new Map(this.graph.nodes.map((n) => [n.id, n]));
    const groups = new Map();
    for (const e of this.graph.edges) {
      const side = e.source === node.id ? 0 : e.target === node.id ? 1 : -1;
      const title = side >= 0 && LINK_TITLES[e.type]?.[side];
      if (!title) continue;
      if (!groups.has(title)) groups.set(title, new Set());
      groups.get(title).add(side ? e.source : e.target);
    }
    for (const [title, ids] of groups) {
      const line = el.createDiv({ cls: "rp-links" });
      line.createSpan({ cls: "rp-muted", text: `${title}: ` });
      [...ids].forEach((id, i) => {
        if (i) line.createSpan({ text: ", " });
        const link = line.createEl("a", { text: byId.get(id).label, href: "#" });
        link.addEventListener("click", (e) => {
          e.preventDefault();
          this.selectedId = id;
          this.renderInspector(byId.get(id));
          this.kick(0);
        });
      });
    }
    const buttons = [...(m.path ? [["Open note", () => this.openNote(node)]] : []), ...this.actions(node)];
    if (!buttons.length) return;
    const row = el.createDiv({ cls: "rp-page-actions" });
    for (const [text, run] of buttons) row.createEl("button", { text }).addEventListener("click", () => void run());
  }

  // What can be changed on the page of a subject, task or win: [button text, action].
  actions(node) {
    const { plugin, app } = this;
    const { links, topics } = plugin.state;
    const key = node.id.slice(node.id.indexOf(":") + 1);
    const redo = (text, options) => (plugin.llm.enabled ? [[text, () => this.regenerate({ ...options, all: true })]] : []);
    const areas = AREAS.map((area) => ({ text: area, area }));
    const others = (skip) => Object.keys(topics).filter((id) => id !== skip && resolveTopic(id, topics) === id && topicPath(id, topics)).sort();

    if (node.id.startsWith("topic:")) {
      const tasks = Object.keys(links).filter((k) => linkOf(links, k)?.subjects?.some((s) => topicPath(s, topics)?.chain.includes(key)));
      return [
        ["Move to…", async () => {
          const under = others(key).filter((id) => !topicPath(id, topics).chain.includes(key)).map((id) => ({ text: `#${id}`, parent: id }));
          const place = await pick(app, [...areas, ...under], `Put #${key} under…`);
          if (place) plugin.moveTopic(key, place);
        }],
        ["Merge into…", async () => {
          const into = await pick(app, others(key).map((id) => ({ text: `#${id}`, id })), `#${key} is the same as…`);
          if (!into) return;
          this.selectedId = `topic:${into.id}`;
          plugin.mergeTopic(key, into.id);
        }],
        ...Object.keys(topics).filter((id) => topics[id].fixed?.alias && resolveTopic(id, topics) === key).map((id) => [`Separate #${id}`, () => plugin.splitTopic(id)]),
        ...redo("Redo its tasks", { tags: true, wins: true, keys: tasks }),
      ];
    }
    if (node.type === "Task") {
      const again = redo("Redo with LLM", { tags: true, wins: true, keys: [key] });
      if (ownTag(node.label)) return again; // tagged in the note itself
      const { area, spends } = categorize(node.label, key, links, topics);
      const mine = (linkOf(links, key)?.subjects || []).map((s) => resolveTopic(s, topics));
      return [
        ["Area…", async () => {
          const to = await pick(app, [...areas, { text: "None", area: null }], "This task is about…");
          if (to) plugin.fixTask(key, node.label, { area: to.area });
        }],
        ["Tags…", async () => {
          const known = others().map((id) => ({ text: `${mine.includes(id) ? "Remove" : "Add"} #${id}`, id })).sort((a, b) => mine.includes(b.id) - mine.includes(a.id));
          const tag = await pick(app, known, "Add or remove a tag, or type a new one", (text) => {
            const id = subjectId(text);
            return id && !Object.hasOwn(topics, id) ? { text: `New tag #${id}`, id, isNew: true } : null;
          });
          if (!tag) return;
          const under = tag.isNew && !area ? (await pick(app, areas, `#${tag.id} belongs to…`))?.area : area;
          if (!tag.isNew || under) plugin.toggleSubject(key, node.label, tag.id, under);
        }],
        [spends ? "Not an expense" : "Mark as expense", () => plugin.fixTask(key, node.label, { spends: !spends })],
        ...again,
      ];
    }
    if (node.type === "Win" && plugin.settings.winPhrases) return redo("New phrase", { wins: true, keys: [node.meta.key] });
    return [];
  }

  renderInsights() {
    const el = this.insightsEl;
    el.empty();
    el.createEl("h4", { text: "Self-study insights" });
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
    if (!this.raf) this.raf = requestAnimationFrame(() => this.tick());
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
    const typeColor = { Task: v("--interactive-accent"), Category: v("--color-orange"), Win: v("--color-green"), Day: v("--color-blue"), Note: v("--color-pink") };
    const deadColor = v("--color-red"), edgeColor = v("--background-modifier-border"), labelColor = v("--text-muted");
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
      const f = (d - (e.type === "SUBCATEGORY_OF" ? 68 : 92)) * 0.015;
      pull(a, b, { x: (dx / d) * f, y: (dy / d) * f }); // towards each other when further apart than the rest length
    }
    for (const n of moving ? vis : []) {
      const p = P(n.id);
      if (this.dragNode?.id === n.id) { p.vx = 0; p.vy = 0; continue; }
      p.vx = (p.vx + (cw / 2 - p.x) * 0.0025) * 0.84;
      p.vy = (p.vy + (ch / 2 - p.y) * 0.0025) * 0.84;
      p.x = Math.max(24, Math.min(cw - 24, p.x + p.vx * this.heat));
      p.y = Math.max(24, Math.min(ch - 24, p.y + p.vy * this.heat));
    }

    ctx.clearRect(0, 0, cw, ch);
    for (const e of edges) {
      const a = this.onScreen(e.source), b = this.onScreen(e.target);
      const related = e.type === "RELATED_TO";
      ctx.strokeStyle = related ? typeColor.Task : edgeColor;
      ctx.lineWidth = related ? 1.5 : 1;
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    }
    for (const n of vis) {
      const p = this.onScreen(n.id);
      const r = n.meta?.group === "Area" ? 11 : n.type === "Category" ? 8.5 : 7;
      const dead = n.meta?.status === "dropped" || n.meta?.status === "cancelled";
      ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
      ctx.fillStyle = dead ? deadColor : typeColor[n.type] || labelColor;
      ctx.fill();
      if (this.selectedId === n.id) { ctx.lineWidth = 2; ctx.strokeStyle = labelColor; ctx.stroke(); }
      const label = String(n.label);
      ctx.fillStyle = labelColor;
      ctx.fillText(label.length > 22 ? `${label.slice(0, 21)}…` : label, p.x + r + 5, p.y + 3);
    }

    if (moving) this.raf = requestAnimationFrame(() => this.tick());
  }
}
