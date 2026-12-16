// Shared setup for test/features/*.js: the obsidian mock, the built plugin, and helpers used by several suites.
const assert = require("assert");
const Module = require("module");
const path = require("path");
const { obsidian, makeApp, notices } = require("../mock-obsidian");
const load = Module._load;
Module._load = function (req, ...rest) { return req === "obsidian" ? obsidian : load.call(this, req, ...rest); };
const Plugin = require(path.join(__dirname, "..", "..", "main.js"));
const { parseTokens, nextOccurrence, rebuildBody, detectCommand, matchTask, buildGraph, categorize: categorizeT } = Plugin.helpers;
const D = (n) => obsidian.moment().add(n, "day").format("YYYY-MM-DD");
const TODAY = D(0);
const tick = (ms = 40) => new Promise((r) => setTimeout(r, ms));
const TF = "RolloverPlus/Tasks.md";
const NOTE = `Journal/${TODAY}.md`;
console.warn = () => {};


function fakeEditor(lines) {
  const ed = {
    cursor: { line: 0, ch: 0 },
    getLine: (n) => lines[n] ?? "",
    lineCount: () => lines.length,
    getValue: () => lines.join("\n"),
    getCursor: () => ed.cursor,
    offsetToPos(off) { const b = lines.join("\n").slice(0, off).split("\n"); return { line: b.length - 1, ch: b.at(-1).length }; },
    replaceRange(text, from, to = from) {
      const src = lines.join("\n");
      const off = (p) => lines.slice(0, p.line).reduce((s, l) => s + l.length + 1, 0) + p.ch;
      lines.splice(0, lines.length, ...(src.slice(0, off(from)) + text + src.slice(off(to))).split("\n"));
    },
  };
  return ed;
}

async function setup(tasks = "## Tasks\n", data = null) {
  const app = makeApp("Journal");
  await app.vault.createFolder("Journal");
  await app.vault.createFolder("RolloverPlus");
  await app.vault.create(TF, tasks);
  await app.vault.create(NOTE, "");
  const plugin = new Plugin(app, { id: "rollover-plus-next" });
  plugin._data = data;
  await plugin.onload();
  const el = document.body.createDiv();
  await plugin.processors["rollover-plus"]("", el, {});
  const type = async (p, lines) => {
    const file = app.vault.getAbstractFileByPath(p);
    app.vault.set(p, lines.join("\n"));
    const editor = fakeEditor(lines);
    app.workspace.emit("editor-change", editor, { file });
    lines.push(""); editor.cursor = { line: lines.length - 1, ch: 0 };
    app.workspace.emit("editor-change", editor, { file });
    await tick();
    return lines;
  };
  return { app, plugin, el, type, get: (p) => app.vault.get(p), tasks: () => app.vault.get(TF) };
}
const tickBox = async (cb, on = true) => { cb.checked = on; cb.dispatchEvent(new window.Event("change")); await tick(); };
const reply = (json, status = 200) => { obsidian.requestUrl = async (req) => { reply.calls.push(req); return { status, json }; }; reply.calls = []; };

const R = "2026-12-13"; // Sunday
const DAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
const open = async (body) => {
  const x = await setup();
  const lines = body.slice();
  const editor = fakeEditor(lines);
  const info = { file: x.app.vault.getAbstractFileByPath(NOTE) };
  x.app.vault.set(NOTE, lines.join("\n"));
  const edit = (line, text, added = 0) => {
    if (added) lines.splice(line, 0, text); else lines[line] = text;
    editor.cursor = { line, ch: text.length };
    x.app.workspace.emit("editor-change", editor, info);
  };
  const go = (line) => { editor.cursor = { line, ch: 0 }; x.app.workspace.emit("editor-selection-change", editor, info); };
  return { ...x, lines, editor, info, edit, go };
};
// ---- several devices, one data.json
const { mergeState } = Plugin.helpers;
const win = (key, ts, extra = {}) => ({ id: `w-${key}-${ts}`, day: TODAY, key, title: key, outcome: key, path: TF, ts, ...extra });
const keys = (s) => s.wins.map((w) => w.key).join();
const copy = (x) => JSON.parse(JSON.stringify(x));
// ---- finishing through the Tasks plugin
const withTasks = async (body, toggle, settings = {}) => {
  const x = await setup(`## Tasks\n${body}\n`, settings);
  const calls = [];
  x.app.plugins.plugins = { "obsidian-tasks-plugin": { apiV1: { executeToggleTaskDoneCommand: (line, path) => { calls.push([line, path]); return toggle(line); } } } };
  await x.plugin.renderers.values().next().value.fn();
  return { ...x, calls, lines: () => x.tasks().trim().split("\n").slice(1) };
};
const doneBy = (l) => `${l.replace("[ ]", "[x]")}  [completion:: ${TODAY}]`;
const claude = (o) => ({ content: [{ type: "thinking", thinking: "" }, { type: "text", text: `Here: ${JSON.stringify(o)}` }] });
// Answers both regeneration prompts from the numbered list, after a delay.
const llmServer = (opts = {}) => {
  const seen = { now: 0, most: 0, bodies: [] };
  obsidian.requestUrl = async (req) => {
    if (JSON.parse(req.body).system.includes("Find duplicates")) return { status: 200, json: claude({ same: [] }) };
    seen.bodies.push(JSON.parse(req.body));
    seen.most = Math.max(seen.most, ++seen.now);
    await tick(15);
    seen.now--;
    const { system, messages } = seen.bodies.at(-1) && JSON.parse(req.body);
    if (opts.fail?.(system)) return { status: 500, json: null };
    const range = system.match(/for tasks (\d+) to (\d+) only/);
    const count = messages[0].content.split("\n").length;
    const json = range
      ? { tasks: Array.from({ length: range[2] - range[1] + 1 }, (_, i) => ({ n: +range[1] + i, area: i % 2 ? "Vibes" : "home", spends: "yes", related: [1, 999, +range[1] + i] })) }
      : { wins: Array.from({ length: count }, (_, i) => ({ n: i + 1, outcome: `O${i}`, buff: `B${i}` })) };
    return { status: 200, json: claude(json) };
  };
  return seen;
};
const past = () => {
  const events = [], wins = [];
  for (let i = 0; i < 45; i++) {
    events.push({ ts: i + 1, day: D(-1), type: "completed", key: `t${i}`, title: `t${i}`, path: TF });
    wins.push({ id: `w${i}`, day: D(-1), key: `t${i}`, title: `t${i}`, outcome: i ? `t${i}` : "own effect", path: TF, ts: i + 1 });
  }
  return { llm: true, llmProvider: "anthropic", llmApiKey: "k", _state: { events, wins } };
};
const inWindow = async (el, n, fn) => {
  const { open, close } = obsidian.Modal.prototype;
  let modal;
  obsidian.Modal.prototype.open = function () { modal = this; document.body.append(this.contentEl); this.onOpen(); };
  obsidian.Modal.prototype.close = function () { this.onClose(); };
  try { el.querySelectorAll(".rp-more")[n].click(); await tick(); await fn(modal.contentEl); modal.close(); }
  finally { Object.assign(obsidian.Modal.prototype, { open, close }); }
};
const order = (el) => [...el.querySelectorAll(".rp-row .rp-text")].map((x) => x.textContent).join("");
// Drags row `from` to where row `to` is. Rows are 28px high.
const drag = async (el, from, to, type = "mouse", wait = 0) => {
  const rows = [...el.querySelectorAll(".rp-row")].map((x) => x.parentElement), list = rows[0].parentElement, item = rows[from];
  for (const r of rows) r.getBoundingClientRect = () => { const top = [...list.children].indexOf(r) * 28; return { top, height: 28, bottom: top + 28 }; };
  const fire = (name, y) => item.dispatchEvent(Object.assign(new window.Event(name, { bubbles: true, cancelable: true }), { clientX: 100, clientY: y, button: 0, pointerId: 1, pointerType: type }));
  fire("pointerdown", from * 28 + 14);
  await tick(wait);
  fire("pointermove", from * 28 + 14 + Math.sign(to - from) * 7);
  fire("pointermove", to * 28 + 14 + Math.sign(to - from) * 2);
  fire("pointerup", to * 28 + 14);
  item.querySelector(".rp-text").click();
  await tick();
};
const deletable = (app) => { // the mock vault has no delete
  app.vault.delete = async (f) => { app.vault.files.delete(f.path); const dir = app.vault.getAbstractFileByPath(f.path.split("/").slice(0, -1).join("/")); dir.children = dir.children.filter((x) => x !== f); };
};
const task = (...titles) => titles.map((title, i) => ({ ts: i + 1, day: TODAY, type: "created", key: title.toLowerCase(), title, path: TF }));
// Moves the clock to a local time (it keeps ticking from there), as faketime would; returns the undo.
// For tests whose fixtures are at a set hour of TODAY and must not be in the future.
const clockAt = (local) => {
  const Real = Date, off = obsidian.moment(local).valueOf() - Real.now();
  global.Date = class extends Real { constructor(...a) { if (a.length) super(...a); else super(Real.now() + off); } static now() { return Real.now() + off; } };
  return () => { global.Date = Real; };
};
const about = (...subjects) => ({ area: "Treats", spends: false, subjects });

// Runs one suite: `body(t)` registers tests with `await t(name, fn)`. Prints "<label>: N passed, M failed",
// exits 1 on any failure. TEST_NAMES=1 also prints each test name (used to compare suites).
function run(label, body) {
  let pass = 0, fail = 0;
  const t = async (name, fn) => {
    if (process.env.TEST_NAMES) console.log("TESTNAME\t" + name);
    try { await fn(); pass++; }
    catch (e) { fail++; console.log("FAIL", name, "\n  ", String(e?.stack).split("\n").slice(0, 9).join("\n   ")); }
  };
  // A test known to fail on current code: listed, not counted as a failure.
  t.skip = async (name, why) => { console.log("SKIP", name, "--", why); };
  (async () => {
    await body(t);
    console.log(`${label}: ${pass} passed, ${fail} failed`);
    process.exit(fail ? 1 : 0);
  })().catch((e) => { console.log("CRASH", e); process.exit(1); });
}

module.exports = { run, assert, obsidian, makeApp, notices, Plugin, parseTokens, nextOccurrence, rebuildBody, detectCommand, matchTask, buildGraph, categorizeT, D, TODAY, tick, TF, NOTE, fakeEditor, setup, tickBox, reply, R, DAYS, open, mergeState, win, keys, copy, withTasks, doneBy, claude, llmServer, past, inWindow, order, drag, deletable, task, about, clockAt };
