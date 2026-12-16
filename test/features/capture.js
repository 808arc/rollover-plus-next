// Feature tests: capture of new checkboxes typed in notes, and quick capture. Run alone with `node test/features/capture.js`.
const { run, assert, D, tick, TF, NOTE, fakeEditor, setup, open } = require("./_helpers");

run("features/capture", async (t) => {
  await t("typing: priority guessed only when the switch is on", async () => {
    const { plugin, type, tasks } = await setup();
    await type(NOTE, ["x", "- [ ] pay rent"]);
    assert.ok(tasks().includes("- [ ] pay rent\n") || tasks().endsWith("- [ ] pay rent"));
    plugin.settings.smartPriority = true;
    await type(NOTE, ["x", "- [ ] renew passport"]);
    await type(NOTE, ["x", "- [ ] read current article"]);
    assert.ok(tasks().includes("- [ ] renew passport [priority:: high]") && !tasks().includes("article ["), tasks());
  });
  await t("capture: a new checkbox left without Enter is moved, an old one is not", async () => {
    const x = await open(["a", "", "- [ ] old"]);
    x.go(1);
    for (const s of ["-", "- [ ] ", "- [ ] buy: tea, jam"]) x.edit(1, s);
    await tick();
    assert.ok(!x.tasks().includes("buy"), "not while the cursor is on it");
    x.go(0); await tick();
    assert.ok(x.tasks().includes("- [ ] buy\n    - [ ] tea\n    - [ ] jam"), x.tasks());
    x.go(1); x.edit(1, "- [ ] old, edited"); x.go(0); await tick();
    assert.deepStrictEqual(x.lines, ["a", "- [ ] old, edited"]);
  });
  await t("capture: text turned into a checkbox, and Enter before the text", async () => {
    const x = await open(["a", "call Anna"]);
    x.go(1); x.edit(1, "- [ ] call Anna"); x.go(0); await tick();
    assert.ok(x.tasks().includes("- [ ] call Anna") && x.lines.length === 1, x.lines.join("|"));
    const y = await open(["a", ""]);
    y.go(1); y.edit(1, "- [ ] "); y.edit(1, "- [ ] ten");
    y.lines[1] = "- [ ] "; y.edit(2, "- [ ] ten", 1); await tick();
    assert.ok(!y.tasks().includes("ten"));
    y.go(0); await tick();
    assert.ok(y.tasks().includes("- [ ] ten") && !y.lines.includes("- [ ] ten"));
  });
  await t("capture: two tasks in quick succession both move", async () => {
    const x = await open(["a", "- [ ] one"]);
    x.edit(1, "- [ ] one"); x.edit(2, "- [ ] ", 1); x.edit(2, "- [ ] two"); x.edit(3, "- [ ] ", 1);
    await tick();
    assert.ok(x.tasks().includes("- [ ] one\n- [ ] two"), x.tasks());
    assert.deepStrictEqual(x.lines, ["a", "- [ ] "]);
  });
  await t("capture: another note opened during the move leaves no copy behind", async () => {
    const x = await open(["a", "- [ ] one"]);
    const real = x.app.vault.process;
    x.app.vault.process = async (f, fn) => { const r = await real(f, fn); x.info.file = x.app.vault.getAbstractFileByPath(TF); return r; };
    x.edit(1, "- [ ] one"); x.edit(2, "", 1); await tick();
    assert.ok(x.tasks().includes("- [ ] one") && !x.get(NOTE).includes("one"), x.get(NOTE));
  });
  await t("capture: waits for the Enter key to be released", async () => {
    const x = await open(["a", "- [ ] one"]);
    const press = (type) => document.dispatchEvent(new window.KeyboardEvent(type, { key: "Enter" }));
    x.edit(1, "- [ ] one"); press("keydown"); x.edit(2, "- [ ] ", 1); await tick();
    assert.ok(x.lines.includes("- [ ] one"));
    press("keyup"); await tick();
    assert.ok(!x.lines.includes("- [ ] one") && x.tasks().includes("one"));
  });
  await t("ticks: another note opened in the same pane is not scanned as the old one", async () => {
    const { plugin, app } = await setup();
    const lines = ["- [ ] a"], editor = fakeEditor(lines), info = { file: app.vault.getAbstractFileByPath(NOTE) };
    plugin.doneSeen.set(NOTE, new Map());
    app.workspace.emit("editor-change", editor, info);
    info.file = app.vault.getAbstractFileByPath(TF);
    lines.splice(0, 1, "- [x] old thing");
    await tick(600);
    assert.deepStrictEqual([plugin.state.wins.length, lines[0]], [0, "- [x] old thing"]);
  });
  await t("quick capture: dates, subtasks, commands and undo", async () => {
    const { plugin, tasks } = await setup("## Tasks\n- [ ] dentist [scheduled:: 2099-01-01]\n", { futureCommands: true });
    let undo;
    plugin.notify = (_, changes) => { undo = changes; };
    await plugin.quickCapture("  ");
    await plugin.quickCapture("- [ ] call Anna tomorrow !!");
    assert.ok(tasks().includes(`- [ ] call Anna [scheduled:: ${D(1)}] [priority:: high]`), tasks());
    await plugin.quickCapture("Buy: eggs, milk, bread");
    assert.ok(/- \[ \] Buy\n +- \[ \] eggs\n +- \[ \] milk/.test(tasks()), tasks());
    await plugin.undo(undo);
    assert.ok(!tasks().includes("eggs") && tasks().includes("call Anna"));
    await plugin.quickCapture("cancel dentist");
    assert.ok(/- \[-\] dentist/.test(tasks()), tasks());
    assert.ok(plugin.commands.some((c) => c.id === "quick-capture"));
  });
});
