// Feature tests: the rendered block cannot be edited by accident. Run alone with `node test/features/block-guard.js`.
const { run, assert, Plugin } = require("./_helpers");

run("features/block-guard", async (t) => {
  // ---- the block cannot be edited by accident
  await t("block guard: cursor skips the block, edits bounce off, whole removal and source mode work", () => {
    const { EditorState } = require("@codemirror/state");
    const B = "```rollover-plus\nlimit: 4\n```";
    const make = (doc, pos, live = true) => EditorState.create({ doc, selection: { anchor: pos }, extensions: Plugin.helpers.blockGuard(() => live) });
    const doc = `top\n${B}\nend`, from = 4, to = 4 + B.length;
    const head = (s, spec) => s.update(spec).state.selection.main.head;
    const after = (s, changes, userEvent = "input.type") => s.update({ changes, userEvent }).state.doc.toString();
    assert.strictEqual(head(make(doc, 0), { selection: { anchor: from + 5 } }), to + 1);
    assert.strictEqual(head(make(doc, to + 2), { selection: { anchor: to } }), from - 1);
    assert.strictEqual(head(make(doc, 0, false), { selection: { anchor: from + 5 } }), from + 5);
    const s = make(doc, 0);
    assert.strictEqual(after(s, { from: from + 5, insert: "x" }), doc);
    assert.strictEqual(after(s, { from: to, to: to + 1 }, "delete.backward"), doc);
    assert.strictEqual(after(s, { from: from - 1, to: from }, "delete.forward"), doc);
    assert.strictEqual(after(s, { from, to }, "delete.selection"), "top\n\nend");
    assert.strictEqual(after(s, { from: 0, insert: "x" }), "x" + doc);
    assert.strictEqual(after(s, { from: to + 1, insert: "x" }), doc.replace("end", "xend"));
    assert.strictEqual(after(make(doc, 0, false), { from: from + 5, insert: "x" }).length, doc.length + 1);
    assert.strictEqual(s.update({ changes: { from: from + 5, insert: "x" } }).state.doc.length, doc.length + 1, "plugins and sync may write");
    const last = make(`top\n${B}`, 0).update({ selection: { anchor: from + 2 }, userEvent: "select" }).state;
    assert.strictEqual(last.doc.toString(), `top\n${B}\n`, "a way to write below a block that ends the note");
    assert.strictEqual(last.selection.main.head, last.doc.length);
    const other = "```rollover-plus\ncode\n```";
    assert.strictEqual(head(make(`a\n${other}`, 0), { selection: { anchor: 8 } }), 8, "an opening fence above other text is not a block");
  });

  // ---- BUG-171: every fence Obsidian renders as the block is protected, not only ```rollover-plus
  const guarded = (block) => {
    const { EditorState } = require("@codemirror/state");
    const doc = `top\n${block}\nend`, from = 4, to = 4 + block.length;
    const state = EditorState.create({ doc, selection: { anchor: 0 }, extensions: Plugin.helpers.blockGuard(() => true) });
    // Each place in the block: on the opening fence, between the fences, on the closing fence.
    const results = [from + 2, from + block.indexOf("\n") + 1, to - 1].flatMap((at) => [
      state.update({ selection: { anchor: at } }).state.selection.main.head === to + 1,
      state.update({ changes: { from: at, insert: "x" }, userEvent: "input.type" }).state.doc.toString() === doc,
    ]);
    assert.ok(results.every((r) => r === results[0]), `protected only in part: ${JSON.stringify(block)} ${results}`);
    return results[0];
  };

  for (const [open, close] of [
    ["```rollover-plus", "```"],
    ["``` rollover-plus", "```"],
    ["```\trollover-plus", "```"],
    ["````rollover-plus", "````"],
    ["~~~rollover-plus", "~~~"],
    ["~~~~ rollover-plus", "~~~~"],
    ["   ```rollover-plus", "   ```"],
    ["```rollover-plus  ", "```  "],
    ["```rollover-plus my tasks", "```"],
    ["```rollover-plus", "`````"],
  ]) await t(`BUG-171: the block is protected with the fences ${JSON.stringify(open)} and ${JSON.stringify(close)}`, () => {
    assert.ok(guarded(`${open}\nlimit: 4\n${close}`), "with a limit");
    assert.ok(guarded(`${open}\n\n${close}`), "without one");
  });

  await t("BUG-171: what Obsidian does not render as the block stays editable", () => {
    for (const [open, close] of [
      ["````rollover-plus", "```"], // the closing fence is too short
      ["```rollover-plus", "~~~"], // or made of the other character
      ["~~~rollover-plus", "```"],
      ["``rollover-plus", "``"],
      ["   ```rollover-plus", "```"], // the two fences are not indented alike
      ["```rollover-plus", "   ```"],
      ["    ```rollover-plus", "    ```"], // indented code
      ["```rollover-plus-other", "```"], // another language
      ["```rollover-plus-next-extra", "```"], // another language
      ["```rollover-plus `x`", "```"], // inline code
      ["```js rollover-plus", "```"],
    ]) assert.ok(!guarded(`${open}\nlimit: 4\n${close}`), `${open} … ${close}`);
  });
});
