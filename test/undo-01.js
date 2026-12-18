// UNDO-01 (#190): a task created and then undone through its notice must leave the Markdown and the Inbox.
// Two ways in: Quick capture (the modal, Enter) and a checkbox typed in a note (Enter). Synthetic data, mock Obsidian.
const { run, assert, obsidian, setup, open, tick, NOTE } = require("./features/_helpers");

// Runs `action` and returns the element of the notice it shows that has an Undo link (the mock keeps only the text).
async function undoNotice(action) {
  let frag = null;
  const Real = obsidian.Notice;
  obsidian.Notice = class extends Real { constructor(msg, ms) { super(msg, ms); if (typeof msg !== "string") frag = msg; } };
  try { await action(); } finally { obsidian.Notice = Real; }
  const undo = frag && [...frag.querySelectorAll("a")].find((a) => a.textContent === "Undo");
  assert.ok(undo, "a notice with an Undo link");
  return undo;
}

// The Quick capture window with `text`, submitted with Enter, as the user does it.
async function quickCaptureModal(plugin, text) {
  const { open } = obsidian.Modal.prototype;
  obsidian.Modal.prototype.open = function () { document.body.append(this.contentEl); this.onOpen(); };
  try {
    plugin.openQuickCapture(text);
    const input = document.querySelector(".rp-capture");
    assert.ok(input, "the Quick capture window");
    input.dispatchEvent(new window.KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
    await tick(100);
  } finally { obsidian.Modal.prototype.open = open; }
}

const inboxTexts = (el) => [...el.querySelectorAll(".rp-row .rp-text")].map((x) => x.textContent);
// Runs `fn` as if `ms` milliseconds had passed (the plugin reads Date.now()).
async function later(ms, fn) {
  const real = Date.now;
  Date.now = () => real() + ms;
  try { await fn(); } finally { Date.now = real; }
}
// A note open in its editor, with "- [ ] Pay the rent" typed and submitted with Enter, then Undo (no reload yet).
async function typedAndUndone() {
  const o = await open(["## Journal", ""]);
  const undo = await undoNotice(async () => {
    o.edit(1, "- [ ] Pay the rent");
    o.edit(2, "", 1);
    await tick(100);
  });
  undo.click();
  await tick(150);
  assert.strictEqual(o.tasks(), "## Tasks\n", "the Tasks file is back as it was");
  return o;
}

run("undo-01", async (t) => {
  await t("UNDO-01: Quick capture, then Undo: the task is gone from the Markdown and from the Inbox", async () => {
    const x = await setup("## Tasks\n");
    const undo = await undoNotice(() => quickCaptureModal(x.plugin, "Pay the rent"));
    assert.strictEqual(x.tasks(), "## Tasks\n- [ ] Pay the rent", "the task was added");
    assert.ok(inboxTexts(x.el).includes("Pay the rent"), `the Inbox shows it: ${inboxTexts(x.el)}`);
    undo.click();
    await tick(150);
    assert.strictEqual(x.tasks(), "## Tasks\n", "the Markdown is back as it was");
    assert.deepStrictEqual(inboxTexts(x.el), [], "the Inbox has no task after Undo");
  });

  await t("UNDO-01: a checkbox typed in a note, then Undo: the task is gone from the Tasks file and the Inbox", async () => {
    const x = await setup("## Tasks\n");
    const undo = await undoNotice(() => x.type(NOTE, ["## Journal", "- [ ] Pay the rent"]));
    assert.strictEqual(x.tasks(), "## Tasks\n- [ ] Pay the rent", "the task was moved to the Tasks file");
    undo.click();
    await tick(150);
    assert.strictEqual(x.tasks(), "## Tasks\n", "the Tasks file is back as it was");
    assert.ok(!inboxTexts(x.el).includes("Pay the rent"), "the Inbox has no task after Undo");
  });

  // The note stays open in its editor: Undo puts the typed line back in the note, and the editor then reports that
  // line as a new one under the cursor. Capture must not move it to the Inbox a second time.
  await t("UNDO-01: a checkbox typed in an open note, then Undo: the restored line does not go back to the Inbox", async () => {
    const o = await open(["## Journal", ""]);
    const undo = await undoNotice(async () => {
      o.edit(1, "- [ ] Pay the rent");
      o.edit(2, "", 1); // Enter on the task line: capture moves it to the Tasks file
      await tick(100);
    });
    assert.strictEqual(o.tasks(), "## Tasks\n- [ ] Pay the rent", "the task was moved to the Tasks file");
    undo.click();
    await tick(150);
    assert.strictEqual(o.tasks(), "## Tasks\n", "the Tasks file is back as it was");
    assert.strictEqual(o.app.vault.get(NOTE), "## Journal\n- [ ] Pay the rent\n", "the typed line is back in the note");
    // Obsidian reloads the open editor from the file and reports the change, with the cursor on the line below.
    o.lines.splice(0, o.lines.length, ...o.app.vault.get(NOTE).split("\n"));
    o.editor.cursor = { line: 2, ch: 0 };
    o.app.workspace.emit("editor-change", o.editor, o.info);
    await tick(150);
    assert.strictEqual(o.tasks(), "## Tasks\n", "the restored line is not captured again");
    assert.ok(!inboxTexts(o.el).includes("Pay the rent"), "the Inbox has no task after Undo");
  });

  await t("UNDO-01: the reload skip is used once: a second edit after the reload is captured", async () => {
    const o = await typedAndUndone();
    o.lines.splice(0, o.lines.length, ...o.app.vault.get(NOTE).split("\n"));
    o.editor.cursor = { line: 2, ch: 0 };
    o.app.workspace.emit("editor-change", o.editor, o.info); // the reload: skipped
    await tick(150);
    assert.strictEqual(o.tasks(), "## Tasks\n", "the reload is skipped");
    o.edit(2, "- [ ] Second");
    o.edit(3, "", 1); // Enter on the next task
    await tick(150);
    assert.strictEqual(o.tasks(), "## Tasks\n- [ ] Second", "a later edit is captured");
  });

  await t("UNDO-01: the reload skip matches only the restored text: another edit to the same note is captured", async () => {
    const o = await typedAndUndone();
    // The first change after Undo is another task, typed and submitted in one change: it must not be skipped.
    o.lines.splice(1, 1, "- [ ] Other", "");
    o.editor.cursor = { line: 2, ch: 0 };
    o.app.workspace.emit("editor-change", o.editor, o.info);
    await tick(150);
    assert.strictEqual(o.tasks(), "## Tasks\n- [ ] Other", "a different edit is captured, not skipped");
  });

  await t("UNDO-01: the reload skip expires: retyping the same text later is captured", async () => {
    const o = await typedAndUndone(); // no reload arrives
    await later(5000, async () => {
      o.edit(1, "- [ ] Pay the rent");
      o.edit(2, "", 1); // the editor now shows the restored text again
      await tick(150);
    });
    assert.strictEqual(o.tasks(), "## Tasks\n- [ ] Pay the rent", "retyped after the skip expired, so captured");
  });
});
