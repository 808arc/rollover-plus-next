// DAT-04: the plugin reads a few private Obsidian objects that an Obsidian update may remove or change:
//   app.plugins.getPlugin("periodic-notes"), app.internalPlugins.getPluginById("daily-notes")   (src/notes.js dailyConfig)
//   app.plugins.plugins["obsidian-tasks-plugin"].apiV1                                            (src/tasks-plugin.js)
//   app.workspace.activeEditor.editor.cm                                                          (src/plugin.js, leaveBlock)
// Each one is taken away here (missing, undefined, an empty object, a getter or method that throws) before the plugin
// loads. The plugin must load, raise no uncaught error, fall back (settings folder + ISO names; built-in completion;
// no cursor move), and rollover, capture and completion must still work.
const { run, assert, obsidian, makeApp, notices, Plugin, D, TODAY, tick, tickBox, fakeEditor } = require("./features/_helpers");

const uncaught = [];
process.on("uncaughtException", (e) => uncaught.push(e));
process.on("unhandledRejection", (e) => uncaught.push(e));
const errors = [];
console.error = (...a) => errors.push(a.map(String).join(" "));

const TF = "RolloverPlus/Tasks.md";
const NOTE = `Journal/${TODAY}.md`;
const YDAY = `Journal/${D(-1)}.md`;
const boom = (what) => () => { throw new Error(`private API gone: ${what}`); };
const throwing = (obj, key) => Object.defineProperty(obj, key, { get: boom(key), configurable: true });

// Same as features/_helpers setup(), with `tamper(app)` run before the plugin loads, and the daily folder set
// in the plugin's own settings (what a user without the Daily notes core plugin has to do).
async function setup(tamper) {
  const app = makeApp("Journal");
  tamper(app);
  await app.vault.createFolder("Journal");
  await app.vault.createFolder("RolloverPlus");
  await app.vault.create(TF, "## Tasks\n");
  await app.vault.create(NOTE, "");
  const plugin = new Plugin(app, { id: "rollover-plus-next" });
  plugin._data = { dailyNoteFolder: "Journal" };
  await plugin.onload();
  const el = document.body.createDiv();
  await plugin.processors["rollover-plus"]("", el, {});
  await tick(); // onLayoutReady and the first auto rollover
  return { app, plugin, el, get: (p) => app.vault.get(p), tasks: () => app.vault.get(TF) };
}

// Typing a checkbox in today's note moves it to the task file.
async function capture(x, text) {
  const lines = ["x", `- [ ] ${text}`];
  const file = x.app.vault.getAbstractFileByPath(NOTE);
  x.app.vault.set(NOTE, lines.join("\n"));
  const editor = fakeEditor(lines);
  x.app.workspace.emit("editor-change", editor, { file });
  lines.push(""); editor.cursor = { line: lines.length - 1, ch: 0 };
  x.app.workspace.emit("editor-change", editor, { file });
  await tick();
  assert.ok(x.tasks().includes(`- [ ] ${text}`), `captured:\n${x.tasks()}`);
}

// The flows every variant must keep: daily config fallback, rollover, capture, completion from the Queue.
async function coreFlows(x) {
  const cfg = x.plugin.dailyConfig();
  assert.strictEqual(cfg.folder, "Journal", "the folder from the plugin's settings");
  assert.strictEqual(cfg.format, "YYYY-MM-DD", "ISO names");
  assert.strictEqual(x.plugin.notePath(obsidian.moment()), NOTE);

  await x.app.vault.create(YDAY, "## Tasks\n- [ ] carried over\n- [x] finished\n");
  x.plugin.settings.taskFile = "";
  x.app.vault.set(NOTE, "## Tasks\n");
  await x.plugin.rolloverToToday();
  assert.ok(x.get(NOTE).includes("- [ ] carried over"), `rolled into today:\n${x.get(NOTE)}`);
  assert.ok(!x.get(YDAY).includes("carried over"), `removed from yesterday:\n${x.get(YDAY)}`);
  x.plugin.settings.taskFile = TF;

  await capture(x, "buy tea");

  await x.plugin.renderers.values().next().value.fn();
  const box = [...x.el.querySelectorAll(".rp-row")].find((r) => r.textContent.includes("buy tea"))?.querySelector("input");
  assert.ok(box, "the captured task is in the Queue");
  await tickBox(box);
  assert.ok(/- \[x\] buy tea .*\[completion:: \d{4}-\d{2}-\d{2}\]/.test(x.tasks()), `finished the built-in way:\n${x.tasks()}`);
}

function clean(label) {
  assert.deepStrictEqual(uncaught.map(String), [], `${label}: uncaught errors`);
  assert.deepStrictEqual(errors, [], `${label}: console.error`);
  assert.deepStrictEqual(notices.filter((n) => /failed/i.test(n)), [], `${label}: failure notices`);
}

async function variant(t, label, tamper, extra) {
  await t(`DAT-04 ${label}`, async () => {
    uncaught.length = errors.length = notices.length = 0;
    const x = await setup(tamper);
    await coreFlows(x);
    if (extra) await extra(x);
    await tick();
    clean(label);
  });
}

// The editor events that call leaveBlock(activeEditor.editor.cm) after a 0 ms timeout.
async function openNote(x) {
  for (const ev of ["file-open", "layout-change"]) x.app.workspace.emit(ev, null);
  await tick();
}

run("dat-04", async (t) => {
  // Baseline: the mock as Obsidian has it today.
  await variant(t, "baseline (all private APIs present)", () => {});

  // ---- daily note settings: app.plugins / app.internalPlugins
  await variant(t, "app.plugins missing", (app) => { delete app.plugins; });
  await variant(t, "app.plugins undefined", (app) => { app.plugins = undefined; });
  await variant(t, "app.plugins empty object", (app) => { app.plugins = {}; });
  await variant(t, "app.plugins getter throws", (app) => throwing(app, "plugins"));
  await variant(t, "app.plugins.getPlugin throws", (app) => { app.plugins.getPlugin = boom("getPlugin"); });
  await variant(t, "periodic-notes returns no settings", (app) => { app.plugins.getPlugin = () => ({}); });
  await variant(t, "app.internalPlugins missing", (app) => { delete app.internalPlugins; });
  await variant(t, "app.internalPlugins undefined", (app) => { app.internalPlugins = undefined; });
  await variant(t, "app.internalPlugins empty object", (app) => { app.internalPlugins = {}; });
  await variant(t, "app.internalPlugins getter throws", (app) => throwing(app, "internalPlugins"));
  await variant(t, "app.internalPlugins.getPluginById throws", (app) => { app.internalPlugins.getPluginById = boom("getPluginById"); });
  await variant(t, "daily-notes plugin has no instance", (app) => { app.internalPlugins.getPluginById = () => ({ enabled: true }); });
  await variant(t, "both plugin registries missing", (app) => { delete app.plugins; delete app.internalPlugins; });
  await variant(t, "both plugin registries throw", (app) => { throwing(app, "plugins"); throwing(app, "internalPlugins"); });

  // ---- Tasks plugin API: completion falls back to the built-in way
  await variant(t, "app.plugins.plugins missing", (app) => { delete app.plugins.plugins; });
  await variant(t, "app.plugins.plugins getter throws", (app) => throwing(app.plugins, "plugins"));
  await variant(t, "Tasks plugin without apiV1", (app) => { app.plugins.plugins = { "obsidian-tasks-plugin": {} }; });
  await variant(t, "Tasks plugin apiV1 getter throws", (app) => {
    const tasks = {};
    throwing(tasks, "apiV1");
    app.plugins.plugins = { "obsidian-tasks-plugin": tasks };
  });
  await variant(t, "Tasks plugin apiV1 without executeToggleTaskDoneCommand", (app) => { app.plugins.plugins = { "obsidian-tasks-plugin": { apiV1: {} } }; });

  // ---- the editor's CodeMirror view: no cursor move, no crash
  const noCm = (label, tamper) => variant(t, label, tamper, openNote);
  await noCm("workspace.activeEditor missing", () => {});
  await noCm("workspace.activeEditor without editor", (app) => { app.workspace.activeEditor = {}; });
  await noCm("workspace.activeEditor getter throws", (app) => throwing(app.workspace, "activeEditor"));
  await noCm("editor.cm missing", (app) => { app.workspace.activeEditor = { editor: {} }; });
  await noCm("editor.cm getter throws", (app) => { const editor = {}; throwing(editor, "cm"); app.workspace.activeEditor = { editor }; });
  await noCm("editor.cm without state", (app) => { app.workspace.activeEditor = { editor: { cm: {} } }; });
});
