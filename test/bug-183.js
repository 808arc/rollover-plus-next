// Feature tests: support both rollover-plus and rollover-plus-next code blocks. Run alone with `node test/bug-183.js`.
const { run, assert, Plugin, tick, TF, setup } = require("./features/_helpers");

run("bug-183", async (t) => {
  await t("both rollover-plus and rollover-plus-next render Inbox + Wins, honor limit: and dashboard, and refresh", async () => {
    for (const lang of ["rollover-plus", "rollover-plus-next"]) {
      const { plugin, app } = await setup("## Tasks\n- [ ] task one\n- [ ] task two\n- [ ] task three\n", { queueLimit: 3 });
      assert.strictEqual(typeof plugin.processors[lang], "function", `${lang} processor registered`);
      const container = document.body.createDiv();
      await plugin.processors[lang]("limit: 2", container, {});
      await tick();

      const visible = () =>
        [...container.querySelectorAll(".rp-panel:first-child .rp-item:not(.is-more) .rp-row .rp-text")].map((x) => x.textContent);

      assert.deepStrictEqual(visible(), ["task one", "task two"], `${lang} renders visible tasks up to limit: 2`);
      assert.strictEqual(container.querySelectorAll(".rp-panel:first-child .rp-item.is-more").length, 1, `${lang} hides overflow task with .is-more`);

      plugin.settings.dashboard = false;
      plugin.refresh();
      await tick();
      assert.strictEqual(container.childElementCount, 0, `${lang} dashboard: false leaves block empty`);

      plugin.settings.dashboard = true;
      app.vault.set(TF, "## Tasks\n- [ ] refreshed task\n");
      plugin.refresh();
      await tick();
      assert.deepStrictEqual(visible(), ["refreshed task"], `${lang} refreshes when task file changes`);
      container.remove();
    }
  });

  await t("blockGuard protects rollover-plus-next fences and leaves other languages editable", () => {
    const { EditorState } = require("@codemirror/state");
    const after = (s, changes, userEvent = "input.type") => s.update({ changes, userEvent }).state.doc.toString();
    const testCases = [
      "```rollover-plus-next\nlimit: 4\n```",
      "~~~rollover-plus-next\nlimit: 4\n~~~",
      "````rollover-plus-next\nlimit: 4\n````",
      "```rollover-plus-next   \nlimit: 4\n```",
      "```rollover-plus-next info\n\n```",
    ];

    for (const B of testCases) {
      const doc = `top\n${B}\nend`, from = 4, to = 4 + B.length;
      const state = EditorState.create({ doc, selection: { anchor: 0 }, extensions: Plugin.helpers.blockGuard(() => true) });
      assert.strictEqual(state.update({ selection: { anchor: from + 5 } }).state.selection.main.head, to + 1, `skips block for ${B}`);
      assert.strictEqual(after(state, { from: from + 5, insert: "x" }), doc, `rejects edit inside ${B}`);
    }

    for (const other of ["```rollover-plus-other\ncode\n```", "```rollover-plus-next-2\ncode\n```"]) {
      const doc = `a\n${other}`;
      const state = EditorState.create({ doc, selection: { anchor: 0 }, extensions: Plugin.helpers.blockGuard(() => true) });
      assert.strictEqual(state.update({ selection: { anchor: 8 } }).state.selection.main.head, 8, `other block ${other} cursor stays`);
      assert.strictEqual(after(state, { from: 8, insert: "x" }), `${doc.slice(0, 8)}x${doc.slice(8)}`, `other block ${other} is editable`);
    }
  });

  await t("rollover-plus continues working identically without rewriting notes", async () => {
    const { plugin, app } = await setup("## Tasks\n- [ ] old task\n");
    const before = app.vault.get(TF);
    const container = document.body.createDiv();
    await plugin.processors["rollover-plus"]("", container, {});
    await tick();
    assert.ok(container.textContent.includes("old task"));
    assert.strictEqual(app.vault.get(TF), before);
    container.remove();
  });
});
