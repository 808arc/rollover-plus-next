// DAT-01 (#76): task identity through the Tasks plugin `id` / `dependsOn` fields.
// Design: docs/design/dat-01-task-identity.md. Phase 1 = design only: no src change yet.
//
// Two kinds of test:
// - guard(): true on main today and must stay true after DAT-01 (the UI stays as clean as it is).
//   Counted like any test.
// - pending(): encodes the design and fails on main. Each one runs, and a failure is reported as
//   "PENDING (DAT-01 design)", not counted, so CI stays green until the owner approves the design.
//   Strict xfail: a pending test that passes FAILS the run. The PR that makes it pass must turn it into
//   a guard in the same commit. DAT01_STRICT=1 also counts pending failures: `DAT01_STRICT=1 node test/dat-01.js`.
//   DAT-01g removes pending() once every test is a guard.
//
// Names the design gives the implementation: Plugin.helpers.newTaskId, stripTaskRefs, setTaskId; parseLine `id` and
// `dependsOn`; plugin.takenIds(); state.aliases; the field `task` (the Tasks id) on events and wins.
// Everything runs on test/mock-obsidian.js; no real vault.
const { assert, obsidian, Plugin, D, TODAY, tick, TF, NOTE, fakeEditor, setup, tickBox, mergeState, withTasks, inWindow } = require("./features/_helpers");
const YDAY = `Journal/${D(-1)}.md`, YDAY2 = `Journal/${D(-2)}.md`;
const { parseLine, parseTasks, rebuildBody, completedLines, buildGraph } = Plugin.helpers;

const STRICT = Boolean(process.env.DAT01_STRICT);
let pass = 0, fail = 0, waiting = 0;
const first = (e) => String(e?.message || e).split("\n")[0].slice(0, 160);
async function guard(name, fn) {
  try { await fn(); pass++; }
  catch (e) { fail++; console.log("FAIL", name, "\n  ", String(e?.stack).split("\n").slice(0, 8).join("\n   ")); }
}
async function pending(name, fn) {
  try { await fn(); fail++; console.log("FAIL", name, "\n   passes now: turn this pending() into guard() in the same change (strict xfail)"); return; }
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
// Daily-note mode (no task file): the Inbox is today's note, rollover moves lines into it.
async function daily(today, old = {}) {
  const x = await setup();
  x.plugin.settings.taskFile = "";
  x.app.vault.set(NOTE, `## Tasks\n${today}`);
  for (const [path, text] of Object.entries(old)) await x.app.vault.create(path, text);
  await x.plugin.renderers.values().next().value.fn();
  return x;
}
const fileOf = (x, p) => x.app.vault.getAbstractFileByPath(p);
const saveAndReload = async (x) => {
  await x.plugin.save();
  const again = new Plugin(x.app, { id: "rollover-plus-next" });
  again._data = x.plugin._data;
  await again.onload();
  return again;
};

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
  await pending("parse: emoji 🆔 and ⛔ are read too (Tasks emoji format)", () => {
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

  await pending("emoji line via Tasks: Tasks gets the line unchanged; the id goes on the done line as 🆔 after the toggle", async () => {
    const line = `- [ ] gym 🔁 every week 📅 ${D(-1)}`;
    // Like Tasks in emoji mode: it reads signifiers only at the end of the line.
    const toggle = (l) => {
      if (!/📅 \d{4}-\d{2}-\d{2}$/u.test(l)) return l.replace("[ ]", "[x]"); // fields not read: no repeat, no ✅
      return `${l.replace(D(-1), D(6))}\n${l.replace("[ ]", "[x]")} ✅ ${TODAY}`;
    };
    const x = await withTasks(line, toggle);
    await tickBox(x.el.querySelector(".rp-row input"));
    assert.deepStrictEqual(x.calls.map(([l]) => l), [line], "the line Tasks gets has no id yet");
    const [next, done] = x.lines();
    assert.strictEqual(next, line.replace(D(-1), D(6)), "next occurrence: no id");
    assert.match(done, new RegExp(`^- \\[x\\] gym 🔁 every week 📅 ${D(-1)} ✅ ${TODAY} 🆔 [a-z0-9]{6}$`, "u"));
    assert.ok(!done.includes("[id::"), done);
  });
  await pending("emoji line ticked in the note: the id is written as 🆔, never [id:: ] after emoji fields", async () => {
    const { plugin, app } = await setup();
    const lines = ["- [ ] call bank 📅 2026-12-20"];
    const editor = fakeEditor(lines);
    plugin.doneSeen.set(TF, plugin.doneCounts(editor.getValue()));
    lines[0] = "- [x] call bank 📅 2026-12-20";
    await plugin.scanCompletions(editor, fileOf({ app }, TF));
    assert.ok(/🆔 [a-z0-9]{6}/u.test(lines[0]) && !lines[0].includes("[id::"), lines[0]);
  });
  await pending("repeat: emoji 🆔/⛔ are stripped from a next occurrence too", () => {
    const t = parseLine("- [ ] gym [repeat:: every day] 🆔 k3x9q2 ⛔ ab12cd", 0, "x");
    const [done, next] = completedLines(t, TODAY, true);
    assert.ok(done.includes("🆔 k3x9q2"), done);
    assert.ok(!/🆔|⛔/u.test(next), next);
  });

  await pending("setTaskId: the id goes at the end of the trailing field run, in the format of its last field", () => {
    const setTaskId = helper("setTaskId");
    const cases = [
      ["call mom [scheduled:: 2026-12-20]", "call mom [scheduled:: 2026-12-20] [id:: k3x9q2]"],
      ["pay 📅 2026-12-20 ^blk", "pay 📅 2026-12-20 🆔 k3x9q2 ^blk"],
      ["gym 🔁 every week 📅 2026-12-20 #health", "gym 🔁 every week 📅 2026-12-20 #health 🆔 k3x9q2"],
      ["buy 📅 planner", "buy 📅 planner [id:: k3x9q2]"], // 📅 without a date is title text, not a field
      ["pay 📅 2026-12-20 [completion:: 2026-12-21]", "pay 📅 2026-12-20 [completion:: 2026-12-21] [id:: k3x9q2]"], // #98
      ["plain", "plain [id:: k3x9q2]"],
    ];
    for (const [body, want] of cases) assert.strictEqual(setTaskId(body, "k3x9q2"), want, body);
  });

  // ------------------------------------------------------------------ when an id is written
  await guard("lazy: capture does not add an id", async () => {
    const x = await setup("## Tasks\n- [ ] a\n");
    await x.type(NOTE, ["- [ ] call mom"]);
    assert.ok(x.tasks().includes("call mom"), x.tasks());
    assert.ok(!(x.tasks() + x.get(NOTE)).includes("[id::"), x.tasks());
  });
  await guard("lazy: rollover adds no id, and an id that is there moves with its line", async () => {
    const x = await daily("", { [YDAY]: "## Tasks\n- [ ] call mom\n- [ ] pay rent [id:: aaaaaa]\n" });
    await x.plugin.rolloverToToday();
    const today = x.get(NOTE);
    assert.ok(today.includes("- [ ] call mom\n") && today.includes("- [ ] pay rent [id:: aaaaaa]"), today);
    assert.strictEqual((today.match(/\[id::/gu) || []).length, 1, today);
    assert.ok(!x.get(YDAY).includes("[id::"), "no id left behind");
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

  await pending("same title: two wins survive save → absorb → reload (winKey by task id)", async () => {
    const x = await setup("## Tasks\n- [ ] call mom\n- [ ] call mom\n");
    await tickBox(x.el.querySelector(".rp-row input"));
    await tickBox(x.el.querySelector(".rp-row input"));
    await x.plugin.save();
    assert.strictEqual(x.plugin.state.wins.length, 2, "after absorb");
    assert.strictEqual((await saveAndReload(x)).state.wins.length, 2, "after reload");
  });
  await pending("same title: undo of one, then save: the other win stays (gone by task id)", async () => {
    const x = await setup("## Tasks\n- [ ] call mom\n- [ ] call mom\n");
    await tickBox(x.el.querySelector(".rp-row input"));
    const between = x.tasks();
    await tickBox(x.el.querySelector(".rp-row input"));
    await x.plugin.undo([{ file: fileOf(x, TF), content: between }]);
    await x.plugin.save();
    assert.strictEqual(x.plugin.state.wins.length, 1);
  });
  await pending("same title: an Inbox edit of one does not rename the other", async () => {
    const x = await setup("## Tasks\n- [ ] call mom\n- [ ] call mom\n");
    const [first] = parseTasks(x.tasks(), "x");
    await x.plugin.editTitle(fileOf(x, TF), first, "call mum");
    const lines = x.tasks().split("\n");
    assert.ok(/^- \[ \] call mum \[id:: [a-z0-9]{6}\]$/u.test(lines[1]), lines[1]);
    assert.strictEqual(lines[2], "- [ ] call mom");
    const e = x.plugin.state.events.find((ev) => ev.type === "edited");
    assert.strictEqual(e.task, idOf(lines[1]));
  });
  await pending("same title in two notes, rolled over on one day: both arrive, and finishing both gives two wins", async () => {
    const x = await daily("", { [YDAY]: "## Tasks\n- [ ] call mom\n", [YDAY2]: "## Tasks\n- [ ] call mom\n" });
    await x.plugin.rolloverToToday(7);
    assert.strictEqual((x.get(NOTE).match(/- \[ \] call mom/gu) || []).length, 2, x.get(NOTE));
    await x.plugin.renderers.values().next().value.fn();
    await tickBox(x.el.querySelector(".rp-row input"));
    await tickBox(x.el.querySelector(".rp-row input"));
    assert.strictEqual(x.plugin.state.wins.length, 2);
  });

  // ------------------------------------------------------------------ Trail
  await pending("Trail: two ids with one title open at the same time are two task nodes (Q9)", () => {
    const events = [
      { ts: 1, day: TODAY, type: "created", key: "call mom", task: "aaaaaa", title: "call mom", path: TF },
      { ts: 2, day: TODAY, type: "created", key: "call mom", task: "bbbbbb", title: "call mom", path: TF },
      { ts: 3, day: TODAY, type: "completed", key: "call mom", task: "aaaaaa", title: "call mom", path: TF },
      { ts: 4, day: TODAY, type: "completed", key: "call mom", task: "bbbbbb", title: "call mom", path: TF },
    ];
    const g = buildGraph({ events, wins: [], links: {}, topics: {} });
    assert.strictEqual(g.nodes.filter((n) => n.type === "Task").length, 2);
  });
  await guard("Trail: same-title tasks done one after another are one node, ids or not (Q9)", () => {
    const ev = (ts, type, task) => ({ ts, day: TODAY, type, key: "call mom", ...(task && { task }), title: "call mom", path: TF });
    const events = [ev(1, "created", "aaaaaa"), ev(2, "completed", "aaaaaa"), ev(3, "created", "bbbbbb"), ev(4, "completed", "bbbbbb"), ev(5, "completed")];
    const g = buildGraph({ events, wins: [], links: {}, topics: {} });
    assert.strictEqual(g.nodes.filter((n) => n.type === "Task").length, 1);
  });
  await guard("Trail: a repeating task (repeat: true) with a new id per occurrence is one node", () => {
    const events = ["aaaaaa", "bbbbbb", "cccccc"].map((task, i) => ({ ts: i + 1, day: D(i - 2), type: "completed", key: "gym", task, repeat: true, title: "gym", path: TF }));
    events.push({ ts: 9, day: TODAY, type: "created", key: "gym", task: "dddddd", repeat: true, title: "gym", path: TF });
    const g = buildGraph({ events, wins: [], links: {}, topics: {} });
    assert.strictEqual(g.nodes.filter((n) => n.type === "Task").length, 1);
  });
  await pending("Trail: a rename by hand in the note (no edited event) keeps one node when the id is the same", () => {
    const events = [
      { ts: 1, day: TODAY, type: "created", key: "call mom", task: "aaaaaa", title: "call mom", path: TF },
      { ts: 2, day: TODAY, type: "completed", key: "call mum", task: "aaaaaa", title: "call mum", path: TF },
    ];
    const tasks = buildGraph({ events, wins: [], links: {}, topics: {} }).nodes.filter((n) => n.type === "Task");
    assert.deepStrictEqual(tasks.map((n) => n.label), ["call mum"]);
  });
  await guard("Trail: created in a daily note, rolled, finished in the task file (re-keyed events) is one node", () => {
    const events = [
      { ts: 1, day: D(-1), type: "created", key: "call mom", task: "aaaaaa", title: "call mom", path: YDAY },
      { ts: 2, day: TODAY, type: "rolled", key: "call mom", task: "aaaaaa", title: "call mom", path: TF, from: YDAY },
      { ts: 3, day: TODAY, type: "completed", key: "call mom", task: "aaaaaa", title: "call mom", path: TF },
    ]; // as the re-key leaves them
    const g = buildGraph({ events, wins: [], links: {}, topics: {} });
    assert.strictEqual(g.nodes.filter((n) => n.type === "Task").length, 1);
  });
  await pending("Trail: an old title-only done 'call mom' joins neither of two open-together id tasks (3 nodes)", () => {
    const ev = (ts, type, task) => ({ ts, day: TODAY, type, key: "call mom", ...(task && { task }), title: "call mom", path: TF });
    const events = [ev(1, "completed"), ev(2, "created", "aaaaaa"), ev(3, "created", "bbbbbb"), ev(4, "completed", "aaaaaa"), ev(5, "completed", "bbbbbb")];
    const tasks = buildGraph({ events, wins: [], links: {}, topics: {} }).nodes.filter((n) => n.type === "Task");
    assert.strictEqual(tasks.length, 3);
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

  await pending("re-key follows rollover: the created event in the daily note gets the id finished in the task file", async () => {
    const created = { ts: 1, day: D(-1), type: "created", key: "call mom", title: "call mom", path: YDAY };
    const rolled = { ts: 2, day: TODAY, type: "rolled", key: "call mom", title: "call mom", path: TF, from: YDAY };
    const x = await setup("## Tasks\n- [ ] call mom\n", { _state: { events: [created, rolled], wins: [] } });
    await tickBox(x.el.querySelector(".rp-row input"));
    const id = idOf(x.tasks());
    assert.deepStrictEqual(x.plugin.state.events.filter((e) => e.ts <= 2).map((e) => e.task), [id, id]);
  });
  await pending("re-key is undone with its action, survives a save, and the next finish reuses the same id", async () => {
    const old = { ts: 1, day: D(-2), type: "created", key: "call mom", title: "call mom", path: TF };
    const x = await setup("## Tasks\n- [ ] call mom\n", { _state: { events: [old], wins: [] } });
    const before = x.tasks();
    await tickBox(x.el.querySelector(".rp-row input"));
    const id = idOf(x.tasks());
    assert.ok(id, "finish writes an id");
    await x.plugin.save(); // the re-keyed events are on disk before Undo
    await x.plugin.undo([{ file: fileOf(x, TF), content: before }]);
    assert.strictEqual(x.tasks(), before);
    await x.plugin.save(); // absorb must not bring the re-key back (tombstone)
    assert.strictEqual(x.plugin.state.events.find((e) => e.ts === 1).task, undefined, "re-key taken back, also after a save");
    assert.strictEqual((await saveAndReload(x)).state.events.find((e) => e.ts === 1).task, undefined, "and after a reload");
    await x.plugin.refresh(); await tick();
    await tickBox(x.el.querySelector(".rp-row input"));
    assert.strictEqual(idOf(x.tasks()), id, "orphaned id reused");
  });
  await pending("orphan: a done line deleted by hand, then a new task with that title: a new id, no reuse", async () => {
    const win = { id: "w1", day: D(-1), key: "call mom", task: "aaaaaa", title: "call mom", outcome: "call mom", path: TF, ts: 1 };
    const done = { ts: 1, day: D(-1), type: "completed", key: "call mom", task: "aaaaaa", title: "call mom", path: TF };
    const x = await setup("## Tasks\n- [ ] call mom\n", { _state: { events: [done], wins: [win] } });
    await tickBox(x.el.querySelector(".rp-row input"));
    assert.ok(idOf(x.tasks()) && idOf(x.tasks()) !== "aaaaaa", x.tasks());
  });
  await pending("orphan: an undone finish is reused when the title is unique in the task's notes", async () => {
    const events = [
      { ts: 1, day: D(-1), type: "completed", key: "call mom", task: "aaaaaa", title: "call mom", path: TF },
      { ts: 2, day: D(-1), type: "reopened", key: "call mom", task: "aaaaaa", title: "call mom", path: TF },
    ];
    const x = await setup("## Tasks\n- [ ] call mom\n", { _state: { events, wins: [] } });
    await tickBox(x.el.querySelector(".rp-row input"));
    assert.strictEqual(idOf(x.tasks()), "aaaaaa");
  });
  await pending("orphan: two open tasks with that title and one undone orphan: no reuse", async () => {
    const events = [
      { ts: 1, day: D(-1), type: "completed", key: "call mom", task: "aaaaaa", title: "call mom", path: TF },
      { ts: 2, day: D(-1), type: "reopened", key: "call mom", task: "aaaaaa", title: "call mom", path: TF },
    ];
    const x = await setup("## Tasks\n- [ ] call mom\n- [ ] call mom\n", { _state: { events, wins: [] } });
    await tickBox(x.el.querySelector(".rp-row input"));
    assert.ok(idOf(x.tasks()) && idOf(x.tasks()) !== "aaaaaa", x.tasks());
  });
  await pending("orphan: two undone orphans for one task: reuse none", async () => {
    const ev = (task, ts, type) => ({ ts, day: D(-1), type, key: "call mom", task, title: "call mom", path: TF });
    const events = [ev("aaaaaa", 1, "completed"), ev("aaaaaa", 2, "reopened"), ev("bbbbbb", 3, "completed"), ev("bbbbbb", 4, "reopened")];
    const x = await setup("## Tasks\n- [ ] call mom\n", { _state: { events, wins: [] } });
    await tickBox(x.el.querySelector(".rp-row input"));
    assert.ok(idOf(x.tasks()) && !["aaaaaa", "bbbbbb"].includes(idOf(x.tasks())), x.tasks());
  });
  await pending("orphan: an id seen only by our scan is not an orphan, even when queryTasks misses it", async () => {
    const events = [
      { ts: 1, day: D(-1), type: "completed", key: "call mom", task: "aaaaaa", title: "call mom", path: TF },
      { ts: 2, day: D(-1), type: "reopened", key: "call mom", task: "aaaaaa", title: "call mom", path: TF },
    ];
    const x = await setup("## Tasks\n- [ ] call mom\n", { _state: { events, wins: [] } });
    await x.app.vault.create("Other.md", "- [x] call mom [id:: aaaaaa]\n"); // a Global Query hides done tasks
    x.app.plugins.plugins = { "obsidian-tasks-plugin": { apiV1: { queryTasks: () => [] } } };
    await tickBox(x.el.querySelector(".rp-row input"));
    assert.ok(idOf(x.tasks()) && idOf(x.tasks()) !== "aaaaaa", x.tasks());
  });
  await guard("orphan: an id edited by hand on an open task: no alias, nothing was undone (D1)", async () => {
    const ev = { ts: 1, day: D(-1), type: "edited", key: "call mom", was: "call", task: "aaaaaa", title: "call mom", path: TF };
    const x = await setup("## Tasks\n- [ ] call mom [id:: zzzzzz]\n", { _state: { events: [ev], wins: [] } });
    await tickBox(x.el.querySelector(".rp-row input"));
    assert.strictEqual(idOf(x.tasks()), "zzzzzz");
    assert.strictEqual(x.plugin.state.aliases?.aaaaaa, undefined);
  });
  await pending("orphan: an open task's id lost by deleting its line gets a `lost` event, is not reused, and Trail keeps one node (E1)", async () => {
    const ev = { ts: 1, day: D(-1), type: "edited", key: "call mom", was: "call", task: "aaaaaa", title: "call mom", path: TF };
    const x = await setup("## Tasks\n- [ ] call mom\n", { _state: { events: [ev], wins: [] } }); // the edited line was deleted; this is a new one
    await tickBox(x.el.querySelector(".rp-row input"));
    const id = idOf(x.tasks());
    assert.ok(id && id !== "aaaaaa", x.tasks());
    assert.ok(x.plugin.state.events.some((e) => e.type === "lost" && e.task === "aaaaaa"), "lost logged for the orphan");
    const g = buildGraph({ ...x.plugin.state, links: {}, topics: {} });
    assert.strictEqual(g.nodes.filter((n) => n.type === "Task" && n.label === "call mom").length, 1);
  });
  await pending("orphan: `lost` is logged for an orphan of that title anywhere in the vault, e.g. yesterday's note (F1)", async () => {
    const ev = { ts: 1, day: D(-1), type: "edited", key: "call mom", was: "call", task: "aaaaaa", title: "call mom", path: YDAY };
    const x = await setup("## Tasks\n- [ ] call mom\n", { _state: { events: [ev], wins: [] } });
    await x.app.vault.create(YDAY, "## Tasks\n"); // the edited line was deleted and never rolled
    await tickBox(x.el.querySelector(".rp-row input"));
    assert.ok(x.plugin.state.events.some((e) => e.type === "lost" && e.task === "aaaaaa"), "lost logged although YDAY is not among the task's notes");
    const g = buildGraph({ ...x.plugin.state, links: {}, topics: {} });
    assert.strictEqual(g.nodes.filter((n) => n.type === "Task" && n.label === "call mom").length, 1);
  });
  await pending("Trail: an event for an id after its `lost` reopens its span (line restored) (N1)", () => {
    const ev = (ts, type, task) => ({ ts, day: TODAY, type, key: "call mom", task, title: "call mom", path: TF });
    const events = [ev(1, "edited", "aaaaaa"), ev(2, "lost", "aaaaaa"), ev(3, "created", "bbbbbb"), ev(4, "skipped", "aaaaaa"), ev(5, "completed", "aaaaaa"), ev(6, "completed", "bbbbbb")];
    // aaaaaa came back (editor undo, file recovery, sync) while bbbbbb was open: open together, two nodes
    assert.strictEqual(buildGraph({ events, wins: [], links: {}, topics: {} }).nodes.filter((n) => n.type === "Task").length, 2);
  });
  await guard("Trail: an id ended by `lost` does not split later same-title tasks (E1)", () => {
    const ev = (ts, type, task) => ({ ts, day: TODAY, type, key: "call mom", task, title: "call mom", path: TF });
    const events = [ev(1, "edited", "aaaaaa"), ev(2, "lost", "aaaaaa"), ev(3, "created", "bbbbbb"), ev(4, "completed", "bbbbbb")];
    assert.strictEqual(buildGraph({ events, wins: [], links: {}, topics: {} }).nodes.filter((n) => n.type === "Task").length, 1);
  });
  await pending("log: the first completed and dropped events carry the id just written", async () => {
    const x = await setup("## Tasks\n- [ ] call mom\n- [ ] pay rent\n");
    await tickBox(x.el.querySelector(".rp-row input"));
    const [, b] = parseTasks(x.tasks(), "x");
    await x.plugin.drop(fileOf(x, TF), b);
    const [a2, b2] = x.tasks().split("\n").slice(1);
    const done = x.plugin.state.events.find((e) => e.type === "completed");
    const dropped = x.plugin.state.events.find((e) => e.type === "dropped");
    assert.ok(idOf(a2) && done?.task === idOf(a2), JSON.stringify(done));
    assert.ok(idOf(b2) && dropped?.task === idOf(b2), JSON.stringify(dropped));
  });
  await pending("orphan: dropped, line deleted, then a new task with that title: a new id (D1)", async () => {
    const ev = { ts: 1, day: D(-1), type: "dropped", key: "call mom", task: "aaaaaa", title: "call mom", path: TF };
    const x = await setup("## Tasks\n- [ ] call mom\n", { _state: { events: [ev], wins: [] } });
    await tickBox(x.el.querySelector(".rp-row input"));
    assert.ok(idOf(x.tasks()) && idOf(x.tasks()) !== "aaaaaa", x.tasks());
  });
  await pending("orphan: an id written only by 'move … to' (no finish, no drop) is not reused (D1)", async () => {
    const ev = { ts: 1, day: D(-1), type: "scheduled", key: "call mom", task: "aaaaaa", title: "call mom", path: TF, scheduled: TODAY };
    const x = await setup("## Tasks\n- [ ] call mom\n", { _state: { events: [ev], wins: [] } });
    await tickBox(x.el.querySelector(".rp-row input"));
    assert.ok(idOf(x.tasks()) && idOf(x.tasks()) !== "aaaaaa", x.tasks());
  });
  await pending("orphan: a drop undone, then finished, keeps its id; Undo logs reopened with the id (D1)", async () => {
    const x = await setup("## Tasks\n- [ ] call mom\n");
    const before = x.tasks();
    const [t] = parseTasks(before, "x");
    await x.plugin.drop(fileOf(x, TF), t);
    const id = idOf(x.tasks());
    assert.ok(id, "drop writes an id");
    await x.plugin.save();
    await x.plugin.undo([{ file: fileOf(x, TF), content: before }]);
    assert.strictEqual(x.tasks(), before);
    assert.ok(x.plugin.state.events.some((e) => e.type === "reopened" && e.task === id), "reopened carries the id");
    await x.plugin.refresh(); await tick();
    await tickBox(x.el.querySelector(".rp-row input"));
    assert.strictEqual(idOf(x.tasks()), id);
  });
  await pending("log: the reopened event of an undone finish carries win.task", async () => {
    const x = await setup("## Tasks\n- [ ] call mom\n");
    const before = x.tasks();
    await tickBox(x.el.querySelector(".rp-row input"));
    const id = idOf(x.tasks());
    await x.plugin.undo([{ file: fileOf(x, TF), content: before }]);
    const e = x.plugin.state.events.filter((ev) => ev.type === "reopened").pop();
    assert.ok(id && e?.task === id, JSON.stringify(e));
  });
  await pending("two ids on one line (two devices): the first stays, the second becomes an alias", async () => {
    const ev = { ts: 1, day: D(-1), type: "edited", key: "call mom", task: "bbbbbb", title: "call mom", path: TF };
    const x = await setup("## Tasks\n- [ ] call mom [id:: aaaaaa] [id:: bbbbbb]\n", { _state: { events: [ev], wins: [] } });
    await tickBox(x.el.querySelector(".rp-row input"));
    assert.strictEqual((x.tasks().match(/\[id::/gu) || []).length, 1, x.tasks());
    assert.strictEqual(idOf(x.tasks()), "aaaaaa");
    assert.strictEqual(x.plugin.state.aliases?.bbbbbb?.to, "aaaaaa");
  });
  await pending("copied id in one note: the earlier line keeps it, the later one gets a new id", async () => {
    const x = await setup("## Tasks\n- [ ] pack [id:: aaaaaa]\n- [ ] pack [id:: aaaaaa]\n- [ ] go [dependsOn:: aaaaaa]\n");
    const rows = () => x.el.querySelectorAll(".rp-row input");
    await tickBox(rows()[1]);
    const lines = x.tasks().split("\n");
    assert.strictEqual(idOf(lines[1]), "aaaaaa");
    assert.ok(idOf(lines[2]) && idOf(lines[2]) !== "aaaaaa", lines[2]);
    assert.strictEqual(lines[3], "- [ ] go [dependsOn:: aaaaaa]", "dependsOn stays with the earlier line");
  });
  await pending("copied id in another note: the line in the note state points to keeps it", async () => {
    const ev = { ts: 1, day: D(-1), type: "edited", key: "pack", task: "aaaaaa", title: "pack", path: "Other.md" };
    const x = await setup("## Tasks\n- [ ] pack [id:: aaaaaa]\n", { _state: { events: [ev], wins: [] } });
    await x.app.vault.create("Other.md", "- [ ] pack [id:: aaaaaa]\n");
    await tickBox(x.el.querySelector(".rp-row input"));
    assert.ok(idOf(x.tasks()) && idOf(x.tasks()) !== "aaaaaa", x.tasks());
    assert.strictEqual(x.get("Other.md"), "- [ ] pack [id:: aaaaaa]\n");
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
  await pending("sync: the re-keyed copy of an event wins, in both orders", () => {
    const e = { ts: 1, day: TODAY, type: "created", key: "call mom", title: "call mom", path: TF };
    const k = { ...e, task: "aaaaaa" };
    assert.strictEqual(mergeState({ events: [e] }, { events: [k] }).events[0].task, "aaaaaa");
    assert.strictEqual(mergeState({ events: [k] }, { events: [e] }).events[0].task, "aaaaaa");
  });
  await guard("sync: two wins made apart for one task (other win ids, other times) are one win", () => {
    const w = (id, ts) => ({ id, day: TODAY, key: "call mom", task: "aaaaaa", title: "call mom", outcome: "call mom", path: TF, ts });
    assert.strictEqual(mergeState({ wins: [w("w1", 1)] }, { wins: [w("w2", 9)] }).wins.length, 1);
  });
  await pending("sync: an alias cycle from two devices becomes the smallest id, in both orders, with one win", () => {
    const w = (id, task, ts) => ({ id, day: TODAY, key: "call mom", task, title: "call mom", outcome: "call mom", path: TF, ts });
    const a = { wins: [w("w1", "xxxxxx", 1)], aliases: { xxxxxx: { to: "yyyyyy", at: 5 } } };
    const b = { wins: [w("w2", "yyyyyy", 2)], aliases: { yyyyyy: { to: "xxxxxx", at: 6 } } };
    for (const m of [mergeState(a, b), mergeState(b, a)]) {
      assert.deepStrictEqual(Object.fromEntries(Object.entries(m.aliases).map(([k, v]) => [k, v.to])), { yyyyyy: "xxxxxx" });
      assert.strictEqual(m.wins.length, 1);
    }
  });
  await pending("sync: an undone win under an alias also hides the win under its id", () => {
    const w = { id: "w1", day: TODAY, key: "call mom", task: "aaaaaa", title: "call mom", outcome: "call mom", path: TF, ts: 1 };
    const m = mergeState({ wins: [w] }, { gone: { [`${TODAY}|bbbbbb|${TF}`]: 2 }, aliases: { bbbbbb: { to: "aaaaaa", at: 3 } } });
    assert.strictEqual(m.wins.length, 0);
  });
  await pending("sync: an empty merge gives {} for aliases and unkeyed, like a disk state without them (N2)", () => {
    const empty = mergeState();
    assert.deepStrictEqual([empty.aliases, empty.unkeyed], [{}, {}]);
    assert.deepStrictEqual(mergeState({ wins: [] }), mergeState({ wins: [], aliases: {}, unkeyed: {} }));
  });
  await guard("sync: with aliases present, what save() wrote reads back as no change: no second write (N2)", async () => {
    const now = Date.now();
    const win = { id: "w1", day: TODAY, key: "call mom", task: "bbbbbb", title: "call mom", outcome: "call mom", path: TF, ts: now };
    const x = await setup("## Tasks\n", { _state: { events: [], wins: [win], aliases: { bbbbbb: { to: "aaaaaa", at: now } }, unkeyed: { cccccc: now } } });
    await x.plugin.save();
    assert.deepStrictEqual(x.plugin._data._state.aliases, { bbbbbb: { to: "aaaaaa", at: now } }, "aliases are saved");
    let writes = 0;
    x.plugin.saveSoon = () => writes++;
    await x.plugin.onExternalSettingsChange();
    await x.plugin.onExternalSettingsChange();
    assert.strictEqual(writes, 0);
  });
  await pending("sync: an alias is pruned only when nothing refers to its id, never by a flat count", () => {
    const old = Date.now() - 400 * 86400000; // older than any grace period
    const aliases = Object.fromEntries(Array.from({ length: 700 }, (_, i) => [`a${i}`, { to: `b${i}`, at: old + i }]));
    const wins = [{ id: "w1", day: TODAY, key: "x", task: "a0", title: "x", outcome: "x", path: TF, ts: 1 }];
    const events = [{ ts: 2, day: TODAY, type: "created", key: "y", task: "a1", title: "y", path: TF }];
    const gone = { [`${TODAY}|a2|${TF}`]: 3 };
    const m = mergeState({ aliases, wins, events, gone }, {});
    assert.ok(m.aliases.a0 && m.aliases.a1 && m.aliases.a2, "referenced by a win, an event, an undone win");
    assert.ok(!m.aliases.a3 && !m.aliases.a699, "unreferenced and old: pruned");
  });
  await pending("sync: an unkeyed tombstone removes a re-keyed copy, in both orders; a newer re-key survives", () => {
    const e = { ts: 1, day: D(-3), type: "created", key: "call mom", title: "call mom", path: TF };
    const a = { events: [e], unkeyed: { aaaaaa: 100 } };
    const b = { events: [{ ...e, task: "aaaaaa", keyedAt: 50 }] };
    for (const m of [mergeState(a, b), mergeState(b, a)]) assert.strictEqual(m.events[0].task, undefined);
    const c = { events: [{ ...e, task: "aaaaaa", keyedAt: 200 }] };
    for (const m of [mergeState(a, c), mergeState(c, a)]) assert.strictEqual(m.events[0].task, "aaaaaa");
    assert.strictEqual(mergeState(a, c).unkeyed?.aaaaaa, 100, "the tombstone stays while an entry has the id");
  });
  await pending("sync: aliases merge, and wins under an alias and its id are one win", () => {
    const w = (id, task, ts) => ({ id, day: TODAY, key: "call mom", task, title: "call mom", outcome: "call mom", path: TF, ts });
    const m = mergeState({ wins: [w("w1", "aaaaaa", 1)], aliases: { bbbbbb: { to: "aaaaaa", at: 3 } } }, { wins: [w("w2", "bbbbbb", 2)] });
    assert.deepStrictEqual(m.aliases, { bbbbbb: { to: "aaaaaa", at: 3 } });
    assert.strictEqual(m.wins.length, 1);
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
  const modalStub = (x, calls) => {
    x.app.plugins.plugins = { "obsidian-tasks-plugin": { apiV1: {
      createTaskLineModal: async () => { calls.push("create"); return ""; },
      editTaskLineModal: async () => { calls.push("edit"); return ""; },
      executeToggleTaskDoneCommand: (l) => `${l.replace("[ ]", "[x]")} ✅ ${TODAY}`,
      queryTasks: () => [],
    } } };
  };
  await guard("UI: no Tasks modal is opened by our flows (tick, edit, drop)", async () => {
    const calls = [];
    const x = await setup("## Tasks\n- [ ] call mom\n- [ ] b\n- [ ] c\n");
    modalStub(x, calls);
    await tickBox(x.el.querySelector(".rp-row input"));
    const [b] = parseTasks(x.tasks(), "x").filter((t) => t.status === "todo");
    await x.plugin.editTitle(fileOf(x, TF), b, "bee");
    const [, c] = parseTasks(x.tasks(), "x").filter((t) => t.status === "todo");
    await x.plugin.drop(fileOf(x, TF), c);
    x.el.querySelector(".rp-row .rp-text")?.dispatchEvent(new window.MouseEvent("dblclick", { bubbles: true })); await tick();
    assert.deepStrictEqual(calls, []);
  });
  await pending("UI: finishing through Tasks still writes our id (Tasks modal-free)", async () => {
    const x = await setup("## Tasks\n- [ ] call mom\n");
    modalStub(x, []);
    await tickBox(x.el.querySelector(".rp-row input"));
    assert.ok(idOf(x.tasks()), x.tasks());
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
