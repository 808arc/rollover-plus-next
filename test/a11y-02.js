// A11Y-02: commands for the top Inbox task (Complete, Later) and for opening the Inbox's task file, with no default hotkeys.
const assert = require("assert");
const Module = require("module");
const path = require("path");
const { obsidian, makeApp, notices } = require("./mock-obsidian");
const load = Module._load;
Module._load = function (req, ...rest) { return req === "obsidian" ? obsidian : load.call(this, req, ...rest); };
const Plugin = require(path.join(__dirname, "..", "main.js"));
const TODAY = obsidian.moment().format("YYYY-MM-DD");
const tick = (ms = 40) => new Promise((r) => setTimeout(r, ms));
const TF = "RolloverPlus/Tasks.md";
console.warn = () => {};

let pass = 0, fail = 0;
async function t(name, fn) {
  try { await fn(); pass++; }
  catch (e) { fail++; console.log("FAIL", name, "\n  ", String(e?.stack).split("\n").slice(0, 9).join("\n   ")); }
}

// "low" is first in the file; by priority "urgent" is the first row the Inbox shows.
const TASKS = "## Tasks\n- [ ] low\n- [ ] urgent [priority:: high]\n- [ ] parent\n  - [ ] child\n";
const IDS = { complete: "complete-top-inbox-task", later: "later-top-inbox-task", open: "open-inbox-task-file" };

async function setup(data = {}, tasks = TASKS, taskFile = TF) {
  const app = makeApp("Journal");
  await app.vault.createFolder("Journal");
  await app.vault.createFolder("RolloverPlus");
  if (taskFile) await app.vault.create(taskFile, tasks);
  await app.vault.create(`Journal/${TODAY}.md`, taskFile ? "" : tasks);
  const opened = [];
  app.workspace.getLeaf = () => ({ setViewState: async () => {}, openFile: async (f) => { opened.push(f.path); } });
  const plugin = new Plugin(app, { id: "rollover-plus-next" });
  plugin._data = { winsPanel: false, ...data };
  await plugin.onload();
  const el = document.body.createDiv();
  await plugin.processors["rollover-plus"]("", el, {});
  const command = (key) => plugin.commands.find((c) => c.id === IDS[key]);
  const run = async (key) => {
    const c = command(key);
    if (c.checkCallback) assert.strictEqual(c.checkCallback(false), true);
    else await c.callback();
    await tick();
  };
  // Records each call, then runs the real method.
  const spy = (name) => {
    const calls = [], real = plugin[name];
    plugin[name] = function (...args) { calls.push(args); return real.apply(this, args); };
    return calls;
  };
  const firstShown = () => el.querySelector(".rp-list > .rp-item .rp-text")?.textContent;
  return { app, plugin, el, command, run, spy, firstShown, opened };
}

(async () => {
  await t("A11Y-02: three commands with Inbox names and no default hotkeys", async () => {
    const { plugin, command } = await setup();
    assert.strictEqual(command("complete")?.name, "Complete top Inbox task");
    assert.strictEqual(command("later")?.name, "Later top Inbox task");
    assert.strictEqual(command("open")?.name, "Open Inbox task file");
    for (const key of Object.keys(IDS)) assert.ok(!command(key).hotkeys, `${key} has no default hotkey`);
    assert.ok(!plugin.commands.some((c) => /queue/i.test(c.name)), "no command says Queue");
  });

  await t("A11Y-02: Complete runs the checkbox's code on the first row shown, with Undo", async () => {
    const { app, plugin, el, run, spy, firstShown } = await setup();
    assert.strictEqual(firstShown(), "urgent");
    const calls = spy("complete"), told = spy("notify");
    await run("complete");
    assert.strictEqual(calls.length, 1);
    assert.strictEqual(calls[0][0].path, TF);
    assert.strictEqual(calls[0][1].title, "urgent");
    assert.match(await app.vault.read(app.vault.getAbstractFileByPath(TF)), /- \[x\] urgent/);
    assert.strictEqual(told.length, 1);
    assert.strictEqual(told[0][1].length, 1, "one change to undo");
    await plugin.undo(told[0][1]);
    assert.match(await app.vault.read(app.vault.getAbstractFileByPath(TF)), /- \[ \] urgent/);
    // The checkbox goes through the same method.
    await plugin.processors["rollover-plus"]("", el, {});
    const box = el.querySelector(".rp-list > .rp-item input[type=checkbox]");
    box.checked = true;
    box.onchange();
    await tick();
    assert.strictEqual(calls.length, 2);
    assert.strictEqual(calls[1][1].title, "urgent");
  });

  await t("A11Y-02: Later runs the Later button's code on the first row shown", async () => {
    const { plugin, el, run, spy, firstShown } = await setup();
    const calls = spy("later");
    await run("later");
    assert.strictEqual(calls.length, 1);
    assert.strictEqual(calls[0][1].title, "urgent");
    await plugin.processors["rollover-plus"]("", el, {});
    assert.strictEqual(firstShown(), "low", "urgent was put off");
    el.querySelector(".rp-list > .rp-item [aria-label='Later']").onclick({ stopPropagation() {} });
    await tick();
    assert.strictEqual(calls.length, 2);
    assert.strictEqual(calls[1][1].title, "low");
  });

  await t("A11Y-02: top follows the Inbox's sort and the task it focuses on", async () => {
    const { plugin, el, run, spy, firstShown } = await setup({ queueSort: "oldest" });
    assert.strictEqual(firstShown(), "low");
    const calls = spy("complete");
    await run("complete");
    assert.strictEqual(calls[0][1].title, "low");
    plugin.focused = (await plugin.queueTasks(await plugin.queueFile(false))).find((x) => x.title === "parent").key;
    await plugin.processors["rollover-plus"]("", el, {});
    assert.strictEqual(firstShown(), "parent");
    await run("complete");
    assert.strictEqual(calls[1][1].title, "parent");
  });

  await t("A11Y-02: held tasks are not the top", async () => {
    const { run, spy, firstShown } = await setup({}, "## Tasks\n- [ ] later one [scheduled:: 2999-01-01] [priority:: highest]\n- [ ] now\n");
    assert.strictEqual(firstShown(), "now");
    const calls = spy("complete");
    await run("complete");
    assert.strictEqual(calls[0][1].title, "now");
  });

  await t("A11Y-02: an empty Inbox shows a notice and changes nothing", async () => {
    const { app, run, spy } = await setup({}, "## Tasks\n- [x] done already\n");
    const done = spy("complete"), put = spy("later");
    for (const key of ["complete", "later"]) {
      notices.length = 0;
      await run(key);
      assert.deepStrictEqual(notices, ["The Inbox is clear for today."], key);
    }
    assert.strictEqual(done.length + put.length, 0);
    assert.strictEqual(await app.vault.read(app.vault.getAbstractFileByPath(TF)), "## Tasks\n- [x] done already\n");
  });

  await t("A11Y-02: Open task file still opens an empty Inbox's file, with the notice", async () => {
    const { run, opened } = await setup({}, "## Tasks\n");
    notices.length = 0;
    await run("open");
    assert.deepStrictEqual(opened, [TF]);
    assert.deepStrictEqual(notices, ["The Inbox is clear for today."]);
  });

  await t("A11Y-02: Later is offered only while the Later button is on", async () => {
    const { command } = await setup({ queueRotation: false });
    assert.strictEqual(command("later").checkCallback(true), false);
  });

  await t("A11Y-02: Open task file opens the configured file", async () => {
    const { run, opened } = await setup({ taskFile: "Lists/Mine" }, TASKS, "Lists/Mine.md");
    await run("open");
    assert.deepStrictEqual(opened, ["Lists/Mine.md"]);
  });

  await t("A11Y-02: with no task file, Open task file opens today's note", async () => {
    const { run, opened } = await setup({ taskFile: "" }, TASKS, null);
    await run("open");
    assert.deepStrictEqual(opened, [`Journal/${TODAY}.md`]);
  });

  await t("A11Y-02: Open task file says so when there is nothing to open", async () => {
    const { app, plugin, run, opened } = await setup({ taskFile: "" }, TASKS, null);
    await app.vault.delete?.(app.vault.getAbstractFileByPath(`Journal/${TODAY}.md`));
    plugin.dailyNote = () => null;
    notices.length = 0;
    await run("open");
    assert.deepStrictEqual(opened, []);
    assert.deepStrictEqual(notices, ["No daily note for today."]);
  });

  console.log(`a11y-02: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.log("CRASH", e); process.exit(1); });
