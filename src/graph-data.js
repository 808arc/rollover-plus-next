// Trail data, built from the event log and wins. Pure: needs no vault and no plugin.

import { AREAS, categorize, linkOf, subjectsOf, topicPath } from "./categories";
import { stamp } from "./defaults";
import { isIsoDate } from "./dates";

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const JOINTS = ["", "-", "-", " ", ":"]; // 2020-10-10 14:38
const NO_AREA = "No area"; // the one hub for tags whose chain names no area, so no tag floats alone (TRL-01)
// The area a name stands for, in the case of the fixed list, or null: "finances" → Finances, "Pets" → null.
const areaNamed = (name) => [...AREAS, "Expenses"].find((a) => a.toLowerCase() === String(name ?? "").toLowerCase()) || null;
// A task tagged #private adds no link between its tags: SEC-08's rule (#138), copied until it lands. Fails closed:
// a "#" after any character that is not a letter, digit, "_" or "/" starts a tag ("(#private)", ",#private", "\"#private\"").
// Nested: #private/x is private (and #Private, #private.), #health/private is not, as in SEC-08.
const TAG_CHAR = /[\p{L}\p{N}_\-/]/u;
const tagEnd = (tag) => { const chars = Array.from(tag); while (chars.length && !TAG_CHAR.test(chars[chars.length - 1])) chars.pop(); return chars.join(""); };
const isPrivate = (title) => [...String(title ?? "").matchAll(/(?:^|[^\p{L}\p{N}_/])(#[^\s#]+)/gu)]
  .some((m) => { const tag = tagEnd(m[1]).toLowerCase(); return tag === "#private" || tag.startsWith("#private/"); });

// One record per task, oldest event first. An edit renames the record, so a task keeps one history.
function taskRecords(events) {
  const tasks = new Map();
  const names = new Map(); // old key → new key
  for (const ev of events) {
    if (ev.type === "edited" && ev.was && ev.was !== ev.key && tasks.has(ev.was) && !tasks.has(ev.key)) {
      const renamed = tasks.get(ev.was);
      tasks.delete(ev.was);
      renamed.key = ev.key;
      names.set(ev.was, ev.key);
      tasks.set(ev.key, renamed);
    }
    if (!tasks.has(ev.key)) {
      tasks.set(ev.key, {
        key: ev.key, title: ev.title, status: "open", firstSeen: ev.day, created: null, since: null, completed: null,
        rolled: 0, skipped: 0, path: null, source: ev.from || ev.path || null, heading: null, parent: null,
      });
    }
    const r = tasks.get(ev.key);
    if (ev.title) r.title = ev.title;
    if (ev.path) r.path = ev.path;
    if (ev.heading) r.heading ||= ev.heading;
    if (ev.parent) r.parent = ev.parent;
    if (ev.type === "created") { r.created ||= ev.day; r.since ||= stamp(ev); r.status = "open"; }
    else if (ev.type === "rolled" || ev.type === "skipped") r[ev.type]++;
    else if (ev.type === "completed") { r.status = "completed"; r.completed = ev.day; }
    else if (ev.type === "reopened") { r.status = "open"; r.completed = null; }
    else if (ev.type === "dropped" || ev.type === "cancelled") r.status = ev.type;
  }
  return { tasks, names };
}

// `links` = what the LLM found per task key, `topics` = the subjects it named; tasks without an entry are sorted by their words.
// {exportedAt, nodes, edges, insights}. Built again only when what it reads changed (PRF-03): the state is changed in
// place in many places, and merged from other devices on every save, so the revision is its content, not a counter.
// Readers share the result: never change it.
let last = { revision: null, graph: null };
export function buildGraph({ events = [], wins = [], links = {}, topics = {} } = {}) {
  const revision = JSON.stringify([events, wins, links, topics]);
  if (revision !== last.revision) last = { revision, graph: graphOf(events, wins, links, topics) };
  return { ...last.graph, exportedAt: new Date().toISOString() };
}

function graphOf(events, wins, links, topics) {
  const byTime = (list) => [...list].sort((a, b) => a.ts - b.ts);
  const nodes = new Map();
  const edges = new Map();
  const addNode = (id, type, label, meta = {}) => { if (!nodes.has(id)) nodes.set(id, { id, type, label, meta }); return id; };
  const addEdge = (source, target, type, extra = {}) => {
    const id = `${source}|${target}|${type}`;
    if (!edges.has(id)) edges.set(id, { source, target, type, ...extra });
    return edges.get(id);
  };
  // 2020 ← 10 ← 10 ← 14 ← 38: every part of a time is a node inside the one before it.
  const timeId = (time) => {
    let full = "", id = null;
    time.split(/[- :]/).forEach((part, i) => {
      full += JOINTS[i] + part;
      const node = addNode(`time:${full}`, "Time", part, { full, ...(i > 1 && { date: full.slice(0, 10) }) });
      if (id) addEdge(node, id, "WITHIN");
      id = node;
    });
    return id;
  };
  const areaId = (name) => addNode(`cat:${name}`, "Category", name, { group: "Area" });
  const expenses = () => { addEdge(areaId("Expenses"), areaId("Finances"), "SUBCATEGORY_OF"); return "cat:Expenses"; };
  // The top of a chain of tags: the area it names, else the No area hub.
  const topId = (name) => (areaNamed(name) === "Expenses" ? expenses() : areaId(areaNamed(name) || NO_AREA));

  const { tasks, names } = taskRecords(byTime(events.filter((e) => e?.key && e.day)));
  const keyOf = (w) => { let key = w.key; while (!tasks.has(key) && names.has(key)) key = names.get(key); return key; };
  for (const w of byTime(wins)) { // a win from before the log, or from another device, still has a task
    if (!tasks.has(keyOf(w))) tasks.set(w.key, { key: w.key, title: w.title, status: "completed", firstSeen: w.day, created: null, since: null, completed: w.day, rolled: 0, skipped: 0, path: w.path, source: null, heading: null, parent: null });
  }

  // A subtask of a #private task, at any depth, is private too (SEC-08).
  const hidden = (r, seen = new Set()) => isPrivate(r.title) || (!seen.has(r.key) && seen.add(r.key) && tasks.has(r.parent) && hidden(tasks.get(r.parent), seen));
  for (const r of tasks.values()) {
    const { path: categories, area, spends, own } = categorize(r.title, r.key, links, topics);
    const about = subjectsOf(r.title, r.key, links, topics).map((s) => topicPath(s, topics)).filter(Boolean);
    const made = r.source?.match(/\d{4}-\d{2}-\d{2}/)?.[0]; // the daily note it came from
    const since = r.since || (isIsoDate(made) ? made : r.firstSeen);
    Object.assign(r, { area, spends });
    const id = addNode(`task:${r.key}`, "Task", r.title, {
      status: r.status, firstSeen: r.firstSeen, created: r.created, completed: r.completed, rolled: r.rolled, skipped: r.skipped,
      path: r.path, source: r.source, heading: r.heading, categories, since, short: linkOf(links, r.key)?.short || null, same: linkOf(links, r.key)?.same || null,
    });
    const mine = []; // the tags this task is linked to
    const tag = (target, type) => { mine.push(target); addEdge(id, target, type); };
    if (own) { // the user's own tree; ids are whole paths, so it cannot mix with the areas or loop
      const ids = categories.map((name, i) => addNode(`tag:${categories.slice(0, i + 1).join("/").toLowerCase()}`, "Category", name, { group: i || categories.length === 1 ? "Subject" : "Area" }));
      ids.slice(1).forEach((child, i) => addEdge(child, ids[i], "SUBCATEGORY_OF"));
      addEdge(ids[0], topId(categories[0]), "SUBCATEGORY_OF");
      tag(ids.at(-1), "BELONGS_TO");
    } else {
      if (!about.length ? area || !spends : area && !about.some((t) => t.area === area)) tag(areaId(area || "General"), "BELONGS_TO");
      if (spends) tag(expenses(), "BELONGS_TO");
    }
    for (const { area: root, chain } of about) {
      let broader = topId(root);
      for (const subject of chain) {
        const node = addNode(`topic:${subject}`, "Category", subject, { group: "Subject" });
        addEdge(node, broader, "SUBCATEGORY_OF");
        broader = node;
      }
      tag(broader, "ABOUT");
    }
    const action = linkOf(links, r.key)?.action;
    if (action) addEdge(id, addNode(`action:${action}`, "Action", action), "DOES");
    addEdge(id, timeId(since), "CREATED_AT");
    if (!hidden(r)) mine.sort().forEach((a, i) => mine.slice(i + 1).forEach((b) => addEdge(a, b, "SAME_TASK"))); // tags on one task
  }
  if (nodes.has("cat:General")) addEdge("cat:General", areaId(NO_AREA), "SUBCATEGORY_OF");
  for (const r of tasks.values()) if (tasks.has(r.parent) && r.parent !== r.key) addEdge(`task:${r.key}`, `task:${r.parent}`, "SUBTASK_OF");

  for (const [key, { related }] of Object.entries(links)) {
    if (!tasks.has(key)) continue;
    for (const other of related || []) if (tasks.has(other)) addEdge(...[`task:${key}`, `task:${other}`].sort(), "RELATED_TO");
  }

  const lastWin = new Map();
  byTime(wins).forEach((w, i) => {
    const id = addNode(`win:${w.id || `${w.ts}-${i}`}`, "Win", w.outcome || w.title, { from: w.title, key: w.key, day: w.day, done: stamp(w), short: linkOf(links, keyOf(w))?.short || null, outcome: w.outcome, ...(w.buff ? { buff: w.buff } : {}) });
    addEdge(`task:${keyOf(w)}`, id, "YIELDED");
    if (lastWin.has(w.day)) addEdge(lastWin.get(w.day), id, "PRECEDED", { day: w.day });
    lastWin.set(w.day, id);
  });

  return { nodes: [...nodes.values()], edges: [...edges.values()], insights: insights([...tasks.values()]) };
}

// The graph as it is drawn, with nothing shown twice (an export keeps every node):
// a win is part of its task's node, tasks that say the same ("call mom", "позвонить маме") share one node,
// and so do a year, month, day or hour and the only next step it leads to.
export function tidyGraph({ nodes, edges, insights }) {
  const byId = new Map(nodes.map((n) => [n.id, { ...n, meta: { ...n.meta } }]));
  const taskOf = new Map(edges.filter((e) => e.type === "YIELDED").map((e) => [e.target, byId.get(e.source)]));
  for (const [id, { meta }] of taskOf) {
    (meta.wins ||= []).push(byId.get(id).meta);
    byId.delete(id);
  }
  const tags = new Set(nodes.filter((n) => n.type === "Category").map((n) => n.label.toLowerCase()));
  for (const { type, label, meta } of byId.values()) {
    const name = meta.short?.toLowerCase();
    if (type === "Task" && tags.has(name) && label.toLowerCase() !== name) meta.short = null; // "cook dinner", as "dinner" is its tag
  }

  const isAbout = new Set(["ABOUT", "BELONGS_TO", "DOES"]);
  const about = new Map();
  for (const e of edges) if (isAbout.has(e.type)) about.set(e.source, [...(about.get(e.source) || []), e.target]);
  const first = new Map(), sameAs = new Map();
  const mergedInto = (node) => { // by hand, see duplicates.js
    const seen = new Set();
    for (let next; !seen.has(node.id) && (next = byId.get(`task:${node.meta.same}`)); node = next) seen.add(node.id);
    return node;
  };
  const saysOf = new Map();
  for (const node of [...byId.values()].filter((n) => n.type === "Task")) {
    const one = mergedInto(node);
    saysOf.set(node.id, [one.meta.short ? [one.meta.short.toLowerCase(), ...(about.get(one.id) || []).sort()].join("|") : one.id, node.meta.status].join("|"));
  }
  for (const node of [...byId.values()].filter((n) => n.type === "Task")) {
    const { meta } = node;
    meta.tasks = [{ key: node.id.slice("task:".length), title: node.label }];
    const says = saysOf.get(node.id);
    const one = first.get(says);
    if (!one) { first.set(says, node); continue; }
    one.meta.tasks.push(...meta.tasks);
    if (meta.wins) one.meta.wins = [...(one.meta.wins || []), ...meta.wins].sort((a, b) => a.done.localeCompare(b.done));
    sameAs.set(node.id, one.id);
    byId.delete(node.id);
  }

  const steps = new Map(), upOf = new Map(), used = new Set();
  for (const { source, target, type } of edges) {
    if (type === "WITHIN") { steps.set(target, [...(steps.get(target) || []), source]); upOf.set(source, target); }
    if (type === "CREATED_AT") used.add(target);
  }
  for (const node of [...byId.values()].filter((n) => n.type === "Time").sort((a, b) => a.id.length - b.id.length)) {
    const next = steps.get(node.id) || [];
    if (next.length !== 1 || used.has(node.id)) continue;
    const child = byId.get(next[0]);
    child.label = `${node.label}${child.meta.full[node.meta.full.length]}${child.label}`;
    upOf.set(child.id, upOf.get(node.id));
    byId.delete(node.id);
  }
  const drawn = new Map();
  for (const e of edges) {
    const source = sameAs.get(e.source) || e.source, target = e.type === "WITHIN" ? upOf.get(e.source) : sameAs.get(e.target) || e.target;
    if (source !== target && byId.has(source) && byId.has(target)) drawn.set(`${source}|${target}|${e.type}`, { ...e, source, target });
  }
  return { nodes: [...byId.values()], edges: [...drawn.values()], insights };
}

function insights(tasks) {
  const count = (status) => tasks.filter((t) => t.status === status).length;
  const expensesBySub = {};
  const doneByCategory = {};
  const weekdayDone = Object.fromEntries(WEEKDAYS.map((d) => [d, 0]));
  for (const t of tasks) {
    const area = t.area || "General";
    if (t.spends) expensesBySub[area] = (expensesBySub[area] || 0) + 1;
    if (t.status !== "completed") continue;
    doneByCategory[area] = (doneByCategory[area] || 0) + 1;
    weekdayDone[WEEKDAYS[(new Date(`${t.completed}T00:00:00`).getDay() + 6) % 7]]++;
  }
  const delays = (t) => t.rolled + t.skipped;
  const hotspots = tasks.filter((t) => t.status === "open" && delays(t) >= 3)
    .sort((a, b) => delays(b) - delays(a)).slice(0, 10)
    .map(({ title, key, rolled, skipped }) => ({ title, key, rolled, skipped }));
  return {
    expensesBySub, doneByCategory, hotspots, weekdayDone,
    totals: { tasks: tasks.length, done: count("completed"), dropped: count("dropped") + count("cancelled"), open: count("open") },
  };
}
