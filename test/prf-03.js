// PRF-03: Trail's graph (`buildGraph`) is built once per change of the state it reads, not on every call.
// A Trail refresh asked for it twice (the view, and the duplicate check), at 40 ms each with 5k events and 1k tasks
// (`node tools/bench-graph.mjs`). Every change that alters the graph must still show at once: an event added, undo,
// a merge from sync, a rename, clearing the log, and changes made in place (a win's buff, a tag fixed by hand).
const { run, assert, Plugin, TF, setup, tickBox, tick } = require("./features/_helpers");

const { buildGraph, parseTasks } = Plugin.helpers;
const node = (graph, id) => graph.nodes.find((n) => n.id === id);

// The plugin with Trail open, so a refresh redraws it as in Obsidian.
async function trail(body) {
  const x = await setup(body);
  const view = x.plugin.views["rollover-plus-graph"]({});
  document.body.appendChild(view.containerEl);
  x.app.workspace.getLeavesOfType = (type) => (type === "rollover-plus-graph" ? [{ view }] : []);
  await view.onOpen();
  const undos = [];
  x.plugin.notify = (_, changes) => undos.push(changes);
  const at = (title) => parseTasks(x.tasks(), "xX-").find((t) => t.title === title);
  return { ...x, view, undos, at, file: x.app.vault.getAbstractFileByPath(TF) };
}

run("prf-03", async (t) => {
  await t("cache: the same state gives the same graph, built once; the export time is still now", async () => {
    const { plugin } = await trail("## Tasks\n- [ ] a\n");
    plugin.log("rolled", { key: "a", title: "a" }, null);
    const one = buildGraph(plugin.state), two = buildGraph(plugin.state);
    assert.strictEqual(one.nodes, two.nodes, "built twice for one state");
    assert.strictEqual(one.edges, two.edges);
    const before = one.exportedAt;
    await tick(5);
    assert.notStrictEqual(buildGraph(plugin.state).exportedAt, before);
  });

  await t("cache: a copy of the state with the same content gives the same graph", async () => {
    const { plugin } = await trail("## Tasks\n- [ ] a\n");
    plugin.log("rolled", { key: "a", title: "a" }, null);
    const copy = JSON.parse(JSON.stringify(plugin.state));
    assert.deepStrictEqual({ ...buildGraph(copy), exportedAt: 0 }, { ...buildGraph(plugin.state), exportedAt: 0 });
  });

  await t("invalidated: an event added (a task ticked in the Inbox)", async () => {
    const { plugin, el, view } = await trail("## Tasks\n- [ ] a\n");
    plugin.log("rolled", { key: "a", title: "a" }, null);
    plugin.refresh();
    assert.strictEqual(node(view.graph, "task:a").meta.status, "open");
    await tickBox(el.querySelector(".rp-row input"));
    assert.strictEqual(node(buildGraph(plugin.state), "task:a").meta.status, "completed");
    assert.strictEqual(node(view.graph, "task:a").meta.status, "completed");
    assert.strictEqual(node(view.graph, "task:a").meta.wins.length, 1);
  });

  await t("invalidated: undo", async () => {
    const { plugin, view, undos, at, file } = await trail("## Tasks\n- [ ] a\n- [ ] b\n");
    await plugin.complete(file, at("a"));
    assert.strictEqual(node(view.graph, "task:a").meta.status, "completed");
    await plugin.undo(undos[0]);
    assert.strictEqual(node(buildGraph(plugin.state), "task:a").meta.status, "open");
    assert.strictEqual(node(view.graph, "task:a").meta.status, "open");
    assert.ok(!node(view.graph, "task:a").meta.wins, "the win is gone");
  });

  await t("invalidated: a merge from sync", async () => {
    const { plugin, view } = await trail("## Tasks\n- [ ] a\n");
    plugin.log("rolled", { key: "a", title: "a" }, null);
    plugin.refresh();
    assert.ok(!node(view.graph, "task:far"));
    const day = plugin.state.events[0].day, ts = plugin.state.events[0].ts - 1000;
    plugin._data = { _state: {
      events: [{ ts, day, type: "completed", key: "far", title: "far", path: null }],
      wins: [{ id: "w-far", ts, day, key: "far", title: "far", outcome: "far", path: null }],
      links: {}, topics: {},
    } };
    await plugin.onExternalSettingsChange();
    assert.strictEqual(node(buildGraph(plugin.state), "task:far")?.meta.status, "completed");
    assert.strictEqual(node(view.graph, "task:far")?.meta.status, "completed");
  });

  await t("invalidated: a rename", async () => {
    const { plugin, view, at, file } = await trail("## Tasks\n- [ ] a\n");
    plugin.log("rolled", { key: "a", title: "a" }, null);
    plugin.refresh();
    assert.ok(node(view.graph, "task:a"));
    await plugin.editTitle(file, at("a"), "a renamed");
    const graph = buildGraph(plugin.state);
    assert.ok(node(graph, "task:a renamed") && !node(graph, "task:a"));
    assert.ok(node(view.graph, "task:a renamed") && !node(view.graph, "task:a"));
  });

  await t("invalidated: clear log", async () => {
    const { plugin, el, view } = await trail("## Tasks\n- [ ] a\n");
    await tickBox(el.querySelector(".rp-row input"));
    assert.ok(view.graph.nodes.length);
    await plugin.clearLog();
    assert.strictEqual(buildGraph(plugin.state).nodes.length, 0);
    assert.strictEqual(view.graph.nodes.length, 0);
  });

  await t("invalidated: changes made in place (a win's buff, a task's area fixed by hand)", async () => {
    const { plugin, el } = await trail("## Tasks\n- [ ] pay rent\n");
    await tickBox(el.querySelector(".rp-row input"));
    const win = (g) => g.nodes.find((n) => n.type === "Win");
    assert.ok(!win(buildGraph(plugin.state)).meta.buff);
    plugin.llm.describeWins = async () => ({ wins: [{ buff: "Fit", subjects: [] }], topics: {} });
    await plugin.describeWins(plugin.state.wins);
    assert.strictEqual(win(buildGraph(plugin.state)).meta.buff, "Fit");
    assert.notDeepStrictEqual(node(buildGraph(plugin.state), "task:pay rent").meta.categories, ["Health"]);
    plugin.fixTask("pay rent", "pay rent", { area: "Health", spends: false });
    assert.deepStrictEqual(node(buildGraph(plugin.state), "task:pay rent").meta.categories, ["Health"]);
  });

  await t("the cached graph is never changed by its readers (view, tidy, duplicates, export)", async () => {
    const { plugin, el, view } = await trail("## Tasks\n- [ ] a\n- [ ] b\n");
    await tickBox(el.querySelector(".rp-row input"));
    const before = JSON.stringify({ ...buildGraph(plugin.state), exportedAt: 0 });
    view.refresh();
    Plugin.helpers.tidyGraph(buildGraph(plugin.state));
    Plugin.helpers.findDuplicates(plugin.state);
    await plugin.exportGraph();
    assert.strictEqual(JSON.stringify({ ...buildGraph(plugin.state), exportedAt: 0 }), before);
  });
});
