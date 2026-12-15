// Self-study graph data, built from the event log and wins. Pure: no Obsidian, no plugin.

// [pattern, category, parent]. Word-start matching; short stems (pr, gas, bus, ...) must be whole words.
const CATEGORY_RULES = [
  [/(?:^|[^\p{L}])(?:rent|mortgage|lease|apartment|landlord|аренд|оренд|квартплат|czynsz)/iu, "Shelter", "Expenses"],
  [/(?:^|[^\p{L}])(?:utilit|electric|water bill|gas bill|internet|wifi|phone bill|электрич|интернет|коммунал|счета|prąd)/iu, "Utilities", "Expenses"],
  [/(?:^|[^\p{L}])(?:grocer|supermarket|breakfast|lunch|dinner|cook|food|milk|jedzenie|zakupy|продукт|еда|market(?=[^\p{L}]|$))/iu, "Food", null],
  [/(?:^|[^\p{L}])(?:metro|subway|transit|uber|taxi|fuel|parking|commute|проезд|метро|бензин|train(?=[^\p{L}]|$)|bus(?=[^\p{L}]|$)|gas(?=[^\p{L}]|$))/iu, "Commute", "Expenses"],
  [/(?:^|[^\p{L}])(?:coffee|kawa|matcha|treat|dessert|cake|concert|movie|game|gift|кофе|десерт|подарок)/iu, "Treats", "Expenses"],
  [/(?:^|[^\p{L}])(?:pay|bill|invoice|bank|rachunek|оплат|налог|tax(?=[^\p{L}]|$)|fee(?=[^\p{L}]|$))/iu, "Expenses", null],
  [/(?:^|[^\p{L}])(?:architecture|strategy|client|invoice|career|invest|portfolio|skill|valuable|review|deploy|oauth|deck|pr(?=[^\p{L}]|$))/iu, "Valuable", null],
  [/(?:^|[^\p{L}])(?:review|slide|architecture|deploy|code|deck|report|client|inbox|api(?=[^\p{L}]|$)|pr(?=[^\p{L}]|$))/iu, "Work", null],
  [/(?:^|[^\p{L}])(?:stretch|hydration|water|dentist|gym|run|walk|workout|siłown|лікар)/iu, "Health", null],
  [/(?:^|[^\p{L}])(?:plant|monstera|clean|downloads|laundry|полить|монстер|уборк)/iu, "Home", null],
  [/(?:^|[^\p{L}])(?:call|family|friend|hiking|passport|маме|позвон|mom(?=[^\p{L}]|$))/iu, "Personal", null],
];

export const CATEGORIES = CATEGORY_RULES.map(([, name]) => name);

export function classify(text) {
  const src = String(text || "");
  const categories = [];
  let parentCategory = null;
  for (const [re, cat, parent] of CATEGORY_RULES) {
    if (!re.test(src)) continue;
    if (!categories.includes(cat)) categories.push(cat);
    if (parent && !parentCategory) parentCategory = parent;
  }
  if (categories.includes("Food") && /(?:^|[^\p{L}])(?:grocer|buy|supermarket|order|продукт|купить|zakupy|market(?=[^\p{L}]|$))/iu.test(src)) {
    parentCategory = "Expenses";
  }
  return { categories: categories.length ? categories : ["General"], parentCategory };
}

// The tag a win shows: the task's own #tag, else its category from the graph, the LLM or its words. null = none.
export function tagOf(win, links = {}) {
  const own = win.title.match(/(?:^|\s)#([^\s#]*\p{L}[^\s#]*)/u)?.[1];
  const link = Object.hasOwn(links, win.key) ? links[win.key].categories : [];
  const pick = (list) => list.find((c) => c !== "Expenses") || list[0];
  const guess = pick(classify(win.title).categories);
  return own || pick(link) || win.tag || (guess === "General" ? null : guess);
}

const EXPENSE_SUBS = new Set(["Shelter", "Utilities", "Food", "Commute", "Treats"]);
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

// `links` = what the LLM found per task key; tasks without an entry are classified by words.
// {exportedAt, nodes, edges, insights}
export function buildGraph({ events = [], wins = [], links = {} } = {}) {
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
    const link = Object.hasOwn(links, r.key) ? links[r.key] : null;
    const { categories, parentCategory } = link ? { categories: link.categories, parentCategory: link.categories.includes("Expenses") ? "Expenses" : null } : classify(r.title);
    Object.assign(r, { categories, parentCategory });
    const id = addNode(`task:${r.key}`, "Task", r.title, {
      status: r.status, firstSeen: r.firstSeen, created: r.created, completed: r.completed, rolled: r.rolled, skipped: r.skipped,
      path: r.path, source: r.source, heading: r.heading, categories, parentCategory,
    });
    for (const cat of categories) {
      const group = EXPENSE_SUBS.has(cat) ? "Expenses" : cat === "Expenses" ? "Parent Hub" : "Top-Level";
      const catId = addNode(`cat:${cat}`, "Category", cat, { group });
      addEdge(id, catId, "BELONGS_TO");
      if (parentCategory && EXPENSE_SUBS.has(cat)) {
        addEdge(catId, addNode(`cat:${parentCategory}`, "Category", parentCategory, { group: "Parent Hub" }), "SUBCATEGORY_OF");
      }
    }
    if (r.path) addEdge(id, noteId(r.path), "IN_NOTE");
    if (r.source && r.source !== r.path) addEdge(id, noteId(r.source), "CREATED_IN", { heading: r.heading });
  }
  for (const r of tasks.values()) if (tasks.has(r.parent) && r.parent !== r.key) addEdge(`task:${r.key}`, `task:${r.parent}`, "SUBTASK_OF");

  for (const [key, { related }] of Object.entries(links)) {
    if (!tasks.has(key)) continue;
    for (const other of related) if (tasks.has(other)) addEdge(...[`task:${key}`, `task:${other}`].sort(), "RELATED_TO");
  }

  const lastWin = new Map();
  byTime(wins).forEach((w, i) => {
    const id = addNode(`win:${w.id || `${w.ts}-${i}`}`, "Win", w.outcome || w.title, { from: w.title, day: w.day, outcome: w.outcome, ...(w.buff ? { buff: w.buff } : {}) });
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
    if (t.parentCategory === "Expenses" || t.categories.includes("Expenses")) {
      const sub = t.categories.find((c) => EXPENSE_SUBS.has(c)) || "Expenses";
      expensesBySub[sub] = (expensesBySub[sub] || 0) + 1;
    }
    if (t.status !== "completed") continue;
    for (const c of t.categories) doneByCategory[c] = (doneByCategory[c] || 0) + 1;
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
