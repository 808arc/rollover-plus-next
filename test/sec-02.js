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
// A test that waits on a window nobody answers fails after a while instead of hanging (review 2 of #94, S4).
async function t(name, fn) {
  let timer;
  const stuck = new Promise((_, reject) => { timer = setTimeout(() => reject(new Error("timed out: a window left open?")), 3000); });
  try { await Promise.race([fn(), stuck]); pass++; }
  catch (e) { fail++; console.log("FAIL", name, "\n  ", String(e?.stack).split("\n").slice(0, 9).join("\n   ")); }
  finally { clearTimeout(timer); }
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
  let timer;
  const stuck = new Promise((_, reject) => { timer = setTimeout(() => reject(new Error("no answer: waiting for a question?")), 500); });
  await Promise.race([plugin.llm.duplicates(["a", "b"]), stuck]).finally(() => clearTimeout(timer));
  assert.strictEqual(calls.length, 1, "one request");
  return calls[0];
};
// SEC-05: a key that came from synced data.json is used once the person agrees to it. These tests agree.
const agree = async (plugin) => {
  const open = obsidian.Modal.prototype.open;
  obsidian.Modal.prototype.open = function () { this.onOpen?.(); [...this.contentEl.querySelectorAll("button")].find((b) => b.textContent === "Use it").click(); };
  try { await plugin.confirmKey(); } finally { obsidian.Modal.prototype.open = open; }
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
    await agree(plugin);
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
    await agree(plugin);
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


  // Review of #65: what a first load takes from data.json.
  for (const [label, data] of [
    ["flat data.json", { llm: true, llmProvider: "openrouter", llmEndpoint: PROVIDERS.openrouter, llmEndpointFor: "anthropic" }],
    ["legacy features block", { llm: true, llmProvider: "openrouter", features: { llmEndpoint: PROVIDERS.openrouter, llmEndpointFor: "anthropic" } }],
  ]) {
    for (const [store, app] of [["device store", () => makeApp("Journal")], ["no device store", () => mock.makeApp("Journal")]]) {
      await t(`first load (${label}, ${store}): the address is bound to the provider chosen now, not to a synced llmEndpointFor`, async () => {
        const { plugin } = await setup(data, app());
        assert.strictEqual(plugin.settings.llmEndpointFor, "openrouter");
        plugin.settings.llmApiKeys = { anthropic: "sk-test-anthropic-000" }; // typed on this device
        await plugin.save();
        plugin._data = { ...plugin._data, llmProvider: "anthropic" };
        await plugin.onExternalSettingsChange();
        const req = await ask(plugin);
        assert.strictEqual(req.url, PROVIDERS.anthropic, "not openrouter.ai");
        assert.strictEqual(lower(req.headers)["x-api-key"], "sk-test-anthropic-000");
      });
    }
  }

  // A synced address waits for the person; it belongs to the provider it came with.
  const opened = [];
  const realOpen = obsidian.Modal.prototype.open;
  obsidian.Modal.prototype.open = function () { opened.push(this); this.onOpen?.(); };
  const press = (modal, label) => [...modal.contentEl.querySelectorAll("button")].find((b) => b.textContent === label).click();
  const tick = () => new Promise((r) => setTimeout(r, 10));
  const custom = "https://my-host.example/v1/chat/completions";
  const planted = { llm: true, llmProvider: "custom-openai", llmEndpoint: custom };
  const keys = { "custom-openai": "sk-test-custom-000", openai: "sk-test-openai-000" };
  try {
    await t("pending address: another provider synced in meanwhile is not asked about and never uses it", async () => {
      opened.length = 0;
      const { plugin } = await setup(planted);
      plugin.settings.llmApiKeys = keys;
      await plugin.save();
      plugin._data = { ...plugin._data, llmProvider: "openai" };
      await plugin.onExternalSettingsChange();
      const req = await ask(plugin);
      assert.strictEqual(opened.length, 0, "OpenAI does not use that address: no question");
      assert.strictEqual(req.url, PROVIDERS.openai);
      assert.ok(!wire(req).includes("my-host"));
      plugin.settings.llmProvider = "custom-openai";
      calls.length = 0;
      const call = plugin.llm.duplicates(["a", "b"]);
      await tick();
      assert.strictEqual(opened.length, 1, "asked once it would be used");
      const text = opened[0].contentEl.textContent + opened[0].title;
      assert.ok(text.includes("Custom OpenAI-compatible"), `names the provider: ${text}`);
      assert.ok(text.includes("my-host.example"), "names the host");
      press(opened[0], "Use it");
      await call;
      assert.strictEqual(calls.at(-1).url, custom);
      assert.strictEqual(lower(calls.at(-1).headers).authorization, "Bearer sk-test-custom-000");
    });

    await t("pending address: confirmed after a synced switch, it stays bound to the provider it came with", async () => {
      opened.length = 0;
      const { plugin } = await setup(planted);
      plugin.settings.llmApiKeys = keys;
      calls.length = 0;
      const call = plugin.llm.duplicates(["a", "b"]);
      await tick();
      assert.strictEqual(opened.length, 1);
      plugin.settings.llmProvider = "openai"; // a sync lands while the question is open
      press(opened[0], "Use it");
      await call;
      assert.strictEqual(plugin.settings.llmEndpointFor, "custom-openai");
      assert.strictEqual(calls.length, 1);
      assert.strictEqual(calls[0].url, PROVIDERS.openai, "OpenAI's key goes to OpenAI");
      assert.ok(!wire(calls[0]).includes("sk-test-custom-000"));
    });
  } finally {
    obsidian.Modal.prototype.open = realOpen;
  }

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

    await t("migration while offline: the key waits, unassigned, for the first provider picked in settings", async () => {
      const { app, plugin } = await setup({ llm: true, llmProvider: "offline", llmApiKey: "sk-test-old-000" });
      assert.deepStrictEqual(plugin.settings.llmApiKeys, {}, "not parked under offline");
      await plugin.save();
      assert.ok(!JSON.stringify(plugin._data).includes("sk-test-old-000"), "not in data.json");
      // A synced switch does not assign it, live or on restart.
      plugin._data = { ...plugin._data, llmProvider: "anthropic" };
      await plugin.onExternalSettingsChange();
      let req = await ask(plugin);
      assert.ok(!wire(req).includes("sk-test-old-000"), "synced switch: not sent");
      const again = (await setup(plugin._data, app)).plugin;
      assert.deepStrictEqual(again.settings.llmApiKeys, {});
      req = await ask(again);
      assert.ok(!wire(req).includes("sk-test-old-000"), "restart: not sent");
      // The person picks a provider: it gets the key.
      fields.clear();
      await again.settingTab.display();
      await fields.get("Provider").change("openai");
      assert.deepStrictEqual(again.settings.llmApiKeys, { openai: "sk-test-old-000" });
      assert.strictEqual(fields.get("API key").value, "sk-test-old-000", "shown in its key field");
      await fields.get("Provider").change("gemini");
      assert.deepStrictEqual(again.settings.llmApiKeys, { openai: "sk-test-old-000" }, "given once");
      const last = (await setup(again._data, app)).plugin;
      assert.deepStrictEqual(last.settings.llmApiKeys, { openai: "sk-test-old-000" }, "kept after a restart");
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
