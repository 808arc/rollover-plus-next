// SEC-05b (#117): follow-ups from the SEC-05 reviews.
const assert = require("assert");
const Module = require("module");
const path = require("path");
const mock = require("./mock-obsidian");
const { obsidian, makeSecretStorage } = mock;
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

// A device with its own key, read back from the secret storage.
const established = async () => {
  const app = makeApp({ secrets: true });
  const { plugin } = await setup({ llm: true, llmProvider: "openai" }, app);
  plugin.keyTyped("openai", KEY);
  await plugin.save();
  await setup(plugin._data, app);
  return { app, data: plugin._data };
};
const FOUND = "sk-test-wxyz"; // its last four are not hex, so a fingerprint can never contain them
const NEWER = "sk-test-222";
// One LLM request; answers the question with `answer` if one opens. Returns whether it was asked.
const keyOf = (keys, p) => (keys && Object.hasOwn(keys, p) ? keys[p] : "");
// What the plugin stores after Keep: the first 8 bytes of SHA-256("<secret tag>\n<key>"), as hex.
const saltedPrint = async (salt, key) => [...new Uint8Array(await globalThis.crypto.subtle.digest("SHA-256", new TextEncoder().encode(`${salt}\n${key}`)))]
  .slice(0, 8).map((b) => b.toString(16).padStart(2, "0")).join("");
const request = async (plugin, answer) => {
  const before = opened.length;
  const call = plugin.llm.duplicates(["a", "b"]);
  await tick();
  const asked = opened.length > before;
  if (asked && answer) press(opened.at(-1), answer);
  await call;
  return asked;
};

(async () => {
  await t("N3: the replace question says to replace only a key you entered yourself", async () => {
    opened.length = 0;
    const { app, data } = await established();
    const { plugin } = await setup({ ...data, llmApiKeys: { openai: FOUND } }, app);
    const call = plugin.llm.duplicates(["a", "b"]);
    await tick();
    const text = opened[0].contentEl.textContent;
    assert.ok(text.includes("Replace it only if you entered this key yourself, for example in an older version of the plugin or on another device."), text);
    assert.ok(!text.includes("changed the key"), text);
    opened[0].onClose();
    await call;
  });

  await t("N2: after Keep, the same found key is not asked about again on later loads", async () => {
    opened.length = 0;
    calls.length = 0;
    const { app, data } = await established();
    // An older plugin version keeps writing its key to data.json.
    const first = (await setup({ ...data, llmApiKeys: { openai: FOUND } }, app)).plugin;
    assert.ok(await request(first, "Keep this device's key"), "asked the first time");
    await first.save();
    for (let i = 0; i < 2; i++) {
      const again = (await setup({ ...first._data, llmApiKeys: { openai: FOUND } }, app)).plugin;
      assert.ok(!(await request(again)), `not asked again (load ${i + 2})`);
      assert.strictEqual(lower(calls.at(-1).headers).authorization, `Bearer ${KEY}`, "this device's key stays in use");
      assert.deepStrictEqual(again.device.llmFoundKeys || {}, {}, "not kept as found");
      await again.save();
    }
    assert.ok(!JSON.stringify(calls).includes(FOUND), "the declined key is never sent");
  });

  await t("N2: a different found key is asked about", async () => {
    opened.length = 0;
    const { app, data } = await established();
    const first = (await setup({ ...data, llmApiKeys: { openai: FOUND } }, app)).plugin;
    await request(first, "Keep this device's key");
    await first.save();
    const other = (await setup({ ...first._data, llmApiKeys: { openai: NEWER } }, app)).plugin;
    assert.ok(await request(other, "Replace"), "asked about the new key");
    assert.ok(textOf(opened.at(-1)).includes("••••-222"));
    assert.deepStrictEqual(other.settings.llmApiKeys, { openai: NEWER });
  });

  await t("N2: the same key for another provider is still asked about", async () => {
    opened.length = 0;
    const { app, data } = await established();
    const first = (await setup({ ...data, llmApiKeys: { openai: FOUND } }, app)).plugin;
    await request(first, "Keep this device's key");
    await first.save();
    first.settings.llmApiKeys = { ...first.settings.llmApiKeys, anthropic: KEY };
    const both = (await setup({ ...first._data, llmProvider: "anthropic", llmApiKeys: { openai: FOUND } }, app)).plugin;
    both.keyTyped("anthropic", OTHER);
    await both.save();
    const later = (await setup({ ...both._data, llmProvider: "anthropic", llmApiKeys: { anthropic: FOUND } }, app)).plugin;
    assert.ok(await request(later, "Keep this device's key"), "asked: declined for OpenAI, not for Anthropic");
  });

  await t("N2: what is remembered reveals neither the key nor its last four, and stays out of data.json", async () => {
    const { app, data } = await established();
    const first = (await setup({ ...data, llmApiKeys: { openai: FOUND } }, app)).plugin;
    await request(first, "Keep this device's key");
    await first.save();
    const again = (await setup({ ...first._data, llmApiKeys: { openai: FOUND } }, app)).plugin;
    await request(again);
    await again.save();
    const record = JSON.stringify(app.loadLocalStorage(DEVICE_KEY));
    assert.ok(record.includes("declinedKeys"), `remembered on this device: ${record}`);
    for (const where of [localText(app), synced(again), JSON.stringify(app.secretStorage.listSecrets().map((id) => app.secretStorage.getSecret(id)))]) {
      assert.ok(!where.includes(FOUND) && !where.includes("wxyz"), where);
    }
    assert.ok(!synced(again).includes("declined"), synced(again));
    const fp = app.loadLocalStorage(DEVICE_KEY).declinedKeys.openai;
    assert.ok(/^[0-9a-f]{16}$/.test(fp), `a short hash: ${fp}`);
    assert.ok(!synced(again).includes(fp), "fingerprint not synced");
  });

  await t("N2: a matching fingerprint planted in data.json is not taken, and is not saved back", async () => {
    opened.length = 0;
    const { app, data } = await established();
    const tag = app.loadLocalStorage(DEVICE_KEY).secretTag;
    const planted = { openai: await saltedPrint(tag, FOUND) }; // exactly what this device would store after Keep
    const { plugin } = await setup({ ...data, declinedKeys: planted, settings: { declinedKeys: planted }, llmApiKeys: { openai: FOUND } }, app);
    assert.ok(await request(plugin, "Keep this device's key"), "still asked");
    await plugin.save();
    assert.ok(!("declinedKeys" in plugin._data), synced(plugin));
    assert.strictEqual(app.loadLocalStorage(DEVICE_KEY).declinedKeys.openai, planted.openai, "the same fingerprint, now from this device");
  });

  await t("N2: the fingerprint is salted with this vault's secret tag", async () => {
    const { app, data } = await established();
    const { plugin } = await setup({ ...data, llmApiKeys: { openai: FOUND } }, app);
    await request(plugin, "Keep this device's key");
    const record = app.loadLocalStorage(DEVICE_KEY);
    assert.strictEqual(record.declinedKeys.openai, await saltedPrint(record.secretTag, FOUND));
    assert.notStrictEqual(record.declinedKeys.openai, await saltedPrint("", FOUND), "not the bare hash");
  });

  await t("N2: without Web Crypto nothing is remembered and the question comes back", async () => {
    opened.length = 0;
    const { app, data } = await established();
    const crypto = window.crypto;
    Object.defineProperty(window, "crypto", { value: undefined, configurable: true });
    try {
      const first = (await setup({ ...data, llmApiKeys: { openai: FOUND } }, app)).plugin;
      assert.ok(await request(first, "Keep this device's key"));
      await first.save();
      assert.ok(!("declinedKeys" in app.loadLocalStorage(DEVICE_KEY)) || !Object.keys(app.loadLocalStorage(DEVICE_KEY).declinedKeys).length, "nothing stored");
      const again = (await setup({ ...first._data, llmApiKeys: { openai: FOUND } }, app)).plugin;
      assert.ok(await request(again, "Keep this device's key"), "asked again");
    } finally { Object.defineProperty(window, "crypto", { value: crypto, configurable: true }); }
  });

  // N1 guards (review 2 of #121): each case fails the device save, then reloads; the typed key must not be lost.
  const failing = (app, { load = false } = {}) => {
    const { saveLocalStorage: save, loadLocalStorage: read } = app;
    app.saveLocalStorage = (k, v) => { if (k === DEVICE_KEY) throw new Error("QuotaExceededError"); return save(k, v); };
    if (load) app.loadLocalStorage = (k) => { if (k === DEVICE_KEY) throw new Error("unreadable"); return read(k); };
    return () => Object.assign(app, { saveLocalStorage: save, loadLocalStorage: read });
  };
  const notLost = async (app, data, provider, key) => {
    const { plugin } = await setup({ ...data, llmProvider: provider }, app);
    const kept = keyOf(plugin.settings.llmApiKeys, provider) === key || keyOf(plugin.device.llmFoundKeys, provider) === key;
    assert.ok(kept, `${key} lost after a reload: ${JSON.stringify({ keys: plugin.settings.llmApiKeys, found: plugin.device.llmFoundKeys })}`);
  };

  await t("N1 guard: a key for a provider the record on disk does not list stays in data.json", async () => {
    const { app, data } = await established();
    const { plugin } = await setup(data, app);
    const restore = failing(app);
    plugin.keyTyped("anthropic", NEWER);
    await plugin.save();
    restore();
    assert.ok(synced(plugin).includes(NEWER), synced(plugin));
    await notLost(app, plugin._data, "anthropic", NEWER);
  });

  await t("N1 guard: a key whose older plain copy is on disk stays in data.json (the plain copy would win)", async () => {
    const app = makeApp({ secrets: true });
    app.saveLocalStorage(DEVICE_KEY, { llmEndpoint: "", llmEndpointFor: "openai", llmApiKeys: { openai: KEY } });
    const { plugin } = await setup({ llm: true, llmProvider: "openai" }, app); // moved to secrets, plain copy still on disk
    assert.deepStrictEqual(app.loadLocalStorage(DEVICE_KEY).llmApiKeys, { openai: KEY });
    const restore = failing(app);
    plugin.keyTyped("openai", NEWER);
    await plugin.save();
    restore();
    assert.ok(synced(plugin).includes(NEWER), synced(plugin));
    await notLost(app, plugin._data, "openai", NEWER);
  });

  await t("N1 guard: a key the record on disk lists as cleared stays in data.json (it is not read back)", async () => {
    const { app, data } = await established();
    const set = app.secretStorage.setSecret;
    app.secretStorage.setSecret = (id, v) => { if (v === "") throw new Error("cannot empty"); return set.call(app.secretStorage, id, v); };
    const { plugin } = await setup(data, app);
    plugin.keyTyped("openai", "");
    await plugin.save();
    assert.ok(app.loadLocalStorage(DEVICE_KEY).cleared.keys.includes("openai"), "cleared on disk");
    const restore = failing(app);
    plugin.keyTyped("openai", NEWER);
    await plugin.save();
    restore();
    assert.ok(synced(plugin).includes(NEWER), synced(plugin));
    await notLost(app, plugin._data, "openai", NEWER);
  });

  await t("N1 guard: a key written under another tag than the record on disk stays in data.json", async () => {
    const { app, data } = await established();
    const { plugin } = await setup(data, app);
    plugin.device.secretTag = "othertag";
    const restore = failing(app);
    plugin.keyTyped("openai", NEWER);
    await plugin.save();
    restore();
    assert.ok(synced(plugin).includes(NEWER), synced(plugin));
    await notLost(app, plugin._data, "openai", NEWER);
  });

  await t("N1 guard: a key whose secret was not written stays in data.json", async () => {
    const { app, data } = await established();
    const { plugin } = await setup(data, app);
    const restore = failing(app);
    const set = app.secretStorage.setSecret;
    app.secretStorage.setSecret = () => { throw new Error("locked"); };
    plugin.keyTyped("openai", NEWER);
    await plugin.save();
    restore();
    app.secretStorage.setSecret = set;
    assert.ok(synced(plugin).includes(NEWER), synced(plugin));
    await notLost(app, plugin._data, "openai", NEWER);
  });

  await t("N1 guard: what an earlier failed save found safe is not reused when the record on disk cannot be read", async () => {
    const { app, data } = await established();
    const { plugin } = await setup(data, app);
    let restore = failing(app);
    plugin.keyTyped("openai", NEWER);
    await plugin.save();
    assert.ok(!synced(plugin).includes(NEWER), "safe then: in the secret storage, listed on disk");
    restore();
    restore = failing(app, { load: true });
    plugin.keyTyped("openai", "");
    await plugin.save(); // empties the secret
    const set = app.secretStorage.setSecret;
    app.secretStorage.setSecret = () => { throw new Error("locked"); };
    plugin.keyTyped("openai", NEWER);
    await plugin.save();
    restore();
    app.secretStorage.setSecret = set;
    assert.ok(synced(plugin).includes(NEWER), synced(plugin));
    await notLost(app, plugin._data, "openai", NEWER);
  });

  await t("N1: a typed key that secret storage kept stays out of data.json when the device save fails", async () => {
    const { app, data } = await established();
    const { plugin } = await setup(data, app);
    const save = app.saveLocalStorage;
    app.saveLocalStorage = (k, v) => { if (k === DEVICE_KEY) throw new Error("QuotaExceededError"); return save(k, v); };
    plugin.keyTyped("openai", NEWER);
    await plugin.save();
    assert.strictEqual(secret(app, idOf("openai")), NEWER, "in secret storage");
    assert.ok(!synced(plugin).includes(NEWER), synced(plugin));
    app.saveLocalStorage = save;
    const again = await setup(plugin._data, app);
    assert.deepStrictEqual(again.plugin.settings.llmApiKeys, { openai: NEWER }, "still there after a restart");
  });

  await t("N1: without secret storage, a failed device save still keeps the typed key in data.json", async () => {
    const app = makeApp();
    const { plugin } = await setup({ llm: true, llmProvider: "openai" }, app);
    await plugin.save();
    const save = app.saveLocalStorage;
    app.saveLocalStorage = (k, v) => { if (k === DEVICE_KEY) throw new Error("QuotaExceededError"); return save(k, v); };
    plugin.keyTyped("openai", NEWER);
    await plugin.save();
    assert.ok(synced(plugin).includes(NEWER), "the fallback: nowhere else to keep it");
  });

  await t("N1: a secret storage that did not keep the typed key still falls back to data.json", async () => {
    const { app, data } = await established();
    const { plugin } = await setup(data, app);
    const save = app.saveLocalStorage;
    app.saveLocalStorage = (k, v) => { if (k === DEVICE_KEY) throw new Error("QuotaExceededError"); return save(k, v); };
    app.secretStorage.setSecret = () => { throw new Error("locked"); };
    plugin.keyTyped("openai", NEWER);
    await plugin.save();
    assert.ok(synced(plugin).includes(NEWER), "the fallback");
  });

  console.log(`sec-05b: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.log("CRASH", e); process.exit(1); });
