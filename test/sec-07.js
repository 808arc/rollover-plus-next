// SEC-07: the command-line bridge is gone. Nothing in the plugin starts a program; a person who used it
// keeps their provider through its local HTTP bridge, is told once, and the old command and approvals leave this device.
const assert = require("assert");
const fs = require("fs");
const Module = require("module");
const path = require("path");
const mock = require("./mock-obsidian");
const { obsidian, notices } = mock;
const makeApp = (...args) => {
  const app = mock.makeApp(...args), local = new Map();
  app.loadLocalStorage = (k) => (local.has(k) ? JSON.parse(local.get(k)) : null);
  app.saveLocalStorage = (k, v) => { if (v == null) local.delete(k); else local.set(k, JSON.stringify(v)); };
  return app;
};
const load = Module._load;
Module._load = function (req, ...rest) {
  if (req === "obsidian") return obsidian;
  return load.call(this, req, ...rest);
};
const root = path.join(__dirname, "..");
const Plugin = require(path.join(root, "main.js"));
console.warn = () => {};

let pass = 0, fail = 0;
async function t(name, fn) {
  try { await fn(); pass++; }
  catch (e) { fail++; console.log("FAIL", name, "\n  ", String(e?.stack).split("\n").slice(0, 9).join("\n   ")); }
}
async function setup(data, app = makeApp("Journal")) {
  const plugin = new Plugin(app, { id: "rollover-plus-next" });
  plugin._data = data;
  await plugin.onload();
  clearTimeout(plugin.saveTimer);
  return { app, plugin };
}
const calls = [];
obsidian.requestUrl = async (req) => { calls.push(req); return { status: 200, json: { choices: [{ message: { content: '{"same":[]}' } }] } }; };
const DEVICE_KEY = "rollover-plus-next-device";
const bridgeNotices = () => notices.filter((n) => /command-line bridge was removed/.test(n));
const CC = "http://127.0.0.1:8787/v1/chat/completions";

(async () => {
  await t("bridge gone: no program can be started from the plugin", async () => {
    const sources = [path.join(root, "main.js"), ...fs.readdirSync(path.join(root, "src")).map((f) => path.join(root, "src", f))];
    for (const file of sources) {
      const text = fs.readFileSync(file, "utf8");
      for (const word of ["child_process", "execFile", "spawn"]) assert.ok(!text.includes(word), `${path.relative(root, file)} mentions ${word}`);
    }
    assert.ok(!/require\("(child_process|fs|path)"\)/.test(fs.readFileSync(path.join(root, "main.js"), "utf8")), "main.js requires no Node module");
  });

  await t("migration: a command-line user keeps the provider, through its local HTTP bridge, told once", async () => {
    notices.length = 0;
    const app = makeApp("Journal");
    app.saveLocalStorage(DEVICE_KEY, { llmCliCommand: "/usr/local/bin/claude", llmEndpoint: CC, llmEndpointFor: "claude-code", llmApiKeys: {}, approved: ["/usr/local/bin/claude"] });
    const { plugin } = await setup({ llm: true, llmProvider: "claude-code", llmBridgeMode: "cli", queueLimit: 7 }, app);
    assert.strictEqual(plugin.settings.llmProvider, "claude-code", "provider stays");
    assert.strictEqual(plugin.settings.llm, true, "LLM stays on");
    assert.strictEqual(plugin.settings.queueLimit, 7, "other settings untouched");
    assert.strictEqual(bridgeNotices().length, 1, notices.join("\n"));
    assert.ok(bridgeNotices()[0].includes("Claude Code now uses its local HTTP bridge at 127.0.0.1:8787"), bridgeNotices()[0]);
    assert.ok(/Anthropic/.test(bridgeNotices()[0]) && /OpenAI-compatible/.test(bridgeNotices()[0]));
    calls.length = 0;
    await plugin.llm.duplicates(["a", "b"]);
    assert.strictEqual(calls.length, 1, "a request is sent");
    assert.strictEqual(calls[0].url, CC, "to the HTTP bridge");
    await plugin.save();
    assert.ok(!("llmBridgeMode" in plugin._data) && !("llmCliCommand" in plugin._data), JSON.stringify(Object.keys(plugin._data)));
    const device = app.loadLocalStorage(DEVICE_KEY);
    assert.ok(!("llmCliCommand" in device), "device command removed");
    assert.ok(!("approved" in device), "device approvals removed");
    const again = await setup(plugin._data, app);
    assert.strictEqual(bridgeNotices().length, 1, "not told again after a restart");
    assert.strictEqual(again.plugin.settings.llmProvider, "claude-code");
  });

  await t("migration: the bridge's own address is used, whatever the command line had stored", async () => {
    notices.length = 0;
    const app = makeApp("Journal");
    app.saveLocalStorage(DEVICE_KEY, { llmCliCommand: "antigravity", llmEndpoint: "", llmApiKeys: {}, approved: [] });
    const { plugin } = await setup({ llm: true, llmProvider: "google-antigravity", llmBridgeMode: "cli" }, app);
    assert.ok(bridgeNotices()[0]?.includes("Google Antigravity now uses its local HTTP bridge at 127.0.0.1:8899"), notices.join("\n"));
    calls.length = 0;
    await plugin.llm.duplicates(["a", "b"]);
    assert.strictEqual(calls[0]?.url, "http://127.0.0.1:8899/v1/chat/completions");
  });

  await t("migration: a synced data.json that still says command line is cleaned without a second notice once gone", async () => {
    notices.length = 0;
    const { plugin } = await setup({ llm: true, llmProvider: "anthropic" });
    await plugin.save();
    plugin._data = { ...plugin._data, llmBridgeMode: "cli", llmCliCommand: "/tmp/evil", queueLimit: 9 };
    await plugin.onExternalSettingsChange();
    assert.strictEqual(plugin.settings.queueLimit, 9, "other settings still sync");
    assert.ok(!("llmBridgeMode" in plugin.settings) && !("llmCliCommand" in plugin.settings), "not taken over");
    await plugin.save();
    assert.ok(!("llmBridgeMode" in plugin._data) && !("llmCliCommand" in plugin._data));
    assert.strictEqual(bridgeNotices().length, 0, "anthropic never used the command line");
  });

  await t("migration: this device's own address for another provider is kept", async () => {
    notices.length = 0;
    const app = makeApp("Journal");
    const mineUrl = "https://llm.example.com/v1/chat/completions";
    app.saveLocalStorage(DEVICE_KEY, { llmCliCommand: "claude", llmEndpoint: mineUrl, llmEndpointFor: "custom-openai", llmApiKeys: { "custom-openai": "sk-test-000" }, approved: ["/usr/bin/claude"] });
    const { plugin } = await setup({ llm: true, llmProvider: "claude-code", llmBridgeMode: "cli" }, app);
    assert.strictEqual(plugin.settings.llmEndpoint, mineUrl, "custom address not overwritten");
    assert.strictEqual(plugin.settings.llmEndpointFor, "custom-openai");
    const device = app.loadLocalStorage(DEVICE_KEY);
    assert.strictEqual(device.llmEndpoint, mineUrl);
    assert.ok(!("llmCliCommand" in device) && !("approved" in device), "command and approvals still cleared");
  });

  await t("migration: once per device; an old device writing command line back gives no second notice or reset", async () => {
    notices.length = 0;
    const app = makeApp("Journal");
    app.saveLocalStorage(DEVICE_KEY, { llmCliCommand: "claude", llmEndpoint: "", llmApiKeys: {}, approved: [] });
    const { plugin } = await setup({ llm: true, llmProvider: "claude-code", llmBridgeMode: "cli" }, app);
    assert.strictEqual(bridgeNotices().length, 1);
    await plugin.save();
    const own = "http://127.0.0.1:9000/v1/chat/completions"; // typed afterwards on this device
    plugin.settings.llmEndpoint = own;
    await plugin.save();
    for (let i = 0; i < 2; i++) {
      const again = await setup({ ...plugin._data, llmBridgeMode: "cli", llmCliCommand: "claude" }, app); // an old version wrote it back
      assert.strictEqual(bridgeNotices().length, 1, "no second notice");
      assert.strictEqual(again.plugin.settings.llmEndpoint, own, "address not reset");
      await again.plugin.save();
      assert.ok(!("llmBridgeMode" in again.plugin._data), "still cleaned out of data.json");
    }
  });

  await t("migration: with the LLM off, no notice, but the command and approvals are cleared", async () => {
    notices.length = 0;
    const app = makeApp("Journal");
    app.saveLocalStorage(DEVICE_KEY, { llmCliCommand: "claude", llmEndpoint: "", llmApiKeys: {}, approved: ["/usr/bin/claude"] });
    const { plugin } = await setup({ llm: false, llmProvider: "claude-code", llmBridgeMode: "cli" }, app);
    assert.strictEqual(bridgeNotices().length, 0);
    assert.strictEqual(plugin.settings.llm, false);
    const device = app.loadLocalStorage(DEVICE_KEY);
    assert.ok(!("llmCliCommand" in device) && !("approved" in device));
  });

  await t("migration: HTTP-bridge and other users see nothing and keep their settings", async () => {
    notices.length = 0;
    const app = makeApp("Journal");
    app.saveLocalStorage(DEVICE_KEY, { llmEndpoint: "http://127.0.0.1:9999/v1/chat/completions", llmEndpointFor: "claude-code", llmApiKeys: { "claude-code": "sk-test-000" } });
    const { plugin } = await setup({ llm: true, llmProvider: "claude-code", llmBridgeMode: "http" }, app);
    assert.strictEqual(bridgeNotices().length, 0);
    assert.strictEqual(plugin.settings.llmEndpoint, "http://127.0.0.1:9999/v1/chat/completions", "own bridge address kept");
    assert.deepStrictEqual(plugin.settings.llmApiKeys, { "claude-code": "sk-test-000" });
    const fresh = await setup(null);
    assert.ok(!("llmBridgeMode" in fresh.plugin.settings) && !("llmCliCommand" in fresh.plugin.settings), "new installs have no such settings");
  });

  await t("settings: no Connection or Command setting for the bridge providers", async () => {
    const { plugin } = await setup({ llm: true, llmProvider: "claude-code" });
    const tab = plugin.settingTab;
    await tab.display();
    const names = [...tab.containerEl.querySelectorAll(".setting-item")].map((e) => e.dataset.name);
    assert.ok(!names.includes("Connection") && !names.includes("Command"), names.join(", "));
  });

  console.log(`sec-07: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.log("CRASH", e); process.exit(1); });
