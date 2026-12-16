// DAT-02: typed commands ("cancel …", "move … to …") match whole words only, ask when more than one task fits,
// and are off for new installs while existing installs keep what they had.
const assert = require("assert");
const Module = require("module");
const path = require("path");
const { obsidian, makeApp, notices } = require("./mock-obsidian");
const load = Module._load;
Module._load = function (req, ...rest) { return req === "obsidian" ? obsidian : load.call(this, req, ...rest); };
const Plugin = require(path.join(__dirname, "..", "main.js"));
const { matchTask, matchTasks, detectCommand } = Plugin.helpers;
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

async function setup(tasks = "## Tasks\n", data = { futureCommands: true }) {
  const app = makeApp("Journal");
  await app.vault.createFolder("Journal");
  await app.vault.createFolder("RolloverPlus");
  await app.vault.create(TF, tasks);
  await app.vault.create(NOTE, "");
  const plugin = new Plugin(app, { id: "rollover-plus-next" });
  plugin._data = data;
  await plugin.onload();
  plugin.notify = () => {};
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
  return { app, plugin, type, tasks: () => app.vault.get(TF) };
}

(async () => {
  await t("DAT-02 match: a short prefix does not match a longer word", () => {
    const items = [{ title: "gymnastics class" }, { title: "calligraphy lesson" }];
    assert.strictEqual(matchTask("gym", items), null);
    assert.strictEqual(matchTask("gymn", items), null);
    assert.strictEqual(matchTask("call", items), null);
    assert.strictEqual(matchTask("calli", items), null);
  });
  await t("DAT-02 match: whole words run directly, Latin and non-Latin, NFC and case folded", () => {
    assert.ok(matchTask("gym", [{ title: "gym class" }]));
    assert.ok(matchTask("Dentist", [{ title: "call the DENTIST" }]));
    assert.ok(matchTask("врача", [{ title: "Врача вызвать" }]), "RU");
    assert.ok(matchTask("лікаря", [{ title: "лікаря" }]), "UK");
    assert.ok(matchTask("raport", [{ title: "raport kwartalny" }]), "PL");
    assert.ok(matchTask("רופא", [{ title: "רופא שיניים" }]), "HE whole word");
    assert.ok(matchTask("cafe\u0301", [{ title: "caf\u00e9 meeting" }]), "NFC");
  });
  await t("DAT-02 match: a fit only by the ending rule never runs directly, but is offered", () => {
    for (const [query, titles] of [
      ["plan", ["plant watering", "planet documentary"]], ["rent", ["rental car return"]], ["plans", ["plane tickets"]],
      ["cart", ["carton"]], ["read", ["ready"]], ["class", ["classic"]], ["sign", ["signal"]],
      ["врача", ["врач в 10"]], ["лікаря", ["лікар"]], ["raportu", ["raport kwartalny"]],
    ]) {
      const items = titles.map((title) => ({ title }));
      assert.strictEqual(matchTask(query, items), null, query);
      assert.deepStrictEqual(matchTasks(query, items), items, query);
    }
    assert.deepStrictEqual(matchTasks("врач", [{ title: "врачебная комиссия" }]), [], "RU prefix of a longer word");
    assert.deepStrictEqual(matchTasks("rap", [{ title: "raport" }]), []);
    assert.deepStrictEqual(matchTasks("רופ", [{ title: "רופא שיניים" }]), [], "HE prefix");
  });
  await t("DAT-02 match: every candidate is returned, a lone one is chosen, several are not", () => {
    const items = [{ title: "dentist Anna" }, { title: "dentist Ben" }, { title: "milk" }];
    assert.deepStrictEqual(matchTasks("dentist", items), items.slice(0, 2));
    assert.strictEqual(matchTask("dentist", items), null);
    assert.strictEqual(matchTask("dentist Ben", items), items[1]);
    assert.deepStrictEqual(matchTasks("bread", items), []);
  });

  await t("DAT-02 typed: cancel gym leaves gymnastics class alone", async () => {
    const start = `## Tasks\n- [ ] gymnastics class [scheduled:: ${D(5)}]\n`;
    const { type, tasks } = await setup(start);
    await type(NOTE, ["x", "- [ ] cancel gym"]);
    assert.ok(tasks().includes(`- [ ] gymnastics class [scheduled:: ${D(5)}]`), tasks());
    assert.ok(!tasks().includes("[cancelled::"), tasks());
  });
  await t("DAT-02 typed: two candidates ask; the chosen one is changed", async () => {
    const start = `## Tasks\n- [ ] dentist Anna [scheduled:: ${D(5)}]\n- [ ] dentist Ben [scheduled:: ${D(6)}]\n`;
    const { plugin, type, tasks } = await setup(start);
    const asked = [];
    plugin.pickTask = async (candidates) => { asked.push(candidates.map((c) => c.title)); return candidates[1]; };
    const lines = await type(NOTE, ["x", "- [ ] move dentist to tomorrow"]);
    assert.deepStrictEqual(asked, [["dentist Anna", "dentist Ben"]]);
    assert.ok(tasks().includes(`- [ ] dentist Anna [scheduled:: ${D(5)}]`), tasks());
    assert.ok(tasks().includes(`- [ ] dentist Ben [scheduled:: ${D(1)}]`), tasks());
    assert.ok(!lines.join().includes("move dentist"));
  });
  await t("DAT-02 typed: two candidates, pick dismissed: nothing changes, the typed line stays", async () => {
    const start = `## Tasks\n- [ ] dentist Anna [scheduled:: ${D(5)}]\n- [ ] dentist Ben [scheduled:: ${D(6)}]\n`;
    const { plugin, type, tasks, app } = await setup(start);
    plugin.pickTask = async () => null;
    await type(NOTE, ["x", "- [ ] cancel dentist"]);
    assert.strictEqual(tasks(), start);
    assert.ok(app.vault.get(NOTE).includes("- [ ] cancel dentist"));
  });
  await t("DAT-02 quick capture: two candidates ask; dismissed does nothing", async () => {
    const start = `## Tasks\n- [ ] dentist Anna [scheduled:: ${D(5)}]\n- [ ] dentist Ben [scheduled:: ${D(6)}]\n`;
    const { plugin, tasks } = await setup(start);
    let asked = 0;
    plugin.pickTask = async () => { asked++; return null; };
    await plugin.quickCapture("cancel dentist");
    assert.strictEqual(asked, 1);
    assert.strictEqual(tasks(), start);
    plugin.pickTask = async (c) => c[0];
    await plugin.quickCapture("cancel dentist");
    assert.ok(tasks().includes(`- [-] dentist Anna [scheduled:: ${D(5)}] [cancelled:: ${TODAY}]`), tasks());
  });

  await t("DAT-02 typed: an ending-rule fit asks even when it is the only one; closing changes nothing", async () => {
    for (const [held, typed] of [
      [["plant watering", "planet documentary"], "cancel plan"],
      [["rental car return"], "move rent to tomorrow"],
      [["plane tickets"], "cancel plans"],
      [["carton"], "cancel cart"], [["ready"], "cancel read"], [["classic"], "cancel class"], [["signal"], "cancel sign"],
    ]) {
      const start = `## Tasks\n${held.map((h, i) => `- [ ] ${h} [scheduled:: ${D(5 + i)}]`).join("\n")}\n`;
      const { plugin, type, tasks, app } = await setup(start);
      const asked = [];
      plugin.pickTask = async (candidates) => { asked.push(candidates.map((c) => c.title)); return null; };
      await type(NOTE, ["x", `- [ ] ${typed}`]);
      assert.deepStrictEqual(asked, [held], typed);
      assert.strictEqual(tasks(), start, typed);
      assert.ok(app.vault.get(NOTE).includes(`- [ ] ${typed}`), typed);
    }
  });
  await t("DAT-02 typed: a partial share runs only if every typed word is a whole word of the task", async () => {
    for (const [held, typed] of [["plant dinner friday", "cancel plan dinner friday"], ["rental check", "move rent check to monday"]]) {
      const start = `## Tasks\n- [ ] ${held} [scheduled:: ${D(5)}]\n`;
      const { plugin, type, tasks } = await setup(start);
      const asked = [];
      plugin.pickTask = async (candidates) => { asked.push(candidates.map((c) => c.title)); return null; };
      await type(NOTE, ["x", `- [ ] ${typed}`]);
      assert.deepStrictEqual(asked, [[held]], typed);
      assert.strictEqual(tasks(), start, typed);
      assert.strictEqual(matchTask(typed.replace(/^(cancel|move) | to monday$/g, ""), [{ title: held }]), null, typed);
    }
    assert.ok(matchTask("dinner friday", [{ title: "plant dinner friday" }]), "every word whole: direct");
  });
  await t("DAT-02 detect: NFD-typed command words are found", () => {
    assert.deepStrictEqual(detectCommand("usun\u0301 zadanie", "2026-12-13"), { mode: "cancel", query: "zadanie" });
  });
  await t("DAT-02 typed: inflected forms still work through the list", async () => {
    for (const [held, typed] of [["врач", "отмени врача"], ["raport", "anuluj raportu"]]) {
      const start = `## Tasks\n- [ ] ${held} [scheduled:: ${D(5)}]\n`;
      const { plugin, type, tasks } = await setup(start);
      let asked = 0;
      plugin.pickTask = async (candidates) => { asked++; return candidates[0]; };
      const lines = await type(NOTE, ["x", `- [ ] ${typed}`]);
      assert.strictEqual(asked, 1, typed);
      assert.ok(tasks().includes(`- [-] ${held} [scheduled:: ${D(5)}] [cancelled:: ${TODAY}]`), tasks());
      assert.ok(!lines.join().includes(typed));
    }
  });
  await t("DAT-02 typed: one exact fit runs without asking", async () => {
    const { plugin, type, tasks } = await setup(`## Tasks\n- [ ] dentist [scheduled:: ${D(5)}]\n`);
    plugin.pickTask = async () => { throw new Error("asked"); };
    await type(NOTE, ["x", "- [ ] cancel dentist"]);
    assert.ok(tasks().includes(`[cancelled:: ${TODAY}]`), tasks());
  });
  const two = `## Tasks\n- [ ] dentist Anna [scheduled:: ${D(5)}]\n- [ ] dentist Ben [scheduled:: ${D(6)}]\n`;
  await t("DAT-02 race: lines added above the typed line while the list is open: it is found again", async () => {
    const { plugin, type, tasks, app } = await setup(two);
    const lines = ["x", "- [ ] cancel dentist"];
    plugin.pickTask = async (c) => { lines.splice(0, 0, "new", "more"); app.vault.set(NOTE, lines.join("\n")); return c[0]; };
    await type(NOTE, lines);
    assert.ok(tasks().includes(`- [-] dentist Anna [scheduled:: ${D(5)}] [cancelled:: ${TODAY}]`), tasks());
    assert.deepStrictEqual(lines, ["new", "more", "x", ""]);
  });
  await t("DAT-02 race: typed line gone while the list is open: nothing changes, it is not filed as a task", async () => {
    const { plugin, type, tasks, app } = await setup(two);
    const lines = ["x", "- [ ] cancel dentist"];
    plugin.pickTask = async (c) => { lines.splice(1, 1, "- [ ] cancel dentist now"); app.vault.set(NOTE, lines.join("\n")); return c[0]; };
    notices.length = 0;
    await type(NOTE, lines);
    assert.strictEqual(tasks(), two);
    assert.ok(notices.some((n) => /changed/.test(n)), notices.join("|"));
  });
  await t("DAT-02 race: held task in the same note gone while the list is open: nothing changes", async () => {
    const { plugin, type, tasks } = await setup();
    const lines = ["## Tasks", `- [ ] dentist Anna [scheduled:: ${D(5)}]`, `- [ ] dentist Ben [scheduled:: ${D(6)}]`, "- [ ] cancel dentist"];
    plugin.pickTask = async (c) => { lines.splice(1, 1); return c[0]; };
    notices.length = 0;
    await type(TF, lines);
    assert.ok(lines.includes(`- [ ] dentist Ben [scheduled:: ${D(6)}]`), lines.join("|"));
    assert.ok(lines.includes("- [ ] cancel dentist"), lines.join("|"));
    assert.ok(!lines.join().includes("cancelled::"), lines.join("|"));
    assert.ok(notices.some((n) => /changed/.test(n)), notices.join("|"));
  });
  await t("DAT-02 list rows: the note name is added when the same task is in more than one note", async () => {
    const { plugin } = await setup();
    const f = (path) => ({ path, basename: path.split("/").pop().replace(/\.md$/, "") });
    const rows = plugin.pickRows([
      { title: "dentist", scheduled: D(5), file: f(TF) }, { title: "dentist", scheduled: D(5), file: f(NOTE) }, { title: "milk", scheduled: D(6), file: f(NOTE) },
    ]).map((r) => r.text);
    assert.deepStrictEqual(rows, [`dentist (${D(5)}, Tasks)`, `dentist (${D(5)}, ${TODAY})`, `milk (${D(6)})`]);
  });
  await t("DAT-02 quick capture: closing the list reopens the input with the typed text", async () => {
    const { plugin, tasks } = await setup(two);
    const reopened = [];
    plugin.pickTask = async () => null;
    plugin.openQuickCapture = (text) => reopened.push(text);
    await plugin.quickCapture("cancel dentist");
    assert.deepStrictEqual(reopened, ["cancel dentist"]);
    assert.strictEqual(tasks(), two);
  });

  await t("DAT-02 default: new install (no data.json) has typed commands off", async () => {
    const start = `## Tasks\n- [ ] dentist [scheduled:: ${D(5)}]\n`;
    const { plugin, type, tasks } = await setup(start, null);
    assert.strictEqual(plugin.settings.futureCommands, false);
    await type(NOTE, ["x", "- [ ] cancel dentist"]);
    assert.ok(tasks().includes(`- [ ] dentist [scheduled:: ${D(5)}]`) && tasks().includes("- [ ] cancel dentist"), tasks());
  });
  await t("DAT-02 migration: existing install without the key keeps commands on, and it is saved", async () => {
    const data = { templateHeading: "### Tasks", _state: { wins: [], events: [] } };
    const { plugin } = await setup("## Tasks\n", data);
    assert.strictEqual(plugin.settings.futureCommands, true);
    assert.strictEqual(plugin._data.futureCommands, true);
    assert.strictEqual(plugin._data.templateHeading, "### Tasks", "other saved values untouched");
    assert.deepStrictEqual(plugin._data._state, { wins: [], events: [] });
  });
  await t("DAT-02 migration: existing install with the key keeps its value", async () => {
    for (const v of [true, false]) {
      const { plugin } = await setup("## Tasks\n", { futureCommands: v });
      assert.strictEqual(plugin.settings.futureCommands, v);
      assert.deepStrictEqual(plugin._data, { futureCommands: v });
    }
  });

  await t("DAT-02 migration: legacy settings/features blocks", async () => {
    let { plugin } = await setup("## Tasks\n", { settings: { templateHeading: "### T" } });
    assert.strictEqual(plugin.settings.futureCommands, true, "1.0 settings without the key");
    assert.strictEqual(plugin._data.futureCommands, true);
    ({ plugin } = await setup("## Tasks\n", { settings: { futureCommands: false } }));
    assert.strictEqual(plugin.settings.futureCommands, false, "1.0 settings with the key");
    assert.ok(!("futureCommands" in plugin._data));
    ({ plugin } = await setup("## Tasks\n", { features: { futureCommands: false } }));
    assert.strictEqual(plugin.settings.futureCommands, false, "4.0 features with the key");
    ({ plugin } = await setup("## Tasks\n", { features: { dashboard: true } }));
    assert.strictEqual(plugin.settings.futureCommands, true, "4.0 features without the key");
  });

  console.log(`dat-02: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.log("CRASH", e); process.exit(1); });
