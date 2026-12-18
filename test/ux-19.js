// UX-19 (#175): `!` at the start or end of a task marks priority, not anywhere in it. Spaces around the text do not
// matter. The marker leaves the title and becomes [priority:: …]; a new marker replaces an older priority. Every way
// in reads it: typing in a note (and editing a task there), typed commands, quick capture, the Inbox edit and tasks
// kept in the daily note. English and Russian.
const { run, assert, setup, open, tick, NOTE, R, parseTokens, detectCommand } = require("./features/_helpers");

// text → [title, priority] (null priority: not a marker, the text stays as typed)
const PARSE = [
  ["Buy milk !", "Buy milk", "medium"],
  ["Buy milk ! ", "Buy milk", "medium"],
  ["Buy milk !   ", "Buy milk", "medium"],
  ["Buy milk\t!\t", "Buy milk", "medium"],
  ["Buy milk !!", "Buy milk", "high"],
  ["Buy milk !!! ", "Buy milk", "highest"],
  ["! Buy milk", "Buy milk", "medium"],
  ["  !! Buy milk", "Buy milk", "high"],
  ["!!! Buy milk", "Buy milk", "highest"],
  ["! Buy milk !!!", "Buy milk", "highest"],
  ["Call mom!!", "Call mom", "high"],
  ["Buy ! milk", "Buy ! milk", null],
  ["Buy !! milk", "Buy !! milk", null],
  ["Done!", "Done!", null],
  ["Done! ", "Done!", null],
  ["check if a != b", "check if a != b", null],
  ["read https://example.com/a!b", "read https://example.com/a!b", null],
  ["run `ls !`", "run `ls !`", null],
  ["!important note", "!important note", null],
  ["Buy milk !!!!", "Buy milk !!!!", null],
  ["Купить молоко !", "Купить молоко", "medium"],
  ["Купить молоко !  ", "Купить молоко", "medium"],
  ["!! Позвонить маме", "Позвонить маме", "high"],
  ["Позвонить маме!!", "Позвонить маме", "high"],
  ["Купить ! молоко", "Купить ! молоко", null],
  ["Готово!", "Готово!", null],
];

// The Inbox block with its first task's text typed into and saved with Enter.
async function inbox(content, data = null) {
  const x = await setup(content, data);
  const el = document.body.createDiv();
  x.plugin.renderers.add({ el, fn: () => x.plugin.renderQueue(el, x.plugin.settings.queueLimit) });
  await x.plugin.processors["rollover-plus"]("", el, {});
  const edit = async (value) => {
    const field = el.querySelector(".rp-row .rp-text");
    field.focus();
    field.textContent = value;
    field.dispatchEvent(new window.KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
    await tick(80);
  };
  return { ...x, el, edit };
}

run("ux-19", async (t) => {
  for (const [text, title, priority] of PARSE) {
    await t(`UX-19: parse ${JSON.stringify(text)}`, () => {
      const p = parseTokens(text, R);
      assert.deepStrictEqual([p.title, p.priority], [title, priority]);
      if (!priority) assert.strictEqual(p.changed, false);
    });
  }

  await t("UX-19: a marker before a typed date still counts as the end", () => {
    const en = parseTokens("oat milk !!! @tomorrow", R);
    assert.deepStrictEqual([en.title, en.priority, en.scheduled], ["oat milk", "highest", "2026-12-14"]);
    const ru = parseTokens("позвонить маме завтра !! ", R);
    assert.deepStrictEqual([ru.title, ru.priority, ru.scheduled], ["позвонить маме", "high", "2026-12-14"]);
  });

  for (const [text, line] of [["Buy milk ! ", "- [ ] Buy milk [priority:: medium]"], ["!! Позвонить маме", "- [ ] Позвонить маме [priority:: high]"]]) {
    await t(`UX-19: typed in a note, Enter: ${JSON.stringify(text)}`, async () => {
      const x = await setup();
      await x.type(NOTE, ["## Journal", `- [ ] ${text}`]);
      assert.strictEqual(x.tasks(), `## Tasks\n${line}`);
    });
    await t(`UX-19: typed with tasks kept in the daily note: ${JSON.stringify(text)}`, async () => {
      const x = await setup("## Tasks\n", { taskFile: "" });
      const lines = await x.type(NOTE, ["## Tasks", "- [ ] a", "", "## Journal", `- [ ] ${text}`]);
      assert.strictEqual(lines.slice(0, 3).join("\n"), `## Tasks\n- [ ] a\n${line}`);
    });
    await t(`UX-19: quick capture: ${JSON.stringify(text)}`, async () => {
      const x = await setup();
      x.plugin.notify = () => {};
      await x.plugin.quickCapture(text);
      assert.strictEqual(x.tasks(), `## Tasks\n${line}`);
    });
  }

  await t("UX-19: a typed marker replaces the priority the line already has", async () => {
    const x = await setup();
    await x.type(NOTE, ["## Journal", "- [ ] pay rent [priority:: low] !!!"]);
    assert.strictEqual(x.tasks(), "## Tasks\n- [ ] pay rent [priority:: highest]");
  });

  await t("UX-19: an exclamation inside the text is left alone when typed", async () => {
    const x = await setup();
    await x.type(NOTE, ["## Journal", "- [ ] Купить ! молоко"]);
    assert.strictEqual(x.tasks(), "## Tasks\n- [ ] Купить ! молоко");
  });

  await t("UX-19: editing a task in a note re-reads its priority when the cursor leaves it", async () => {
    const o = await open(["a", "- [ ] old [priority:: low]", "- [ ] молоко", "b"]);
    o.go(1); o.edit(1, "- [ ] old [priority:: low] !!"); o.go(3); await tick(100);
    o.go(2); o.edit(2, "- [ ] молоко ! "); o.go(3); await tick(100);
    assert.deepStrictEqual(o.lines, ["a", "- [ ] old [priority:: high]", "- [ ] молоко [priority:: medium]", "b"]);
    o.go(2); o.edit(2, "- [ ] Готово!"); o.go(3); await tick(100);
    assert.strictEqual(o.lines[2], "- [ ] Готово!", "no marker: the line is left as typed");
  });

  await t("UX-19: the re-read waits until the cursor leaves the line, not each keystroke", async () => {
    const o = await open(["a", "- [ ] Buy milk", "b"]);
    o.go(1); o.edit(1, "- [ ] Buy milk !"); o.go(1); await tick(100); // Obsidian moves the cursor on each keystroke
    assert.strictEqual(o.lines[1], "- [ ] Buy milk !", "still typing: left as it is");
    o.edit(1, "- [ ] Buy milk !!"); o.go(1); await tick(100);
    assert.strictEqual(o.lines[1], "- [ ] Buy milk !!");
    o.go(2); await tick(100);
    assert.strictEqual(o.lines[1], "- [ ] Buy milk [priority:: high]");
  });

  await t("UX-19: a change elsewhere never rewrites the line the cursor is parked on", async () => {
    const o = await open(["a", "- [ ] legacy task !", "b"]);
    o.go(1);
    o.lines[2] = "b, changed by sync"; // the cursor stays on line 1
    o.app.workspace.emit("editor-change", o.editor, o.info);
    o.go(0); await tick(100);
    assert.strictEqual(o.lines[1], "- [ ] legacy task !", "the user never typed on it");
  });

  await t("UX-19: the cursor back on the line before the re-read runs: the line is left alone", async () => {
    const o = await open(["a", "- [ ] молоко", "b"]);
    let release;
    o.plugin.captures = new Promise((r) => { release = r; }); // an earlier capture still running
    o.go(1); o.edit(1, "- [ ] молоко !!"); o.go(2); o.go(1);
    release(); await tick(100);
    assert.strictEqual(o.lines[1], "- [ ] молоко !!");
  });

  // Leaving the editor: focus moves out of the note's text (".cm-content"), the cursor still on the line.
  document.hasFocus = () => true; // the Obsidian window has focus (jsdom says no)
  const leave = () => {
    const cm = document.body.createDiv({ cls: "cm-content" });
    cm.dispatchEvent(new window.FocusEvent("focusout", { bubbles: true }));
    cm.remove();
  };
  // Obsidian saves the note and shows another one (or none) in the same editor.
  const switchTo = (o, path, lines) => {
    o.app.vault.set(NOTE, o.lines.join("\n"));
    o.info.file = path ? o.app.vault.getAbstractFileByPath(path) : null;
    o.lines.splice(0, o.lines.length, ...lines);
  };

  await t("UX-19: a click into the Inbox reads the marker, though the cursor is still on the line", async () => {
    const o = await open(["a", "- [ ] Buy milk", "b"]);
    o.go(1); o.edit(1, "- [ ] Buy milk ! "); leave(); await tick(100);
    assert.strictEqual(o.lines[1], "- [ ] Buy milk [priority:: medium]");
  });

  await t("UX-19: another note opened in the same editor: the edited note gets the marker read", async () => {
    const o = await open(["a", "- [ ] молоко", "b"]);
    await o.app.vault.create("other.md", "x\n- [ ] молоко !!\ny");
    o.go(1); o.edit(1, "- [ ] молоко !!");
    switchTo(o, "other.md", ["x", "- [ ] молоко !!", "y"]);
    o.go(1); leave(); await tick(100);
    assert.strictEqual(o.get(NOTE), "a\n- [ ] молоко [priority:: high]\nb");
    assert.deepStrictEqual(o.lines, ["x", "- [ ] молоко !!", "y"], "the note now shown is not touched");
    assert.strictEqual(o.get("other.md"), "x\n- [ ] молоко !!\ny");
  });

  await t("UX-19: the note closed after the edit: the marker is still read", async () => {
    const o = await open(["a", "- [ ] Call mom", "b"]);
    o.go(1); o.edit(1, "- [ ] Call mom !!!");
    switchTo(o, null, []);
    leave(); await tick(100);
    assert.strictEqual(o.get(NOTE), "a\n- [ ] Call mom [priority:: highest]\nb");
  });

  await t("UX-19: a task that is only a marker is left as typed", async () => {
    const o = await open(["a", "- [ ] x", "b"]);
    o.go(1); o.edit(1, "- [ ] !"); o.go(2); await tick(100);
    assert.strictEqual(o.lines[1], "- [ ] !");
  });

  await t("UX-19: the Inbox edit re-reads the priority, up or down; no marker keeps it", async () => {
    const x = await inbox("## Tasks\n- [ ] milk [priority:: high] ^m\n");
    await x.edit("oat milk ! ");
    assert.strictEqual(x.tasks(), "## Tasks\n- [ ] oat milk [priority:: medium] ^m\n");
    await x.edit("oat milk");
    assert.strictEqual(x.tasks(), "## Tasks\n- [ ] oat milk [priority:: medium] ^m\n");
    await x.edit("!!! овсяное молоко");
    assert.strictEqual(x.tasks(), "## Tasks\n- [ ] овсяное молоко [priority:: highest] ^m\n");
    await x.edit("овсяное ! молоко");
    assert.strictEqual(x.tasks(), "## Tasks\n- [ ] овсяное ! молоко [priority:: highest] ^m\n");
  });

  await t("UX-19: typed commands read the marker too", async () => {
    assert.deepStrictEqual(detectCommand("move dentist to friday !! ", R), { mode: "move", query: "dentist", date: "2026-12-18", priority: "high" });
    assert.deepStrictEqual(detectCommand("! перенеси врача на пятницу", R), { mode: "move", query: "врача", date: "2026-12-18", priority: "medium" });
    assert.deepStrictEqual(detectCommand("cancel dentist !", R), { mode: "cancel", query: "dentist" });
    const x = await setup("## Tasks\n- [ ] dentist [scheduled:: 2099-01-01]\n", { futureCommands: true });
    x.plugin.notify = () => {};
    await x.plugin.quickCapture("move dentist to 2099-02-01 !!!");
    assert.strictEqual(x.tasks(), "## Tasks\n- [ ] dentist [scheduled:: 2099-02-01] [priority:: highest]\n");
  });
});
