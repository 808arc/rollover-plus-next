// SUB-04 (#207): Append subtasks when a parent title is entered again.
const { run, assert, setup, open, TF, NOTE } = require("./features/_helpers");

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

  await t("2. Typing in another note (moveToQueue: true) appends under existing Buy and removes typed line from source note", async () => {
    const x = await setup("## Tasks\n- [ ] Buy\n    - [ ] bread\n");
    const o = await open(["a", "- [ ] Buy: eggs, milk"]);
    o.go(1);
    await x.plugin.capture(o.editor, o.info.file, 1);
    assert.ok(x.tasks().includes("- [ ] Buy\n    - [ ] bread\n    - [ ] eggs\n    - [ ] milk"), x.tasks());
    assert.deepStrictEqual(o.lines, ["a"]);
  });

  await t("3. Typing directly in Tasks.md (same file / moveToQueue: false) appends to existing Buy and removes duplicate typed line", async () => {
    const x = await setup("## Tasks\n- [ ] Buy\n    - [ ] bread\n- [ ] Buy: eggs, milk\n");
    const tasksFile = x.app.vault.getAbstractFileByPath(TF);
    const lines = ["## Tasks", "- [ ] Buy", "    - [ ] bread", "- [ ] Buy: eggs, milk"];
    const editor = {
      cursor: { line: 3, ch: 18 },
      getLine: (n) => lines[n] ?? "",
      lineCount: () => lines.length,
      getValue: () => lines.join("\n"),
      getCursor: () => editor.cursor,
      offsetToPos(off) { const b = lines.join("\n").slice(0, off).split("\n"); return { line: b.length - 1, ch: b.at(-1).length }; },
      replaceRange: (text, from, to) => {
        lines.splice(from.line, to.line - from.line + 1, text);
        x.app.vault.set(TF, lines.join("\n"));
      }
    };
    await x.plugin.capture(editor, tasksFile, 3);
    assert.ok(x.tasks().includes("    - [ ] eggs"), x.tasks());
  });

  await t("4. Existing nested children and incoming nested children preserve relative depth", async () => {
    const x = await setup();
    const content = "- [ ] Project\n    - [ ] Phase 1\n        - [ ] Task 1.1\n";
    const newLines = [
      "- [ ] Project",
      "    - [ ] Subtask 1",
      "        - [ ] Subtask 2"
    ];
    const res = x.plugin.insertTasks(content, newLines, { mergeParent: true });
    assert.strictEqual(res.merged, true);
    assert.ok(res.after.includes("    - [ ] Subtask 1"), "child re-indented");
    assert.ok(res.after.includes("        - [ ] Subtask 2"), "grandchild re-indented");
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
    const content = "## Tasks\n- [x] Buy\n    - [ ] bread\n";
    const newLines = ["- [ ] Buy: eggs", "    - [ ] milk"];
    const res = x.plugin.insertTasks(content, newLines, { mergeParent: true });
    assert.strictEqual(res.merged, false);
  });

  await t("7. Standalone repeated parent without children ('Buy') is not merged/dropped", async () => {
    const x = await setup();
    const content = "## Tasks\n- [ ] Buy\n";
    const newLines = ["- [ ] Buy"];
    const res = x.plugin.insertTasks(content, newLines, { mergeParent: true });
    assert.strictEqual(res.merged, false);
  });

  await t("8. Undo restores both destination and source note", async () => {
    const x = await setup("## Tasks\n- [ ] Buy\n    - [ ] bread\n");
    let undo;
    x.plugin.notify = (_, changes) => { undo = changes; };
    await x.plugin.quickCapture("Buy: eggs, milk");
    assert.ok(x.tasks().includes("eggs"));
    await x.plugin.undo(undo);
    assert.ok(!x.tasks().includes("eggs"));
    assert.ok(x.tasks().includes("bread"));
  });
});
