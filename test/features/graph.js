// Feature tests: the graph view, categories, subjects and tags. Run alone with `node test/features/graph.js`.
const { run, assert, obsidian, Plugin, buildGraph, categorizeT, TODAY, tick, TF, NOTE, setup, tickBox, mergeState, claude, past } = require("./_helpers");

run("features/graph", async (t) => {
  await t("graph: categories", () => {
    const of = (title) => categorizeT(title).path.join(" › ");
    for (const [title, want] of [
      ["Pay rent", "Finances › Expenses › Shelter"], ["Оплатить интернет", "Finances › Expenses › Utilities"], ["buy groceries", "Finances › Expenses › Food"],
      ["pay taxes", "Finances › Expenses"], ["buy a lamp", "Finances › Expenses"], ["plan the budget", "Finances"],
      // things that cost money are not expenses by themselves
      ["clean the apartment", "Shelter"], ["cook dinner", "Food"], ["fix the internet", "Utilities"], ["send invoice", "Work"], ["pay attention in the course", "Learning"],
      ["Merge OAuth PR", "Work"], ["different current parents", ""], ["zzz", ""],
      ["pay rent #finances/expenses/shelter", "finances › expenses › shelter"], ["pay rent #flat", "flat"], ["issue #12", ""],
    ]) assert.strictEqual(of(title), want, title);
  });
  await t("graph: Expenses holds tasks, never areas; own tags keep their own tree", () => {
    const ev = (ts, title) => ({ ts, day: "2026-12-14", type: "completed", key: title.toLowerCase(), title, path: "T.md" });
    const g = buildGraph({ events: [ev(1, "pay rent"), ev(2, "clean the apartment"), ev(3, "lamp #home/shelter"), ev(4, "old")], links: { old: { categories: ["Weird"], related: ["pay rent"], at: 1 } } });
    const from = (type) => g.edges.filter((e) => e.type === type).map((e) => `${e.source} > ${e.target}`);
    assert.deepStrictEqual(from("SUBCATEGORY_OF"), ["cat:Expenses > cat:Finances", "tag:home/shelter > tag:home", "tag:home > cat:Home", "cat:General > cat:No area"]);
    assert.deepStrictEqual(from("BELONGS_TO"), ["task:pay rent > cat:Shelter", "task:pay rent > cat:Expenses", "task:clean the apartment > cat:Shelter", "task:lamp #home/shelter > tag:home/shelter", "task:old > cat:General"]);
    assert.deepStrictEqual(g.insights.expensesBySub, { Shelter: 1 });
    assert.strictEqual(from("RELATED_TO").length, 1);
  });
  await t("graph: renames keep one history, reopened is open, old wins without id work", () => {
    const ev = (ts, type, key, extra = {}) => ({ ts, day: "2026-12-14", type, key, title: key, path: "T.md", ...extra });
    const g = buildGraph({
      events: [
        ev(1, "created", "milk", { path: "J/a.md", heading: "Ideas" }), ev(2, "skipped", "milk"), ev(3, "skipped", "milk"), ev(4, "rolled", "milk"),
        ev(5, "edited", "oat milk", { was: "milk" }), ev(6, "completed", "oat milk"), ev(7, "reopened", "oat milk"),
        ev(8, "completed", "bag", { parent: "oat milk" }),
      ],
      wins: [{ day: "2026-12-14", key: "bag", title: "bag", outcome: "packed", ts: 8 }, { day: "2026-12-14", key: "x", title: "x", ts: 9 }],
    });
    const tasks = g.nodes.filter((n) => n.type === "Task");
    assert.deepStrictEqual(tasks.map((n) => [n.id, n.meta.status]), [["task:oat milk", "open"], ["task:bag", "completed"], ["task:x", "completed"]]);
    const has = (type) => g.edges.find((e) => e.type === type);
    assert.deepStrictEqual([tasks[0].meta.skipped, tasks[0].meta.heading], [2, "Ideas"]);
    assert.ok(has("SUBTASK_OF") && has("YIELDED") && has("PRECEDED"));
    assert.deepStrictEqual(g.insights.hotspots.map((h) => h.key), ["oat milk"]);
    const ids = new Set(g.nodes.map((n) => n.id));
    assert.ok(g.edges.every((e) => ids.has(e.source) && ids.has(e.target)), "no dangling edges");
    assert.strictEqual(buildGraph().nodes.length, 0);
  });
  await t("graph: view opens, filters, export, switch", async () => {
    const { plugin, el, app } = await setup("## Tasks\n- [ ] pay rent\n");
    await tickBox(el.querySelector(".rp-row input"));
    const view = plugin.views["rollover-plus-graph"]({});
    document.body.appendChild(view.containerEl);
    await view.onOpen();
    assert.ok(view.containerEl.textContent.includes("Done by category: Shelter: 1"));
    assert.ok(view.visibleNodes().length > 3);
    view.containerEl.querySelector(".rp-chip").click();
    assert.ok(!view.visibleNodes().some((n) => n.type === "Task" && n.meta.status !== "completed"));
    await tick();
    await view.onClose();
    await plugin.exportGraph();
    const json = JSON.parse(app.vault.get(`RolloverPlus/trail-${TODAY}.json`));
    assert.ok(json.nodes.length && json.insights.totals.done === 1);
    const cmd = plugin.commands.find((c) => c.id === "open-self-study-graph");
    assert.strictEqual(cmd.checkCallback(true), true);
    plugin.settings.graphView = false;
    plugin.syncRibbon();
    assert.ok(cmd.checkCallback(true) === false && plugin.ribbonEl === null);
  });
  await t("subjects: names are cleaned, junk is refused, loops end", () => {
    const { subjectId, topicPath } = Plugin.helpers;
    assert.deepStrictEqual(["Netflix", "#Phone Bill", "the gym", "Мама", "Expenses", "food", "12", "one two three four", "x".repeat(30), null].map(subjectId),
      ["netflix", "phone-bill", "gym", "мама", null, null, null, null, null, null]);
    const topics = { netflix: { parent: "subscription", area: "Work" }, subscription: { parent: null, area: "Treats" }, a: { parent: "b", area: "Home" }, b: { parent: "a", area: "Home" } };
    assert.deepStrictEqual(topicPath("netflix", topics), { area: "Treats", chain: ["subscription", "netflix"] });
    assert.deepStrictEqual(topicPath("a", topics).chain, ["b", "a"]);
    assert.strictEqual(topicPath("constructor", topics), null);
  });
  await t("subjects: a new task gets its tags, and the graph reads like a wiki", async () => {
    const { plugin, type } = await setup(undefined, { llm: true, llmProvider: "anthropic" });
    const asked = [];
    obsidian.requestUrl = async (req) => { asked.push(JSON.parse(req.body).system); return { status: 200, json: claude({ priority: null, effect: "Netflix is cancelled", area: "Treats", spends: false, subjects: ["Netflix", "Expenses", "ghost"], topics: [{ name: "Netflix", parent: "Subscription", area: "Treats" }] }) }; };
    await type(NOTE, ["- [ ] cancel netflix"]);
    await type(NOTE, ["- [ ] rate netflix show"]);
    assert.ok(!asked[0].includes("Known subjects") && asked[1].includes("Known subjects: netflix (subscription), subscription"), "later requests reuse subjects");
    assert.deepStrictEqual(plugin.state.links["cancel netflix"].subjects, ["netflix"]);
    const g = buildGraph(plugin.state);
    const edges = g.edges.filter((e) => /SUBCATEGORY|ABOUT|BELONGS/.test(e.type)).map((e) => `${e.source} > ${e.target}`);
    assert.deepStrictEqual(edges, ["topic:subscription > cat:Treats", "topic:netflix > topic:subscription", "task:cancel netflix > topic:netflix", "task:rate netflix show > topic:netflix"]);
    const view = plugin.views["rollover-plus-graph"]({});
    await view.onOpen();
    view.renderInspector(view.graph.nodes.find((n) => n.id === "topic:netflix"));
    const lines = () => [...view.inspectorEl.querySelectorAll(".rp-links")].map((l) => l.textContent);
    assert.deepStrictEqual(lines(), ["Part of: Subscription", "Tasks: cancel netflix, rate netflix show"]);
    view.inspectorEl.querySelector("a").click();
    assert.deepStrictEqual(lines(), ["Part of: Treats", "Includes: Netflix"]);
    await view.onClose();
  });
  await t("graph: linked nodes settle near each other, inside the canvas", async () => {
    const { plugin } = await setup(undefined, past());
    const view = plugin.views["rollover-plus-graph"]({});
    await view.onOpen();
    Object.defineProperty(view.canvas, "isConnected", { value: true });
    const real = window.requestAnimationFrame, frame = global.requestAnimationFrame;
    const ctx = new Proxy({}, { get: () => () => ({ width: 40 }), set: () => true });
    view.canvas.getContext = () => ctx;
    global.requestAnimationFrame = window.requestAnimationFrame = () => 1;
    const keep = { status: "open" };
    view.graph = { nodes: ["a", "b", "c"].map((id) => ({ id, type: "Task", label: id, meta: keep })), edges: [{ source: "a", target: "b", type: "RELATED_TO" }], insights: view.graph.insights };
    view.pos = new Map([["a", { x: 40, y: 40, vx: 0, vy: 0 }], ["b", { x: 600, y: 400, vx: 0, vy: 0 }], ["c", { x: 40, y: 40, vx: 0, vy: 0 }]]);
    for (let i = 0; i < 600; i++) view.tick();
    global.requestAnimationFrame = frame; window.requestAnimationFrame = real;
    const gap = (p, q) => Math.hypot(view.pos.get(p).x - view.pos.get(q).x, view.pos.get(p).y - view.pos.get(q).y);
    assert.ok(gap("a", "b") > 40 && gap("a", "b") < 220, `a-b ${gap("a", "b")}`);
    assert.ok(gap("a", "c") > 40, `a-c ${gap("a", "c")}`);
  });
  await t("tags: corrections by hand move, merge and stay through regeneration and sync", async () => {
    const { plugin } = await setup(undefined, past());
    const { topicPath, categorize, GRAPH_PROMPT } = Plugin.helpers;
    const s = plugin.state;
    const topics = { video: { parent: null, area: "Treats" }, netflix: { parent: "video", area: "Treats" }, film: { parent: "netflix", area: "Treats" }, bill: { parent: null, area: "Utilities" } };
    plugin.learn("t1", { area: "Treats", spends: false, subjects: ["netflix"] }, topics);
    plugin.moveTopic("netflix", { parent: "film" }); // below itself: refused
    assert.deepStrictEqual(topicPath("film", s.topics).chain, ["video", "netflix", "film"]);
    plugin.moveTopic("netflix", { parent: "bill" });
    assert.deepStrictEqual(categorize("t1", "t1", s.links, s.topics).path, ["Utilities", "bill", "netflix"]);
    assert.ok(!buildGraph(s).edges.some((e) => e.source === "task:t1" && e.target === "cat:Treats"), "the task follows its tag");
    plugin.learn("t1", { area: "Treats", spends: true, subjects: ["netflix"] }, topics, [], Date.now() + 1);
    assert.deepStrictEqual(topicPath("netflix", s.topics).chain, ["bill", "netflix"]);
    plugin.fixTask("t1", "t1", { spends: false });
    plugin.learn("t1", { area: "Food", spends: true, subjects: ["film"] }, topics);
    assert.strictEqual(categorize("t1", "t1", s.links, s.topics).spends, false);
    plugin.mergeTopic("netflix", "film"); // into a narrower one: it takes the place
    assert.deepStrictEqual(topicPath("netflix", s.topics).chain, ["bill", "film"]);
    assert.ok(!buildGraph(s).nodes.some((n) => n.id === "topic:netflix"));
    plugin.splitTopic("netflix");
    assert.deepStrictEqual(topicPath("netflix", s.topics).chain, ["netflix"]);
    plugin.toggleSubject("t2", "t2", "garden", "Home");
    plugin.toggleSubject("t2", "t2", "bill"); plugin.toggleSubject("t2", "t2", "garden");
    assert.deepStrictEqual(s.links.t2.fixed.subjects, ["bill"]);
    const other = { ...s, links: { t1: { area: "Food", spends: true, subjects: [], related: [], at: Date.now() + 99 } }, topics: { netflix: { parent: null, area: "Treats", at: Date.now() + 99 } } };
    const m = mergeState(s, other);
    assert.deepStrictEqual(m, mergeState(other, s));
    assert.deepStrictEqual([m.links.t1.area, m.links.t1.fixed.spends, topicPath("netflix", m.topics).area], ["Food", false, "Utilities"]);
    assert.ok(/^Task graph\. Wiki-style\./.test(GRAPH_PROMPT));
  });
  await t("tag pages offer only what fits", async () => {
    const { plugin } = await setup(undefined, past());
    plugin.learn("t1", { area: "Treats", spends: false, subjects: ["netflix"] }, { netflix: { parent: null, area: "Treats" } });
    const view = plugin.views["rollover-plus-graph"]({});
    await view.onOpen();
    const buttons = (id) => { view.renderInspector(view.graph.nodes.find((n) => n.id === id)); return [...view.inspectorEl.querySelectorAll("button")].map((b) => b.textContent).join(); };
    assert.strictEqual(buttons("topic:netflix"), "Move to…,Merge into…,Redo its tasks");
    assert.strictEqual(buttons("task:t1"), "Open note,Area…,Tags…,Mark as expense,Redo with LLM,New phrase");
    assert.strictEqual(buttons("cat:Treats"), "");
    plugin.settings.llm = false;
    assert.strictEqual(buttons("topic:netflix"), "Move to…,Merge into…");
    await view.onClose();
  });
  await t("an edited task keeps its tags and links", async () => {
    const { plugin, app, tasks } = await setup("## Tasks\n- [ ] cancel netflix\n");
    plugin.learn("cancel netflix", { area: "Treats", spends: false, subjects: ["netflix"] }, { netflix: { parent: null, area: "Treats" } }, ["b"]);
    plugin.learn("b", { area: "Work", spends: false, subjects: [] }, {}, ["cancel netflix"]);
    await plugin.editTitle(app.vault.getAbstractFileByPath(TF), Plugin.helpers.parseTasks(tasks(), plugin.settings.doneStatusMarkers)[0], "cancel netflix now");
    assert.deepStrictEqual([plugin.state.links["cancel netflix now"].subjects, plugin.state.links.b.related], [["netflix"], ["cancel netflix now"]]);
  });
  await t("graph: the animation stops, zoom keeps the point under the cursor, notes open", async () => {
    const { plugin, app } = await setup(undefined, past());
    const view = plugin.views["rollover-plus-graph"]({});
    const real = global.requestAnimationFrame;
    let asked = 0;
    global.requestAnimationFrame = () => ++asked;
    await view.onOpen();
    Object.defineProperty(view.canvas, "isConnected", { value: true });
    view.canvas.getContext = () => new Proxy({}, { get: () => () => ({ width: 40 }), set: () => true });
    let frames = 0;
    while (view.raf && frames < 2000) { view.tick(); frames++; }
    assert.ok(frames > 100 && frames < 400, `${frames} frames`);
    view.refresh(); view.tick();
    assert.strictEqual(view.raf, null, "nothing new: drawn once");
    global.requestAnimationFrame = real;
    const node = view.graph.nodes.find((n) => n.type === "Task"), p = view.onScreen(node.id), { k } = view.view;
    view.zoom(p, 2);
    assert.ok(Math.hypot(view.onScreen(node.id).x - p.x, view.onScreen(node.id).y - p.y) < 1e-6 && Math.abs(view.view.k - Math.min(8, k * 2)) < 1e-9);
    [...view.containerEl.querySelectorAll("button")].find((b) => b.textContent === "Reset layout").click();
    assert.strictEqual(view.heat, 1, "a reset lays the nodes out again");
    let opened;
    app.workspace.openLinkText = (...a) => { opened = a; };
    view.openNote(node);
    assert.deepStrictEqual(opened, [TF, "", "tab"]);
    await view.onClose();
  });
  await t("tags: a title that names a known tag gets it, unless the user chose; a missing parent is filled in", async () => {
    const { plugin } = await setup(undefined, past());
    const { categorize } = Plugin.helpers, s = plugin.state;
    plugin.learn("pay phone bill", { area: "Utilities", spends: true, subjects: ["phone"] }, { phone: { parent: null, area: "Utilities" }, mom: { parent: null, area: "Personal" } });
    const tag = (title) => categorize(title, title.toLowerCase(), s.links, s.topics).path.join(" › ");
    assert.deepStrictEqual(["desktop phone", "sort phones", "microphone", "call mom"].map(tag), ["Utilities › phone", "Utilities › phone", "", "Personal › mom"]);
    plugin.fixTask("desktop phone", "desktop phone", { subjects: [] });
    assert.strictEqual(tag("desktop phone"), "");
    plugin.learn("x", { area: "Personal", spends: false, subjects: ["mom"] }, { mom: { parent: "family", area: "Personal" }, family: { parent: null, area: "Personal" } });
    assert.strictEqual(tag("call mom"), "Personal › family › mom");
    assert.ok(/call mom = mom, not phone/.test(Plugin.helpers.GRAPH_PROMPT));
  });
});
