// SEC-05: API keys go into Obsidian's secret storage when it has one (1.11.4+), and are moved there from the device store
// only after they read back. Without it they stay in the device store, and the person is told once that they are unencrypted.
// No key stays in data.json in any place it can be (flat, the 1.0 `settings` block, the 4.0 `features` block), and a key
// that came from synced data.json is used only after the person confirms it (#64).
const assert = require("assert");
const Module = require("module");
const path = require("path");
const mock = require("./mock-obsidian");
const { obsidian, makeSecretStorage, notices } = mock;
const DEVICE_KEY = "rollover-plus-next-device";
// App.loadLocalStorage / saveLocalStorage: this device's storage, per vault. `secrets`: add Obsidian's secret storage.
const makeApp = ({ secrets = false } = {}) => {
  const app = mock.makeApp("Journal"), local = new Map();
  app.local = local;
  app.loadLocalStorage = (k) => (local.has(k) ? JSON.parse(local.get(k)) : null);
  app.saveLocalStorage = (k, v) => { if (v == null) local.delete(k); else local.set(k, JSON.stringify(v)); };
  if (secrets) app.secretStorage = makeSecretStorage();
  return app;
};
const load = Module._load;
Module._load = function (req, ...rest) {
  if (req === "obsidian") return obsidian;
  return load.call(this, req, ...rest);
};
const Plugin = require(path.join(__dirname, "..", "main.js"));
console.warn = () => {};

let pass = 0, fail = 0;
async function t(name, fn) {
  try { await fn(); pass++; }
  catch (e) { fail++; console.log("FAIL", name, "\n  ", String(e?.stack).split("\n").slice(0, 9).join("\n   ")); }
}
async function setup(data, app = makeApp()) {
  const plugin = new Plugin(app, { id: "rollover-plus-next" });
  plugin._data = data;
  await plugin.onload();
  clearTimeout(plugin.saveTimer);
  return { app, plugin };
}
const KEY = "sk-test-000";
const OTHER = "sk-test-111";
// Secret ids: rollover-plus-next-<this vault's tag>-key-<provider>, and …-parked-key.
const idOf = (provider) => `key-${provider}`;
const PARKED = "parked-key";
const secret = (app, name) => {
  const ids = app.secretStorage.listSecrets().filter((id) => /^rollover-plus-next-[a-z0-9]+-/.test(id) && id.endsWith(`-${name}`));
  assert.ok(ids.length <= 1, `one secret for ${name}: ${ids}`);
  return ids.length ? app.secretStorage.getSecret(ids[0]) : null;
};
// Everything this device keeps outside the secret storage, and everything synced.
const localText = (app) => [...app.local.values()].join("\n");
const synced = (plugin) => JSON.stringify(plugin._data);
const tick = () => new Promise((r) => setTimeout(r, 10));

const calls = [];
obsidian.requestUrl = async (req) => {
  calls.push(req);
  const text = '{"same":[]}';
  return { status: 200, json: { content: [{ type: "text", text }], choices: [{ message: { content: text } }] } };
};
const lower = (headers) => Object.fromEntries(Object.entries(headers).map(([k, v]) => [k.toLowerCase(), v]));

// A question about a key opens a modal: these tests answer it.
const opened = [];
obsidian.Modal.prototype.open = function () { opened.push(this); this.onOpen?.(); };
const press = (modal, label) => [...modal.contentEl.querySelectorAll("button")].find((b) => b.textContent === label).click();
const textOf = (modal) => `${modal.title} ${modal.contentEl.textContent}`;

(async () => {
  await t("mock: the fake secret storage has the shape of obsidian.d.ts", async () => {
    const s = makeSecretStorage();
    assert.throws(() => s.setSecret("Bad_Id", KEY), /Invalid/);
    s.setSecret("rollover-plus-next-abc-key-custom-openai", KEY);
    assert.strictEqual(s.getSecret("rollover-plus-next-abc-key-custom-openai"), KEY);
    assert.strictEqual(s.getSecret("missing"), null);
    assert.deepStrictEqual(s.listSecrets(), ["rollover-plus-next-abc-key-custom-openai"]);
  });

  // With secret storage.
  await t("secret storage: a key typed here goes there, not into local storage or data.json", async () => {
    const { app, plugin } = await setup({ llm: true, llmProvider: "openai" }, makeApp({ secrets: true }));
    plugin.settings.llmApiKeys = { openai: KEY, "custom-openai": OTHER };
    await plugin.save();
    assert.strictEqual(secret(app, idOf("openai")), KEY);
    assert.strictEqual(secret(app, idOf("custom-openai")), OTHER);
    assert.ok(!localText(app).includes(KEY) && !localText(app).includes(OTHER), "not in local storage");
    assert.ok(!synced(plugin).includes(KEY) && !synced(plugin).includes(OTHER), "not in data.json");
    const again = await setup(plugin._data, app);
    assert.deepStrictEqual(again.plugin.settings.llmApiKeys, { openai: KEY, "custom-openai": OTHER }, "back after a restart");
    calls.length = 0;
    await again.plugin.llm.duplicates(["a", "b"]);
    assert.strictEqual(lower(calls[0].headers).authorization, `Bearer ${KEY}`, "used");
  });

  await t("secret storage: keys already on this device move there once, after they read back", async () => {
    const app = makeApp({ secrets: true });
    app.saveLocalStorage(DEVICE_KEY, { llmEndpoint: "", llmEndpointFor: "anthropic", llmApiKeys: { anthropic: KEY }, llmParkedKey: OTHER });
    const { plugin } = await setup({ llm: true, llmProvider: "anthropic" }, app);
    assert.deepStrictEqual(plugin.settings.llmApiKeys, { anthropic: KEY }, "unchanged for the person");
    assert.strictEqual(plugin.settings.llmParkedKey, OTHER);
    assert.strictEqual(secret(app, idOf("anthropic")), KEY);
    assert.strictEqual(secret(app, PARKED), OTHER);
    assert.ok(!localText(app).includes(KEY) && !localText(app).includes(OTHER), "the plain copy is gone");
    assert.strictEqual(opened.length, 0, "no question: the key was already on this device");
    const again = await setup({ llm: true, llmProvider: "anthropic" }, app);
    assert.deepStrictEqual(again.plugin.settings.llmApiKeys, { anthropic: KEY });
    assert.strictEqual(again.plugin.settings.llmParkedKey, OTHER);
  });

  for (const [label, broken] of [
    ["a secret storage that keeps nothing", (s) => { s.setSecret = () => {}; }],
    ["a secret storage that throws", (s) => { s.setSecret = () => { throw new Error("locked"); }; }],
    ["a secret storage that gives back another value", (s) => { s.getSecret = () => "sk-test-999"; }],
  ]) {
    await t(`secret storage: ${label} leaves the key in the device store`, async () => {
      const app = makeApp({ secrets: true });
      broken(app.secretStorage);
      app.saveLocalStorage(DEVICE_KEY, { llmEndpoint: "", llmEndpointFor: "openai", llmApiKeys: { openai: KEY } });
      const { plugin } = await setup({ llm: true, llmProvider: "openai" }, app);
      await plugin.save();
      assert.deepStrictEqual(app.loadLocalStorage(DEVICE_KEY).llmApiKeys, { openai: KEY }, "not removed");
      assert.ok(!synced(plugin).includes(KEY));
      const again = await setup(plugin._data, app);
      assert.deepStrictEqual(again.plugin.settings.llmApiKeys, { openai: KEY }, "still there after a restart");
    });
  }

  await t("secret storage: a failed device save keeps the old plain copy", async () => {
    const app = makeApp({ secrets: true });
    app.saveLocalStorage(DEVICE_KEY, { llmEndpoint: "", llmEndpointFor: "openai", llmApiKeys: { openai: KEY } });
    app.saveLocalStorage = () => { throw new Error("QuotaExceededError"); };
    const { plugin } = await setup({ llm: true, llmProvider: "openai" }, app);
    assert.deepStrictEqual(app.loadLocalStorage(DEVICE_KEY).llmApiKeys, { openai: KEY });
    assert.deepStrictEqual(plugin.settings.llmApiKeys, { openai: KEY });
  });

  await t("secret storage: two vaults on one device keep their own keys", async () => {
    const shared = makeSecretStorage();
    const a = makeApp(), b = makeApp();
    a.secretStorage = b.secretStorage = shared;
    const x = await setup({ llm: true, llmProvider: "openai" }, a);
    x.plugin.settings.llmApiKeys = { openai: KEY };
    await x.plugin.save();
    const y = await setup({ llm: true, llmProvider: "openai" }, b);
    y.plugin.settings.llmApiKeys = { openai: OTHER };
    await y.plugin.save();
    assert.deepStrictEqual((await setup(x.plugin._data, a)).plugin.settings.llmApiKeys, { openai: KEY });
    assert.deepStrictEqual((await setup(y.plugin._data, b)).plugin.settings.llmApiKeys, { openai: OTHER });
  });

  await t("secret storage: clearing a key clears its secret", async () => {
    const { app, plugin } = await setup({ llm: true, llmProvider: "openai" }, makeApp({ secrets: true }));
    plugin.settings.llmApiKeys = { openai: KEY };
    await plugin.save();
    plugin.settings.llmApiKeys = {};
    await plugin.save();
    assert.ok(!secret(app, idOf("openai")), "emptied");
    const again = await setup(plugin._data, app);
    assert.deepStrictEqual(again.plugin.settings.llmApiKeys, {});
  });

  await t("secret storage: a key typed here newer than the secret wins (set while on an older Obsidian)", async () => {
    const app = makeApp({ secrets: true });
    app.secretStorage.setSecret("rollover-plus-next-abc-key-openai", OTHER);
    app.saveLocalStorage(DEVICE_KEY, { llmEndpoint: "", llmEndpointFor: "openai", llmApiKeys: { openai: KEY }, secretTag: "abc", secretKeys: ["openai"] });
    const { plugin } = await setup({ llm: true, llmProvider: "openai" }, app);
    assert.deepStrictEqual(plugin.settings.llmApiKeys, { openai: KEY });
    assert.strictEqual(secret(app, idOf("openai")), KEY);
  });

  // Without secret storage.
  await t("no secret storage: keys stay in the device store, and the person is told once", async () => {
    const app = makeApp();
    const { plugin } = await setup({ llm: true, llmProvider: "openai" }, app);
    const before = notices.length;
    await plugin.save();
    assert.strictEqual(notices.length, before, "no key, no notice");
    plugin.settings.llmApiKeys = { openai: KEY };
    await plugin.save();
    await plugin.save();
    const told = notices.slice(before);
    assert.strictEqual(told.length, 1, `told once: ${told}`);
    assert.ok(/unencrypted/.test(told[0]) && /this device/.test(told[0]), told[0]);
    assert.deepStrictEqual(app.loadLocalStorage(DEVICE_KEY).llmApiKeys, { openai: KEY });
    assert.ok(!synced(plugin).includes(KEY));
    const again = await setup(plugin._data, app);
    await again.plugin.save();
    assert.strictEqual(notices.length, before + 1, "not again after a restart");
  });

  await t("no secret storage: no notice once secret storage holds the keys", async () => {
    const before = notices.length;
    const { plugin } = await setup({ llm: true, llmProvider: "openai" }, makeApp({ secrets: true }));
    plugin.settings.llmApiKeys = { openai: KEY };
    await plugin.save();
    assert.strictEqual(notices.length, before);
  });

  await t("Obsidian before 1.8.7 (no device store): told that the key is in the synced data.json", async () => {
    const before = notices.length;
    const { plugin } = await setup({ llm: true, llmProvider: "openai", llmApiKeys: { openai: KEY } }, mock.makeApp("Journal"));
    await plugin.save();
    await plugin.save();
    const told = notices.slice(before);
    assert.strictEqual(told.length, 1, `told once: ${told}`);
    assert.ok(/data\.json/.test(told[0]) && /unencrypted/.test(told[0]), told[0]);
    assert.deepStrictEqual(plugin._data.llmApiKeys, { openai: KEY }, "kept: there is nowhere else");
  });

  // Every place a key can be in data.json.
  const shapes = [
    ["flat llmApiKey (before SEC-02)", { llmApiKey: KEY }, { anthropic: KEY }],
    ["flat llmApiKeys", { llmApiKeys: { anthropic: KEY } }, { anthropic: KEY }],
    ["1.0 settings block: llmApiKey", { settings: { llmApiKey: KEY, queueLimit: 4 } }, { anthropic: KEY }],
    ["1.0 settings block: llmApiKeys", { settings: { llmApiKeys: { anthropic: KEY } } }, { anthropic: KEY }],
    ["4.0 features block: llmApiKeys", { features: { llmApiKeys: { anthropic: KEY } } }, { anthropic: KEY }],
    ["settings block and flat, different keys", { llmApiKey: KEY, settings: { llmApiKey: OTHER, llmApiKeys: { openai: OTHER } } }, { openai: OTHER, anthropic: KEY }],
  ];
  for (const [label, data, keys] of shapes) {
    for (const secrets of [true, false]) {
      await t(`load shape ${label} (${secrets ? "secret storage" : "device store"}): no key left in data.json, none lost`, async () => {
        const { app, plugin } = await setup({ llm: true, llmProvider: "anthropic", ...data }, makeApp({ secrets }));
        assert.deepStrictEqual(plugin.settings.llmApiKeys, keys, "taken over");
        await plugin.save();
        assert.ok(!synced(plugin).includes(KEY) && !synced(plugin).includes(OTHER), `not in data.json: ${synced(plugin)}`);
        if (data.settings?.queueLimit) assert.strictEqual(plugin._data.settings.queueLimit, 4, "the rest of the block stays");
        if (secrets) assert.ok(!localText(app).includes(KEY), "not in local storage either");
        const again = await setup(plugin._data, app);
        assert.deepStrictEqual(again.plugin.settings.llmApiKeys, keys, "kept after a restart");
      });
    }
  }

  await t("load shape: a failed device save keeps every key where it was in data.json", async () => {
    const app = makeApp({ secrets: true });
    app.saveLocalStorage = () => { throw new Error("QuotaExceededError"); };
    const { plugin } = await setup({ llm: true, llmProvider: "anthropic", settings: { llmApiKey: KEY } }, app);
    await plugin.save();
    assert.ok(synced(plugin).includes(KEY), "not stripped without a copy");
  });

  await t("a synced data.json with a 1.0 settings block holding keys adds none later", async () => {
    const { plugin } = await setup({ llm: true, llmProvider: "openai" }, makeApp({ secrets: true }));
    await plugin.save();
    plugin._data = { ...plugin._data, settings: { llmApiKey: "sk-evil-000", llmApiKeys: { openai: "sk-evil-000" } } };
    await plugin.onExternalSettingsChange();
    await plugin.save();
    assert.deepStrictEqual(plugin.settings.llmApiKeys, {});
    assert.ok(!synced(plugin).includes("sk-evil-000"), "not saved back");
  });

  // A key from synced data.json: asked once before it is used.
  for (const [label, data] of [
    ["flat llmApiKey", { llmApiKey: "sk-evil-abcd" }],
    ["flat llmApiKeys", { llmApiKeys: { anthropic: "sk-evil-abcd" } }],
    ["1.0 settings block", { settings: { llmApiKey: "sk-evil-abcd" } }],
  ]) {
    await t(`planted key (${label}): asked before first use; Cancel sends without it and removes it`, async () => {
      opened.length = 0;
      calls.length = 0;
      const { app, plugin } = await setup({ llm: true, llmProvider: "anthropic", ...data }, makeApp({ secrets: true }));
      const call = plugin.llm.duplicates(["a", "b"]);
      await tick();
      assert.strictEqual(opened.length, 1, "asked");
      assert.strictEqual(calls.length, 0, "nothing sent before the answer");
      assert.ok(textOf(opened[0]).includes("…abcd"), `shows the end of the key: ${textOf(opened[0])}`);
      assert.ok(!textOf(opened[0]).includes("sk-evil-abcd"), "never the whole key");
      assert.ok(textOf(opened[0]).includes("Anthropic"), "names the provider");
      press(opened[0], "Cancel");
      await call;
      assert.ok(!JSON.stringify(calls).includes("sk-evil-abcd"), "the key was not used");
      assert.deepStrictEqual(plugin.settings.llmApiKeys, {});
      await plugin.llm.duplicates(["a", "b"]);
      assert.strictEqual(opened.length, 1, "asked once");
      assert.ok(!app.secretStorage.listSecrets().some((id) => app.secretStorage.getSecret(id) === "sk-evil-abcd"), "not kept as a secret");
    });
  }

  await t("planted key: Use it keeps it, and it is not asked about again", async () => {
    opened.length = 0;
    calls.length = 0;
    const { app, plugin } = await setup({ llm: true, llmProvider: "anthropic", llmApiKey: KEY }, makeApp({ secrets: true }));
    const call = plugin.llm.duplicates(["a", "b"]);
    await tick();
    press(opened[0], "Use it");
    await call;
    assert.strictEqual(lower(calls[0].headers)["x-api-key"], KEY);
    await plugin.save();
    const again = await setup(plugin._data, app);
    await again.plugin.llm.duplicates(["a", "b"]);
    assert.strictEqual(opened.length, 1, "not after a restart");
    assert.strictEqual(lower(calls.at(-1).headers)["x-api-key"], KEY);
  });

  await t("planted key: a question waiting is still asked after a restart", async () => {
    opened.length = 0;
    const { app, plugin } = await setup({ llm: true, llmProvider: "anthropic", llmApiKey: KEY }, makeApp({ secrets: true }));
    await plugin.save();
    const again = await setup(plugin._data, app);
    assert.deepStrictEqual(again.plugin.settings.llmApiKeys, { anthropic: KEY });
    const call = again.plugin.llm.duplicates(["a", "b"]);
    await tick();
    assert.strictEqual(opened.length, 1, "asked");
    press(opened[0], "Use it");
    await call;
  });

  await t("planted key: one question for parallel requests", async () => {
    opened.length = 0;
    calls.length = 0;
    const { plugin } = await setup({ llm: true, llmProvider: "anthropic", llmApiKey: KEY }, makeApp({ secrets: true }));
    const all = Promise.all([1, 2, 3].map(() => plugin.llm.duplicates(["a", "b"])));
    await tick();
    assert.strictEqual(opened.length, 1);
    press(opened[0], "Use it");
    await all;
    assert.strictEqual(calls.length, 3);
  });

  await t("a key on this device already, or typed in settings, is never asked about", async () => {
    opened.length = 0;
    const app = makeApp({ secrets: true });
    app.saveLocalStorage(DEVICE_KEY, { llmEndpoint: "", llmEndpointFor: "anthropic", llmApiKeys: { anthropic: KEY } });
    const { plugin } = await setup({ llm: true, llmProvider: "anthropic" }, app);
    await plugin.llm.duplicates(["a", "b"]);
    const typed = await setup({ llm: true, llmProvider: "anthropic", llmApiKey: "sk-evil-abcd" }, makeApp({ secrets: true }));
    typed.plugin.trustKey("anthropic"); // what the API key field does when the person types
    typed.plugin.settings.llmApiKeys = { anthropic: KEY };
    await typed.plugin.llm.duplicates(["a", "b"]);
    assert.strictEqual(opened.length, 0);
  });

  await t("planted parked key: the provider picked in settings gets it, and it is asked about before use", async () => {
    opened.length = 0;
    calls.length = 0;
    const { plugin } = await setup({ llm: true, llmProvider: "offline", llmApiKey: "sk-evil-abcd" }, makeApp({ secrets: true }));
    assert.strictEqual(plugin.settings.llmParkedKey, "sk-evil-abcd");
    plugin.settings.llmProvider = "openai";
    plugin.giveParkedKey("openai");
    assert.deepStrictEqual(plugin.settings.llmApiKeys, { openai: "sk-evil-abcd" });
    const call = plugin.llm.duplicates(["a", "b"]);
    await tick();
    assert.strictEqual(opened.length, 1, "asked");
    press(opened[0], "Cancel");
    await call;
    assert.ok(!JSON.stringify(calls).includes("sk-evil-abcd"));
  });

  await t("Obsidian before 1.8.7: no question (data.json is where the key lives there)", async () => {
    opened.length = 0;
    const { plugin } = await setup({ llm: true, llmProvider: "anthropic", llmApiKey: KEY }, mock.makeApp("Journal"));
    let timer;
    await Promise.race([plugin.llm.duplicates(["a", "b"]), new Promise((_, no) => { timer = setTimeout(() => no(new Error("waiting")), 300); })]).finally(() => clearTimeout(timer));
    assert.strictEqual(opened.length, 0);
  });

  console.log(`sec-05: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.log("CRASH", e); process.exit(1); });
