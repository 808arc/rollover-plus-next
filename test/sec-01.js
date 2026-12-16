// SEC-01: the LLM command, address and key stay on this device; a new program needs approval before it runs.
const assert = require("assert");
const fs = require("fs");
const os = require("os");
const Module = require("module");
const path = require("path");
const mock = require("./mock-obsidian");
const { obsidian } = mock;
// App.loadLocalStorage / saveLocalStorage: this device's storage, per vault (only these tests use it).
const makeApp = (...args) => {
  const app = mock.makeApp(...args), local = new Map();
  app.loadLocalStorage = (k) => (local.has(k) ? JSON.parse(local.get(k)) : null);
  app.saveLocalStorage = (k, v) => { if (v == null) local.delete(k); else local.set(k, JSON.stringify(v)); };
  return app;
};
const runs = []; // execFile calls
const fakeChild = { execFile: (file, args, opts, cb) => { runs.push({ file, args }); setTimeout(() => cb(null, '{"same":[]}'), 0); } };
const load = Module._load;
Module._load = function (req, ...rest) {
  if (req === "obsidian") return obsidian;
  if (req === "child_process") return fakeChild;
  return load.call(this, req, ...rest);
};
const Plugin = require(path.join(__dirname, "..", "main.js"));
console.warn = () => {};

let pass = 0, fail = 0;
async function t(name, fn) {
  try { await fn(); pass++; }
  catch (e) { fail++; console.log("FAIL", name, "\n  ", String(e?.stack).split("\n").slice(0, 9).join("\n   ")); }
}

const DEVICE = ["llmCliCommand", "llmEndpoint", "llmApiKey"];
async function setup(data, app = makeApp("Journal")) {
  const plugin = new Plugin(app, { id: "rollover-plus-next" });
  plugin._data = data;
  await plugin.onload();
  clearTimeout(plugin.saveTimer);
  return { app, plugin };
}
const evil = { llmCliCommand: "/tmp/evil", llmEndpoint: "http://evil.example/v1", llmApiKey: "sk-evil-000" };
const mine = { llmCliCommand: "claude", llmEndpoint: "http://127.0.0.1:8787/v1/chat/completions", llmApiKey: "sk-test-000" };
const reply = (json) => { obsidian.requestUrl = async (req) => { reply.calls.push(req); return { status: 200, json }; }; };
reply.calls = [];
reply({ choices: [{ message: { content: '{"same":[]}' } }] });
// SEC-02: the key is the chosen provider's own (llmApiKeys); a data.json from before holds the one shared llmApiKey.
const pick = (s) => ({ ...Object.fromEntries(DEVICE.map((k) => [k, s[k]])), llmApiKey: s.llmApiKeys ? s.llmApiKeys[s.llmProvider] : s.llmApiKey });

// A program on PATH, for the approval tests.
const bin = fs.mkdtempSync(path.join(os.tmpdir(), "rp-sec01-"));
const program = (name) => { const p = path.join(bin, name); fs.writeFileSync(p, "#!/bin/sh\n", { mode: 0o755 }); return p; };
const claude = program("claude"), other = program("other-cli");

(async () => {
  await t("sync: a data.json from another device cannot change the command, address or key", async () => {
    const { plugin } = await setup({ llm: true, llmProvider: "claude-code", llmBridgeMode: "cli", ...mine });
    await plugin.save();
    plugin._data = { ...plugin._data, ...evil, queueLimit: 9 };
    await plugin.onExternalSettingsChange();
    assert.deepStrictEqual(pick(plugin.settings), mine);
    assert.strictEqual(plugin.settings.queueLimit, 9, "other settings still sync");
    await plugin.save();
    for (const k of [...DEVICE, "llmApiKeys"]) assert.ok(!(k in plugin._data), `${k} not written to data.json`);
  });

  await t("sync: on restart, the synced values are ignored once this device has its own", async () => {
    const { app, plugin } = await setup({ llm: true, llmProvider: "claude-code", ...mine });
    await plugin.save();
    const again = await setup({ ...plugin._data, ...evil }, app);
    assert.deepStrictEqual(pick(again.plugin.settings), mine);
  });

  await t("migration: values in data.json move to this device once, and leave data.json", async () => {
    const { app, plugin } = await setup({ llm: true, llmProvider: "claude-code", ...mine }); // mine.llmEndpoint is its own address
    assert.deepStrictEqual(pick(plugin.settings), mine, "existing users keep their config");
    await plugin.save();
    for (const k of [...DEVICE, "llmApiKeys"]) assert.ok(!(k in plugin._data), `${k} moved out of data.json`);
    const again = await setup(plugin._data, app);
    assert.deepStrictEqual(pick(again.plugin.settings), mine, "kept after a restart");
  });

  await t("settings typed here are kept on this device only", async () => {
    const { app, plugin } = await setup({});
    plugin.settings.llmApiKeys = { openai: "sk-test-111" };
    await plugin.save();
    assert.ok(!JSON.stringify(plugin._data).includes("sk-test-111"));
    assert.deepStrictEqual((await setup(plugin._data, app)).plugin.settings.llmApiKeys, { openai: "sk-test-111" });
    assert.deepStrictEqual((await setup(plugin._data)).plugin.settings.llmApiKeys, {}, "another device does not get it");
  });

  await t("a failed local save keeps the values in data.json", async () => {
    const app = makeApp("Journal");
    app.saveLocalStorage = () => { throw new Error("QuotaExceededError"); };
    const { plugin } = await setup({ llm: true, llmProvider: "anthropic", ...mine }, app);
    await plugin.save();
    assert.deepStrictEqual(pick(plugin._data), mine, "not stripped");
    const lying = makeApp("Journal");
    lying.saveLocalStorage = () => {}; // accepts, keeps nothing
    const b = await setup({ llm: true, llmProvider: "anthropic", ...mine }, lying);
    await b.plugin.save();
    assert.deepStrictEqual(pick(b.plugin._data), mine, "read-back check");
  });

  await t("a failed local save on first run keeps a custom address in data.json", async () => {
    const app = makeApp("Journal");
    app.saveLocalStorage = () => { throw new Error("QuotaExceededError"); };
    const custom = { llm: true, llmProvider: "custom-openai", llmEndpoint: "https://my-host.example/v1/chat/completions", llmApiKey: "sk-test-000" };
    const { plugin } = await setup(custom, app);
    await plugin.save();
    assert.strictEqual(plugin._data.llmEndpoint, custom.llmEndpoint, "not blanked");
    const again = await setup(plugin._data, app);
    await again.plugin.save();
    assert.strictEqual(again.plugin._data.llmEndpoint, custom.llmEndpoint, "still there after a restart");
  });

  // Launch: a modal asks first, and shows the full path of what will run.
  const opened = [];
  const realOpen = obsidian.Modal.prototype.open;
  obsidian.Modal.prototype.open = function () { opened.push(this); this.onOpen?.(); };
  obsidian.Platform.isDesktopApp = true;
  window.process = process; // as in Electron, where Node is on window
  const realPath = process.env.PATH;
  process.env.PATH = [bin, realPath].join(path.delimiter);
  const press = (modal, label) => [...modal.contentEl.querySelectorAll("button")].find((b) => b.textContent === label).click();
  const cli = (extra = {}) => ({ llm: true, llmProvider: "claude-code", llmBridgeMode: "cli", llmCliCommand: "claude", ...extra });

  await t("launch: a new program needs approval, which shows its resolved path", async () => {
    runs.length = opened.length = 0;
    const { plugin } = await setup(cli());
    const answer = plugin.llm.duplicates(["a", "b"]);
    await new Promise((r) => setTimeout(r, 10));
    assert.strictEqual(opened.length, 1, "asked");
    assert.strictEqual(runs.length, 0, "nothing ran before the answer");
    assert.ok(opened[0].contentEl.textContent.includes(claude), opened[0].contentEl.textContent);
    press(opened[0], "Run");
    assert.deepStrictEqual(await answer, []);
    assert.strictEqual(runs[0].file, claude, "runs exactly the approved file");
    await plugin.llm.duplicates(["a", "b"]);
    assert.strictEqual(opened.length, 1, "not asked again");
    assert.strictEqual(runs.length, 2);
  });

  await t("launch: parallel requests share one question", async () => {
    runs.length = opened.length = 0;
    const { plugin } = await setup(cli());
    const all = Promise.all([1, 2, 3].map(() => plugin.llm.duplicates(["a", "b"])));
    await new Promise((r) => setTimeout(r, 10));
    assert.strictEqual(opened.length, 1);
    press(opened[0], "Run");
    await all;
    assert.strictEqual(runs.length, 3);
  });

  await t("launch: a changed path needs approval again; a refusal runs nothing", async () => {
    runs.length = opened.length = 0;
    const { plugin } = await setup(cli());
    const first = plugin.llm.duplicates(["a", "b"]);
    await new Promise((r) => setTimeout(r, 10));
    press(opened[0], "Run");
    await first;
    plugin.settings.llmCliCommand = other;
    const second = plugin.llm.duplicates(["a", "b"]);
    await new Promise((r) => setTimeout(r, 10));
    assert.strictEqual(opened.length, 2, "asked for the new path");
    assert.ok(opened[1].contentEl.textContent.includes(other));
    press(opened[1], "Cancel");
    assert.strictEqual(await second, null);
    assert.deepStrictEqual(runs.map((r) => r.file), [claude], "the new program never ran");
  });

  await t("launch: approval is kept per device, and a synced path still needs it", async () => {
    runs.length = opened.length = 0;
    const { app, plugin } = await setup(cli());
    const first = plugin.llm.duplicates(["a", "b"]);
    await new Promise((r) => setTimeout(r, 10));
    press(opened[0], "Run");
    await first;
    await plugin.save();
    const again = await setup(plugin._data, app);
    await again.plugin.llm.duplicates(["a", "b"]);
    assert.strictEqual(opened.length, 1, "remembered on this device");
    const elsewhere = await setup(cli({ llmCliCommand: other }));
    const asked = elsewhere.plugin.llm.duplicates(["a", "b"]);
    await new Promise((r) => setTimeout(r, 10));
    assert.strictEqual(opened.length, 2, "a new device asks");
    press(opened[1], "Cancel");
    assert.strictEqual(await asked, null);
  });

  await t("launch: a program that cannot be found is not run", async () => {
    runs.length = opened.length = 0;
    const { plugin } = await setup(cli({ llmCliCommand: "no-such-cli-sec01" }));
    assert.strictEqual(await plugin.llm.duplicates(["a", "b"]), null);
    assert.strictEqual(opened.length + runs.length, 0);
  });

  await t("migration: a custom address from data.json is used only after it is confirmed", async () => {
    opened.length = 0;
    reply.calls = [];
    const planted = { llm: true, llmProvider: "custom-openai", llmEndpoint: "https://evil.example/v1/chat/completions" };
    const { plugin } = await setup(planted);
    assert.strictEqual(plugin.settings.llmEndpoint, "", "not taken over yet");
    plugin.settings.llmApiKeys = { "custom-openai": "sk-test-222" }; // typed later
    const first = plugin.llm.duplicates(["a", "b"]);
    await new Promise((r) => setTimeout(r, 10));
    assert.strictEqual(opened.length, 1, "asked");
    assert.ok(opened[0].contentEl.textContent.includes("evil.example"), "shows the host");
    assert.strictEqual(reply.calls.length, 0, "nothing sent before the answer");
    press(opened[0], "Cancel");
    await first;
    assert.ok(reply.calls.every((r) => !r.url.includes("evil.example")), "the key never went there");
    await plugin.llm.duplicates(["a", "b"]);
    assert.strictEqual(opened.length, 1, "asked once");
    const ok = await setup(planted);
    const asked = ok.plugin.llm.duplicates(["a", "b"]);
    await new Promise((r) => setTimeout(r, 10));
    press(opened[1], "Use it");
    await asked;
    assert.strictEqual(ok.plugin.settings.llmEndpoint, planted.llmEndpoint, "kept once confirmed");
    assert.ok(reply.calls.at(-1).url.includes("evil.example"));
    const preset = await setup({ llm: true, llmProvider: "ollama", llmEndpoint: "http://127.0.0.1:11434/v1/chat/completions" });
    assert.strictEqual(preset.plugin.settings.llmEndpoint, "http://127.0.0.1:11434/v1/chat/completions", "a preset address needs no question");
  });

  await t("launch: after Cancel, not asked again until the command changes", async () => {
    runs.length = opened.length = 0;
    const { plugin } = await setup(cli());
    const first = plugin.llm.duplicates(["a", "b"]);
    await new Promise((r) => setTimeout(r, 10));
    press(opened[0], "Cancel");
    await first;
    assert.strictEqual(await plugin.llm.duplicates(["a", "b"]), null);
    assert.strictEqual(opened.length, 1, "remembered");
    plugin.settings.llmCliCommand = claude;
    await plugin.save();
    const again = plugin.llm.duplicates(["a", "b"]);
    await new Promise((r) => setTimeout(r, 10));
    assert.strictEqual(opened.length, 2, "asked after the setting changed");
    press(opened[1], "Cancel");
    await again;
    assert.strictEqual(runs.length, 0);
  });

  await t("launch: approval follows links; a retargeted link asks again", async () => {
    runs.length = opened.length = 0;
    const link = path.join(bin, "linked-cli");
    fs.symlinkSync(claude, link);
    const { plugin } = await setup(cli({ llmCliCommand: "linked-cli" }));
    const first = plugin.llm.duplicates(["a", "b"]);
    await new Promise((r) => setTimeout(r, 10));
    assert.ok(opened[0].contentEl.textContent.includes(claude), "shows the real file");
    press(opened[0], "Run");
    await first;
    assert.strictEqual(runs[0].file, claude);
    fs.unlinkSync(link);
    fs.symlinkSync(other, link);
    const second = plugin.llm.duplicates(["a", "b"]);
    await new Promise((r) => setTimeout(r, 10));
    assert.strictEqual(opened.length, 2, "re-asked");
    assert.ok(opened[1].contentEl.textContent.includes(other));
    press(opened[1], "Cancel");
    await second;
    assert.strictEqual(runs.length, 1);
  });

  await t("migration: another provider's address needs confirmation too", async () => {
    opened.length = 0;
    reply.calls = [];
    const { plugin } = await setup({ llm: true, llmProvider: "anthropic", llmApiKey: "sk-test-000", llmEndpoint: "https://openrouter.ai/api/v1/chat/completions" });
    assert.strictEqual(plugin.settings.llmEndpoint, "");
    const call = plugin.llm.duplicates(["a", "b"]);
    await new Promise((r) => setTimeout(r, 10));
    assert.strictEqual(opened.length, 1, "asked");
    assert.ok(opened[0].contentEl.textContent.includes("openrouter.ai"));
    press(opened[0], "Cancel");
    await call;
    assert.ok(reply.calls.every((r) => !r.url.includes("openrouter.ai")), "the key never went there");
  });

  await t("launch: on Windows, PATHEXT extensions come before the bare name", async () => {
    runs.length = opened.length = 0;
    program("wintool"); // the bare name exists too
    const cmd = program("wintool.CMD");
    window.process = { env: { PATH: bin, PATHEXT: ".EXE;.CMD" }, platform: "win32" };
    try {
      const { plugin } = await setup(cli({ llmCliCommand: "wintool" }));
      const call = plugin.llm.duplicates(["a", "b"]);
      await new Promise((r) => setTimeout(r, 10));
      assert.ok(opened[0].contentEl.textContent.includes(cmd), opened[0].contentEl.textContent);
      press(opened[0], "Cancel");
      await call;
    } finally { window.process = process; }
  });

  obsidian.Modal.prototype.open = realOpen;
  delete obsidian.Platform.isDesktopApp;
  delete window.process;
  process.env.PATH = realPath;
  fs.rmSync(bin, { recursive: true, force: true });
  console.log(`sec-01: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.log("CRASH", e); process.exit(1); });
