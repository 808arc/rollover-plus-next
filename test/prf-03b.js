// PRF-03b: cache hits must not walk the log. Writes must be visible before the debounced save.
const { run, assert, setup, buildGraph, Plugin, TODAY, TF } = require("./features/_helpers");

const event = (key, ts = 1) => ({ type: "created", day: TODAY, key, title: key, ts, path: TF });
const task = (state, key) => buildGraph(state).nodes.find((n) => n.id === "task:" + key);
const state = () => ({ events: [event("alpha")], wins: [], links: {}, topics: {} });
const load = async () => (await setup(undefined, { _state: state() })).plugin;

run("prf-03b", async (t) => {
  await t("warm graph and duplicate checks never serialize the log", async () => {
    const plugin = await load(), s = plugin.state;
    const first = buildGraph(s);
    let reads = 0;
    Object.defineProperty(s.events[0], "title", { enumerable: true, get: () => { reads++; return "alpha"; } });
    assert.strictEqual(buildGraph(s).nodes, first.nodes);
    Plugin.helpers.findDuplicates(s);
    assert.strictEqual(reads, 0, "a cache hit read an event title");
  });

  await t("the key does not serialize on a miss or mutate frozen inputs", () => {
    const s = Object.freeze(state());
    Object.defineProperty(s.events, "toJSON", { value() { throw Error("serialized the event log"); } });
    Object.freeze(s.events);
    assert.strictEqual(task(s, "alpha").label, "alpha");
    assert.strictEqual(buildGraph(s).edges, buildGraph(s).edges);
  });

  await t("separate owners never share graph objects even with identical events", () => {
    const a = state(), b = state();
    const first = buildGraph(a);
    assert.notStrictEqual(first.nodes, buildGraph(b).nodes, "shared a graph across states");
    assert.strictEqual(buildGraph(a).nodes, first.nodes, "another owner evicted a warm graph");
  });

  await t("a capped log can replace an event in the same millisecond", async () => {
    const plugin = await load(), s = plugin.state;
    s.events = Array.from({ length: 5000 }, (_, i) => event(i ? "common" : "old", 1));
    assert.ok(task(s, "old"));
    plugin.log("created", { key: "new", title: "new" }, null, { ts: 1 });
    assert.strictEqual(s.events.length, 5000);
    assert.ok(task(s, "new"));
    assert.ok(!task(s, "old"));
  });

  await t("event count, last timestamp and same-size replacements invalidate", () => {
    const s = state();
    buildGraph(s);
    s.events.push(event("beta"));
    assert.ok(task(s, "beta"));
    s.events[1] = event("gamma", 2);
    assert.ok(task(s, "gamma"));
    s.events = [event("other"), event("delta", 2)];
    assert.ok(task(s, "other"));
    s.events.length = 0;
    assert.strictEqual(buildGraph(s).nodes.length, 0);
    assert.strictEqual(buildGraph().nodes.length, 0);
  });

  await t("save invalidates synchronously even if writing later fails", async () => {
    const plugin = await load(), s = plugin.state;
    buildGraph(s);
    s.events[0].title = "edited";
    plugin.saveData = async () => { throw Error("offline"); };
    const pending = plugin.save();
    assert.strictEqual(task(s, "alpha").label, "edited");
    await assert.rejects(pending, /offline/);
    assert.strictEqual(task(s, "alpha").label, "edited");
    assert.deepStrictEqual(Reflect.ownKeys(s), Object.keys(s));
    assert.ok(!Object.keys(s).some((k) => /revision|cache/i.test(k)));
  });

  await t("in-place labels and renames are visible without waiting for disk or an event", async () => {
    const plugin = await load(), s = plugin.state;
    plugin.settings.eventLog = false;
    buildGraph(s);
    plugin.learn("alpha", { area: "Work", subjects: [], short: "brief" }, {});
    assert.strictEqual(task(s, "alpha").meta.short, "brief");
    plugin.fixTask("alpha", "alpha", { same: "beta" });
    assert.strictEqual(task(s, "alpha").meta.same, "beta");
    plugin.renameLinks("beta", "gamma");
    assert.strictEqual(task(s, "alpha").meta.same, "gamma");
  });

  await t("sync and local restore pick up newer links without changing the last event", async () => {
    const plugin = await load(), s = plugin.state;
    buildGraph(s);
    const update = (short, at) => ({ links: { alpha: { at, short, subjects: [], area: "Work" } } });
    plugin.absorb({ _state: update("remote", 10) });
    assert.strictEqual(task(s, "alpha").meta.short, "remote");
    plugin.app.loadLocalStorage = () => update("local", 20);
    plugin.restoreLocal();
    assert.strictEqual(task(s, "alpha").meta.short, "local");
  });

  await t("a queued save merges a newer description after an intervening read", async () => {
    const plugin = await load(), s = plugin.state;
    const win = { id: "1", key: "alpha", title: "alpha", outcome: "alpha", day: TODAY, ts: 2 };
    s.wins.push(win);
    const buff = () => buildGraph(s).nodes.find((n) => n.type === "Win").meta.buff;
    const pending = plugin.save();
    assert.strictEqual(buff(), undefined);
    plugin._data = { _state: { wins: [{ ...win, buff: "Remote", describedAt: 10 }] } };
    await pending;
    assert.strictEqual(buff(), "Remote");
    assert.deepStrictEqual(plugin._data._state, JSON.parse(JSON.stringify(s)));
  });

  await t("a real win phrase update reaches a synchronous refresh before persistence", async () => {
    const plugin = await load(), s = plugin.state;
    s.wins = [{ id: "1", key: "alpha", title: "alpha", outcome: "alpha", day: TODAY, ts: 2 }];
    plugin.learn("alpha", { area: "Work", subjects: [] }, {});
    const win = () => buildGraph(s).nodes.find((n) => n.type === "Win").meta.buff;
    assert.strictEqual(win(), undefined);
    let seen;
    plugin.refresh = () => { seen = win(); };
    plugin.llm.describeWins = async () => ({ wins: [{ buff: "Updated" }] });
    await plugin.describeWins(s.wins);
    assert.strictEqual(seen, "Updated");
  });
});
