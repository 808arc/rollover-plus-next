// SEC-05: API keys go into Obsidian's secret storage when it has one (1.11.4+), and are moved there from the device store
// only after they read back. Without it they stay in the device store, and the person is told once that they are unencrypted.
// No key stays in data.json in any place it can be (flat, the 1.0 `settings` block, the 4.0 `features` block), and a key
// that came from synced data.json is used only after the person confirms it (#64).
const assert = require("assert");
const Module = require("module");
const path = require("path");
const mock = require("./mock-obsidian");
const keyFor = (keys, p) => (keys && Object.hasOwn(keys, p) ? keys[p] : "");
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
// A test that waits on a window nobody answers fails after a while instead of hanging (review 2 of #94, S4).
async function t(name, fn) {
  let timer;
  const stuck = new Promise((_, reject) => { timer = setTimeout(() => reject(new Error("timed out: a window left open?")), 3000); });
  try { await Promise.race([fn(), stuck]); pass++; }
  catch (e) { fail++; console.log("FAIL", name, "\n  ", String(e?.stack).split("\n").slice(0, 9).join("\n   ")); }
  finally { clearTimeout(timer); }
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
    assert.ok(!synced(plugin).includes(KEY) && !synced(plugin).includes(OTHER), "not in data.json");
    const again = await setup(plugin._data, app); // reads the secrets back: the plain copy goes (review 2, S2)
    assert.ok(!localText(app).includes(KEY) && !localText(app).includes(OTHER), "not in local storage after a restart");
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
    assert.ok(localText(app).includes(KEY), "the plain copy stays until a later load reads the secret back");
    assert.strictEqual(opened.length, 0, "no question: the key was already on this device");
    const again = await setup({ llm: true, llmProvider: "anthropic" }, app);
    assert.ok(!localText(app).includes(KEY) && !localText(app).includes(OTHER), "then the plain copy is gone");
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
      assert.strictEqual(plugin.keyHome(), "device", "not called encryption");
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
    plugin.keyTyped("openai", ""); // what the API key field does when the person empties it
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
        const again = await setup(plugin._data, app);
        assert.deepStrictEqual(again.plugin.settings.llmApiKeys, keys, "kept after a restart");
        if (secrets) assert.ok(!localText(app).includes(KEY), "not in local storage either, once read back");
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
    await t(`planted key (${label}): asked before first use; Remove sends without it and removes it`, async () => {
      opened.length = 0;
      calls.length = 0;
      const { app, plugin } = await setup({ llm: true, llmProvider: "anthropic", ...data }, makeApp({ secrets: true }));
      const call = plugin.llm.duplicates(["a", "b"]);
      await tick();
      assert.strictEqual(opened.length, 1, "asked");
      assert.strictEqual(calls.length, 0, "nothing sent before the answer");
      assert.ok(textOf(opened[0]).includes("••••abcd"), `shows the end of the key: ${textOf(opened[0])}`);
      assert.ok(!textOf(opened[0]).includes("sk-evil-abcd"), "never the whole key");
      assert.ok(textOf(opened[0]).includes("Anthropic"), "names the provider");
      press(opened[0], "Remove");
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
    typed.plugin.keyTyped("anthropic", KEY); // what the API key field does when the person types; a different key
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
    press(opened[0], "Remove");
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

  // Review 1 of #94.
  for (const [label, broken] of [["throws", () => { throw new Error("locked"); }], ["returns null", () => null]]) {
    await t(`B1: a session where the secret storage ${label} on read does not lose the key`, async () => {
      const app = makeApp({ secrets: true });
      app.saveLocalStorage(DEVICE_KEY, { llmEndpoint: "", llmEndpointFor: "openai", llmApiKeys: { openai: KEY }, llmParkedKey: OTHER });
      await setup({ llm: true, llmProvider: "openai" }, app); // into secrets
      await setup({ llm: true, llmProvider: "openai" }, app); // read back: the plain copy goes
      const healthy = app.secretStorage.getSecret;
      app.secretStorage.getSecret = broken;
      const locked = await setup({ llm: true, llmProvider: "openai" }, app);
      assert.deepStrictEqual(locked.plugin.settings.llmApiKeys, {}, "not readable this session");
      await locked.plugin.save();
      locked.plugin.settings.llmApiKeys = { "custom-openai": "sk-test-222" }; // another key typed meanwhile
      await locked.plugin.save();
      app.secretStorage.getSecret = healthy;
      assert.strictEqual(secret(app, idOf("openai")), KEY, "the secret is untouched");
      const again = await setup({ llm: true, llmProvider: "openai" }, app);
      assert.deepStrictEqual(again.plugin.settings.llmApiKeys, { openai: KEY, "custom-openai": "sk-test-222" }, "back once readable");
      assert.strictEqual(again.plugin.settings.llmParkedKey, OTHER, "the parked key too");
    });
  }

  await t("nit 1: a key cleared while Obsidian had no secret storage does not come back after an update", async () => {
    const app = makeApp({ secrets: true });
    const { plugin } = await setup({ llm: true, llmProvider: "openai" }, app);
    plugin.keyTyped("openai", KEY);
    await plugin.save();
    const storage = app.secretStorage;
    delete app.secretStorage; // an older Obsidian
    const old = await setup(plugin._data, app);
    old.plugin.keyTyped("openai", OTHER);
    await old.plugin.save();
    old.plugin.keyTyped("openai", "");
    await old.plugin.save();
    app.secretStorage = storage;
    const again = await setup(plugin._data, app);
    assert.deepStrictEqual(again.plugin.settings.llmApiKeys, {}, "stays cleared");
    assert.ok(!secret(app, idOf("openai")), "the secret is emptied");
  });

  await t("S1: closing the question without a choice keeps the key and asks again next time", async () => {
    opened.length = 0;
    calls.length = 0;
    const { app, plugin } = await setup({ llm: true, llmProvider: "anthropic", llmApiKey: KEY }, makeApp({ secrets: true }));
    const call = plugin.llm.duplicates(["a", "b"]);
    await tick();
    opened[0].onClose(); // Escape or a click outside
    await call;
    assert.ok(!JSON.stringify(calls).includes(KEY), "this request goes without it");
    assert.deepStrictEqual(plugin.settings.llmApiKeys, { anthropic: KEY }, "kept");
    await plugin.save();
    const again = await setup(plugin._data, app);
    assert.deepStrictEqual(again.plugin.settings.llmApiKeys, { anthropic: KEY }, "kept after a restart");
    const next = again.plugin.llm.duplicates(["a", "b"]);
    await tick();
    assert.strictEqual(opened.length, 2, "asked again");
    press(opened[1], "Use it");
    await next;
    assert.strictEqual(lower(calls.at(-1).headers)["x-api-key"], KEY);
  });

  await t("nit 2: the question is calm: no warning button, Remove instead of Cancel", async () => {
    opened.length = 0;
    const { plugin } = await setup({ llm: true, llmProvider: "anthropic", llmApiKey: "sk-evil-abcd" }, makeApp({ secrets: true }));
    const call = plugin.llm.duplicates(["a", "b"]);
    await tick();
    const m = opened[0];
    assert.strictEqual(m.title, "Use this API key?");
    assert.ok(/ending in ••••abcd/.test(m.contentEl.textContent), m.contentEl.textContent);
    const buttons = [...m.contentEl.querySelectorAll("button")];
    assert.deepStrictEqual(buttons.map((b) => b.textContent).sort(), ["Remove", "Use it"]);
    assert.ok(!buttons.some((b) => b.classList.contains("mod-warning")), "no red button");
    press(m, "Use it");
    await call;
  });

  await t("nit 3: before 1.8.7, no notice while the LLM is off", async () => {
    const before = notices.length;
    const off = await setup({ llm: false, llmProvider: "openai", llmApiKeys: { openai: KEY } }, mock.makeApp("Journal"));
    await off.plugin.save();
    assert.strictEqual(notices.length, before, "off: nothing to say");
    off.plugin.settings.llm = true;
    await off.plugin.save();
    assert.strictEqual(notices.length, before + 1, "on: told");
  });

  await t("nit 4: editing a planted key in the field does not make it trusted", async () => {
    for (const edit of [(k) => `${k}x`, (k) => `x${k}`, (k) => `${k.slice(0, -2)}x${k.slice(-2)}`, (k) => k.slice(0, -1), (k) => `${k.slice(0, 4)}x${k.slice(4)}`]) {
      opened.length = 0;
      const { plugin } = await setup({ llm: true, llmProvider: "anthropic", llmApiKey: "sk-evil-abcd" }, makeApp({ secrets: true }));
      plugin.keyTyped("anthropic", edit("sk-evil-abcd"));
      const call = plugin.llm.duplicates(["a", "b"]);
      await tick();
      assert.strictEqual(opened.length, 1, `still asked after ${edit("sk-evil-abcd")}`);
      press(opened[0], "Remove");
      await call;
    }
    for (const typed of [["", KEY], [OTHER]]) { // emptied and typed, or replaced by another key
      opened.length = 0;
      const { plugin } = await setup({ llm: true, llmProvider: "anthropic", llmApiKey: "sk-evil-abcd" }, makeApp({ secrets: true }));
      for (const v of typed) plugin.keyTyped("anthropic", v);
      await plugin.llm.duplicates(["a", "b"]);
      assert.strictEqual(opened.length, 0, `not asked after ${typed}`);
    }
  });

  await t("review 1b: emptying the field and putting the same planted key back keeps the question", async () => {
    for (const again of ["sk-evil-abcd", "sk-evil-abcdx"]) { // Ctrl+Z or a paste; or that and one more character
      opened.length = 0;
      const { plugin } = await setup({ llm: true, llmProvider: "openai", llmApiKeys: { openai: "sk-evil-abcd" } }, makeApp({ secrets: true }));
      plugin.keyTyped("openai", "");
      plugin.keyTyped("openai", again);
      assert.deepStrictEqual(plugin.device.unconfirmedKeys, ["openai"], `still unconfirmed with ${again}`);
      const call = plugin.llm.duplicates(["a", "b"]);
      await tick();
      assert.strictEqual(opened.length, 1, "asked");
      press(opened[0], "Remove");
      await call;
    }
    opened.length = 0;
    const { plugin } = await setup({ llm: true, llmProvider: "openai", llmApiKeys: { openai: "sk-evil-abcd" } }, makeApp({ secrets: true }));
    plugin.keyTyped("openai", "");
    plugin.keyTyped("openai", KEY); // another full key
    await plugin.llm.duplicates(["a", "b"]);
    assert.strictEqual(opened.length, 0, "a different key is trusted");
    plugin.keyTyped("openai", "sk-evil-abcd"); // and the planted one pasted back later
    assert.deepStrictEqual(plugin.device.unconfirmedKeys, ["openai"], "asked about again");
  });

  await t("nit 5: a provider switched while the question is open never gets its unconfirmed key", async () => {
    opened.length = 0;
    calls.length = 0;
    const { plugin } = await setup({ llm: true, llmProvider: "anthropic", llmApiKeys: { anthropic: KEY, openai: "sk-evil-abcd" } }, makeApp({ secrets: true }));
    const call = plugin.llm.duplicates(["a", "b"]);
    await tick();
    plugin.settings.llmProvider = "openai"; // a sync lands meanwhile
    press(opened[0], "Use it");
    await call;
    assert.ok(!JSON.stringify(calls).includes("sk-evil-abcd"), "OpenAI's unconfirmed key is not sent");
    assert.ok(calls.every((c) => !JSON.stringify(c).includes(KEY) || c.url.includes("anthropic")), "Anthropic's key goes only to Anthropic");
  });

  // Review 2 of #94.
  for (const secrets of [true, false]) {
    await t(`review 2 B1 (${secrets ? "secret storage" : "device store"}): a failed device save does not put a key this device holds into data.json`, async () => {
      const app = makeApp({ secrets });
      const { plugin } = await setup({ llm: true, llmProvider: "openai" }, app);
      plugin.keyTyped("openai", KEY);
      await plugin.save();
      await setup(plugin._data, app);
      const s2 = (await setup(plugin._data, app)).plugin;
      const save = app.saveLocalStorage;
      app.saveLocalStorage = (k, v) => { if (k === DEVICE_KEY) throw new Error("QuotaExceededError"); return save(k, v); };
      s2.settings.queueLimit = 7;
      await s2.save();
      assert.strictEqual(s2._data.queueLimit, 7, "saved");
      assert.ok(!synced(s2).includes(KEY), `not in data.json: ${synced(s2)}`);
      s2.keyTyped("openai", OTHER); // a new key with nowhere else to go stays in data.json; one the secret storage kept does not (#117 N1)
      await s2.save();
      assert.ok(synced(s2).includes(OTHER) === !secrets && !synced(s2).includes(KEY), synced(s2));
    });
  }

  await t("review 2 S1: a secret storage that keeps nothing is not called encryption, and the person is told once", async () => {
    const app = makeApp({ secrets: true });
    app.secretStorage.setSecret = () => { throw new Error("no keyring"); };
    const before = notices.length;
    const { plugin } = await setup({ llm: true, llmProvider: "openai" }, app);
    plugin.keyTyped("openai", KEY);
    await plugin.save();
    assert.strictEqual(plugin.keyHome(), "device");
    assert.deepStrictEqual(app.loadLocalStorage(DEVICE_KEY).llmApiKeys, { openai: KEY }, "kept in plain text");
    const again = await setup(plugin._data, app);
    await again.plugin.save();
    assert.strictEqual(again.plugin.keyHome(), "device");
    const told = notices.slice(before);
    assert.strictEqual(told.length, 1, `told once: ${told}`);
    assert.ok(/unencrypted/.test(told[0]), told[0]);
  });

  await t("review 2 S2: a secret storage that forgets on restart loses no key", async () => {
    const app = makeApp({ secrets: true });
    app.saveLocalStorage(DEVICE_KEY, { llmEndpoint: "", llmEndpointFor: "openai", llmApiKeys: { openai: KEY } });
    await setup({ llm: true, llmProvider: "openai" }, app);
    app.secretStorage = makeSecretStorage(); // emptied by the restart
    const again = await setup({ llm: true, llmProvider: "openai" }, app);
    assert.deepStrictEqual(again.plugin.settings.llmApiKeys, { openai: KEY });
  });

  for (const [answer, kept] of [["Replace", OTHER], ["Keep this device's key", KEY]]) {
    await t(`review 2 S3: a key typed in an older plugin version is asked about after updating again (${answer})`, async () => {
      opened.length = 0;
      calls.length = 0;
      const app = makeApp({ secrets: true });
      const { plugin } = await setup({ llm: true, llmProvider: "openai" }, app);
      plugin.keyTyped("openai", KEY);
      await plugin.save();
      await setup(plugin._data, app);
      // An older version ran meanwhile and saved the key typed there into data.json.
      const back = await setup({ ...plugin._data, llmApiKey: OTHER }, app);
      assert.deepStrictEqual(back.plugin.settings.llmApiKeys, { openai: KEY }, "this device's key stays in use until the answer");
      await back.plugin.save();
      assert.ok(!synced(back.plugin).includes(OTHER), "out of data.json");
      const call = back.plugin.llm.duplicates(["a", "b"]);
      await tick();
      assert.strictEqual(opened.length, 1, "asked");
      assert.ok(textOf(opened[0]).includes("••••-111"), textOf(opened[0]));
      press(opened[0], answer);
      await call;
      assert.strictEqual(lower(calls.at(-1).headers).authorization, `Bearer ${kept}`);
      await back.plugin.save();
      const later = await setup(back.plugin._data, app);
      assert.deepStrictEqual(later.plugin.settings.llmApiKeys, { openai: kept }, "kept after a restart");
      await later.plugin.llm.duplicates(["a", "b"]);
      assert.strictEqual(opened.length, 1, "not asked again");
      if (answer === "Remove") assert.ok(!app.secretStorage.listSecrets().some((id) => app.secretStorage.getSecret(id) === OTHER), "not kept as a secret");
    });
  }

  await t("review 2 nit 1: Remove keeps a key typed while the question was open", async () => {
    opened.length = 0;
    const { plugin } = await setup({ llm: true, llmProvider: "anthropic", llmApiKey: "sk-evil-abcd" }, makeApp({ secrets: true }));
    const call = plugin.llm.duplicates(["a", "b"]);
    await tick();
    plugin.keyTyped("anthropic", "");
    plugin.keyTyped("anthropic", OTHER);
    press(opened[0], "Remove");
    await call;
    assert.deepStrictEqual(plugin.settings.llmApiKeys, { anthropic: OTHER });
  });

  await t("review 2 nit 4: after the question is closed, background requests do not reopen it at once", async () => {
    opened.length = 0;
    calls.length = 0;
    const { plugin } = await setup({ llm: true, llmProvider: "anthropic", llmApiKey: KEY }, makeApp({ secrets: true }));
    const call = plugin.llm.duplicates(["a", "b"]);
    await tick();
    opened[0].onClose();
    await call;
    await Promise.all([1, 2, 3].map(() => plugin.llm.duplicates(["a", "b"])));
    assert.strictEqual(opened.length, 1, "not reopened");
    assert.ok(!JSON.stringify(calls).includes(KEY), "sent without the key");
    const now = Date.now;
    Date.now = () => now() + 6 * 60 * 1000;
    try {
      const later = plugin.llm.duplicates(["a", "b"]);
      await tick();
      assert.strictEqual(opened.length, 2, "asked again after a pause");
      press(opened[1], "Use it");
      await later;
    } finally { Date.now = now; }
  });

  // Review 2 delta of #94.
  const established = async () => { // a device with its own key, read back from the secret storage
    const app = makeApp({ secrets: true });
    const { plugin } = await setup({ llm: true, llmProvider: "openai" }, app);
    plugin.keyTyped("openai", KEY);
    await plugin.save();
    await setup(plugin._data, app);
    return { app, data: plugin._data };
  };
  await t("review 2 delta B2: a different key in data.json asks whether to replace this device's key, naming both", async () => {
    opened.length = 0;
    calls.length = 0;
    const { app, data } = await established();
    const { plugin } = await setup({ ...data, llmApiKeys: { openai: "sk-evil-abcd" } }, app);
    const call = plugin.llm.duplicates(["a", "b"]);
    await tick();
    const m = opened[0];
    assert.strictEqual(m.title, "Replace this device's API key?");
    const text = m.contentEl.textContent;
    assert.ok(text.includes("Your synced settings hold a different API key for OpenAI API, ending in ••••abcd."), text);
    assert.ok(text.includes("This device uses the key ending in ••••-000."), text);
    assert.ok(text.includes("Replace it only if you entered this key yourself, for example in an older version of the plugin or on another device."), text);
    const buttons = [...m.contentEl.querySelectorAll("button")];
    assert.deepStrictEqual(buttons.map((b) => b.textContent), ["Keep this device's key", "Replace"]);
    assert.ok(!buttons.some((b) => b.classList.contains("mod-cta") || b.classList.contains("mod-warning")), "Replace is not the highlighted button");
    m.onClose(); // closing decides nothing
    await call;
    assert.strictEqual(lower(calls.at(-1).headers).authorization, `Bearer ${KEY}`, "this device's key until an answer");
    assert.deepStrictEqual(plugin.settings.llmApiKeys, { openai: KEY });
    assert.strictEqual(keyFor(plugin.device.llmFoundKeys, "openai"), "sk-evil-abcd", "still waiting");
  });

  await t("review 2 delta B2: Keep drops the found key; only Replace sends it", async () => {
    opened.length = 0;
    calls.length = 0;
    const { app, data } = await established();
    const keep = (await setup({ ...data, llmApiKeys: { openai: "sk-evil-abcd" } }, app)).plugin;
    let call = keep.llm.duplicates(["a", "b"]);
    await tick();
    press(opened[0], "Keep this device's key");
    await call;
    assert.ok(!JSON.stringify(calls).includes("sk-evil-abcd"));
    assert.deepStrictEqual(keep.device.llmFoundKeys, {});
    await keep.save();
    const replace = (await setup({ ...keep._data, llmApiKeys: { openai: "sk-test-222" } }, app)).plugin;
    call = replace.llm.duplicates(["a", "b"]);
    await tick();
    assert.strictEqual(opened.length, 2);
    assert.strictEqual(lower(calls.at(-1).headers).authorization, `Bearer ${KEY}`);
    press(opened[1], "Replace");
    await call;
    assert.strictEqual(lower(calls.at(-1).headers).authorization, "Bearer sk-test-222", "sent only after Replace");
  });

  await t("review 2 delta nit: a failed device save leaves a parked key this device holds out of data.json", async () => {
    const app = makeApp({ secrets: true });
    app.saveLocalStorage(DEVICE_KEY, { llmEndpoint: "", llmEndpointFor: "", llmApiKeys: {}, llmParkedKey: KEY });
    await setup({ llm: true, llmProvider: "offline" }, app);
    const { plugin } = await setup({ llm: true, llmProvider: "offline" }, app);
    assert.strictEqual(plugin.settings.llmParkedKey, KEY);
    const save = app.saveLocalStorage;
    app.saveLocalStorage = (k, v) => { if (k === DEVICE_KEY) throw new Error("QuotaExceededError"); return save(k, v); };
    plugin.settings.queueLimit = 7;
    await plugin.save();
    assert.ok(!synced(plugin).includes(KEY), synced(plugin));
  });

  await t("review 2 delta nit: a planted llmFoundKeys in data.json is not saved back", async () => {
    const { app, data } = await established();
    const { plugin } = await setup({ ...data, llmFoundKeys: { openai: "sk-evil-abcd" } }, app);
    await plugin.save();
    assert.ok(!synced(plugin).includes("sk-evil-abcd") && !("llmFoundKeys" in plugin._data));
    assert.deepStrictEqual(plugin.device.llmFoundKeys || {}, {}, "not taken as found");
  });

  console.log(`sec-05: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.log("CRASH", e); process.exit(1); });
