// DAT-03b: a [scheduled::] or [created::] that is not a real date counts as no date, and its text is never changed.
// Dates are built from today, so the run does not depend on the day or the time of day.
const assert = require("assert");
const Module = require("module");
const path = require("path");
const { obsidian, makeApp } = require("./mock-obsidian");
const load = Module._load;
Module._load = function (req, ...rest) { return req === "obsidian" ? obsidian : load.call(this, req, ...rest); };
const Plugin = require(path.join(__dirname, "..", "main.js"));
const { parseLine, completedLines, buildGraph } = Plugin.helpers;
const D = (n) => obsidian.moment().add(n, "day").format("YYYY-MM-DD");
const TODAY = D(0);
const tick = (ms = 40) => new Promise((r) => setTimeout(r, ms));
const TF = "RolloverPlus/Tasks.md";
const YDAY = `Journal/${D(-1)}.md`;
console.warn = () => {};

let pass = 0, fail = 0;
async function t(name, fn) {
  try { await fn(); pass++; }
  catch (e) { fail++; console.log("FAIL", name, "\n  ", String(e?.stack).split("\n").slice(0, 9).join("\n   ")); }
}

async function setup(tasks, data) {
  const app = makeApp("Journal");
  await app.vault.createFolder("Journal");
  await app.vault.createFolder("RolloverPlus");
  await app.vault.create(TF, tasks);
  await app.vault.create(`Journal/${TODAY}.md`, "");
  const plugin = new Plugin(app, { id: "rollover-plus-next" });
  plugin._data = { queueLimit: 99, ...data };
  await plugin.onload();
  const el = document.body.createDiv();
  await plugin.processors["rollover-plus"]("", el, {});
  const shown = () => [...el.querySelectorAll(".rp-row .rp-text")].map((x) => x.textContent).join();
  return { app, plugin, el, shown, get: (p) => app.vault.get(p) };
}

const F = D(5); // a real date after today
const LINES = [
  "- [ ] word [scheduled:: friday]",
  "- [ ] feb30 [scheduled:: 2026-02-30]",
  "- [ ] nonleap [scheduled:: 2025-02-29]",
  "- [ ] month13 [scheduled:: 2026-13-45]",
  "- [ ] nodate [scheduled::]",
  `- [ ] future [scheduled:: ${F}]`,
  `- [ ] futuretime [scheduled:: ${F}T10:00]`,
  `- [ ] futurespace [scheduled:: ${F} 10:00]`,
  `- [ ] padded [scheduled::    ${F}   ]`,
  `- [ ] todaytime [scheduled:: ${TODAY}T10:00]`,
];
const FIELD = /\[scheduled::[^\]]*\]/u;

(async () => {
  await t("DAT-03b: parseLine gives a real date or null", () => {
    const of = (v) => parseLine(`- [ ] x [scheduled:: ${v}]`, 0, ["x"]).scheduled;
    for (const v of ["friday", "2026-02-30", "2025-02-29", "2026-13-45", "2026-12-20x", "2026-12-20T", "2026-12-32T10:00", ""]) assert.strictEqual(of(v), null, v);
    for (const v of ["2026-12-20", "2026-12-20T10:00", "2026-12-20 10:00", "  2026-12-20  ", "2026-12-20T10:00:30", "2024-02-29 08:00"]) assert.strictEqual(of(v), v.trim().slice(0, 10), v);
    assert.strictEqual(parseLine("- [ ] x", 0, ["x"]).scheduled, null);
  });

  await t("DAT-03b: an invalid scheduled is shown in the Inbox; real future dates, with or without a time, are held", async () => {
    const { shown } = await setup(`## Tasks\n${LINES.join("\n")}\n`);
    assert.strictEqual(shown(), "todaytime,word,feb30,nonleap,month13,nodate"); // a real date first, the rest by line
  });

  await t("DAT-03b: the held list has the real future dates only, by date", async () => {
    const { plugin } = await setup(`## Tasks\n${LINES.join("\n")}\n- [ ] sooner [scheduled:: ${D(2)}]\n`);
    const held = await plugin.heldTasks();
    assert.deepStrictEqual(held.map((h) => h.title), ["sooner", "future", "futuretime", "futurespace", "padded"]);
    assert.deepStrictEqual(held.map((h) => h.scheduled), [D(2), F, F, F, F]);
  });

  await t("DAT-03b: rollover moves a task with an invalid scheduled date and keeps its text; real future dates stay", async () => {
    const { plugin, app, get } = await setup("## Tasks\n");
    plugin.settings.taskFile = "";
    app.vault.set(`Journal/${TODAY}.md`, "## Tasks\n\n## Journal\n");
    await app.vault.create(YDAY, `## Tasks\n${LINES.join("\n")}\n\n## Journal\nnote\n`);
    await plugin.rolloverToToday();
    const today = get(`Journal/${TODAY}.md`), yday = get(YDAY);
    for (const line of LINES.filter((l) => /word|feb30|nonleap|month13|nodate|todaytime/.test(l))) {
      assert.ok(today.includes(line), `${line} moved:\n${today}`);
      assert.ok(!yday.includes(line), `${line} gone from yesterday`);
    }
    for (const line of LINES.filter((l) => /future|padded/.test(l))) {
      assert.ok(yday.includes(line), `${line} stays:\n${yday}`);
      assert.ok(!today.includes(line), `${line} not moved`);
    }
  });

  await t("DAT-03b: the raw invalid field survives a title edit, also with a typed priority", async () => {
    const { plugin, get } = await setup(`## Tasks\n${LINES.join("\n")}\n`);
    const file = plugin.app.vault.getAbstractFileByPath(TF);
    const edit = async (title, raw) => {
      const task = parseLine(LINES.find((l) => l.includes(`] ${title} `)), 0, ["x"]);
      const at = plugin.app.vault.get(TF).split("\n").indexOf(task.raw);
      await plugin.editTitle(file, { ...task, line: at, end: at }, raw);
    };
    await edit("word", "renamed word");
    await edit("feb30", "renamed feb30 !!!");
    await edit("futuretime", "renamed futuretime");
    const lines = get(TF).split("\n");
    assert.ok(lines.includes("- [ ] renamed word [scheduled:: friday]"), lines.join("\n"));
    assert.ok(lines.some((l) => l.startsWith("- [ ] renamed feb30 ") && l.includes("[scheduled:: 2026-02-30]") && l.includes("[priority:: ")), lines.join("\n"));
    assert.ok(lines.includes(`- [ ] renamed futuretime [scheduled:: ${F}T10:00]`), lines.join("\n"));
    assert.ok(lines.includes("- [ ] nonleap [scheduled:: 2025-02-29]"), "others untouched");
  });

  await t("DAT-03b: finishing a repeating task keeps the raw field in the done line", () => {
    const run = (value, repeat = "every day") => {
      const line = `- [ ] pay [repeat:: ${repeat}] [scheduled:: ${value}]`;
      return completedLines(parseLine(line, 0, ["x"]), TODAY, true, true);
    };
    for (const bad of ["friday", "2026-02-30"]) {
      const [done, next] = run(bad);
      assert.ok(done.startsWith("- [x] pay") && done.includes(`[scheduled:: ${bad}]`), done);
      assert.ok(next.includes(`[scheduled:: ${D(1)}]`) && !next.includes(bad), `from today, not from the bad date: ${next}`);
    }
    const [done, next] = run(`${F}T10:00`);
    assert.ok(done.includes(`[scheduled:: ${F}T10:00]`), done);
    assert.ok(next.includes(`[scheduled:: ${D(6)}]`), `from the date part: ${next}`);
    assert.strictEqual(run("   friday  ")[0].includes("friday"), true);
  });

  await t("DAT-03b: ticking a task with an invalid scheduled in the Inbox keeps its text", async () => {
    const { el, get } = await setup("## Tasks\n- [ ] word [scheduled:: friday]\n- [ ] other\n");
    el.querySelector(".rp-row input[type=checkbox]").click();
    await tick(100);
    assert.ok(/^- \[x\] word \[scheduled:: friday\]/mu.test(get(TF)), get(TF));
  });

  await t("DAT-03b: the created sort ignores a date that does not exist, in both directions", async () => {
    const body = "## Tasks\n- [ ] a [created:: 2026-13-45]\n- [ ] b [created:: 2020-01-02]\n- [ ] c\n- [ ] d [created:: 2026-02-30]\n- [ ] e ➕ 2021-05-05\n- [ ] f ➕ 2026-00-10\n";
    // a date that is not real counts as 0; ties go by line (newest: the lower line last)
    for (const [sort, want] of [["newest", "ebfdca"], ["oldest", "acdfbe"]]) {
      const { shown } = await setup(body, { queueSort: sort });
      assert.strictEqual(shown().split(",").map((x) => x[0]).join(""), want, sort);
    }
  });

  await t("DAT-03b: graph-data uses the first-seen day when the source has no real date", () => {
    const ev = (ts, from, key) => ({ ts, day: "2026-12-14", type: "rolled", key, title: key, from });
    const g = buildGraph({ events: [ev(1, "Journal/2026-02-30.md", "bad"), ev(2, "Journal/2026-12-01.md", "good"), ev(3, "Journal/notes.md", "none")] });
    const since = (key) => g.nodes.find((n) => n.id === `task:${key}`).meta.since;
    assert.deepStrictEqual(["bad", "good", "none"].map(since), ["2026-12-14", "2026-12-01", "2026-12-14"]);
    assert.ok(g.nodes.some((n) => n.id === "time:2026-12-14") && !g.nodes.some((n) => n.id.startsWith("time:2026-02-30")));
  });

  console.log(`dat-03b: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.log("CRASH", e); process.exit(1); });
