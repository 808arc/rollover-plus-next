// SUB-04 (#207): Append subtasks when a parent title is entered again.
const { run, assert, setup, open, TF, NOTE, fakeEditor } = require("./features/_helpers");

run("sub-04", async (t) => {
  await t("1. Quick capture appends subtasks under existing parent preserving metadata, block ID and existing children", async () => {
    const initial = "## Tasks\n- [ ] Buy [priority:: high] ^b1\n    - [ ] bread\n";
    const x = await setup(initial);
    await x.plugin.quickCapture("Buy: eggs, milk");
    const tasks = x.tasks();
    assert.ok(tasks.includes("- [ ] Buy [priority:: high] ^b1"), "parent preserved");
    assert.ok(tasks.includes("    - [ ] bread"), "existing child preserved");
    assert.ok(tasks.includes("    - [ ] eggs") && tasks.includes("    - [ ] milk"), "appended children present");
  });

  await t("2. Typing in another note (moveToQueue: true) appends under existing Buy, avoids duplicate parent created event, and skips labelTask", async () => {
    const x = await setup("## Tasks\n- [ ] Buy\n    - [ ] bread\n");
    let labelCalls = 0;
    x.plugin.llm = { enabled: true };
    x.plugin.labelTask = async () => { labelCalls++; };
    const o = await open(["a", "- [ ] Buy: eggs, milk"]);
    o.go(1);
    await x.plugin.capture(o.editor, o.info.file, 1);
    assert.ok(x.tasks().includes("- [ ] Buy\n    - [ ] bread\n    - [ ] eggs\n    - [ ] milk"), x.tasks());
    assert.deepStrictEqual(o.lines, ["a"]);
    const created = x.plugin.state.events.filter((e) => e.type === "created");
    assert.deepStrictEqual(
      created.map((e) => ({ key: e.key, parent: e.parent })),
      [{ key: "eggs", parent: "buy" }, { key: "milk", parent: "buy" }],
      "logs only subtask created events, no duplicate parent"
    );
    assert.strictEqual(labelCalls, 0, "skips labelTask when merged into existing parent");
  });

  await t("3. Typing directly in Tasks.md (same file / moveToQueue: false) appends to existing Buy and removes duplicate typed line", async () => {
    const x = await setup("## Tasks\n- [ ] Buy\n    - [ ] bread\n- [ ] Buy: eggs, milk\n");
    const tasksFile = x.app.vault.getAbstractFileByPath(TF);
    const lines = ["## Tasks", "- [ ] Buy", "    - [ ] bread", "- [ ] Buy: eggs, milk"];
    const editor = fakeEditor(lines);
    const origReplace = editor.replaceRange;
    editor.replaceRange = (text, from, to) => { origReplace(text, from, to); x.app.vault.set(TF, lines.join("\n")); };
    await x.plugin.capture(editor, tasksFile, 3);
    assert.ok(x.tasks().includes("- [ ] Buy\n    - [ ] bread\n    - [ ] eggs\n    - [ ] milk"), x.tasks());
    assert.ok(!x.tasks().includes("Buy: eggs"), "typed duplicate line removed");
  });

  await t("4. Existing nested children and incoming nested children preserve relative depth", async () => {
    const x = await setup();
    const content = "- [ ] Project\n    - [ ] Phase 1\n        - [ ] Task 1.1\n";
    const newLines = [
      "- [ ] Project",
      "    - [ ] Subtask 1",
      "        - [ ] Subtask 2",
    ];
    const res = x.plugin.insertTasks(content, newLines, { mergeParent: true });
    assert.strictEqual(res.merged, true);
    assert.ok(
      res.after.includes("    - [ ] Phase 1\n        - [ ] Task 1.1\n    - [ ] Subtask 1\n        - [ ] Subtask 2"),
      res.after
    );
  });

  await t("5. Ambiguous matches (two open Buy tasks) do not silently merge, insert separate block", async () => {
    const x = await setup();
    const content = "## Tasks\n- [ ] Buy\n- [ ] Buy\n";
    const newLines = ["- [ ] Buy: eggs", "    - [ ] milk"];
    const res = x.plugin.insertTasks(content, newLines, { mergeParent: true });
    assert.strictEqual(res.merged, false);
  });

  await t("6. Completed or cancelled - [x] Buy / - [-] Buy is not matched", async () => {
    const x = await setup();
    for (const mark of ["x", "-"]) {
      const content = `## Tasks\n- [${mark}] Buy\n    - [ ] bread\n`;
      const newLines = ["- [ ] Buy", "    - [ ] milk"];
      const res = x.plugin.insertTasks(content, newLines, { mergeParent: true });
      assert.strictEqual(res.merged, false, `mark [${mark}] must not merge`);
    }
  });

  await t("7. Standalone repeated parent without children ('Buy') is not merged/dropped", async () => {
    const x = await setup();
    const content = "## Tasks\n- [ ] Buy\n";
    const newLines = ["- [ ] Buy"];
    const res = x.plugin.insertTasks(content, newLines, { mergeParent: true });
    assert.strictEqual(res.merged, false);
  });

  await t("8. Undo restores quick capture (with intervening edit), cross-file capture, and same-file capture", async () => {
    // (a) Quick capture merge + intervening edit elsewhere in Tasks.md
    const q = await setup("## Tasks\n- [ ] Buy\n    - [ ] bread\n");
    let undo;
    q.plugin.notify = (_, changes) => { undo = changes; };
    await q.plugin.quickCapture("Buy: eggs, milk");
    assert.ok(q.tasks().includes("    - [ ] eggs\n    - [ ] milk"));
    q.app.vault.set(TF, `${q.tasks()}- [ ] intervening task\n`);
    await q.plugin.undo(undo);
    assert.ok(!q.tasks().includes("eggs") && !q.tasks().includes("milk"), q.tasks());
    assert.ok(q.tasks().includes("    - [ ] bread"), q.tasks());
    assert.ok(q.tasks().includes("- [ ] intervening task"), "intervening edit preserved");

    // (b) Cross-file capture merge (Note.md -> Tasks.md)
    const c = await setup("## Tasks\n- [ ] Buy\n    - [ ] bread\n");
    let crossUndo;
    c.plugin.notify = (_, changes) => { crossUndo = changes; };
    const noteLines = ["a", "- [ ] Buy: eggs, milk"];
    const noteFile = c.app.vault.getAbstractFileByPath(NOTE);
    c.app.vault.set(NOTE, noteLines.join("\n"));
    const noteEditor = fakeEditor(noteLines);
    const origNoteReplace = noteEditor.replaceRange;
    noteEditor.replaceRange = (text, from, to) => { origNoteReplace(text, from, to); c.app.vault.set(NOTE, noteLines.join("\n")); };
    await c.plugin.capture(noteEditor, noteFile, 1, { file: noteFile });
    assert.ok(c.tasks().includes("    - [ ] eggs\n    - [ ] milk"), c.tasks());
    assert.ok(!c.app.vault.get(NOTE).includes("Buy: eggs"), c.app.vault.get(NOTE));
    await c.plugin.undo(crossUndo);
    assert.ok(!c.tasks().includes("eggs") && c.tasks().includes("    - [ ] bread"), c.tasks());
    assert.ok(c.app.vault.get(NOTE).includes("- [ ] Buy\n    - [ ] eggs\n    - [ ] milk"), c.app.vault.get(NOTE));

    // (c) Same-file capture merge in Tasks.md
    const s = await setup("## Tasks\n- [ ] Buy\n    - [ ] bread\n- [ ] Buy: eggs, milk\n");
    let sameUndo;
    s.plugin.notify = (_, changes) => { sameUndo = changes; };
    const beforeSame = s.tasks();
    const lines = beforeSame.trimEnd().split("\n");
    const editor = fakeEditor(lines);
    const origReplace = editor.replaceRange;
    editor.replaceRange = (text, from, to) => { origReplace(text, from, to); s.app.vault.set(TF, lines.join("\n")); };
    await s.plugin.capture(editor, s.app.vault.getAbstractFileByPath(TF), 3);
    assert.ok(s.tasks().includes("    - [ ] eggs\n    - [ ] milk"), s.tasks());
    await s.plugin.undo(sameUndo);
    assert.strictEqual(s.tasks(), beforeSame.trimEnd());
  });
});
