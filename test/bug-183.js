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

      const texts = () => [...container.querySelectorAll(".rp-row .rp-text")].map((x) => x.textContent);

      assert.deepStrictEqual(texts(), ["task one", "task two"], `${lang} honors limit: 2`);

      plugin.settings.dashboard = false;
      plugin.refresh();
      await tick();
      assert.strictEqual(container.childElementCount, 0, `${lang} dashboard: false leaves block empty`);

      plugin.settings.dashboard = true;
      app.vault.set(TF, "## Tasks\n- [ ] refreshed task\n");
      plugin.refresh();
      await tick();
      assert.deepStrictEqual(texts(), ["refreshed task"], `${lang} refreshes when task file changes`);
      container.remove();
    }
  });

  await t("blockGuard protects rollover-plus-next fences and leaves other languages editable", () => {
    const { EditorState } = require("@codemirror/state");
    const testCases = [
      "```rollover-plus-next\nlimit: 4\n```",
      "~~~rollover-plus-next\nlimit: 4\n~~~",
      "````rollover-plus-next\nlimit: 4\n````",
      "```rollover-plus-next   \nlimit: 4\n```",
      "```rollover-plus-next info\n\n```",
    ];

    for (const B of testCases) {
      const make = (doc, pos, live = true) => EditorState.create({ doc, selection: { anchor: pos }, extensions: Plugin.helpers.blockGuard(() => live) });
      const doc = `top\n${B}\nend`, from = 4, to = 4 + B.length;
      const head = (s, spec) => s.update(spec).state.selection.main.head;
      assert.strictEqual(head(make(doc, 0), { selection: { anchor: from + 5 } }), to + 1, `skips block for ${B}`);
    }

    // other blocks remain editable
    for (const other of ["```rollover-plus-other\ncode\n```", "```rollover-plus-next-2\ncode\n```"]) {
      const make = (doc, pos) => EditorState.create({ doc, selection: { anchor: pos }, extensions: Plugin.helpers.blockGuard(() => true) });
      const head = (s, spec) => s.update(spec).state.selection.main.head;
      assert.strictEqual(head(make(`a\n${other}`, 0), { selection: { anchor: 8 } }), 8, `other block ${other} is editable`);
    }
  });

  await t("rollover-plus continues working identically", async () => {
    const { plugin, app } = await setup("## Tasks\n- [ ] old task\n");
    const container = document.body.createDiv();
    await plugin.processors["rollover-plus"]("", container, {});
    await tick();
    assert.strictEqual(container.querySelector(".rp-row .rp-text").textContent, "old task");
    container.remove();
  });
});
