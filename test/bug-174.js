// BUG-174 (#174): "Improve the house: measure the area, order the carpet" must make a task with two subtasks on
// every way in: typing in a note, quick capture and editing a task's text in the Inbox. English and Russian,
// with and without trailing words or a trailing space.
const { run, assert, setup, open, tick, TF, NOTE, Plugin } = require("./features/_helpers");

const CASES = [
  ["Improve the house: measure the area, order the carpet", ["Improve the house", "measure the area", "order the carpet"]],
  ["Improve the house: measure the area, order the carpet as", ["Improve the house", "measure the area", "order the carpet as"]],
  ["Improve the house: measure the area, order the carpet ", ["Improve the house", "measure the area", "order the carpet"]],
  ["Улучшить хату: вымерять площадь, заказать ковёр", ["Улучшить хату", "вымерять площадь", "заказать ковёр"]],
  ["Улучшить хату: вымерять площадь, заказать ковёр как", ["Улучшить хату", "вымерять площадь", "заказать ковёр как"]],
  ["Улучшить хату : вымерять площадь, заказать ковёр ", ["Улучшить хату", "вымерять площадь", "заказать ковёр"]],
];
// The Inbox block with its first task's text typed into and saved with Enter (or Escape).
async function inbox(content, data = null) {
  const x = await setup(content, data);
  const el = document.body.createDiv();
  x.plugin.renderers.add({ el, fn: () => x.plugin.renderQueue(el, x.plugin.settings.queueLimit) });
  await x.plugin.processors["rollover-plus"]("", el, {});
  const edit = async (value, key = "Enter") => {
    const field = el.querySelector(".rp-row .rp-text");
    field.focus();
    field.textContent = value;
    field.dispatchEvent(new window.KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));
    await tick(80);
  };
  return { ...x, el, edit };
}
const block = ([title, ...subs]) => [`- [ ] ${title}`, ...subs.map((s) => `    - [ ] ${s}`)].join("\n");

run("bug-174", async (t) => {
  for (const [text, parts] of CASES) {
    await t(`BUG-174: splitSubtasks ${JSON.stringify(text)}`, () => {
      assert.deepStrictEqual(Plugin.helpers.splitSubtasks(text.trim()), parts);
    });

    await t(`BUG-174: typed in a note, Enter: ${JSON.stringify(text)}`, async () => {
      const x = await setup();
      const lines = await x.type(NOTE, ["## Journal", `- [ ] ${text}`]);
      assert.deepStrictEqual(lines, ["## Journal", ""]);
      assert.strictEqual(x.tasks(), `## Tasks\n${block(parts)}`);
    });

    await t(`BUG-174: typed in a note, cursor leaves: ${JSON.stringify(text)}`, async () => {
      const o = await open(["## Journal", "- [ ] ", "after"]);
      o.edit(1, "- [ ] ");
      o.edit(1, `- [ ] ${text}`);
      o.go(2);
      await tick(100);
      assert.strictEqual(o.tasks(), `## Tasks\n${block(parts)}`);
    });

    await t(`BUG-174: typed in a note with tasks kept in the daily note: ${JSON.stringify(text)}`, async () => {
      const x = await setup("## Tasks\n", { taskFile: "" });
      const lines = await x.type(NOTE, ["## Tasks", "- [ ] a", "", "## Journal", `- [ ] ${text}`]);
      assert.strictEqual(lines.slice(0, 2 + parts.length).join("\n"), `## Tasks\n- [ ] a\n${block(parts)}`);
    });

    await t(`BUG-174: quick capture: ${JSON.stringify(text)}`, async () => {
      const x = await setup();
      await x.plugin.quickCapture(text);
      assert.strictEqual(x.tasks(), `## Tasks\n${block(parts)}`);
    });

    await t(`BUG-174: Inbox edit of an existing task, Enter: ${JSON.stringify(text)}`, async () => {
      const x = await inbox(`## Tasks\n- [ ] ${parts[0]}\n`);
      await x.edit(text);
      assert.strictEqual(x.tasks(), `## Tasks\n${block(parts)}\n`);
    });
  }

  await t("BUG-174: Inbox edit appends to the subtasks a task already has, without doubles, at their indent", async () => {
    const x = await inbox("## Tasks\n- [ ] Buy\n\t- [ ] eggs\n\t- [x] milk\n\n- [ ] other\n");
    await x.edit("Buy: Milk, bread, eggs, jam");
    assert.strictEqual(x.tasks(), "## Tasks\n- [ ] Buy\n\t- [ ] eggs\n\t- [x] milk\n\t- [ ] bread\n\t- [ ] jam\n\n- [ ] other\n");
  });

  await t("BUG-174: Inbox edit keeps one task when Commas make subtasks is off", async () => {
    const x = await inbox("## Tasks\n- [ ] Buy\n", { splitSubtasks: false });
    await x.edit("Buy: eggs, milk");
    assert.strictEqual(x.tasks(), "## Tasks\n- [ ] Buy: eggs, milk\n");
  });

  await t("BUG-174: Inbox edit with Escape or empty text changes nothing", async () => {
    const x = await inbox("## Tasks\n- [ ] Buy\n");
    await x.edit("Buy: eggs, milk", "Escape");
    assert.strictEqual(x.tasks(), "## Tasks\n- [ ] Buy\n");
    await x.edit("   ");
    assert.strictEqual(x.tasks(), "## Tasks\n- [ ] Buy\n");
  });

  await t("BUG-174: the subtasks made by an Inbox edit are logged under their task", async () => {
    const x = await inbox("## Tasks\n- [ ] Buy\n");
    await x.edit("Buy: eggs, milk");
    const made = x.plugin.state.events.filter((e) => e.type === "created" && e.parent === "buy").map((e) => e.key);
    assert.deepStrictEqual(made, ["eggs", "milk"]);
  });
  await t("BUG-174: Inbox edit puts the subtasks before a sibling task directly below, which stays a sibling", async () => {
    const x = await inbox("## Tasks\n- [ ] Buy\n- [ ] other\n");
    await x.edit("Buy: eggs, milk");
    assert.strictEqual(x.tasks(), "## Tasks\n- [ ] Buy\n    - [ ] eggs\n    - [ ] milk\n- [ ] other\n");
  });

  await t("BUG-174: editing a subtask's text never splits it into subtasks of its own", async () => {
    const x = await setup("## Tasks\n- [ ] Buy\n    - [ ] eggs\n");
    const sub = Plugin.helpers.parseTasks(x.tasks(), "xX-")[0].children[0];
    await x.plugin.editTitle(x.app.vault.getAbstractFileByPath(TF), sub, "Shop: eggs, milk");
    assert.strictEqual(x.tasks(), "## Tasks\n- [ ] Buy\n    - [ ] Shop: eggs, milk\n");
  });
});
