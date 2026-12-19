// TRL-01: every tag in the Trail is connected. A tag leads up its chain to an area (or to one "No area" hub),
// tags on the same task are linked, on every task alike (TRL-01b: no #private exception). Built from stored data only.
const { run, assert, Plugin, setup } = require("./features/_helpers");

const { buildGraph, tidyGraph } = Plugin.helpers;
const AREAS = ["Shelter", "Utilities", "Food", "Commute", "Treats", "Finances", "Work", "Home", "Health", "Learning", "Personal"];
const ev = (ts, title, key = title.toLowerCase()) => ({ ts, day: "2026-12-14", type: "created", key, title, path: "T.md" });
const state = () => ({
  events: [
    ev(1, "call mom"), ev(2, "renew netflix"), ev(3, "fix lamp #flat"), ev(4, "fix pipe #house/kitchen"), ev(5, "see doctor about mom #private"),
    ev(6, "visit nana"), ev(7, "feed cat"), ev(8, "zzz"), ev(9, "hug mama"), ev(10, "plan #finances/budget"), ev(11, "dentist for mom #work #private"), ev(12, "top up #expenses/phone"),
  ],
  links: {
    "call mom": { area: "Personal", spends: false, subjects: ["mom", "phone"], at: 1 },
    "visit nana": { area: null, spends: false, subjects: ["nana"], at: 1 },
    "feed cat": { area: null, spends: false, subjects: ["cat"], at: 1 },
    "renew netflix": { area: "Treats", spends: true, subjects: ["netflix"], at: 1 },
    "hug mama": { area: "Personal", spends: false, subjects: ["mama", "phone"], at: 1 },
  },
  topics: {
    mom: { parent: "family", area: "Personal", at: 1 }, family: { parent: null, area: "Personal", at: 1 },
    phone: { parent: null, area: "Utilities", at: 1 }, netflix: { parent: null, area: "Treats", at: 1 },
    nana: { parent: null, area: null, at: 1 }, // no area
    cat: { parent: null, area: "Pets", at: 1 }, // not an area
    mama: { parent: null, area: "Personal", at: 1, fixed: { alias: "mom" } }, // merged into mom by hand
  },
});
const tagsOf = (g) => g.nodes.filter((n) => n.type === "Category");
const has = (g, a, b, type) => g.edges.some((e) => e.type === type && ((e.source === a && e.target === b) || (e.source === b && e.target === a)));
// Tag ids reached from `id` through tag-to-tag edges only.
function reach(g, id) {
  const tags = new Set(tagsOf(g).map((n) => n.id)), seen = new Set([id]), todo = [id];
  while (todo.length) {
    const at = todo.pop();
    for (const e of g.edges) {
      const other = e.source === at ? e.target : e.target === at ? e.source : null;
      if (other && tags.has(other) && !seen.has(other)) { seen.add(other); todo.push(other); }
    }
  }
  return seen;
}
const HUB = "cat:No area";
const isTop = (id) => id === HUB || AREAS.some((a) => id === `cat:${a}`);

run("trl-01", async (t) => {
  await t("connected: every tag node has an edge to another tag", () => {
    for (const g of [buildGraph(state()), tidyGraph(buildGraph(state()))]) {
      const alone = tagsOf(g).filter((n) => reach(g, n.id).size < 2).map((n) => n.id);
      assert.deepStrictEqual(alone, [], "tags with no link to another tag");
    }
  });

  await t("connected: every tag leads up its chain to an area or the No area hub", () => {
    const g = buildGraph(state());
    for (const n of tagsOf(g)) assert.ok([...reach(g, n.id)].some(isTop), `${n.id} reaches no area`);
    assert.ok(has(g, "topic:mom", "topic:family", "SUBCATEGORY_OF") && has(g, "topic:family", "cat:Personal", "SUBCATEGORY_OF"));
  });

  await t("area: an empty or unknown area goes to one No area hub, never a made-up area", () => {
    const g = buildGraph(state()), ids = new Set(g.nodes.map((n) => n.id));
    assert.ok(!ids.has("cat:null") && !ids.has("cat:undefined") && !ids.has("cat:Pets"), [...ids].filter((id) => id.startsWith("cat:")).join(", "));
    assert.ok(tagsOf(g).every((n) => typeof n.label === "string" && n.label), "every tag has a name");
    assert.ok(has(g, "topic:nana", HUB, "SUBCATEGORY_OF") && has(g, "topic:cat", HUB, "SUBCATEGORY_OF"));
    assert.strictEqual(g.nodes.filter((n) => n.label === "No area").length, 1);
    assert.doesNotThrow(() => tidyGraph(g), "the Trail tab draws it");
  });

  await t("area: own #tag trees hang under the area they name, else under No area", () => {
    const g = buildGraph(state());
    assert.ok(has(g, "tag:finances", "cat:Finances", "SUBCATEGORY_OF"), "#finances/budget");
    assert.ok(has(g, "tag:house", HUB, "SUBCATEGORY_OF") && has(g, "tag:flat", HUB, "SUBCATEGORY_OF"));
    assert.ok(has(g, "tag:house/kitchen", "tag:house", "SUBCATEGORY_OF"), "own tree kept");
    assert.ok(has(g, "tag:expenses", "cat:Expenses", "SUBCATEGORY_OF") && has(g, "cat:Expenses", "cat:Finances", "SUBCATEGORY_OF"), "#expenses/phone");
  });

  await t("same task: tags that share a task are linked", () => {
    const g = buildGraph(state());
    assert.ok(has(g, "topic:mom", "topic:phone", "SAME_TASK"), "call mom: #mom and #phone");
    assert.ok(has(g, "cat:Expenses", "topic:netflix", "SAME_TASK"), "renew netflix: Expenses and #netflix");
    assert.ok(!has(g, "topic:mom", "topic:netflix", "SAME_TASK"), "no task has both");
  });

  await t("alias: a merged subject adds no node and links as the subject it was merged into", () => {
    const g = buildGraph(state());
    assert.ok(!g.nodes.some((n) => n.id === "topic:mama"));
    assert.ok(g.edges.some((e) => e.source === "task:hug mama" && e.target === "topic:mom" && e.type === "ABOUT"));
  });

  await t("private: a #private task links its tags like any other task (TRL-01b)", () => {
    const g = buildGraph(state());
    assert.ok(has(g, "topic:mom", "topic:family", "SUBCATEGORY_OF"));
    const from = (key) => new Set(g.edges.filter((e) => e.source === `task:${key}`).map((e) => e.target));
    const tags = from("dentist for mom #work #private");
    assert.ok(tags.size >= 2, [...tags].join(", "));
    const seen = g.edges.filter((e) => e.type === "SAME_TASK" && tags.has(e.source) && tags.has(e.target));
    assert.ok(seen.length >= 1, "dentist for mom #work #private: its tags are Seen with each other");
  });

  // One task about #mom and #phone, with the given title: how many "Seen with" edges it makes.
  const seenWith = (title, extra = {}) => {
    const key = "k";
    const g = buildGraph({ events: [{ ...ev(1, title, key), ...extra.ev }, ...(extra.events || [])], links: { [key]: { area: "Personal", spends: false, subjects: ["mom", "phone"], at: 1 }, ...extra.links }, topics: state().topics });
    return g.edges.filter((e) => e.type === "SAME_TASK").length;
  };

  await t("private: #private in any form no longer hides Seen with edges", () => {
    assert.strictEqual(seenWith("call mom"), 1, "an ordinary task links its tags");
    for (const title of ["call mom #private", "call mom #Private.", "call mom (#private)", "call mom,#private", "call mom \"#private\"", "#private call mom", "call mom [[x|#private]]", "call mom #private/family", "call mom #health/private"]) {
      const g = buildGraph({ events: [ev(1, title, "k")], links: { k: { area: "Personal", spends: false, subjects: ["mom", "phone"], at: 1 } }, topics: state().topics });
      assert.ok(has(g, "topic:mom", "topic:phone", "SAME_TASK"), title);
    }
  });

  await t("private: a subtask of a #private task, at any depth, links its tags", () => {
    const sub = (parent) => ({ ev: { parent }, events: [ev(0, "health #private", "top"), { ...ev(0, "middle", "mid"), parent: "top" }] });
    assert.strictEqual(seenWith("call mom", sub("top")), 1, "subtask");
    assert.strictEqual(seenWith("call mom", sub("mid")), 1, "subtask of a subtask");
    const loop = { ev: { parent: "a" }, events: [{ ...ev(0, "a", "a"), parent: "b" }, { ...ev(0, "b", "b"), parent: "a" }] };
    assert.strictEqual(seenWith("call mom", loop), 1, "a loop of parents ends");
  });

  await t("same task: a subject and its merged alias make no self link", () => {
    const g = buildGraph({ events: [ev(1, "hug mom")], links: { "hug mom": { area: "Personal", spends: false, subjects: ["mom", "mama"], at: 1 } }, topics: state().topics });
    assert.ok(!g.edges.some((e) => e.source === e.target), "self edge");
    assert.ok(!g.edges.some((e) => e.type === "SAME_TASK"));
  });

  await t("area: an own #expenses tree alone still reaches Finances", () => {
    const g = buildGraph({ events: [ev(1, "top up #expenses/phone")] });
    assert.ok(has(g, "tag:expenses", "cat:Expenses", "SUBCATEGORY_OF") && has(g, "cat:Expenses", "cat:Finances", "SUBCATEGORY_OF"));
  });

  await t("cache: a changed area shows at once (PRF-03 key covers it)", async () => {
    const { plugin } = await setup(undefined, { _state: state() });
    const s = plugin.state, one = buildGraph(s);
    plugin.moveTopic("nana", { area: "Personal" });
    const two = buildGraph(s);
    assert.notStrictEqual(one.edges, two.edges);
    assert.ok(has(two, "topic:nana", "cat:Personal", "SUBCATEGORY_OF") && !has(two, "topic:nana", HUB, "SUBCATEGORY_OF"));
    assert.strictEqual(buildGraph(s).edges, two.edges, "built once");
  });
  await t("cache: adding #private to a task rebuilds the graph and keeps its Seen with edge (PRF-03)", async () => {
    const s = { events: [ev(1, "call mom", "k")], links: { k: { area: "Personal", spends: false, subjects: ["mom", "phone"], at: 1 } }, topics: state().topics };
    const { plugin } = await setup(undefined, { _state: s });
    const one = buildGraph(plugin.state);
    plugin.state.events[0].title = "Call mom #private";
    plugin.saveSoon();
    const two = buildGraph(plugin.state);
    assert.notStrictEqual(one.nodes, two.nodes, "built again");
    assert.strictEqual(two.nodes.find((n) => n.id === "task:k").label, "Call mom #private");
    assert.ok(has(two, "topic:mom", "topic:phone", "SAME_TASK"));
  });
});
