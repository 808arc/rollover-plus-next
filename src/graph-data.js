// Self-study graph data, built from the event log and wins. Pure: no Obsidian, no plugin.

import { categorize, linkOf, topicPath } from "./categories";

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const DAY_EDGE = {
  created: "CREATED_ON", completed: "DONE_ON", dropped: "DROPPED_ON", cancelled: "CANCELLED_ON", rolled: "ROLLED_ON", skipped: "SKIPPED_ON",
};

// One record per task, oldest event first. An edit renames the record, so a task keeps one history.
function taskRecords(events) {
  const tasks = new Map();
  const steps = [];
  for (const ev of events) {
    if (ev.type === "edited" && ev.was && ev.was !== ev.key && tasks.has(ev.was) && !tasks.has(ev.key)) {
      const renamed = tasks.get(ev.was);
      tasks.delete(ev.was);
      renamed.key = ev.key;
      tasks.set(ev.key, renamed);
    }
    if (!tasks.has(ev.key)) {
      tasks.set(ev.key, {
        key: ev.key, title: ev.title, status: "open", firstSeen: ev.day, created: null, completed: null,
        rolled: 0, skipped: 0, path: null, source: ev.from || ev.path || null, heading: null, parent: null,
      });
    }
    const r = tasks.get(ev.key);
    if (ev.title) r.title = ev.title;
    if (ev.path) r.path = ev.path;
    if (ev.heading) r.heading ||= ev.heading;
    if (ev.parent) r.parent = ev.parent;
    if (ev.type === "created") { r.created ||= ev.day; r.status = "open"; }
    else if (ev.type === "rolled" || ev.type === "skipped") r[ev.type]++;
    else if (ev.type === "completed") { r.status = "completed"; r.completed = ev.day; }
    else if (ev.type === "reopened") { r.status = "open"; r.completed = null; }
    else if (ev.type === "dropped" || ev.type === "cancelled") r.status = ev.type;
    steps.push({ ev, record: r });
  }
  return { tasks, steps };
}

// `links` = what the LLM found per task key, `topics` = the subjects it named; tasks without an entry are sorted by their words.
// {exportedAt, nodes, edges, insights}
export function buildGraph({ events = [], wins = [], links = {}, topics = {} } = {}) {
  const byTime = (list) => [...list].sort((a, b) => a.ts - b.ts);
  const nodes = new Map();
  const edges = new Map();
  const addNode = (id, type, label, meta = {}) => { if (!nodes.has(id)) nodes.set(id, { id, type, label, meta }); return id; };
  const addEdge = (source, target, type, extra = {}) => {
    const id = `${source}|${target}|${type}`;
    if (!edges.has(id)) edges.set(id, { source, target, type, ...extra });
    return edges.get(id);
  };
  const noteId = (path) => addNode(`note:${path}`, "Note", path.split("/").pop().replace(/\.md$/i, ""), { path });

  const { tasks, steps } = taskRecords(byTime(events.filter((e) => e?.key && e.day)));
  for (const { ev, record } of steps) {
    const day = addNode(`day:${ev.day}`, "Day", ev.day, { date: ev.day });
    if (!DAY_EDGE[ev.type]) continue;
    const edge = addEdge(`task:${record.key}`, day, DAY_EDGE[ev.type]);
    if (ev.type === "rolled" || ev.type === "skipped") edge.count = (edge.count || 0) + 1;
  }

  for (const r of tasks.values()) {
    const { path: categories, area, spends, own } = categorize(r.title, r.key, links, topics);
    const about = (linkOf(links, r.key)?.subjects || []).map((s) => topicPath(s, topics)).filter(Boolean);
    Object.assign(r, { area, spends });
    const id = addNode(`task:${r.key}`, "Task", r.title, {
      status: r.status, firstSeen: r.firstSeen, created: r.created, completed: r.completed, rolled: r.rolled, skipped: r.skipped,
      path: r.path, source: r.source, heading: r.heading, categories,
    });
    if (own) { // the user's own tree; ids are whole paths, so it cannot mix with the areas or loop
      const ids = categories.map((name, i) => addNode(`tag:${categories.slice(0, i + 1).join("/").toLowerCase()}`, "Category", `#${name}`, { group: i || categories.length === 1 ? "Subject" : "Area" }));
      ids.slice(1).forEach((child, i) => addEdge(child, ids[i], "SUBCATEGORY_OF"));
      addEdge(id, ids.at(-1), "BELONGS_TO");
    } else {
      if (!about.length ? area || !spends : area && !about.some((t) => t.area === area)) addEdge(id, addNode(`cat:${area || "General"}`, "Category", area || "General", { group: "Area" }), "BELONGS_TO");
      if (spends) {
        const expenses = addNode("cat:Expenses", "Category", "Expenses", { group: "Area" });
        addEdge(id, expenses, "BELONGS_TO");
        addEdge(expenses, addNode("cat:Finances", "Category", "Finances", { group: "Area" }), "SUBCATEGORY_OF");
      }
    }
    for (const { area: root, chain } of about) {
      let broader = addNode(`cat:${root}`, "Category", root, { group: "Area" });
      for (const subject of chain) {
        const node = addNode(`topic:${subject}`, "Category", `#${subject}`, { group: "Subject" });
        addEdge(node, broader, "SUBCATEGORY_OF");
        broader = node;
      }
      addEdge(id, broader, "ABOUT");
    }
    if (r.path) addEdge(id, noteId(r.path), "IN_NOTE");
    if (r.source && r.source !== r.path) addEdge(id, noteId(r.source), "CREATED_IN", { heading: r.heading });
  }
  for (const r of tasks.values()) if (tasks.has(r.parent) && r.parent !== r.key) addEdge(`task:${r.key}`, `task:${r.parent}`, "SUBTASK_OF");

  for (const [key, { related }] of Object.entries(links)) {
    if (!tasks.has(key)) continue;
    for (const other of related || []) if (tasks.has(other)) addEdge(...[`task:${key}`, `task:${other}`].sort(), "RELATED_TO");
  }

  const lastWin = new Map();
  byTime(wins).forEach((w, i) => {
    const id = addNode(`win:${w.id || `${w.ts}-${i}`}`, "Win", w.outcome || w.title, { from: w.title, key: w.key, day: w.day, outcome: w.outcome, ...(w.buff ? { buff: w.buff } : {}) });
    if (tasks.has(w.key)) addEdge(`task:${w.key}`, id, "YIELDED");
    if (lastWin.has(w.day)) addEdge(lastWin.get(w.day), id, "PRECEDED", { day: w.day });
    lastWin.set(w.day, id);
  });

  return { exportedAt: new Date().toISOString(), nodes: [...nodes.values()], edges: [...edges.values()], insights: insights([...tasks.values()]) };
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
