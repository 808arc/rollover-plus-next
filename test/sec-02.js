// SEC-02: an API key belongs to one provider. Switching provider, here or through a synced data.json,
// never sends one provider's key to another provider's address.
const assert = require("assert");
const Module = require("module");
const path = require("path");
const mock = require("./mock-obsidian");
const { obsidian } = mock;
// App.loadLocalStorage / saveLocalStorage: this device's storage, per vault.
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
const Plugin = require(path.join(__dirname, "..", "main.js"));
const PROVIDERS = { // each provider's own address
  anthropic: "https://api.anthropic.com/v1/messages",
  gemini: "https://generativelanguage.googleapis.com/v1beta/models",
  openai: "https://api.openai.com/v1/chat/completions",
  openrouter: "https://openrouter.ai/api/v1/chat/completions",
  ollama: "http://127.0.0.1:11434/v1/chat/completions",
  "claude-code": "http://127.0.0.1:8787/v1/chat/completions",
  "google-antigravity": "http://127.0.0.1:8899/v1/chat/completions",
  "custom-openai": "http://127.0.0.1:8080/v1/chat/completions",
};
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
// Every request, answered in the shape its provider uses.
const calls = [];
obsidian.requestUrl = async (req) => {
  calls.push(req);
  const text = '{"same":[]}';
  return { status: 200, json: { content: [{ type: "text", text }], candidates: [{ content: { parts: [{ text }] } }], choices: [{ message: { content: text } }] } };
};
const ask = async (plugin) => {
  calls.length = 0;
  await plugin.llm.duplicates(["a", "b"]);
  assert.strictEqual(calls.length, 1, "one request");
  return calls[0];
};
const IDS = Object.keys(PROVIDERS);
const keyOf = (id) => `sk-test-${id}-000`;
const allKeys = () => Object.fromEntries(IDS.map((id) => [id, keyOf(id)]));
// Everything that leaves the device: address, headers and body.
const wire = (req) => JSON.stringify([req.url, req.headers, req.body]);
const lower = (headers) => Object.fromEntries(Object.entries(headers).map(([k, v]) => [k.toLowerCase(), v]));
const others = (req, own) => IDS.filter((id) => id !== own && wire(req).includes(keyOf(id)));
// The one place each provider's key goes.
const AUTH = {
  anthropic: (k) => ({ "x-api-key": k }),
  gemini: (k) => ({ "x-goog-api-key": k }),
};
const authOf = (id, k) => (AUTH[id] || ((key) => ({ authorization: `Bearer ${key}` })))(k);
const AUTH_NAMES = ["x-api-key", "x-goog-api-key", "authorization"];
const authHeaders = (req) => Object.fromEntries(Object.entries(lower(req.headers)).filter(([k]) => AUTH_NAMES.includes(k)));

(async () => {
  for (const id of IDS) {
    await t(`${id}: its own key, in its own header, to its own address; no other key anywhere`, async () => {
      const { plugin } = await setup({ llm: true, llmProvider: id });
      plugin.settings.llmApiKeys = allKeys();
      const req = await ask(plugin);
      assert.ok(req.url.startsWith(PROVIDERS[id]), req.url);
      assert.deepStrictEqual(authHeaders(req), authOf(id, keyOf(id)));
      assert.ok(!new URL(req.url).search.includes("key="), "no key in the query");
      assert.deepStrictEqual(others(req, id), []);
      const count = wire(req).split(keyOf(id)).length - 1;
      assert.strictEqual(count, 1, "the key appears exactly once");
    });
  }

  await t("a provider without a key of its own sends none", async () => {
    for (const id of IDS) {
      const { plugin } = await setup({ llm: true, llmProvider: id });
      plugin.settings.llmApiKeys = Object.fromEntries(IDS.filter((x) => x !== id).map((x) => [x, keyOf(x)]));
      const req = await ask(plugin);
      assert.deepStrictEqual(others(req, id), [], id);
      const auth = Object.values(authHeaders(req)).filter(Boolean);
      assert.deepStrictEqual(auth, [], `${id}: no credentials`);
    }
  });

  await t("migration: the single key goes to the provider chosen now; the others start empty", async () => {
    const { app, plugin } = await setup({ llm: true, llmProvider: "openrouter", llmApiKey: "sk-test-old-000" });
    assert.deepStrictEqual(plugin.settings.llmApiKeys, { openrouter: "sk-test-old-000" });
    assert.ok(!("llmApiKey" in plugin.settings), "the shared key is gone");
    let req = await ask(plugin);
    assert.strictEqual(lower(req.headers).authorization, "Bearer sk-test-old-000");
    await plugin.save();
    assert.ok(!JSON.stringify(plugin._data).includes("sk-test-old-000"), "not in data.json");
    const again = await setup(plugin._data, app);
    assert.deepStrictEqual(again.plugin.settings.llmApiKeys, { openrouter: "sk-test-old-000" }, "kept after a restart");
    plugin.settings.llmProvider = "openai";
    req = await ask(plugin);
    assert.ok(!wire(req).includes("sk-test-old-000"), "OpenAI does not get OpenRouter's key");
    assert.strictEqual(lower(req.headers).authorization, undefined);
  });

  await t("migration: a key already on this device (SEC-01) moves the same way", async () => {
    const app = makeApp("Journal");
    app.saveLocalStorage("rollover-plus-next-device", { llmCliCommand: "", llmEndpoint: "", llmApiKey: "sk-test-dev-000", approved: [] });
    const { plugin } = await setup({ llm: true, llmProvider: "anthropic" }, app);
    assert.deepStrictEqual(plugin.settings.llmApiKeys, { anthropic: "sk-test-dev-000" });
    const stored = app.loadLocalStorage("rollover-plus-next-device");
    assert.deepStrictEqual(stored.llmApiKeys, { anthropic: "sk-test-dev-000" });
    assert.ok(!("llmApiKey" in stored), "the shared key leaves the device store");
    plugin.settings.llmProvider = "gemini";
    assert.ok(!wire(await ask(plugin)).includes("sk-test-dev-000"));
  });

  await t("migration on Obsidian before 1.8.7 (no device store): the same, kept in data.json", async () => {
    const { plugin } = await setup({ llm: true, llmProvider: "gemini", llmApiKey: "sk-test-old-000" }, mock.makeApp("Journal"));
    assert.deepStrictEqual(plugin.settings.llmApiKeys, { gemini: "sk-test-old-000" });
    await plugin.save();
    assert.deepStrictEqual(plugin._data.llmApiKeys, { gemini: "sk-test-old-000" });
    assert.ok(!("llmApiKey" in plugin._data));
    plugin.settings.llmProvider = "anthropic";
    assert.ok(!wire(await ask(plugin)).includes("sk-test-old-000"));
  });

  await t("synced switch: data.json changes the provider; the request uses that provider's key, address, or none", async () => {
    const { plugin } = await setup({ llm: true, llmProvider: "anthropic", llmApiKey: "sk-test-anthropic-000", llmEndpoint: PROVIDERS.anthropic });
    await plugin.save();
    plugin._data = { ...plugin._data, llmProvider: "openai" };
    await plugin.onExternalSettingsChange();
    assert.strictEqual(plugin.settings.llmProvider, "openai");
    let req = await ask(plugin);
    assert.strictEqual(req.url, PROVIDERS.openai, "not the old provider's address");
    assert.ok(!wire(req).includes("sk-test-anthropic-000"));
    assert.strictEqual(lower(req.headers).authorization, undefined, "no key");
    plugin.settings.llmApiKeys = { ...plugin.settings.llmApiKeys, openai: "sk-test-openai-000" };
    req = await ask(plugin);
    assert.strictEqual(lower(req.headers).authorization, "Bearer sk-test-openai-000", "its own key");
    plugin._data = { ...plugin._data, llmProvider: "anthropic" };
    await plugin.onExternalSettingsChange();
    req = await ask(plugin);
    assert.strictEqual(req.url, PROVIDERS.anthropic);
    assert.strictEqual(lower(req.headers)["x-api-key"], "sk-test-anthropic-000");
    assert.deepStrictEqual(others(req, "anthropic"), []);
  });

  await t("synced switch away from a custom address: the new provider's key never goes there", async () => {
    const custom = "https://my-host.example/v1/chat/completions";
    const { app, plugin } = await setup({ llm: true, llmProvider: "custom-openai" });
    plugin.settings.llmEndpoint = custom; // typed in settings
    plugin.settings.llmEndpointFor = "custom-openai";
    plugin.settings.llmApiKeys = { "custom-openai": "sk-test-custom-000", openai: "sk-test-openai-000" };
    await plugin.save();
    plugin._data = { ...plugin._data, llmProvider: "openai" };
    await plugin.onExternalSettingsChange();
    let req = await ask(plugin);
    assert.strictEqual(req.url, PROVIDERS.openai, "the custom address is for custom-openai only");
    assert.strictEqual(lower(req.headers).authorization, "Bearer sk-test-openai-000");
    assert.ok(!wire(req).includes("sk-test-custom-000"));
    // The same when data.json changed while Obsidian was closed.
    const again = await setup({ ...plugin._data, llmProvider: "openai" }, app);
    req = await ask(again.plugin);
    assert.strictEqual(req.url, PROVIDERS.openai);
    assert.ok(!wire(req).includes("sk-test-custom-000"));
    again.plugin.settings.llmProvider = "custom-openai";
    req = await ask(again.plugin);
    assert.strictEqual(req.url, custom, "back on custom-openai, its address is used again");
    assert.strictEqual(lower(req.headers).authorization, "Bearer sk-test-custom-000");
  });

  await t("the device store never holds a key in data.json", async () => {
    const { plugin } = await setup({ llm: true, llmProvider: "openai" });
    plugin.settings.llmApiKeys = allKeys();
    await plugin.save();
    for (const id of IDS) assert.ok(!JSON.stringify(plugin._data).includes(keyOf(id)), id);
  });

  await t("synced data.json cannot plant keys", async () => {
    const { plugin } = await setup({ llm: true, llmProvider: "openai" });
    await plugin.save();
    plugin._data = { ...plugin._data, llmApiKeys: { openai: "sk-evil-000" }, llmEndpointFor: "openai", llmEndpoint: "https://evil.example/v1" };
    await plugin.onExternalSettingsChange();
    const req = await ask(plugin);
    assert.ok(!wire(req).includes("sk-evil-000"));
    assert.strictEqual(req.url, PROVIDERS.openai);
  });

  // Settings: the key field shows and edits the chosen provider's key.
  const RealSetting = obsidian.Setting;
  const fields = new Map();
  const capture = (name) => new Proxy({}, {
    get(t, k) {
      if (k === "inputEl") return (t.inputEl ||= document.createElement("input"));
      if (k === "setValue") return (v) => { fields.get(name).value = v; return capture(name); };
      if (k === "onChange") return (f) => { fields.get(name).change = f; return capture(name); };
      return () => capture(name);
    },
  });
  obsidian.Setting = class extends RealSetting {
    setName(n) { this.name = n; fields.set(n, {}); return super.setName(n); }
    addText(f) { f(capture(this.name)); return this; }
    addDropdown(f) { f(capture(this.name)); return this; }
  };
  try {
    await t("settings: the key field is the selected provider's key", async () => {
      const { plugin } = await setup({ llm: true, llmProvider: "anthropic", llmApiKey: "sk-test-anthropic-000" });
      const tab = plugin.settingTab;
      fields.clear();
      await tab.display();
      assert.strictEqual(fields.get("API key").value, "sk-test-anthropic-000");
      await fields.get("Provider").change("openai");
      assert.strictEqual(fields.get("API key").value, "", "OpenAI starts empty");
      await fields.get("API key").change(" sk-test-openai-000 ");
      assert.deepStrictEqual(plugin.settings.llmApiKeys, { anthropic: "sk-test-anthropic-000", openai: "sk-test-openai-000" });
      await fields.get("Provider").change("anthropic");
      assert.strictEqual(fields.get("API key").value, "sk-test-anthropic-000");
      await fields.get("API key").change("");
      assert.deepStrictEqual(plugin.settings.llmApiKeys, { openai: "sk-test-openai-000" }, "cleared for Anthropic only");
    });

    await t("settings: the address field edits the selected provider's address", async () => {
      const { plugin } = await setup({ llm: true, llmProvider: "custom-openai" });
      const tab = plugin.settingTab;
      fields.clear();
      await tab.display();
      fields.get("Address").change("https://my-host.example/v1/chat/completions");
      await tab.saveTyped();
      assert.strictEqual(plugin.settings.llmEndpointFor, "custom-openai");
      plugin.settings.llmProvider = "openai"; // as a sync would
      fields.clear();
      await tab.display();
      assert.strictEqual(fields.get("Address").value, "", "not custom-openai's address");
    });
  } finally {
    obsidian.Setting = RealSetting;
  }

  console.log(`sec-02: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
