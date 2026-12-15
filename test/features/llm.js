// Feature tests: LLM labelling, regeneration and failure handling. Run alone with `node test/features/llm.js`.
const { run, assert, obsidian, notices, Plugin, buildGraph, D, TODAY, tick, TF, NOTE, setup, tickBox, reply, keys, claude, llmServer, past } = require("./_helpers");

run("features/llm", async (t) => {
  await t("LLM off: no request at all", async () => {
    const { type, el } = await setup("## Tasks\n- [ ] a\n", { llmProvider: "anthropic", llmApiKey: "k" });
    reply(claude({ priority: "high" }));
    await type(NOTE, ["x", "- [ ] lunch"]);
    await tickBox(el.querySelector(".rp-row input"));
    assert.strictEqual(reply.calls.length, 0);
  });
  await t("LLM on: labels the moved task, typed priority wins", async () => {
    const { type, tasks } = await setup(undefined, { llm: true, llmProvider: "anthropic", llmApiKey: "k" });
    reply(claude({ priority: "high", effect: "hunger %% ]gone" }));
    await type(NOTE, ["x", "- [ ] lunch"]);
    assert.ok(tasks().includes("- [ ] lunch %%fx: hunger gone%% [priority:: high]"), tasks());
    const body = JSON.parse(reply.calls[0].body);
    assert.ok(reply.calls[0].headers["x-api-key"] === "k" && body.model === "claude-haiku-5-5" && !("temperature" in body));
    await type(NOTE, ["x", "- [ ] dinner !"]);
    assert.ok(tasks().includes("- [ ] dinner %%fx: hunger gone%% [priority:: medium]"), tasks());
  });
  await t("LLM on: labels a task that stays in the open editor", async () => {
    const { type } = await setup(undefined, { llm: true, llmProvider: "openai", llmApiKey: "k" });
    reply({ choices: [{ message: { content: '{"priority":"low","effect":null}' } }] });
    const lines = await type(TF, ["## Tasks", "- [ ] direct"]);
    assert.strictEqual(lines[1], "- [ ] direct [priority:: low]");
  });
  await t("LLM on: win phrase replaces the title; gemini key stays out of the URL", async () => {
    const { plugin, el } = await setup("## Tasks\n- [ ] lunch\n", { llm: true, llmProvider: "gemini", llmApiKey: "secret" });
    reply({ candidates: [{ content: { parts: [{ text: '{"wins":[{"n":1,"outcome":"Well fed","buff":"Energy for the whole afternoon"}]}' }] } }] });
    await tickBox(el.querySelector(".rp-row input"));
    assert.strictEqual(plugin.state.wins[0].outcome, "Well fed");
    assert.ok(el.querySelector(".rp-win").textContent.includes("Well fed") && !reply.calls[0].url.includes("secret"));
  });
  await t("LLM on: an answer that only repeats the task gives way to the area; history and steps are sent", async () => {
    const { plugin, el } = await setup("## Tasks\n- [ ] gym\n    - [x] warm up\n    - [x] swim\n", { llm: true, llmProvider: "anthropic", llmApiKey: "k",
      _state: { wins: [{ id: "g", day: D(-1), key: "gym", title: "gym", outcome: "gym", path: TF, ts: Date.now() - 86400000 }] } });
    reply(claude({ wins: [{ n: 1, outcome: "Gym.", buff: null, area: "Health" }] }));
    await tickBox(el.querySelector(".rp-row input")); await tick();
    assert.ok(/^1\. gym \[(?:.*; )?done 2 times; steps: warm up, swim\]$/.test(JSON.parse(reply.calls[0].body).messages[0].content), reply.calls[0].body.slice(-120));
    assert.strictEqual(plugin.state.wins.at(-1).outcome, "gym");
    assert.strictEqual(el.querySelector(".rp-win .rp-text").textContent, "Health improved");
    el.querySelector(".rp-win").click(); await tick();
    assert.deepStrictEqual([...el.querySelectorAll(".rp-details > div")].map((d) => d.textContent), ["2nd time in a week", "gym · Health"]);
    el.querySelector(".rp-win").click(); await tick();
    assert.strictEqual(plugin.winLabel({ title: "врач", key: "врач", outcome: "врач" }), "врач", "no English over another script");
  });
  await t("regenerate: requests run in parallel and fill buffs, categories and links", async () => {
    const { plugin } = await setup(undefined, past());
    const seen = llmServer(), steps = [];
    await Promise.all([plugin.regenerate({ tags: true, wins: true, all: true }, (n, all) => steps.push(`${n}/${all}`)), plugin.regenerate()]); // a second press does nothing
    assert.strictEqual(seen.bodies.length, 3 + 5);
    assert.strictEqual(seen.most, 5);
    assert.strictEqual(steps.at(-1), "8/8");
    assert.ok(plugin.state.wins.every((w) => /^B\d$/.test(w.buff)));
    assert.deepStrictEqual([plugin.state.wins[0].outcome, plugin.state.wins[1].outcome], ["own effect", "O1"]);
    const g = buildGraph(plugin.state);
    assert.ok(g.nodes.some((n) => n.id === "cat:Home"));
    assert.ok(!g.nodes.some((n) => /Vibes|Expenses/.test(n.id)), "an invented area or a sloppy yes is refused");
    assert.strictEqual(g.edges.filter((e) => e.type === "RELATED_TO").length, 44); // to t0; unknown numbers and itself ignored
    plugin.addWin({ path: TF }, { key: "t3", title: "t3" }); // won again: no new request
    assert.strictEqual(plugin.state.wins.at(-1).buff, "B3");
    assert.strictEqual(seen.bodies.length, 8);
  });
  await t("regenerate: a failed request keeps the rest; clearing meanwhile brings nothing back; off sends nothing", async () => {
    const a = await setup(undefined, past());
    llmServer({ fail: (system) => /tasks 21 to 40/.test(system) });
    await a.plugin.regenerate();
    assert.deepStrictEqual([a.plugin.state.links.t5.related, a.plugin.state.links.t25.related], [["t0"], []]); // t25: no links, only the area from its win
    assert.ok(notices.some((n) => String(n?.message ?? n).includes("1 of 8")), "says what failed");
    const b = await setup(undefined, past());
    llmServer();
    const run = b.plugin.regenerate();
    await b.plugin.clearLog(); await run;
    assert.deepStrictEqual([b.plugin.state.links, b.plugin.state.wins], [{}, []]);
    const c = await setup(undefined, { ...past(), llm: false });
    const seen = llmServer();
    await c.plugin.regenerate();
    assert.strictEqual(seen.bodies.length, 0);
  });
  await t("regenerate: only what is missing, only one part, or only some tasks", async () => {
    const { plugin } = await setup(undefined, past());
    const seen = llmServer();
    const asks = () => seen.bodies.splice(0).map((b) => (/for tasks/.test(b.system) ? "tags" : "wins")).sort().join();
    for (let i = 0; i < 43; i++) plugin.learn(`t${i}`, { area: "Work", spends: false, subjects: [] }, {});
    plugin.state.wins.slice(0, 40).forEach((w) => { w.buff = "kept"; });
    const plan = plugin.regenPlan({ tags: true, wins: true });
    assert.deepStrictEqual([plan.tags, plan.wins.length, plan.list.length, plan.list[0].key], [2, 5, 45, "t43"]);
    await plugin.regenerate();
    assert.ok(/for tasks 1 to 2 only/.test(seen.bodies[0].system));
    assert.strictEqual(asks(), "tags,wins");
    assert.deepStrictEqual([plugin.state.wins[0].buff, plugin.state.wins[44].buff, plugin.state.links.t0.area, plugin.state.links.t43.area], ["kept", "B4", "Work", "Home"]);
    await plugin.regenerate();
    assert.strictEqual(asks(), "", "nothing is missing any more");
    await plugin.regenerate({ tags: true, all: true });
    assert.strictEqual(asks(), "tags,tags,tags");
    await plugin.regenerate({ wins: true, all: true, keys: ["t3"] });
    assert.strictEqual(asks(), "wins");
    assert.deepStrictEqual([plugin.state.wins[3].buff, plugin.state.wins[2].buff], ["B0", "kept"]);
  });
  await t("LLM: the graph prompt can be changed, the list of areas cannot", async () => {
    const { plugin } = await setup(undefined, past());
    const seen = llmServer();
    await plugin.llm.connect(["a"], 0, 1, {});
    plugin.settings.graphPrompt = "My rules.";
    await plugin.llm.connect(["a"], 0, 1, {});
    await plugin.llm.label("a", TODAY, {});
    const [first, own, label] = seen.bodies.map((b) => b.system);
    assert.ok(first.includes(Plugin.helpers.GRAPH_PROMPT));
    assert.ok(own.includes("My rules.") && !own.includes("Wiki-style") && own.includes("no others: Shelter") && label.includes("My rules."));
  });
  await t("LLM: waits and tries again after a rate limit, but not after other errors", async () => {
    const { plugin } = await setup(undefined, past());
    const waits = [];
    let sent = 0;
    plugin.llm.sleep = async (ms) => { waits.push(ms); plugin.llm.pausedUntil = 0; };
    const answer = (...list) => { sent = 0; waits.length = 0; plugin.llm.pausedUntil = 0; obsidian.requestUrl = async () => list[Math.min(sent++, list.length - 1)]; };
    const good = { status: 200, json: claude({ ok: 1 }) };
    answer({ status: 429, headers: { "Retry-After": "7" } }, { status: 529 }, good);
    assert.deepStrictEqual(await plugin.llm.callJSON("a", "b"), { ok: 1 });
    assert.ok(waits[0] > 6900 && waits[0] < 8100 && waits[1] > 3900 && waits[1] < 5100, String(waits));
    for (const [bad, times] of [[{ status: 429 }, 4], [{ status: 500 }, 1], [{ status: 401 }, 1], [{ status: 429, headers: { "retry-after": "3600" } }, 1]]) {
      answer(bad);
      assert.strictEqual(await plugin.llm.callJSON("a", "b"), null);
      assert.strictEqual(sent, times);
    }
  });
  await t("LLM: a request that never answers is given up", async () => {
    const { plugin } = await setup(undefined, past());
    plugin.llm.timeout = 20;
    obsidian.requestUrl = () => new Promise(() => {});
    assert.strictEqual(await plugin.llm.callJSON("a", "b"), null);
  });
  await t("LLM down or refusing: task and win are kept as typed", async () => {
    for (const fake of [() => reply(null, 500), () => reply({ content: [], stop_reason: "refusal" }), () => { obsidian.requestUrl = async () => { throw new Error("offline"); }; }]) {
      fake();
      const { plugin, type, el, tasks } = await setup("## Tasks\n- [ ] a\n", { llm: true, llmProvider: "anthropic" });
      await type(NOTE, ["x", "- [ ] lunch"]);
      await tickBox(el.querySelector(".rp-row input"));
      assert.ok(/- \[.\] lunch( \[completion|$|\n)/.test(tasks()), tasks());
      assert.strictEqual(plugin.state.wins[0].outcome, "a");
    }
  });
  await t("LLM command line: refused on mobile", async () => {
    const { plugin } = await setup(undefined, { llm: true, llmProvider: "claude-code", llmBridgeMode: "cli" });
    assert.strictEqual(await plugin.llm.callJSON("a", "b"), null);
  });
});
