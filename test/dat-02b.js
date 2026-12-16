// DAT-02b: typed commands for held tasks are on for new installs; a saved value is never changed.
const assert = require("assert");
const Module = require("module");
const path = require("path");
const { obsidian, makeApp } = require("./mock-obsidian");
const load = Module._load;
Module._load = function (req, ...rest) { return req === "obsidian" ? obsidian : load.call(this, req, ...rest); };
const Plugin = require(path.join(__dirname, "..", "main.js"));
const D = (n) => obsidian.moment().add(n, "day").format("YYYY-MM-DD");
const TODAY = D(0);
const tick = (ms = 40) => new Promise((r) => setTimeout(r, ms));
const TF = "RolloverPlus/Tasks.md";
const NOTE = `Journal/${TODAY}.md`;
console.warn = () => {};

let pass = 0, fail = 0;
async function t(name, fn) {
  try { await fn(); pass++; }
  catch (e) { fail++; console.log("FAIL", name, "\n  ", String(e?.stack).split("\n").slice(0, 9).join("\n   ")); }
}

async function setup(data) {
  const app = makeApp("Journal");
  await app.vault.createFolder("Journal");
  await app.vault.createFolder("RolloverPlus");
  await app.vault.create(TF, `## Tasks\n- [ ] dentist [scheduled:: ${D(5)}]\n`);
  await app.vault.create(NOTE, "");
  const plugin = new Plugin(app, { id: "rollover-plus-next" });
  plugin._data = data;
  await plugin.onload();
  plugin.notify = () => {};
  return { plugin, tasks: () => app.vault.get(TF) };
}

(async () => {
  await t("DAT-02b: fresh install (no data.json) has typed commands on", async () => {
    const { plugin, tasks } = await setup(null);
    assert.strictEqual(plugin.settings.futureCommands, true);
    await plugin.quickCapture("cancel dentist");
    await tick();
    assert.ok(tasks().includes(`- [-] dentist [scheduled:: ${D(5)}] [cancelled:: ${TODAY}]`), tasks());
  });
  await t("DAT-02b: a saved false stays false after load", async () => {
    const { plugin } = await setup({ futureCommands: false });
    assert.strictEqual(plugin.settings.futureCommands, false);
    assert.deepStrictEqual(plugin._data, { futureCommands: false }, "saved data untouched");
  });
  await t("DAT-02b: a saved true stays true after load", async () => {
    const { plugin } = await setup({ futureCommands: true });
    assert.strictEqual(plugin.settings.futureCommands, true);
    assert.deepStrictEqual(plugin._data, { futureCommands: true }, "saved data untouched");
  });
  await t("DAT-02b: legacy settings/features with false stay false", async () => {
    let { plugin } = await setup({ settings: { futureCommands: false } });
    assert.strictEqual(plugin.settings.futureCommands, false);
    ({ plugin } = await setup({ features: { futureCommands: false } }));
    assert.strictEqual(plugin.settings.futureCommands, false);
  });

  console.log(`dat-02b: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.log("CRASH", e); process.exit(1); });
