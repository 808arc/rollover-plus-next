// Feature tests: ticking tasks: completion stamps, repeats, the Tasks plugin, unticking. Run alone with `node test/features/completion.js`.
const { run, assert, Plugin, nextOccurrence, rebuildBody, D, TODAY, TF, fakeEditor, setup, tickBox, mergeState, withTasks, doneBy, task } = require("./_helpers");

run("features/completion", async (t) => {
  await t("Tasks IDs and dependencies stay in Markdown and out of titles", () => {
    const { parseTasks } = Plugin.helpers;
    const fields = "🆔 abc123 ⛔️ xyz789, dep456 ^block";
    const [task] = parseTasks(`- [ ] call Anna ${fields}\n  - [ ] child 🆔 kid123`, "x");
    assert.strictEqual(task.title, "call Anna");
    assert.strictEqual(rebuildBody(task.body, "call Ben"), `call Ben ${fields}`);
    assert.strictEqual(task.children[0].title, "child");
    assert.strictEqual(task.children[0].raw, "  - [ ] child 🆔 kid123");
    assert.strictEqual(Plugin.helpers.parseLine("- [ ] ⛔ Road closed", 0, "x").title, "⛔ Road closed");
  });
  await t("completion date off: only repeating tasks are stamped", async () => {
    const { plugin, el, tasks } = await setup("## Tasks\n- [ ] a\n- [ ] gym [repeat:: daily]\n");
    plugin.settings.completionStamp = false;
    await tickBox(el.querySelector(".rp-row input"));
    await tickBox(el.querySelector(".rp-row input"));
    assert.strictEqual(tasks(), `## Tasks\n- [x] a\n- [x] gym [repeat:: daily] [completion:: ${TODAY}]\n- [ ] gym [repeat:: daily] [scheduled:: ${D(1)}]\n`);
  });
  await t("ticking: no second occurrence when the Tasks plugin added one", async () => {
    const { plugin, app } = await setup();
    const lines = ["- [ ] gym [repeat:: every day]", "- [x] gym [repeat:: every day]"];
    plugin.doneSeen.set(TF, new Map());
    await plugin.scanCompletions(fakeEditor(lines), app.vault.getAbstractFileByPath(TF));
    assert.strictEqual(lines.length, 2, lines.join("|"));
  });
  await t("tasks: the queue writes what the Tasks plugin returns, and undo works", async () => {
    const line = `- [ ] run [repeat:: every week] [scheduled:: ${D(-1)}]`;
    const x = await withTasks(line, (l) => `${l.replace(D(-1), D(6))}\n${doneBy(l)}`);
    await tickBox(x.el.querySelector(".rp-row input"));
    assert.deepStrictEqual(x.calls, [[line, TF]]);
    assert.deepStrictEqual(x.lines(), [line.replace(D(-1), D(6)), doneBy(line)]);
    assert.strictEqual(x.plugin.state.wins.length, 1);
    await x.plugin.undo([{ file: x.app.vault.getAbstractFileByPath(TF), content: `## Tasks\n${line}\n` }]);
    assert.strictEqual(x.plugin.state.wins.length, 0);
  });
  await t("tasks: subtasks and their parent go through it, a repeating subtask does not", async () => {
    const x = await withTasks("- [ ] trip\n    - [ ] pack\n    - [ ] water [repeat:: every day]", doneBy);
    await tickBox(x.el.querySelectorAll(".rp-sub input")[0]);
    await tickBox(x.el.querySelectorAll(".rp-sub input")[1]);
    assert.deepStrictEqual(x.calls.map(([l]) => l.trim()), ["- [ ] pack", "- [ ] trip"]);
    assert.strictEqual(x.lines().length, 3);
    assert.ok(x.lines().every((l) => l.includes("[x]")), x.lines().join("|"));
  });
  await t("tasks: the built-in way takes over when Tasks cannot do it", async () => {
    const plain = [`- [x] a [completion:: ${TODAY}]`];
    for (const [name, toggle, settings] of [
      ["error", () => { throw new Error("x"); }],
      ["line ignored by the global filter", (l) => l.replace("[ ]", "[x]")],
      ["next status is not done", (l) => l.replace("[ ]", "[/]")],
      ["nothing returned", () => ""],
      ["switched off", (l) => `${l} wrong`, { tasksHandover: false }],
    ]) {
      const x = await withTasks("- [ ] a", toggle, settings);
      await tickBox(x.el.querySelector(".rp-row input"));
      assert.deepStrictEqual(x.lines(), plain, name);
    }
    const r = await withTasks("- [ ] a [repeat:: every day]", doneBy); // the repeat would be lost
    await tickBox(r.el.querySelector(".rp-row input"));
    assert.ok(r.lines().includes(`- [ ] a [repeat:: every day] [scheduled:: ${D(1)}]`), r.lines().join("|"));
  });
  await t("tasks: onCompletion delete removes the line; when done is understood", async () => {
    const x = await withTasks("- [ ] a [onCompletion:: delete]\n- [ ] b", () => "");
    await tickBox(x.el.querySelector(".rp-row input"));
    assert.deepStrictEqual(x.lines(), ["- [ ] b"]);
    assert.strictEqual(nextOccurrence("2026-12-13", "every 2 weeks when done"), "2026-12-27");
    assert.strictEqual(nextOccurrence("2026-12-13", "every week on Monday, Thursday"), "2026-12-14");
  });
  await t("tasks: an emoji repeat rule survives a rewrite of the line", () => {
    const { parseLine } = Plugin.helpers;
    const task = parseLine("- [ ] water 🔁 every 2 weeks when done 📅 2026-12-20 ^ab", 0, "x");
    assert.strictEqual(task.title, "water");
    assert.strictEqual(rebuildBody(task.body, "water plants", {}), "water plants 🔁 every 2 weeks when done 📅 2026-12-20 ^ab");
    assert.strictEqual(rebuildBody("x 🔁 every week", "x", { priority: "high" }), "x [priority:: high] 🔁 every week");
  });
  await t("unticking takes the win back, in the queue and in the note; deleting a done line does not", async () => {
    const { plugin, app, tasks } = await setup("## Tasks\n- [ ] trip\n\t- [ ] tent\n\t- [ ] food\n");
    const file = app.vault.getAbstractFileByPath(TF);
    const read = () => Plugin.helpers.parseTasks(tasks(), plugin.settings.doneStatusMarkers)[0];
    await plugin.toggleSub(file, read(), read().children[0], true);
    assert.strictEqual(plugin.state.wins.length, 1);
    await plugin.toggleSub(file, read(), read().children[0], false);
    assert.strictEqual(plugin.state.wins.length, 0);
    assert.strictEqual(mergeState(plugin.state, { wins: [{ day: TODAY, key: "tent", title: "tent", path: TF, ts: 5 }] }).wins.length, 0, "not brought back by a sync");
    const lines = ["- [ ] a", "- [ ] b"];
    const editor = fakeEditor(lines);
    plugin.doneSeen.set(TF, plugin.doneCounts(editor.getValue()));
    const set = async (...l) => { lines.splice(0, lines.length, ...l); await plugin.scanCompletions(editor, file); return plugin.state.wins.map((w) => w.key).join(); };
    assert.strictEqual(await set("- [x] a", "- [x] b"), "b,a");
    assert.strictEqual(await set("- [ ] a", "- [x] b"), "b");
    assert.strictEqual(await set("- [ ] a"), "b");
  });

  // ---- regression: finishing a task is recorded once, however often it is seen
  await t("completion: ticked in the queue, a repeating task is stamped once, repeats once, and wins once", async () => {
    const { plugin, el, tasks } = await setup("## Tasks\n- [ ] gym [repeat:: every day]\n- [ ] other\n");
    await tickBox([...el.querySelectorAll(".rp-row")].find((r) => r.textContent.includes("gym")).querySelector("input"));
    const want = `## Tasks\n- [x] gym [repeat:: every day] [completion:: ${TODAY}]\n- [ ] gym [repeat:: every day] [scheduled:: ${D(1)}]\n- [ ] other\n`;
    assert.strictEqual(tasks(), want);
    assert.deepStrictEqual(plugin.state.wins.map((w) => w.key), ["gym"]);
    assert.strictEqual(plugin.state.events.filter((e) => e.type === "completed").length, 1);
    await plugin.refresh();
    assert.ok(![...el.querySelectorAll(".rp-row .rp-text")].some((x) => x.textContent === "gym"), "the next one is held until tomorrow");
  });

  await t("completion: the same task finished twice from a stale row changes nothing the second time", async () => {
    const { plugin, app, tasks } = await setup("## Tasks\n- [ ] pay rent [repeat:: every month]\n");
    const file = app.vault.getAbstractFileByPath(TF);
    const [stale] = Plugin.helpers.parseTasks(tasks(), "xX-");
    await plugin.complete(file, stale);
    const once = tasks();
    await plugin.complete(file, stale);
    assert.strictEqual(tasks(), once);
    assert.strictEqual((once.match(/\[completion::/g) || []).length, 1);
    assert.strictEqual((once.match(/- \[ \] pay rent/g) || []).length, 1, "one next occurrence");
    assert.strictEqual(plugin.state.wins.length, 1);
    assert.strictEqual(plugin.state.events.filter((e) => e.type === "completed").length, 1);
  });

  await t("completion: a note scanned again after a tick adds no second stamp, repeat or win", async () => {
    const { plugin, app } = await setup();
    const file = app.vault.getAbstractFileByPath(TF);
    const lines = ["## Tasks", "- [ ] walk [repeat:: every day]", "- [ ] read"];
    const editor = fakeEditor(lines);
    await plugin.scanCompletions(editor, file); // first look: remembers what is done
    lines[1] = lines[1].replace("[ ]", "[x]");
    await plugin.scanCompletions(editor, file);
    const after = lines.join("\n");
    assert.strictEqual(after, `## Tasks\n- [x] walk [repeat:: every day] [completion:: ${TODAY}]\n- [ ] walk [repeat:: every day] [scheduled:: ${D(1)}]\n- [ ] read`);
    for (let i = 0; i < 3; i++) await plugin.scanCompletions(editor, file);
    assert.strictEqual(lines.join("\n"), after);
    assert.strictEqual(plugin.state.wins.length, 1);
    assert.strictEqual(plugin.state.events.filter((e) => e.type === "completed").length, 1);
  });

  await t("completion: a win is not recorded twice when the queue and the editor both see the tick", async () => {
    const { plugin, app, el, tasks } = await setup("## Tasks\n- [ ] call mum\n");
    const file = app.vault.getAbstractFileByPath(TF);
    const lines = tasks().split("\n");
    const editor = fakeEditor(lines);
    await plugin.scanCompletions(editor, file);
    await tickBox(el.querySelector(".rp-row input"));
    lines.splice(0, lines.length, ...tasks().split("\n")); // the open editor shows the new text
    await plugin.scanCompletions(editor, file);
    assert.strictEqual(lines.join("\n"), tasks(), "the editor wrote nothing more");
    assert.strictEqual((tasks().match(/\[completion::/g) || []).length, 1);
    assert.strictEqual(plugin.state.wins.length, 1);
  });
});
