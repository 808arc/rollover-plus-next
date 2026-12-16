// DAT-01 (#76): task identity through the Tasks plugin `id` / `dependsOn` fields.
// Design: docs/design/dat-01-task-identity.md. Phase 1 = design only: no src change yet.
//
// Two kinds of test:
// - guard(): true on main today and must stay true after DAT-01 (the UI stays as clean as it is).
//   Counted like any test.
// - pending(): encodes the design and fails on main. Each one runs, and is reported as
//   "PENDING (DAT-01 design)", not as a failure, so CI stays green until the owner approves the design.
//   The implementation PR turns them into guards one by one. DAT01_STRICT=1 counts them as failures:
//   `DAT01_STRICT=1 node test/dat-01.js`.
//
// Helpers the design names and the implementation adds (to Plugin.helpers): newTaskId, stripTaskRefs.
// parseLine gains `id` and `dependsOn`. Everything runs on test/mock-obsidian.js; no real vault.
const { assert, obsidian, Plugin, D, TODAY, tick, TF, NOTE, fakeEditor, setup, tickBox, mergeState, withTasks, inWindow } = require("./features/_helpers");
const { parseLine, parseTasks, rebuildBody, completedLines, buildGraph } = Plugin.helpers;

const STRICT = Boolean(process.env.DAT01_STRICT);
let pass = 0, fail = 0, waiting = 0;
const first = (e) => String(e?.message || e).split("\n")[0].slice(0, 160);
async function guard(name, fn) {
  try { await fn(); pass++; }
  catch (e) { fail++; console.log("FAIL", name, "\n  ", String(e?.stack).split("\n").slice(0, 8).join("\n   ")); }
}
async function pending(name, fn) {
  try { await fn(); console.log("PENDING (DAT-01 design), already passes:", name); waiting++; }
  catch (e) {
    if (STRICT) { fail++; console.log("FAIL", name, "\n  ", String(e?.stack).split("\n").slice(0, 8).join("\n   ")); }
    else { waiting++; console.log("PENDING (DAT-01 design)", name, "--", first(e)); }
  }
}

const ID = /\[id:: ([A-Za-z0-9_-]+)\]/u;
const idOf = (line) => line.match(ID)?.[1] || null;
const helper = (name) => {
  const f = Plugin.helpers[name];
  assert.strictEqual(typeof f, "function", `Plugin.helpers.${name} is not there yet`);
  return f;
};
// Bytes for newTaskId that spell `word` (a-z0-9 as 0-35), so a collision can be forced.
const spell = (...words) => {
  const queue = words.flatMap((w) => [...w].map((c) => "abcdefghijklmnopqrstuvwxyz0123456789".indexOf(c)));
  return (n) => Uint8Array.from(queue.splice(0, n));
};
// The block and the full list as the user sees them. data-key holds the task reference (title key today,
// id after DAT-01): it is not visible, so it is masked.
const shot = (el) => el.innerHTML.replace(/ data-key="[^"]*"/g, "");

(async () => {
  // ------------------------------------------------------------------ reading the fields
  await pending("parse: [id:: ] and [dependsOn:: ] are read, in [] and () form", () => {
    const a = parseLine("- [ ] call mom [id:: k3x9q2]", 0, "x");
    const b = parseLine("- [ ] pay rent [dependsOn:: k3x9q2, ab_1-2]", 0, "x");
    const c = parseLine("- [ ] pay rent (id:: z9) (dependsOn:: k3x9q2)", 0, "x");
    assert.deepStrictEqual([a.id, a.dependsOn], ["k3x9q2", []]);
    assert.deepStrictEqual([b.id, b.dependsOn], [null, ["k3x9q2", "ab_1-2"]]);
    assert.deepStrictEqual([c.id, c.dependsOn, c.title], ["z9", ["k3x9q2"], "pay rent"]);
  });
  await pending("parse: emoji 🆔 and ⛔ are read too (Tasks emoji format), never written", () => {
    const a = parseLine("- [ ] do this first 🆔 abcdef", 0, "x");
    const b = parseLine("- [ ] then this ⛔️ abcdef,ghijkl 📅 2026-12-20", 0, "x");
    assert.deepStrictEqual([a.id, a.title], ["abcdef", "do this first"]);
    assert.deepStrictEqual([b.dependsOn, b.title], [["abcdef", "ghijkl"], "then this"]);
  });
  await guard("parse: Dataview id/dependsOn never reach the title (hidden today, stays hidden)", () => {
    const t = parseLine("- [ ] call mom [scheduled:: 2026-12-20] [id:: k3x9q2] [dependsOn:: ab12cd]", 0, "x");
    assert.strictEqual(t.title, "call mom");
    assert.strictEqual(t.key, "call mom");
  });
  await pending("parse: an id that is not in the Tasks charset is ignored", () => {
    assert.strictEqual(parseLine("- [ ] x [id:: a b]", 0, "x").id, null);
    assert.strictEqual(parseLine("- [ ] x [id:: a.b]", 0, "x").id, null);
  });

  // ------------------------------------------------------------------ the generator
  await pending("newTaskId: 6 characters a-z0-9, the shape Tasks generates", () => {
    const newTaskId = helper("newTaskId");
    for (let i = 0; i < 200; i++) assert.match(newTaskId(new Set()), /^[a-z0-9]{6}$/u);
  });
  await pending("newTaskId: a taken id is never returned; it draws again", () => {
    const newTaskId = helper("newTaskId");
    assert.strictEqual(newTaskId(new Set(["aaaaaa"]), spell("aaaaaa", "bbbbbb")), "bbbbbb");
  });
  await pending("newTaskId: after many collisions the id grows to 8 characters", () => {
    const newTaskId = helper("newTaskId");
    const taken = { has: () => true }; // everything of length 6 is taken
    const longer = { has: (id) => id.length === 6 };
    assert.throws(() => newTaskId(taken), /no free id/u);
    assert.match(newTaskId(longer), /^[a-z0-9]{8}$/u);
  });

  // ------------------------------------------------------------------ keeping the fields when we rewrite a line
  await guard("edit: an Inbox edit keeps [id:: ] and [dependsOn:: ] (today and after)", () => {
    const body = "call mom [id:: k3x9q2] [dependsOn:: ab12cd]";
    const out = rebuildBody(body, "call mum", {});
    assert.ok(out.includes("[id:: k3x9q2]") && out.includes("[dependsOn:: ab12cd]"), out);
    assert.ok(out.startsWith("call mum"), out);
  });
  await pending("edit: an Inbox edit keeps emoji 🆔/⛔ and the (id:: ) form, now hidden from the title", () => {
    const t = parseLine("- [ ] call mom 🆔 abcdef ⛔ ghijkl", 0, "x");
    assert.strictEqual(t.title, "call mom");
    const out = rebuildBody(t.body, "call mum", {});
    assert.ok(out.includes("🆔 abcdef") && out.includes("⛔ ghijkl"), out);
    const p = parseLine("- [ ] call mom (id:: z9)", 0, "x");
    assert.ok(rebuildBody(p.body, "call mum", {}).includes("(id:: z9)"));
  });
  await pending("repeat: the next occurrence has no id and no dependsOn (as Tasks does); the done line keeps its id", () => {
    const t = parseLine("- [ ] gym [repeat:: every day] [id:: k3x9q2] [dependsOn:: ab12cd]", 0, "x");
    const [done, next] = completedLines(t, TODAY, true);
    assert.ok(done.includes("[id:: k3x9q2]"), done);
    assert.ok(!/\[(id|dependsOn)::/u.test(next), next);
  });
  await pending("repeat via Tasks: a next occurrence that still carries our id (emoji-format Tasks) loses it", async () => {
    const line = `- [ ] run [repeat:: every week] [scheduled:: ${D(-1)}] [id:: k3x9q2]`;
    // Tasks set to emoji format reads [id:: ] as description text and copies it to the next line.
    const x = await withTasks(line, (l) => `${l.replace(D(-1), D(6))}\n${l.replace("[ ]", "[x]")} ✅ ${TODAY}`);
    await tickBox(x.el.querySelector(".rp-row input"));
    const [next, done] = x.lines();
    assert.ok(!next.includes("[id::"), next);
    assert.strictEqual(idOf(done), "k3x9q2");
  });

  // ------------------------------------------------------------------ when an id is written
  await guard("lazy: capture and rollover do not add ids", async () => {
    const x = await setup("## Tasks\n- [ ] a\n");
    await x.type(NOTE, ["- [ ] call mom"]);
    assert.ok(x.tasks().includes("call mom"), x.tasks());
    assert.ok(!(x.tasks() + x.get(NOTE)).includes("[id::"), x.tasks());
  });
  await pending("lazy: finishing in the Inbox writes the id in the same edit as the tick", async () => {
    const { el, tasks, plugin } = await setup("## Tasks\n- [ ] call mom\n- [ ] b\n");
    await tickBox(el.querySelector(".rp-row input"));
    const done = tasks().split("\n").find((l) => l.startsWith("- [x] call mom"));
    assert.ok(idOf(done), tasks());
    assert.ok(tasks().includes("\n- [ ] b\n"), "other lines untouched");
    assert.strictEqual(plugin.state.wins[0].task, idOf(done), "the win points to the task by id (field `task`)");
  });
  await guard("lazy: a line that already has an id keeps it; no second id", async () => {
    const { el, tasks } = await setup("## Tasks\n- [ ] call mom 🆔 abcdef\n");
    await tickBox(el.querySelector(".rp-row input"));
    assert.ok(!tasks().includes("[id::"), tasks());
    assert.ok(tasks().includes("🆔 abcdef"), tasks());
  });
  await pending("uniqueness: an id that Tasks already knows (queryTasks) is not reused", async () => {
    const newTaskId = helper("newTaskId");
    const x = await setup("## Tasks\n- [ ] call mom\n");
    const queries = [];
    x.app.plugins.plugins = { "obsidian-tasks-plugin": { apiV1: { queryTasks: (q) => { queries.push(q); return [Object.freeze({ id: "aaaaaa", dependsOn: [] })]; } } } };
    const taken = await x.plugin.takenIds();
    assert.ok(taken.has("aaaaaa"), "ids from queryTasks are taken");
    assert.ok(queries.length === 1 && /has id/u.test(queries[0]), queries.join("|"));
    assert.strictEqual(newTaskId(taken, spell("aaaaaa", "bbbbbb")), "bbbbbb");
  });
  await pending("uniqueness: without Tasks, ids in vault notes are taken", async () => {
    const x = await setup("## Tasks\n- [ ] call mom\n");
    await x.app.vault.create("Other.md", "- [ ] x [id:: aaaaaa]\n- [ ] y 🆔 cccccc\n");
    const taken = await x.plugin.takenIds();
    assert.ok(taken.has("aaaaaa") && taken.has("cccccc"), [...taken].join());
  });
  await pending("queryTasks: missing, throwing or cold (empty) falls back to our own scan, no notice", async () => {
    for (const api of [{}, { queryTasks: () => { throw new Error("bad global query"); } }, { queryTasks: () => [] }]) {
      const x = await setup("## Tasks\n- [ ] call mom\n");
      await x.app.vault.create("Other.md", "- [ ] x [id:: aaaaaa]\n");
      x.app.plugins.plugins = { "obsidian-tasks-plugin": { apiV1: api } };
      assert.ok((await x.plugin.takenIds()).has("aaaaaa"));
    }
  });

  // ------------------------------------------------------------------ same title, two tasks (the DoD)
  await pending("same title: finishing both 'call mom' gives two wins", async () => {
    const { el, plugin } = await setup("## Tasks\n- [ ] call mom\n- [ ] call mom\n");
    await tickBox(el.querySelector(".rp-row input"));
    await tickBox(el.querySelector(".rp-row input"));
    assert.strictEqual(plugin.state.wins.length, 2);
  });
  await pending("same title: undo of one leaves the other's win", async () => {
    const { el, plugin, app, tasks } = await setup("## Tasks\n- [ ] call mom\n- [ ] call mom\n");
    const file = app.vault.getAbstractFileByPath(TF);
    await tickBox(el.querySelector(".rp-row input"));
    const between = tasks();
    await tickBox(el.querySelector(".rp-row input"));
    await plugin.undo([{ file, content: between }]);
    assert.strictEqual(plugin.state.wins.length, 1);
  });
  await pending("same title: unticking one in the note drops only its own win", async () => {
    const { plugin, app } = await setup();
    const file = app.vault.getAbstractFileByPath(TF);
    const lines = ["- [ ] call mom", "- [ ] call mom"];
    const editor = fakeEditor(lines);
    plugin.doneSeen.set(TF, plugin.doneCounts(editor.getValue()));
    lines[0] = "- [x] call mom"; await plugin.scanCompletions(editor, file);
    lines[1] = lines[1].replace("[ ]", "[x]"); await plugin.scanCompletions(editor, file);
    assert.strictEqual(plugin.state.wins.length, 2);
    const ids = lines.map(idOf);
    assert.ok(ids[0] && ids[1] && ids[0] !== ids[1], lines.join("|"));
    lines[0] = lines[0].replace("[x]", "[ ]"); await plugin.scanCompletions(editor, file);
    assert.deepStrictEqual(plugin.state.wins.map((w) => w.task), [ids[1]]);
  });

  // ------------------------------------------------------------------ Trail
  await pending("Trail: two tasks with one title and two ids are two task nodes", () => {
    const events = [
      { ts: 1, day: TODAY, type: "completed", key: "call mom", task: "aaaaaa", title: "call mom", path: TF },
      { ts: 2, day: TODAY, type: "completed", key: "call mom", task: "bbbbbb", title: "call mom", path: TF },
    ];
    const g = buildGraph({ events, wins: [], links: {}, topics: {} });
    assert.strictEqual(g.nodes.filter((n) => n.type === "Task").length, 2);
  });
  await pending("Trail: a rename by hand in the note (no edited event) keeps one node when the id is the same", () => {
    const events = [
      { ts: 1, day: TODAY, type: "created", key: "call mom", task: "aaaaaa", title: "call mom", path: TF },
      { ts: 2, day: TODAY, type: "completed", key: "call mum", task: "aaaaaa", title: "call mum", path: TF },
    ];
    const tasks = buildGraph({ events, wins: [], links: {}, topics: {} }).nodes.filter((n) => n.type === "Task");
    assert.deepStrictEqual(tasks.map((n) => n.label), ["call mum"]);
  });
  await guard("Trail: legacy title-keyed events still give their task node", () => {
    const events = [{ ts: 1, day: TODAY, type: "completed", key: "call mom", title: "call mom", path: TF }];
    const g = buildGraph({ events, wins: [], links: {}, topics: {} });
    assert.strictEqual(g.nodes.filter((n) => n.type === "Task").length, 1);
  });

  // ------------------------------------------------------------------ lazy re-keying of old history
  await pending("re-key: one open task with that title: its old events and wins get the id", async () => {
    const old = { ts: 1, day: D(-2), type: "created", key: "call mom", title: "call mom", path: TF };
    const { el, plugin, tasks } = await setup("## Tasks\n- [ ] call mom\n", { _state: { events: [old], wins: [] } });
    await tickBox(el.querySelector(".rp-row input"));
    const id = idOf(tasks());
    assert.strictEqual(plugin.state.events.find((e) => e.ts === 1).task, id);
  });
  await pending("re-key: two open tasks with that title: old entries are left on the title", async () => {
    const old = { ts: 1, day: D(-2), type: "created", key: "call mom", title: "call mom", path: TF };
    const { el, plugin } = await setup("## Tasks\n- [ ] call mom\n- [ ] call mom\n", { _state: { events: [old], wins: [] } });
    await tickBox(el.querySelector(".rp-row input"));
    const e = plugin.state.events.find((x) => x.ts === 1);
    assert.strictEqual(e.task, undefined);
    assert.ok(plugin.state.events.some((x) => x.type === "completed" && x.task), "the new event has the id");
  });

  // ------------------------------------------------------------------ sync
  await pending("sync: a win without id (old device) and the same win with id (new device) merge into one", () => {
    const a = { wins: [{ id: "w1", day: TODAY, key: "call mom", title: "call mom", outcome: "call mom", path: TF, ts: 5 }] };
    const b = { wins: [{ id: "w1", day: TODAY, key: "call mom", task: "aaaaaa", title: "call mom", outcome: "call mom", path: TF, ts: 5 }] };
    const m = mergeState(a, b);
    assert.strictEqual(m.wins.length, 1);
    assert.strictEqual(m.wins[0].task, "aaaaaa");
    assert.deepStrictEqual(mergeState(b, a).wins, m.wins, "order does not matter");
  });
  await pending("sync: two wins for two same-title tasks (two ids) both stay", () => {
    const w = (task, ts) => ({ id: `w-${task}`, day: TODAY, key: "call mom", task, title: "call mom", outcome: "call mom", path: TF, ts });
    assert.strictEqual(mergeState({ wins: [w("aaaaaa", 1)] }, { wins: [w("bbbbbb", 2)] }).wins.length, 2);
  });
  await guard("sync: an event re-keyed on one device and not on the other is still one event", () => {
    const e = { ts: 1, day: TODAY, type: "created", key: "call mom", title: "call mom", path: TF };
    assert.strictEqual(mergeState({ events: [e] }, { events: [{ ...e, task: "aaaaaa" }] }).events.length, 1);
  });

  // ------------------------------------------------------------------ the UI stays as clean as it is
  const LINES = ["call mom", "pay rent", "water plants", "buy milk", "gym", "read", "walk"];
  const plain = `## Tasks\n${LINES.map((l) => `- [ ] ${l}`).join("\n")}\n`;
  const dataview = `## Tasks\n${LINES.map((l, i) => `- [ ] ${l} [id:: id${i}aaa]${i ? ` [dependsOn:: id${i - 1}aaa]` : ""}`).join("\n")}\n`;
  const emoji = `## Tasks\n${LINES.map((l, i) => `- [ ] ${l} 🆔 id${i}aaa${i ? ` ⛔ id${i - 1}aaa` : ""}`).join("\n")}\n`;
  const views = async (content) => {
    const x = await setup(content);
    await tickBox(x.el.querySelector(".rp-row input")); // one win, so Wins has a row
    let full = "";
    await inWindow(x.el, 0, async (w) => { full = shot(w); });
    return { block: shot(x.el), full, text: x.el.textContent + full };
  };
  await guard("UI: Inbox, Wins and full list look the same with Dataview id/dependsOn fields", async () => {
    const a = await views(plain), b = await views(dataview);
    assert.strictEqual(b.block, a.block);
    assert.strictEqual(b.full, a.full);
    assert.ok(!/id::|dependsOn::|id\daaa/u.test(b.text), b.text);
  });
  await pending("UI: Inbox, Wins and full list look the same with emoji 🆔/⛔ fields", async () => {
    const a = await views(plain), c = await views(emoji);
    assert.ok(!/🆔|⛔|id\daaa/u.test(c.text), c.text);
    assert.strictEqual(c.block, a.block);
    assert.strictEqual(c.full, a.full);
  });
  await pending("UI: no Tasks modal is opened by our flows", async () => {
    const calls = [];
    const x = await setup("## Tasks\n- [ ] call mom\n- [ ] b\n");
    x.app.plugins.plugins = { "obsidian-tasks-plugin": { apiV1: {
      createTaskLineModal: async () => { calls.push("create"); return ""; },
      editTaskLineModal: async () => { calls.push("edit"); return ""; },
      executeToggleTaskDoneCommand: (l) => `${l.replace("[ ]", "[x]")} ✅ ${TODAY}`,
      queryTasks: () => [],
    } } };
    await tickBox(x.el.querySelector(".rp-row input"));
    const row = x.el.querySelector(".rp-row .rp-text");
    row.dispatchEvent(new window.MouseEvent("dblclick", { bubbles: true })); await tick();
    assert.deepStrictEqual(calls, []);
    assert.ok(idOf(x.tasks()), "and the finished task has its id"); // pending part: the id write
  });

  // ------------------------------------------------------------------ helpers that stay pure
  await pending("stripTaskRefs: removes id and dependsOn in every form, keeps the rest", () => {
    const stripTaskRefs = helper("stripTaskRefs");
    assert.strictEqual(stripTaskRefs("gym [repeat:: every day] [id:: a1] (dependsOn:: b2) 🆔 c3 ⛔️ d4,e5 📅 2026-12-20"), "gym [repeat:: every day] 📅 2026-12-20");
  });
  await guard("parseTasks: subtasks with ids are still subtasks of their task", () => {
    const [t] = parseTasks("- [ ] trip [id:: aaaaaa]\n    - [ ] pack [id:: bbbbbb]\n", "x");
    assert.deepStrictEqual([t.title, t.children.map((c) => c.title)], ["trip", ["pack"]]);
  });

  void obsidian;
  console.log(`dat-01: ${pass} passed, ${fail} failed${STRICT ? "" : `, ${waiting} pending (DAT-01 design)`}`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.log("CRASH", e); process.exit(1); });
