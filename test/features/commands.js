// Feature tests: commands typed as tasks: detect, match, cancel and move. Run alone with `node test/features/commands.js`.
const { run, assert, detectCommand, matchTask, D, TODAY, TF, NOTE, setup, R } = require("./_helpers");

run("features/commands", async (t) => {
  await t("commands: detect", () => {
    assert.deepStrictEqual(detectCommand("cancel dentist", R), { mode: "cancel", query: "dentist" });
    assert.deepStrictEqual(detectCommand("move notes to folder to friday", R), { mode: "move", query: "notes to folder", date: "2026-12-18" });
    assert.deepStrictEqual(detectCommand("перенеси врача на завтра", R), { mode: "move", query: "врача", date: "2026-12-14" });
    assert.deepStrictEqual(detectCommand("przenieś raport na piątek", R), { mode: "move", query: "raport", date: "2026-12-18" });
    assert.strictEqual(detectCommand("move boxes to garage", R), null);
    assert.strictEqual(detectCommand("buy milk", R), null);
  });
  await t("commands: match needs more than half the words", () => {
    const items = [{ title: "gym" }, { title: "call the dentist" }];
    assert.strictEqual(matchTask("gym membership", items), null);
    assert.strictEqual(matchTask("dentist", items), items[1]);
  });
  await t("commands: cancel and move held tasks in the task file, undo restores both notes", async () => {
    const start = `## Tasks\n- [ ] dentist [scheduled:: ${D(5)}]\n- [ ] report [scheduled:: ${D(6)}] ^r\n`;
    const { plugin, app, type, tasks, get } = await setup(start, { futureCommands: true }); // off by default since DAT-02
    let undo;
    plugin.notify = (_, changes) => { undo = changes; };
    let lines = await type(NOTE, ["x", "- [ ] cancel dentist"]);
    assert.ok(tasks().includes(`- [-] dentist [scheduled:: ${D(5)}] [cancelled:: ${TODAY}]`), tasks());
    assert.ok(!lines.join().includes("cancel"));
    await plugin.undo(undo);
    assert.strictEqual(tasks(), start);
    assert.ok(get(NOTE).includes("- [ ] cancel dentist"));
    lines = await type(NOTE, ["x", "- [ ] move report to tomorrow"]);
    assert.ok(tasks().includes(`- [ ] report [scheduled:: ${D(1)}] ^r`) && !lines.join().includes("move"), tasks());
    await type(NOTE, ["x", "- [ ] cancel subscription"]);
    assert.ok(tasks().includes("- [ ] cancel subscription"), "no match: an ordinary task");
    app.vault.set(TF, start);
    plugin.settings.futureCommands = false;
    await type(NOTE, ["x", "- [ ] cancel dentist"]);
    assert.ok(tasks().includes("- [ ] cancel dentist") && tasks().includes(`- [ ] dentist [scheduled:: ${D(5)}]`));
  });
  await t("commands: typed in the same file as the held task", async () => {
    const { type } = await setup(undefined, { futureCommands: true });
    const lines = await type(TF, ["## Tasks", `- [ ] dentist [scheduled:: ${D(5)}]`, "- [ ] move dentist to tomorrow"]);
    assert.deepStrictEqual(lines, ["## Tasks", `- [ ] dentist [scheduled:: ${D(1)}]`, ""]);
  });
});
