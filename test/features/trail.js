// Feature tests: the trail view, trail history, duplicates and export. Run alone with `node test/features/trail.js`.
const { run, assert, obsidian, Plugin, buildGraph, TODAY, tick, TF, setup, mergeState, win, keys, claude, past, deletable, task, about } = require("./_helpers");

run("features/trail", async (t) => {
  await t("trail: the time a task was added is a tree down to the minute", () => {
    const at = (text) => obsidian.moment(text).valueOf();
    const ev = (text, key, extra = {}) => ({ ts: at(text), day: text.slice(0, 10), type: "created", key, title: key, path: TF, ...extra });
    const g = buildGraph({ events: [
      ev("2020-10-10 14:38", "a"), ev("2020-10-10 14:38", "b"), ev("2020-11-03 14:05", "c"),
      { ...ev("2026-12-14 09:00", "old"), type: "rolled", from: "Journal/2026-12-01.md" }, { ...ev("2020-11-03 01:00", "zone"), ts: 5 },
    ] });
    const path = (id) => { const up = (x, type) => g.edges.find((e) => e.source === x && e.type === type)?.target; const out = []; for (let x = up(id, "CREATED_AT"); x; x = up(x, "WITHIN")) out.unshift(g.nodes.find((n) => n.id === x).label); return out.join(" "); };
    assert.deepStrictEqual(["a", "b", "c", "old", "zone"].map((k) => path(`task:${k}`)), ["2020 10 10 14 38", "2020 10 10 14 38", "2020 11 03 14 05", "2026 12 01", "2020 11 03"]);
    assert.strictEqual(g.nodes.filter((n) => n.label === "2020").length, 1);
    assert.ok(!g.nodes.some((n) => n.type === "Note" || n.type === "Day"));
  });
  await t("trail: short labels, wins without a logged task are linked, everything fits a phone", async () => {
    const data = past();
    data._state.wins.push({ id: "far", day: TODAY, key: "fix the old desktop phone", title: "Fix the old desktop phone", outcome: "The phone works again", path: "x.md", ts: Date.now() });
    const { plugin } = await setup(undefined, data);
    plugin.learn("fix the old desktop phone", { area: "Utilities", spends: false, subjects: ["phone"], short: "desktop phone" }, { phone: { parent: null, area: "Utilities" } });
    const g = buildGraph(plugin.state), edge = (a, b) => g.edges.some((e) => e.source === a && e.target === b);
    assert.ok(edge("task:fix the old desktop phone", "win:far") && edge("task:fix the old desktop phone", "topic:phone"));
    assert.strictEqual(g.nodes.find((n) => n.id === "win:far").meta.short, "desktop phone");
    const view = plugin.views["rollover-plus-graph"]({});
    const real = global.requestAnimationFrame; global.requestAnimationFrame = () => 1;
    await view.onOpen();
    Object.defineProperty(view.canvas, "isConnected", { value: true });
    Object.defineProperty(view.canvas, "clientWidth", { value: 360 }); Object.defineProperty(view.canvas, "clientHeight", { value: 320 });
    const drawn = [];
    view.canvas.getContext = () => new Proxy({}, { get: (_, k) => (k === "fillText" ? (text, x, y) => drawn.push({ text, x, y }) : () => ({ width: 60 })), set: () => true });
    while (view.raf && view.heat !== 0) { drawn.length = 0; view.tick(); }
    global.requestAnimationFrame = real;
    for (const n of view.visibleNodes()) { const p = view.onScreen(n.id); assert.ok(p.x > 0 && p.x < 360 && p.y > 0 && p.y < 320, `${n.id} ${p.x},${p.y}`); }
    assert.ok(drawn.length > 5 && drawn.every((a, i) => drawn.slice(i + 1).every((b) => Math.abs(a.x - b.x) >= 60 || Math.abs(a.y - b.y) >= 16)), "labels do not overlap");
    assert.ok(drawn.every((d) => d.text.length <= 25));
    await view.onClose();
  });
  await t("trail: nothing is drawn twice", () => {
    const at = (text) => obsidian.moment(text).valueOf();
    const ev = (text, key, type = "created") => ({ ts: at(text), day: text.slice(0, 10), type, key, title: key, path: TF });
    const win = (id, text) => ({ id, ts: at(text), day: text.slice(0, 10), key: "cook dinner", title: "cook dinner", outcome: `Dinner ${id}`, path: TF });
    const { tidyGraph, labelOf } = Plugin.helpers;
    const full = buildGraph({
      events: [ev("2020-10-10 14:38", "cook dinner"), ev("2020-10-10 14:50", "b"), ev("2020-10-12 09:05", "c"), ev("2020-10-12 10:00", "cook dinner", "completed")],
      wins: [win("w1", "2020-10-11 19:00"), win("w2", "2020-10-12 10:00")],
      links: { "cook dinner": { area: "Food", subjects: ["dinner"], short: "dinner", related: [], at: 1 } }, topics: { dinner: { parent: null, area: "Food" } },
    });
    const { nodes, edges } = tidyGraph(full);
    const task = nodes.find((n) => n.id === "task:cook dinner");
    assert.ok(!nodes.some((n) => n.type === "Win") && full.nodes.filter((n) => n.type === "Win").length === 2, "the export still has them");
    assert.deepStrictEqual([labelOf(task), task.meta.wins.map((w) => w.outcome)], ["Cook dinner", ["Dinner w1", "Dinner w2"]]);
    const name = (id) => nodes.find((n) => n.id === id).label;
    assert.deepStrictEqual(nodes.filter((n) => n.type === "Time").map((n) => n.label).sort(), ["10 14", "12 09:05", "2020-10", "38", "50"]);
    assert.deepStrictEqual(edges.filter((e) => e.type === "WITHIN").map((e) => `${name(e.source)} < ${name(e.target)}`).sort(), ["10 14 < 2020-10", "12 09:05 < 2020-10", "38 < 10 14", "50 < 10 14"]);
  });
  await t("trail: the same task in two languages is one node between its action and its subject", async () => {
    const { plugin } = await setup(undefined, past());
    const events = ["call mom", "позвонить маме"].map((title, i) => ({ ts: i + 1, day: TODAY, type: "created", key: title, title, path: TF }));
    Object.assign(plugin.state, { events, wins: [] });
    const asked = [];
    const answer = (n, action, subject, short) => ({ n, action, short, area: "Personal", spends: false, subjects: [subject], related: [] });
    const topics = (...names) => names.map((name) => ({ name, parent: name === "маме" ? "семья" : "family", area: "Personal" }));
    const replies = [
      { tasks: [answer(1, "call", "mom", "call mom"), answer(2, "позвонить", "маме", "позвонить маме")], subjects: topics("mom", "маме") },
      { tasks: [answer(1, "call", "mom", "call mom"), answer(2, "call", "mom", "call mom")], subjects: topics("mom") },
    ];
    obsidian.requestUrl = async (req) => { asked.push(JSON.parse(req.body)); return { status: 200, json: claude(replies[asked.length - 1]) }; };
    await plugin.regenerate({ tags: true });
    assert.strictEqual(asked.length, 2, "sent back once");
    assert.ok(asked[0].system.includes("ALWAYS English"));
    assert.match(asked[1].messages[0].content, /broke the rules:\n- n 2: "позвонить маме" is not English\n- n 2: "позвонить" is not English/);
    const { nodes, edges } = Plugin.helpers.tidyGraph(buildGraph(plugin.state));
    const tasks = nodes.filter((n) => n.type === "Task");
    assert.deepStrictEqual(tasks.map((n) => [Plugin.helpers.labelOf(n), n.meta.tasks.map((x) => x.title)]), [["Call mom", ["call mom", "позвонить маме"]]]);
    assert.deepStrictEqual(edges.filter((e) => e.source === tasks[0].id && e.type !== "CREATED_AT").map((e) => e.target).sort(), ["action:call", "topic:mom"]);
    // Still wrong after the second try: nothing foreign is stored.
    asked.length = 0; replies[1] = replies[0];
    Object.assign(plugin.state, { links: {}, topics: {} });
    await plugin.regenerate({ tags: true });
    const link = plugin.state.links["позвонить маме"];
    assert.deepStrictEqual([asked.length, link.action, link.short, link.subjects, Object.keys(plugin.state.topics).sort()], [2, null, "", [], ["family", "mom"]]);
  });
  await t("trail: names in another language, and back, without touching the tags", async () => {
    const { plugin } = await setup(undefined, past());
    plugin.state.events = [{ ts: 1, day: TODAY, type: "created", key: "read a book", title: "read a book", path: TF }, { ts: 2, day: TODAY, type: "created", key: "lamp #home/desk", title: "lamp #home/desk", path: TF }];
    plugin.state.wins = [];
    plugin.learn("read a book", { area: "Learning", spends: false, subjects: ["book"], action: "read", short: "read book" }, { book: { parent: null, area: "Learning" } });
    const words = { "read (verb)": "Читати", book: "книга", "read book": "Читати книгу", learning: "Навчання" }, asked = [];
    let skip = "book";
    obsidian.requestUrl = async (req) => {
      const body = JSON.parse(req.body); asked.push(body);
      const names = body.messages[0].content.split("\n").map((l) => l.match(/^(\d+)\. (.*)/)).filter((m) => m[2] !== skip).map((m) => ({ n: +m[1], name: words[m[2].toLowerCase()] }));
      skip = null;
      return { status: 200, json: claude({ names }) };
    };
    const view = plugin.views["rollover-plus-graph"]({});
    await view.onOpen();
    const label = (id) => Plugin.helpers.labelOf(view.graph.nodes.find((n) => n.id === id));
    const all = () => { view.refresh(); return ["action:read", "topic:book", "cat:Learning", "task:read a book", "tag:home/desk"].map(label); };
    const english = ["Read", "Book", "Learning", "Read book", "Desk"];
    await plugin.renameGraph({ all: true });
    assert.deepStrictEqual([all(), asked.length], [english, 0], "English needs no LLM");
    plugin.settings.graphLanguage = "Українська";
    assert.deepStrictEqual(all(), english, "nothing is sent before the button is pressed");
    await plugin.renameGraph({ all: true });
    assert.deepStrictEqual(all(), ["Читати", "Книга", "Навчання", "Читати книгу", "Desk"]);
    assert.strictEqual(asked[1].messages[0].content.split("\n").length, 1, "only the missing one is asked again");
    assert.deepStrictEqual(plugin.state.links["read a book"].subjects, ["book"]);
    await plugin.renameGraph();
    assert.strictEqual(asked.length, 2, "nothing new to name");
    const merged = mergeState(plugin.state, { names: { "spanish|word:book": { name: "libro", at: 5 } } });
    assert.ok(merged.names["spanish|word:book"] && merged.names["українська|word:book"]);
    plugin.settings.graphLanguage = "English";
    assert.deepStrictEqual(all(), english);
    await view.onClose();
  });
  await t("trail history: a version before each change, and back again, also against another device", async () => {
    const { plugin, app } = await setup(undefined, past());
    deletable(app);
    const topics = { luggage: { parent: null, area: "Treats" }, baggage: { parent: null, area: "Treats" } };
    plugin.learn("t1", about("luggage"), topics); plugin.learn("t2", about("baggage"), topics);
    const ids = () => Object.keys(plugin.state.topics).sort().join();
    const old = JSON.parse(JSON.stringify(plugin.state));
    plugin.mergeTopic("baggage", "luggage");
    await plugin.committing;
    const versions = () => Promise.all(plugin.versionFiles().map((f) => plugin.readVersion(f)));
    assert.deepStrictEqual((await versions()).map((v) => v.message), ["before correcting a tag"]);
    assert.ok(!app.vault.get(plugin.versionFiles()[0].path).includes("llm"), "no settings in it");
    await tick(5);
    plugin.learn("t3", about("film"), { film: { parent: null, area: "Treats" } });
    const merged = JSON.parse(JSON.stringify(plugin.state));
    await tick(5);
    await plugin.restoreGraph((await versions())[0]);
    assert.strictEqual(ids(), "baggage,luggage");
    assert.ok(!plugin.state.topics.baggage.fixed && plugin.state.wins.length === 45, "tasks and wins are not touched");
    for (const device of [old, merged]) {
      const both = mergeState(plugin.state, device);
      assert.deepStrictEqual(both, mergeState(device, plugin.state));
      assert.ok(!both.topics.film && !both.topics.baggage.fixed, "what was undone does not come back");
    }
    const [back] = await versions();
    assert.ok(/^before going back/.test(back.message));
    await tick(5);
    await plugin.restoreGraph(back); // going back can be undone
    assert.strictEqual(ids(), "baggage,film,luggage");
    assert.strictEqual(plugin.state.topics.baggage.fixed.alias, "luggage");
    const n = plugin.versionFiles().length;
    plugin.lastCommit = null; await plugin.commitGraph("again");
    plugin.lastCommit = null; await plugin.commitGraph("and again");
    assert.ok(plugin.versionFiles().length <= n + 1, "no second copy of the same graph");
    await plugin.clearLog();
    assert.strictEqual(plugin.versionFiles().length, 0);
  });
  await t("trail history: old versions are thinned out to one a day", async () => {
    const { plugin, app } = await setup(undefined, past());
    deletable(app);
    await app.vault.createFolder("RolloverPlus/Trail history");
    for (let day = 1; day <= 9; day++) for (let h = 0; h < 5; h++) await app.vault.create(`RolloverPlus/Trail history/2026-01-0${day} 0${h}0000-000.json`, "{}");
    await app.vault.create("RolloverPlus/Trail history/mine.json", "{}");
    await plugin.pruneVersions();
    assert.deepStrictEqual(plugin.versionFiles().slice(30).map((f) => f.path.slice(-26, -5)), ["2026-01-03 040000-000", "2026-01-02 040000-000", "2026-01-01 040000-000"]);
    assert.ok(app.vault.get("RolloverPlus/Trail history/mine.json"), "other files stay");
  });
  await t("duplicates: proposed in their own block, merged only when approved, not proposed twice", async () => {
    const { plugin } = await setup(undefined, past());
    Object.assign(plugin.state, { wins: [], events: task("renew passport", "renew the passport", "pay rent", "pay rent for the garage", "budget 2026", "budget 2027", "pack luggage", "check baggage", "extend passport") });
    const topics = { trip: { parent: null, area: "Treats" }, trips: { parent: null, area: "Treats" }, luggage: { parent: null, area: "Treats" }, baggage: { parent: null, area: "Treats" }, doctor: { parent: null, area: "Health" }, dentist: { parent: "doctor", area: "Health" } };
    plugin.learn("pack luggage", about("luggage", "trip"), topics); plugin.learn("check baggage", about("baggage", "trips"), topics); plugin.learn("pay rent", about("dentist"), topics);
    const found = () => Plugin.helpers.findDuplicates(plugin.state).map((p) => [p.from.name, p.into.name].sort().join(" = ")).sort();
    assert.deepStrictEqual(found(), ["renew passport = renew the passport", "trip = trips"]);
    const asked = [];
    obsidian.requestUrl = async (req) => {
      const lines = JSON.parse(req.body).messages[0].content.split("\n"); asked.push(lines);
      const n = (text) => lines.findIndex((l) => l.endsWith(`: ${text}`)) + 1;
      return { status: 200, json: claude({ same: [[n("luggage"), n("baggage")], [n("dentist"), n("doctor")], [n("luggage"), n("pay rent")], [n("renew passport"), n("extend passport")], [1, 999], "x"] }) };
    };
    assert.strictEqual(await plugin.checkDuplicates(true), true); // Check now: on its own it no longer sends a list of tasks (SEC-08)
    assert.deepStrictEqual(found(), ["baggage = luggage", "extend passport = renew passport", "renew passport = renew the passport", "trip = trips"]);
    assert.strictEqual(await plugin.checkDuplicates(), false, "nothing new, nothing sent");
    assert.strictEqual(asked.length, 1);

    const view = plugin.views["rollover-plus-graph"]({});
    await view.onOpen();
    const press = (names, label) => { view.refresh(); [...view.duplicatesEl.querySelectorAll(".rp-pair")].find((r) => names.every((x) => r.textContent.includes(x))).querySelectorAll("button")[label === "Merge" ? 0 : 1].click(); view.refresh(); };
    const nodes = () => view.graph.nodes;
    assert.ok(nodes().some((n) => n.id === "topic:trips") && nodes().some((n) => n.id === "topic:trip"), "nothing merged yet");
    press(["Trip"], "Merge");
    assert.strictEqual(nodes().filter((n) => /^topic:trips?$/.test(n.id)).length, 1);
    press(["Baggage"], "Keep both");
    press(["renew the passport"], "Merge");
    const one = nodes().find((n) => n.meta.tasks?.length === 2);
    assert.deepStrictEqual(one.meta.tasks.map((x) => x.title).sort(), ["renew passport", "renew the passport"]);
    assert.deepStrictEqual(found(), ["extend passport = renew passport"]);
    view.renderInspector(one);
    [...view.inspectorEl.querySelectorAll("button")].find((b) => b.textContent.startsWith("Separate")).click();
    view.refresh();
    assert.ok(!nodes().some((n) => n.meta.tasks?.length > 1));
    assert.ok(!found().includes("renew passport = renew the passport"), "not proposed again");
    await view.onClose();
  });
  await t("trail: time can be off from the start", async () => {
    const { plugin } = await setup(undefined, { ...past(), graphTime: false });
    const view = plugin.views["rollover-plus-graph"]({});
    await view.onOpen();
    const times = () => view.visibleNodes().some((n) => n.type === "Time");
    assert.strictEqual(times(), false);
    plugin.settings.graphTime = true; view.refresh();
    assert.strictEqual(times(), true);
    view.chips.Time.click(); view.refresh();
    assert.strictEqual(times(), false, "the button holds until the setting changes");
    await view.onClose();
  });
  await t("trail: labels have no articles and no #tags", () => {
    const { labelOf } = Plugin.helpers;
    const of = (label, short, type = "Task") => labelOf({ type, label, meta: { short } });
    assert.deepStrictEqual([of("clean the apartment"), of("x", "the budget"), of("desk #home/office"), of("#home"), of("fix issue #12"), of("take vitamin A"), of("The Hague", "", "Category")],
      ["Clean apartment", "Budget", "Desk", "#home", "Fix issue #12", "Take vitamin A", "The Hague"]);
  });
  await t("export: times to the minute, no raw clock values", async () => {
    const { plugin, app } = await setup(undefined, past());
    await plugin.exportLog();
    const json = JSON.parse(app.vault.get(`RolloverPlus/rollover-plus-log-${TODAY}.json`));
    for (const e of [...json.events, ...json.wins]) assert.ok(/^\d{4}-\d\d-\d\d \d\d:\d\d$/.test(e.time) && !("ts" in e));
  });
});
