// Unit + end-to-end tests for Rollover Plus 5 against a mock Obsidian vault.
const assert = require("assert");
const Module = require("module");
const path = require("path");
const { obsidian, makeApp, notices } = require("./mock-obsidian");
const load = Module._load;
Module._load = function (req, ...rest) { return req === "obsidian" ? obsidian : load.call(this, req, ...rest); };
const Plugin = require(path.join(__dirname, "..", process.env.RP_MAIN || "main.js"));
const { parseTokens, parseTasks, nextOccurrence, splitSubtasks } = Plugin.helpers || {};
const m = obsidian.moment;
const D = (n) => m().add(n, "day").format("YYYY-MM-DD");
const TODAY = D(0), YDAY = D(-1);
process.on("unhandledRejection", (e) => {
  console.log("CRASH", e?.stack?.split("\n").slice(0, 3).join("\n "));
  if (process.env.RP_RESULTS) require("fs").writeFileSync(process.env.RP_RESULTS, JSON.stringify(results, null, 2));
  process.exit(1);
});
const tick = (ms = 30) => new Promise((r) => setTimeout(r, ms));

let pass = 0, fail = 0;
const results = {};
async function t(name, fn) {
  try { await fn(); pass++; results[name] = true; }
  catch (e) { fail++; results[name] = false; console.log("FAIL", name, "\n  ", String(e?.message).split("\n").slice(0, 6).join("\n   ")); }
}

function fakeEditor(lines) {
  const ed = {
    cursor: { line: 0, ch: 0 },
    getLine: (n) => lines[n] ?? "",
    setLine: (n, v) => { lines[n] = v; },
    lineCount: () => lines.length,
    getValue: () => lines.join("\n"),
    getCursor: () => ed.cursor,
    offsetToPos(off) {
      const before = lines.join("\n").slice(0, off).split("\n");
      return { line: before.length - 1, ch: before[before.length - 1].length };
    },
    replaceRange(text, from, to = from) {
      const src = lines.join("\n");
      const off = (p) => lines.slice(0, p.line).reduce((s, l) => s + l.length + 1, 0) + p.ch;
      lines.splice(0, lines.length, ...(src.slice(0, off(from)) + text + src.slice(off(to))).split("\n"));
    },
  };
  return ed;
}

(async () => {
  // ---------------------------------------------------------------- parser (fixed date: Sunday)
  const R = "2026-12-13";
  const cases = [
    ["buy bread @tomorrow !!", { title: "buy bread", scheduled: "2026-12-14", priority: "highest" }],
    ["купить хлеб @завтра", { title: "купить хлеб", scheduled: "2026-12-14" }],
    ["отчёт в пятницу", { title: "отчёт", scheduled: "2026-12-18" }],
    ["звіт у п’ятницю", { title: "звіт", scheduled: "2026-12-18" }],
    ["jutro basen", { title: "basen", scheduled: "2026-12-14" }],
    ["w piątek basen", { title: "basen", scheduled: "2026-12-18" }],
    ["מחר בדיקה", { title: "בדיקה", scheduled: "2026-12-14" }],
    ["call @monday !!!", { title: "call", scheduled: "2026-12-14", priority: "highest" }],
    ["next friday dentist", { title: "dentist", scheduled: "2026-12-18" }], ["next tuesday dentist", { title: "dentist", scheduled: "2026-12-22" }],
    ["pay @2026-12-20 !", { title: "pay", scheduled: "2026-12-20", priority: "high" }],
    ["gym every monday", { title: "gym", repeat: "every monday" }],
    ["спорт каждую среду", { title: "спорт", repeat: "every wednesday" }],
    ["vitamins @daily", { title: "vitamins", repeat: "every day" }],
    ["water plants every 3 days", { title: "water plants", repeat: "every 3 days" }],
    ["через 3 дня отчёт", { title: "отчёт", scheduled: "2026-12-16" }],
    ["za 2 dni raport", { title: "raport", scheduled: "2026-12-15" }],
    ["Sun cream buy", { title: "Sun cream buy", changed: false }],
    ["gas bill", { title: "gas bill", changed: false }],
    ["Wow!", { title: "Wow!", changed: false }],
    ["email a@b.com", { title: "email a@b.com", changed: false }],
  ];
  for (const [input, want] of cases) {
    await t(`parse: ${input}`, () => {
      const got = parseTokens(input, R);
      for (const [k, v] of Object.entries(want)) assert.strictEqual(got[k], v, `${input} → ${k}: ${JSON.stringify(got)}`);
    });
  }
  await t("splitSubtasks", () => {
    const eq = (a, b) => assert.deepStrictEqual(splitSubtasks(a), b, a);
    eq("call Anna, ask about rent", ["call Anna", "ask about rent"]);
    eq("Buy: eggs, milk, bread", ["Buy", "eggs", "milk", "bread"]);
    eq("купить: яйца, молоко", ["купить", "яйца", "молоко"]);
    eq("pay 1,200 rent", null);
    eq("pay 1,200 rent, call landlord", ["pay 1,200 rent", "call landlord"]);
    eq("RE: invoice", null);
    eq("10:30 call", null);
    eq("Buy: eggs", null);
    eq("just one task", null);
    eq("a,, b", ["a", "b"]);
  });
  await t("nextOccurrence", () => {
    assert.strictEqual(nextOccurrence("2026-01-31", "every month"), "2026-02-28");
    assert.strictEqual(nextOccurrence(R, "every monday"), "2026-12-14");
    assert.strictEqual(nextOccurrence(R, "every 2 weeks"), "2026-12-27");
    assert.strictEqual(nextOccurrence(R, "whenever"), null);
  });
  await t("parseTasks: blocks, children, fences, frontmatter", () => {
    const tasks = parseTasks(["---", "- [ ] fm", "---", "- [ ] a", "    note", "    - [x] sub", "", "```", "- [ ] code", "```", "- [/] b"].join("\n"), "xX-");
    assert.deepStrictEqual(tasks.map((x) => [x.title, x.line, x.end, x.status]), [["a", 3, 5, "todo"], ["b", 10, 10, "todo"]]);
    assert.strictEqual(tasks[0].children[0].status, "done");
  });

  // ---------------------------------------------------------------- end to end
  const app = makeApp("Journal");
  await app.vault.createFolder("Journal");
  await app.vault.create(`Journal/${D(-2)}.md`, "- [ ] older task\n");
  await app.vault.create(`Journal/${YDAY}.md`, [
    "# Day", "", "## Tasks", "- [ ] low task", "- [ ] urgent [priority:: high]", "    - [ ] sub one",
    `- [ ] future thing [scheduled:: ${D(5)}]`, "- [x] already done", "- [ ] ", "", "## Journal", "text",
  ].join("\n"));
  await app.vault.create(`Journal/${TODAY}.md`, ["# Today", "", "## Tasks", "", "```rollover-plus", "limit: 4", "```", "", "## Journal", ""].join("\n"));
  const plugin = new Plugin(app, { id: "rollover-plus" });
  await plugin.onload();
  await t("task file is the default", () => assert.strictEqual(plugin.settings.taskFile, "RolloverPlus/Tasks.md"));
  plugin.settings.taskFile = ""; // daily-note mode for the tests up to the task-file section
  const get = (p) => app.vault.get(p);
  const T = `Journal/${TODAY}.md`;

  await t("settings tab renders", async () => { await plugin.settingTab.display(); assert.ok(plugin.settingTab.containerEl.childElementCount > 15); });

  await t("rollover to today: previous note only, priority first, children, hold, empty removed", async () => {
    await plugin.rolloverToToday();
    const today = get(T), yday = get(`Journal/${YDAY}.md`);
    assert.ok(today.indexOf("- [ ] urgent") < today.indexOf("- [ ] low task"), today);
    assert.ok(today.includes("    - [ ] sub one") && !today.includes("future thing") && !today.includes("older task"));
    assert.ok(today.indexOf("low task") < today.indexOf("## Journal"), "under Tasks heading");
    assert.ok(/low task\n\n## Journal/.test(today), "blank line kept before next heading:\n" + today);
    assert.ok(yday.includes("future thing") && !yday.includes("low task") && !yday.includes("- [ ] \n"), yday);
    assert.ok(notices.at(-1).includes("2 tasks rolled over to today.") && notices.at(-1).includes("Undo"), notices.at(-1));
    assert.strictEqual(plugin.state.events.filter((e) => e.type === "rolled").length, 2);
  });

  await t("past week picks up older note", async () => {
    await plugin.rolloverToToday(7);
    assert.ok(get(T).includes("older task"));
  });

  const el = document.body.createDiv();
  const queueTexts = () => [...el.querySelectorAll(".rp-panel:first-child .rp-row .rp-text")].map((e) => e.textContent);
  await t("queue block: priority first, subtask row, wins empty", async () => {
    await plugin.processors["rollover-plus"]("limit: 4", el, {});
    assert.deepStrictEqual(queueTexts(), ["urgent", "low task", "older task"]);
    assert.ok(el.querySelector(".rp-sub") && el.textContent.includes("Nothing yet."));
  });

  await t("later rotates, file untouched", async () => {
    const before = get(T);
    el.querySelector("[aria-label='Later']").click();
    await tick();
    assert.deepStrictEqual(queueTexts(), ["low task", "older task", "urgent"]);
    assert.strictEqual(get(T), before);
  });

  await t("complete → [x] + completion, win, undo removes both", async () => {
    const cb = el.querySelector(".rp-row input");
    cb.checked = true; cb.dispatchEvent(new window.Event("change"));
    await tick(60);
    assert.ok(get(T).includes(`- [x] low task [completion:: ${TODAY}]`));
    assert.ok(el.querySelector(".rp-win"));
    await plugin.undo([{ file: app.vault.getAbstractFileByPath(T), content: get(T).replace(`- [x] low task [completion:: ${TODAY}]`, "- [ ] low task") }]);
    assert.strictEqual(plugin.state.wins.length, 0);
  });

  await t("drop → [-] + cancelled", async () => {
    await plugin.refresh(); await tick();
    const item = [...el.querySelectorAll(".rp-item")].find((i) => i.textContent.includes("older task"));
    item.querySelector("[aria-label='Drop']").click();
    await tick(60);
    assert.ok(get(T).includes(`- [-] older task [cancelled:: ${TODAY}]`));
  });

  await t("repeat from queue: next occurrence once, held", async () => {
    app.vault.set(T, get(T) + "\n- [ ] gym [repeat:: every day]");
    plugin.refresh(); await tick(60);
    const item = [...el.querySelectorAll(".rp-item")].find((i) => i.textContent.includes("gym"));
    const cb = item.querySelector("input"); cb.checked = true; cb.dispatchEvent(new window.Event("change"));
    await tick(60);
    assert.ok(get(T).includes(`- [x] gym [repeat:: every day] [completion:: ${TODAY}]\n- [ ] gym [repeat:: every day] [scheduled:: ${D(1)}]`), get(T));
    assert.ok(!queueTexts().includes("gym"));
  });

  async function type(p, lines) {
    const file = app.vault.getAbstractFileByPath(p) || await app.vault.create(p, lines.join("\n"));
    const editor = fakeEditor(lines);
    app.workspace.emit("editor-change", editor, { file });
    lines.push(""); editor.cursor = { line: lines.length - 1, ch: 0 };
    app.workspace.emit("editor-change", editor, { file });
    await tick(40);
    return { lines, editor, file };
  }

  await t("typing: @date + ! parsed in place under Tasks", async () => {
    const { lines } = await type(T, ["## Tasks", "- [ ] buy bread @завтра !! ^blk"]);
    assert.strictEqual(lines[1], `- [ ] buy bread [scheduled:: ${D(1)}] [priority:: highest] ^blk`);
  });

  await t("typing in today's text → moved under Tasks", async () => {
    const { lines } = await type(T, ["## Tasks", "- [ ] a", "", "## Journal", "thought", "- [ ] new thing"]);
    assert.deepStrictEqual(lines.slice(0, 4), ["## Tasks", "- [ ] a", "- [ ] new thing", ""], lines.join("|"));
    assert.strictEqual(lines.filter((l) => l.includes("new thing")).length, 1);
  });

  await t("typing: indented subtask stays", async () => {
    const { lines } = await type(T, ["## Tasks", "## Journal", "- [ ] parent", "    - [ ] child"]);
    assert.ok(lines.includes("    - [ ] child"));
  });

  await t("typing in another journal note → today's note, undo restores", async () => {
    const before = get(T);
    const { lines } = await type(`Journal/${D(-4)}.md`, ["idea", "- [ ] call bank tomorrow"]);
    assert.ok(!lines.some((l) => l.includes("call bank")), lines.join("|"));
    assert.ok(get(T).includes(`- [ ] call bank [scheduled:: ${D(1)}]`));
    notices.length = 0;
    await plugin.undo([{ file: app.vault.getAbstractFileByPath(T), content: before }]);
    assert.strictEqual(get(T), before);
  });

  await t("capture scope: outside ignored, inside after setting", async () => {
    await app.vault.createFolder("Inbox");
    let { lines } = await type("Inbox/a.md", ["- [ ] stamps"]);
    assert.strictEqual(lines[0], "- [ ] stamps");
    plugin.settings.captureFolders = "Inbox";
    ({ lines } = await type("Inbox/b.md", ["x", "- [ ] envelopes"]));
    assert.ok(!lines.some((l) => l.includes("envelopes")) && get(T).includes("- [ ] envelopes"));
    plugin.settings.captureFolders = "";
  });

  await t("moveToQueue off keeps the checkbox", async () => {
    plugin.settings.moveToQueue = false;
    const { lines } = await type(`Journal/${D(-5)}.md`, ["x", "- [ ] stay"]);
    assert.ok(lines.includes("- [ ] stay"));
    plugin.settings.moveToQueue = true;
  });

  await t("ticking in editor: stamp + repeat once, same-day repeat counted again", async () => {
    const file = app.vault.getAbstractFileByPath(T);
    const lines = ["- [ ] run [repeat:: every day]"];
    const editor = fakeEditor(lines);
    plugin.doneSeen.set(T, new Map());
    lines[0] = "- [x] run [repeat:: every day]";
    await plugin.scanCompletions(editor, file);
    assert.deepStrictEqual(lines, [`- [x] run [repeat:: every day] [completion:: ${TODAY}]`, `- [ ] run [repeat:: every day] [scheduled:: ${D(1)}]`]);
    lines[1] = lines[1].replace("[ ]", "[x]");
    await plugin.scanCompletions(editor, file);
    assert.strictEqual(lines.length, 3, lines.join("|"));
    assert.ok(plugin.state.wins.some((w) => w.key === "run"));
  });

  await t("rollover to tomorrow creates note, strips 'tomorrow', holds later", async () => {
    app.vault.set(T, "## Tasks\n- [ ] tomorrow: carry\n- [ ] far [scheduled:: " + D(9) + "]");
    await plugin.rolloverToTomorrow();
    const tm = get(`Journal/${D(1)}.md`);
    assert.ok(tm.includes("- [ ] carry") && !tm.includes("far"), tm);
  });

  await t("send selection to tomorrow", async () => {
    app.vault.set(T, "## Tasks\n- [ ] pick me\n    - [ ] its child\n- [ ] stay");
    const lines = get(T).split("\n");
    const editor = fakeEditor(lines);
    editor.cursor = { line: 1, ch: 2 };
    await plugin.sendSelection(editor, app.vault.getAbstractFileByPath(T));
    assert.deepStrictEqual(lines, ["## Tasks", "- [ ] stay"]);
    assert.ok(get(`Journal/${D(1)}.md`).includes("- [ ] pick me\n    - [ ] its child"));
  });

  await t("source changed meanwhile → kept, no loss", async () => {
    app.vault.set(`Journal/${YDAY}.md`, "## Tasks\n- [ ] race");
    const realProcess = app.vault.process;
    app.vault.process = async (f, fn) => {
      if (f.path.endsWith(`${YDAY}.md`)) app.vault.set(f.path, get(f.path) + "\n- [ ] typed meanwhile");
      return realProcess(f, fn);
    };
    await plugin.rolloverToToday();
    app.vault.process = realProcess;
    assert.ok(get(`Journal/${YDAY}.md`).includes("race") && get(T).includes("race"));
    assert.ok(notices.at(-1).includes("kept"));
  });

  await t("auto rollover once per day", async () => {
    plugin.settings.rolloverOnFileCreate = true;
    app.vault.set(`Journal/${YDAY}.md`, "- [ ] auto task");
    await plugin.autoRollover(app.vault.getAbstractFileByPath(T));
    await plugin.autoRollover(app.vault.getAbstractFileByPath(T));
    assert.strictEqual((get(T).match(/auto task/g) || []).length, 1);
  });

  await t("export log + saved data shape", async () => {
    await plugin.exportLog();
    assert.ok([...app.vault.files.keys()].some((k) => /rollover-plus-log-.*\.json$/.test(k)));
    await plugin.save();
    assert.ok(plugin._data.templateHeading && plugin._data._state.events.length);
  });


  // ---------------------------------------------------------------- task file mode (A)
  const TF = "RolloverPlus/Tasks.md";
  plugin.settings.taskFile = TF;
  plugin.settings.rolloverOnFileCreate = false;

  await t("task file: queue block creates and reads it", async () => {
    const e2 = document.body.createDiv();
    await plugin.processors["rollover-plus"]("", e2, {});
    assert.strictEqual(get(TF), "## Tasks\n");
    assert.ok(e2.textContent.includes("Clear for today."));
  });

  await t("task file: checkbox typed in today's note moves out of it", async () => {
    const before = get(T);
    const { lines } = await type(T, ["# Today", "## Tasks", "", "## Journal", "thought", "- [ ] buy milk @tomorrow !!"]);
    assert.ok(!lines.some((l) => l.includes("buy milk")), lines.join("|"));
    assert.ok(get(TF).includes(`- [ ] buy milk [scheduled:: ${D(1)}] [priority:: highest]`), get(TF));
    assert.strictEqual(get(T), before, "today's note file untouched by the plugin");
  });

  await t("task file: checkbox typed in another journal note moves too", async () => {
    const { lines } = await type(`Journal/${D(-6)}.md`, ["x", "- [ ] read book"]);
    assert.ok(!lines.some((l) => l.includes("read book")) && get(TF).includes("- [ ] read book"));
  });

  await t("task file: typed inside it under ## Tasks stays", async () => {
    const { lines } = await type(TF, ["## Tasks", "- [ ] direct"]);
    assert.strictEqual(lines[1], "- [ ] direct");
  });

  await t("task file: queue shows its tasks, complete works there", async () => {
    app.vault.set(TF, "## Tasks\n- [ ] alpha\n- [ ] beta [priority:: high]\n");
    const e3 = document.body.createDiv();
    await plugin.processors["rollover-plus"]("", e3, {});
    const texts = [...e3.querySelectorAll(".rp-row .rp-text")].map((e) => e.textContent);
    assert.deepStrictEqual(texts, ["beta", "alpha"]);
    const cb = e3.querySelector(".rp-row input"); cb.checked = true; cb.dispatchEvent(new window.Event("change"));
    await tick(60);
    assert.ok(get(TF).includes(`- [x] beta [priority:: high] [completion:: ${TODAY}]`));
  });

  await t("task file: rollover to today moves old daily tasks into it", async () => {
    app.vault.set(`Journal/${YDAY}.md`, "## Tasks\n- [ ] old one\n- [ ] later [scheduled:: " + D(4) + "]");
    await plugin.rolloverToToday();
    assert.ok(get(TF).includes("- [ ] old one") && !get(`Journal/${YDAY}.md`).includes("old one"));
    assert.ok(get(`Journal/${YDAY}.md`).includes("later"), "hold unchanged");
    assert.ok(notices.at(-1).includes("rolled over to the task file"), notices.at(-1));
  });


  await t("subtasks: 'Buy: eggs, milk, bread @tomorrow' → task file block, queue shows subtasks", async () => {
    plugin.settings.taskFile = TF;
    app.vault.set(TF, "## Tasks\n");
    const { lines } = await type(T, ["# Today", "## Journal", "- [ ] Buy: eggs, milk, bread @tomorrow"]);
    assert.ok(!lines.some((l) => /eggs|milk|Buy/.test(l)), lines.join("|"));
    assert.strictEqual(get(TF), `## Tasks\n- [ ] Buy [scheduled:: ${D(1)}]\n    - [ ] eggs\n    - [ ] milk\n    - [ ] bread`);
    app.vault.set(TF, "## Tasks\n- [ ] Buy\n    - [ ] eggs\n    - [ ] milk\n");
    const e4 = document.body.createDiv();
    await plugin.processors["rollover-plus"]("", e4, {});
    assert.deepStrictEqual([...e4.querySelectorAll(".rp-sub span")].map((x) => x.textContent), ["eggs", "milk"]);
  });

  await t("subtasks: daily mode moves the whole block under Tasks", async () => {
    plugin.settings.taskFile = "";
    const { lines } = await type(T, ["## Tasks", "- [ ] a", "", "## Journal", "- [ ] call Anna, ask about rent"]);
    assert.deepStrictEqual(lines.slice(0, 5), ["## Tasks", "- [ ] a", "- [ ] call Anna", "    - [ ] ask about rent", ""], lines.join("|"));
  });

  await t("subtasks: toggle off keeps one task", async () => {
    plugin.settings.splitSubtasks = false;
    const { lines } = await type(T, ["## Tasks", "- [ ] eggs, milk"]);
    assert.strictEqual(lines[1], "- [ ] eggs, milk");
    plugin.settings.splitSubtasks = true;
  });

  await t("task file blank → daily mode again", async () => {
    plugin.settings.taskFile = "";
    assert.strictEqual((await plugin.queueFile()).path, T);
  });

  plugin.onunload();
  if (process.env.RP_RESULTS) require("fs").writeFileSync(process.env.RP_RESULTS, JSON.stringify(results, null, 2));
  console.log(`${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
