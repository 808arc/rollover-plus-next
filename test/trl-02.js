// TRL-02: what the user set by hand in Trail (`fixed`) survives every LLM path: Regenerate (full redo, only gaps,
// only some tasks), per-task learning when a task is typed, and win phrases. Each edit is made by hand first, then
// the mocked LLM answers the opposite. No network: obsidian.requestUrl is replaced, the key is a dummy.
const { run, assert, obsidian, Plugin, setup, claude, tick, TODAY, TF, NOTE } = require("./features/_helpers");
const { buildGraph, categorize, topicPath } = Plugin.helpers;

const TITLES = ["pay phone bill", "call mom", "pack luggage", "check baggage", "buy milk", "visit grandma", "fix laptop"];
const events = () => TITLES.map((title, i) => ({ ts: i + 1, day: TODAY, type: "created", key: title, title, path: TF }));
const settings = () => ({ llm: true, llmProvider: "anthropic", llmApiKey: "sk-test-000", _state: { events: events(), wins: [] } });

// What the LLM found before any hand edit.
const TOPICS = {
  phone: { parent: "device", area: "Utilities" }, device: { parent: null, area: "Utilities" }, laptop: { parent: "device", area: "Work" },
  mom: { parent: null, area: "Personal" }, family: { parent: null, area: "Personal" }, grandma: { parent: "family", area: "Personal" },
  luggage: { parent: null, area: "Treats" }, baggage: { parent: null, area: "Treats" }, milk: { parent: null, area: "Food" },
};
const FIRST = {
  "pay phone bill": { area: "Utilities", spends: true, subjects: ["phone"] },
  "call mom": { area: "Personal", spends: false, subjects: ["mom"] },
  "pack luggage": { area: "Treats", spends: false, subjects: ["luggage"] },
  "check baggage": { area: "Treats", spends: false, subjects: ["baggage"] },
  "buy milk": { area: "Food", spends: true, subjects: ["milk"] },
  "visit grandma": { area: "Personal", spends: false, subjects: ["grandma"] },
  "fix laptop": { area: "Work", spends: false, subjects: ["laptop"] },
};

// The LLM later disagrees with every hand edit below.
const AGAINST = {
  task: { short: "other", action: "do", area: "Work", spends: true, subjects: ["device", "baggage"] },
  topics: [
    { name: "phone", parent: "device", area: "Work" }, { name: "device", parent: null, area: "Work" },
    { name: "mom", parent: null, area: "Work" }, { name: "family", parent: "mom", area: "Work" },
    { name: "grandma", parent: "mom", area: "Work" }, { name: "luggage", parent: "baggage", area: "Work" },
    { name: "baggage", parent: "bag", area: "Work" }, { name: "bag", parent: null, area: "Work" },
    { name: "aunt", parent: null, area: "Work" }, { name: "laptop", parent: null, area: "Work" },
  ],
};
const llm = (delay = 10) => {
  const asked = { connect: 0, label: 0, wins: 0, names: 0 };
  obsidian.requestUrl = async (req) => {
    const { system, messages } = JSON.parse(req.body);
    await tick(delay);
    if (system.startsWith("Translate")) {
      asked.names++;
      return { status: 200, json: claude({ names: messages[0].content.split("\n").map((l) => ({ n: parseInt(l, 10), name: "Слово" })) }) };
    }
    if (system.includes("Find duplicates")) return { status: 200, json: claude({ same: [[1, 2], [3, 4]] }) };
    const range = system.match(/for tasks (\d+) to (\d+) only/);
    const subjects = AGAINST.topics;
    if (range) {
      asked.connect++;
      const tasks = Array.from({ length: range[2] - range[1] + 1 }, (_, i) => ({ n: +range[1] + i, ...AGAINST.task, related: [1, 2, 3] }));
      return { status: 200, json: claude({ tasks, subjects }) };
    }
    if (system.includes("The user finished")) {
      asked.wins++;
      const wins = messages[0].content.split("\n").map((_, i) => ({ n: i + 1, ...AGAINST.task, outcome: "Done", buff: "Nice" }));
      return { status: 200, json: claude({ wins, subjects }) };
    }
    asked.label++;
    return { status: 200, json: claude({ priority: null, effect: null, ...AGAINST.task, topics: subjects }) };
  };
  return asked;
};

// The graph as the user sees it, for one task: its area path, its tags and what it was merged into.
const taskView = (plugin, key) => {
  const { links, topics } = plugin.state;
  const g = buildGraph(plugin.state);
  const about = g.edges.filter((e) => e.source === `task:${key}` && e.type === "ABOUT").map((e) => e.target).sort();
  const { path, area, spends } = categorize(key, key, links, topics);
  return { path, area, spends, about, same: g.nodes.find((n) => n.id === `task:${key}`)?.meta.same || null };
};
const tagView = (plugin, id) => topicPath(id, plugin.state.topics);

// Every hand edit Trail offers, made through the same plugin methods as its buttons.
const HAND = [
  { name: "area of a task (Area…)", edit: (p) => p.fixTask("call mom", "call mom", { area: "Health" }), check: (p) => assert.deepStrictEqual(taskView(p, "call mom").area, "Health") },
  { name: "no area for a task (Area… None)", edit: (p) => p.fixTask("fix laptop", "fix laptop", { area: null }), check: (p) => assert.strictEqual(taskView(p, "fix laptop").area, null) },
  { name: "not an expense", edit: (p) => p.fixTask("buy milk", "buy milk", { spends: false }), check: (p) => assert.strictEqual(taskView(p, "buy milk").spends, false) },
  { name: "mark as expense", edit: (p) => p.fixTask("call mom", "call mom", { spends: true }), check: (p) => assert.strictEqual(taskView(p, "call mom").spends, true) },
  { name: "tag removed from a task (Tags…)", edit: (p) => p.toggleSubject("pay phone bill", "pay phone bill", "phone", "Utilities"),
    check: (p) => assert.deepStrictEqual(taskView(p, "pay phone bill").about, []) },
  { name: "tag added to a task (Tags…)", edit: (p) => p.toggleSubject("buy milk", "buy milk", "luggage", "Food"),
    check: (p) => assert.deepStrictEqual(taskView(p, "buy milk").about.map((id) => id.replace(/^topic:/, "")).sort(), ["luggage", "milk"]) },
  { name: "new tag typed by hand (Tags… New tag)", edit: (p) => p.toggleSubject("visit grandma", "visit grandma", "aunt", "Personal"),
    check: (p) => { assert.deepStrictEqual(tagView(p, "aunt"), { area: "Personal", chain: ["aunt"], fixed: true }); assert.ok(taskView(p, "visit grandma").about.includes("topic:aunt")); } },
  { name: "tag moved under an area (Move to…)", edit: (p) => p.moveTopic("phone", { area: "Finances" }),
    check: (p) => assert.deepStrictEqual(tagView(p, "phone"), { area: "Finances", chain: ["phone"], fixed: true }) },
  { name: "tag moved under another tag (Move to…)", edit: (p) => p.moveTopic("mom", { parent: "family" }),
    check: (p) => assert.deepStrictEqual(tagView(p, "mom"), { area: "Personal", chain: ["family", "mom"], fixed: true }) },
  { name: "parent of a tag set by hand", edit: (p) => p.moveTopic("laptop", { parent: "device" }),
    check: (p) => assert.deepStrictEqual(tagView(p, "laptop"), { area: "Utilities", chain: ["device", "laptop"], fixed: true }) },
  { name: "tags merged (Merge into…)", edit: (p) => p.mergeTopic("baggage", "luggage"),
    check: (p) => { assert.deepStrictEqual(tagView(p, "baggage"), { area: "Treats", chain: ["luggage"], fixed: true }); assert.deepStrictEqual(tagView(p, "luggage").chain, ["luggage"]); } },
  { name: "tags merged from the Same thing? block", edit: (p) => p.mergePair({ from: { kind: "tag", id: "topic:grandma", name: "grandma" }, into: { kind: "tag", id: "topic:family", name: "family" } }),
    check: (p) => assert.deepStrictEqual(tagView(p, "grandma"), { area: "Personal", chain: ["family"], fixed: true }) },
  { name: "tag separated again (Separate)", edit: (p) => { p.mergeTopic("baggage", "luggage"); p.splitTopic("baggage"); },
    check: (p) => assert.deepStrictEqual(tagView(p, "baggage"), { area: "Treats", chain: ["baggage"], fixed: true }) },
  { name: "tasks merged (Merge)", edit: (p) => p.mergePair({ from: { kind: "task", keys: ["check baggage"], name: "check baggage" }, into: { kind: "task", keys: ["pack luggage"], name: "pack luggage" } }),
    check: (p) => assert.strictEqual(taskView(p, "check baggage").same, "pack luggage") },
  { name: "tasks separated (Separate)", edit: (p) => { p.mergePair({ from: { kind: "task", keys: ["check baggage"] }, into: { kind: "task", keys: ["pack luggage"] } }); p.splitTask("check baggage"); },
    check: (p) => { assert.strictEqual(taskView(p, "check baggage").same, null); assert.ok(p.state.pairs["task:check baggage = task:pack luggage"].no); } },
  { name: "pair kept apart (Keep both)", edit: (p) => p.keepBoth("topic:luggage", "topic:baggage"),
    check: (p) => assert.strictEqual(p.state.pairs["topic:baggage = topic:luggage"].no, true) },
];

// The LLM paths. Each gets a fresh plugin with the first answers learned and the hand edit made.
const PATHS = [
  ["Regenerate everything", (p) => p.regenerate({ tags: true, wins: true, all: true })],
  ["Regenerate only these tasks (since 0)", (p) => p.regenerate({ tags: true, wins: true, all: true, keys: TITLES })],
  ["Regenerate gaps", (p) => { for (const k of TITLES) if (p.state.links[k]) p.state.links[k].short = undefined; return p.regenerate({ tags: true, wins: true }); }],
  ["learning a typed task", async (p) => { for (const title of TITLES) await p.labelTask({ getValue: () => "" }, { file: null }, { path: NOTE }, `- [ ] ${title}`); }],
  ["win phrases", (p) => { p.state.wins = TITLES.map((t, i) => ({ id: `w${i}`, day: TODAY, key: t, title: t, outcome: t, path: TF, ts: i + 1 })); return p.regenerate({ wins: true, all: true }); }],
];

async function prepared(edit) {
  const x = await setup(undefined, settings());
  const { plugin } = x;
  for (const [key, said] of Object.entries(FIRST)) plugin.learn(key, { ...said, short: key, action: key.split(" ")[0] }, TOPICS);
  await tick(5);
  edit(plugin);
  await plugin.committing;
  await tick(5);
  return x;
}

run("trl-02", async (t) => {
  for (const hand of HAND) {
    for (const [path, act] of PATHS) {
      await t(`${hand.name} survives ${path}`, async () => {
        const { plugin } = await prepared(hand.edit);
        hand.check(plugin); // holds before
        const asked = llm();
        await act(plugin);
        assert.ok(asked.connect + asked.label + asked.wins > 0, "the LLM was asked");
        hand.check(plugin);
      });
    }
  }

  await t("a task renamed by hand keeps its hand edits, and Regenerate keeps them on the new text", async () => {
    const { plugin } = await prepared((p) => { p.fixTask("call mom", "call mom", { area: "Health", subjects: ["family"] }); p.fixTask("check baggage", "check baggage", { same: "call mom" }); });
    plugin.renameLinks("call mom", "call my mom");
    plugin.state.events.push({ ts: 99, day: TODAY, type: "edited", key: "call my mom", title: "call my mom", was: "call mom", path: TF });
    llm();
    await plugin.regenerate({ tags: true, wins: true, all: true });
    const v = taskView(plugin, "call my mom");
    assert.deepStrictEqual([v.area, v.about], ["Health", ["topic:family"]]);
    assert.strictEqual(plugin.state.links["check baggage"].fixed.same, "call my mom");
  });

  await t("hand edits made while Regenerate waits for the LLM are kept", async () => {
    const { plugin } = await prepared(() => {});
    llm();
    const running = plugin.regenerate({ tags: true, wins: true, all: true });
    await tick(2);
    plugin.fixTask("call mom", "call mom", { area: "Health" });
    plugin.moveTopic("phone", { area: "Finances" });
    plugin.mergeTopic("baggage", "luggage");
    await running;
    assert.strictEqual(taskView(plugin, "call mom").area, "Health");
    assert.deepStrictEqual(tagView(plugin, "phone"), { area: "Finances", chain: ["phone"], fixed: true });
    assert.deepStrictEqual(tagView(plugin, "baggage").chain, ["luggage"]);
  });

  await t("Go back while Regenerate waits: answers asked for the old graph are not written over it", async () => {
    const { plugin } = await prepared((p) => p.moveTopic("phone", { area: "Finances" }));
    const version = JSON.parse(JSON.stringify({ at: Date.now() - 1000, message: "x", links: plugin.state.links, topics: plugin.state.topics, names: {}, pairs: {} }));
    llm();
    const running = plugin.regenerate({ tags: true, wins: true, all: true });
    await tick(2);
    await plugin.restoreGraph(version);
    const after = JSON.stringify([plugin.state.links, plugin.state.topics]);
    await running;
    assert.strictEqual(JSON.stringify([plugin.state.links, plugin.state.topics]), after, "the graph the user went back to stays");
  });

  // Answers asked for before Go back or Clear log are dropped on every path, not only Regenerate's tags.
  const versionOf = (plugin) => JSON.parse(JSON.stringify({ at: Date.now() - 1000, message: "x", links: plugin.state.links, topics: plugin.state.topics, names: plugin.state.names, pairs: {} }));
  const graphOf = (plugin) => JSON.stringify([plugin.state.links, plugin.state.topics, plugin.state.names]);
  const typed = (plugin, title) => plugin.labelTask({ getValue: () => "" }, { file: null }, { path: NOTE }, `- [ ] ${title}`);

  await t("learning a typed task: an answer that arrives after Go back is not written over the version", async () => {
    const { plugin } = await prepared(() => {});
    const asked = llm(80);
    const waiting = typed(plugin, "call mom");
    await tick(5);
    await plugin.restoreGraph(versionOf(plugin));
    const after = graphOf(plugin);
    await waiting;
    assert.strictEqual(asked.label, 1);
    assert.strictEqual(graphOf(plugin), after);
    assert.deepStrictEqual([plugin.state.links["call mom"].area, plugin.state.links["call mom"].subjects], ["Personal", ["mom"]]);
  });

  await t("learning a typed task: an answer that arrives after Clear log brings nothing back", async () => {
    const { plugin } = await prepared(() => {});
    const asked = llm(80);
    const waiting = typed(plugin, "call mom");
    await tick(5);
    await plugin.clearLog();
    await waiting;
    assert.strictEqual(asked.label, 1);
    assert.deepStrictEqual([plugin.state.links, plugin.state.topics], [{}, {}]);
  });

  const withWins = (plugin) => { plugin.state.wins = ["call mom", "new thing"].map((t, i) => ({ id: `w${i}`, day: TODAY, key: t, title: t, outcome: t, path: TF, ts: i + 1 })); };
  const winsOf = (plugin) => plugin.state.wins.map((w) => [w.outcome, w.buff || null, w.describedAt || null]);

  await t("win phrases: an answer that arrives after Go back is dropped", async () => {
    const { plugin } = await prepared(withWins);
    assert.strictEqual(plugin.settings.winPhrases, true);
    const asked = llm(80);
    const running = plugin.regenerate({ wins: true, all: true });
    await tick(5);
    await plugin.restoreGraph(versionOf(plugin));
    const after = graphOf(plugin);
    await running;
    assert.strictEqual(asked.wins, 1, "the request was out before Go back");
    assert.deepStrictEqual(winsOf(plugin), [["call mom", null, null], ["new thing", null, null]]);
    assert.strictEqual(graphOf(plugin), after, "no tags learned for the new task either");
  });

  await t("win phrases: after Go back during the tags, the wins are not even asked for", async () => {
    const { plugin } = await prepared(withWins);
    const asked = llm(80);
    const running = plugin.regenerate({ tags: true, wins: true, all: true });
    await tick(5);
    await plugin.restoreGraph(versionOf(plugin));
    await running;
    assert.deepStrictEqual([asked.connect, asked.wins], [1, 0]);
    assert.deepStrictEqual(winsOf(plugin), [["call mom", null, null], ["new thing", null, null]]);
  });

  await t("names in another language: an answer that arrives after Go back is not written over the version", async () => {
    const { plugin } = await prepared(() => {});
    plugin.settings.graphLanguage = "Українська";
    const asked = llm(80);
    const renaming = plugin.renameGraph({ all: true });
    await tick(5);
    await plugin.restoreGraph(versionOf(plugin));
    await renaming;
    assert.strictEqual(asked.names, 1);
    assert.deepStrictEqual(plugin.state.names, {});
    // and without Go back the same answer is kept, so the test above proves the guard
    await plugin.renameGraph({ all: true });
    assert.ok(Object.keys(plugin.state.names).length > 0);
  });
});
