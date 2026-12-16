// PRF-01: daily notes are found through an index of their paths and dates, kept up to date by vault events,
// instead of walking every file of the vault on each lookup (src/notes.js notesBefore, src/capture.js heldTasks).
// The index must give exactly what the scan gives, across create, delete, rename and changes to the daily-notes
// folder and format, and lookups must not walk the vault once it is built.
const { run, assert, obsidian, makeApp, Plugin, D, tick, clockAt } = require("./features/_helpers");

const { moment } = obsidian;
const TF = "RolloverPlus/Tasks.md";
const held = (title, days) => `- [ ] ${title} [scheduled:: ${D(days)}]\n`;

// The scan the plugin did before PRF-01, kept here as the reference.
const scanBefore = (plugin, m, n) => plugin.app.vault.getMarkdownFiles()
  .map((file) => ({ file, d: plugin.noteDate(file) }))
  .filter((x) => x.d?.isBefore(m, "day"))
  .sort((a, b) => b.d - a.d)
  .slice(0, n)
  .map((x) => x.file.path);
const scanHeldFiles = (plugin, file = null) => plugin.app.vault.getMarkdownFiles()
  .filter((f) => f.path === file?.path || f.path === plugin.taskFilePath() || plugin.noteDate(f))
  .map((f) => f.path);
const heldKeys = async (plugin, file = null, text = "") =>
  (await plugin.heldTasks(file, text)).map((t) => `${t.file.path}|${t.scheduled}|${t.title}`);
// What heldTasks returned before PRF-01, from the same files in the same order.
const scanHeld = async (plugin, file = null, text = "") => {
  const out = [];
  for (const p of scanHeldFiles(plugin, file)) {
    const f = plugin.app.vault.getAbstractFileByPath(p);
    const content = p === file?.path ? text : await plugin.app.vault.cachedRead(f);
    for (const line of content.split("\n")) {
      const m = line.match(/^- \[ \] (.+?) \[scheduled:: (\d{4}-\d{2}-\d{2})\]$/);
      if (m && m[2] > D(0)) out.push({ k: `${p}|${m[2]}|${m[1]}`, s: m[2] });
    }
  }
  return out.sort((a, b) => a.s.localeCompare(b.s)).map((x) => x.k);
};

// A vault with daily notes, look-alikes outside the folder, a non-Markdown "daily note" and held tasks with the
// same date in several notes (so the order of notes shows in the result).
async function vault({ format = "YYYY-MM-DD" } = {}) {
  const app = makeApp("Journal");
  // One fixed Daily notes plugin object (the mock makes a new one on each call), so app.daily.folder and
  // app.daily.format can be changed as a user would in the Daily notes settings.
  const daily = { enabled: true, instance: { options: { folder: "Journal", format } } };
  app.internalPlugins.getPluginById = (id) => (id === "daily-notes" ? daily : null);
  app.daily = daily.instance.options;
  for (const dir of ["Journal", "Daily", "Other", "RolloverPlus"]) await app.vault.createFolder(dir);
  await app.vault.create(TF, `## Tasks\n${held("from task file", 3)}`);
  await app.vault.create("Other/notes.md", held("not a daily note", 3));
  await app.vault.create(`Other/${D(-2)}.md`, held("look-alike outside the folder", 3));
  for (const n of [-1, -3, -4, -9, -10, 0]) await app.vault.create(`Journal/${D(n)}.md`, held(`from ${n}`, 3) + held(`later ${n}`, 5));
  await app.vault.create(`Journal/${D(-5)}.txt`, held("not markdown", 3));
  await app.vault.create("Journal/readme.md", held("not a date", 3));
  await app.vault.create(`Daily/${D(-6)}.md`, held("in the other folder", 3));
  return app;
}

async function load(app, data = null) {
  const plugin = new Plugin(app, { id: "rollover-plus-next" });
  plugin._data = data;
  await plugin.onload();
  return plugin;
}

// Compares every lookup with the scan; `what` names the step for the message.
async function same(plugin, what, open = null) {
  for (const n of [1, 3, 7, 100]) {
    for (const m of [moment(), moment().subtract(4, "day"), moment().add(2, "day")]) {
      assert.deepStrictEqual(plugin.notesBefore(m, n).map((f) => f.path), scanBefore(plugin, m, n), `${what}: notesBefore(${m.format("YYYY-MM-DD")}, ${n})`);
    }
  }
  const file = open && plugin.app.vault.getAbstractFileByPath(open);
  const text = file ? `${held("typed in the open note", 3)}` : "";
  assert.deepStrictEqual(await heldKeys(plugin, file, text), await scanHeld(plugin, file, text), `${what}: heldTasks`);
  assert.deepStrictEqual(await heldKeys(plugin), await scanHeld(plugin), `${what}: heldTasks without an open note`);
}

// Counts the calls that walk the whole vault.
function countWalks(app) {
  const calls = { getMarkdownFiles: 0, getFiles: 0, getAllLoadedFiles: 0 };
  for (const name of Object.keys(calls)) {
    const real = app.vault[name] || (() => []);
    app.vault[name] = (...a) => { calls[name]++; return real.apply(app.vault, a); };
  }
  return { calls, total: () => Object.values(calls).reduce((a, b) => a + b, 0), reset: () => { for (const k of Object.keys(calls)) calls[k] = 0; } };
}

run("prf-01", async (t) => {
  await t("index gives the scan's results after load, across create, delete and rename", async () => {
    const app = await vault();
    const plugin = await load(app);
    await tick();
    await same(plugin, "after load", "Other/notes.md");
    await app.vault.create(`Journal/${D(-2)}.md`, held("created", 3));
    await same(plugin, "daily note created");
    await app.vault.create("Journal/ideas.md", held("not daily, created", 3));
    await same(plugin, "other note created");
    await app.vault.delete(app.vault.getAbstractFileByPath(`Journal/${D(-1)}.md`));
    await same(plugin, "daily note deleted");
    await app.vault.rename(app.vault.getAbstractFileByPath(`Journal/${D(-3)}.md`), "Journal/old.md");
    await same(plugin, "daily note renamed to a non-date");
    await app.vault.rename(app.vault.getAbstractFileByPath("Journal/readme.md"), `Journal/${D(-7)}.md`);
    await same(plugin, "note renamed to a date");
    await app.vault.rename(app.vault.getAbstractFileByPath(`Journal/${D(-4)}.md`), `Other/${D(-4)}.md`);
    await same(plugin, "daily note moved out of the folder");
    await app.vault.rename(app.vault.getAbstractFileByPath(`Other/${D(-2)}.md`), `Journal/${D(-11)}.md`);
    await same(plugin, "note moved into the folder");
    await app.vault.rename(app.vault.getAbstractFileByPath(`Journal/${D(-9)}.md`), `Journal/${D(-9)}.txt`);
    await same(plugin, "daily note renamed to another extension");
    await app.vault.rename(app.vault.getAbstractFileByPath(`Journal/${D(-5)}.txt`), `Journal/${D(-5)}.md`);
    await same(plugin, "file renamed to Markdown");
    await app.vault.rename(app.vault.getAbstractFileByPath(TF), "RolloverPlus/Tasks2.md");
    await same(plugin, "task file renamed away");
    await app.vault.rename(app.vault.getAbstractFileByPath("Journal"), "Diary");
    await same(plugin, "daily folder renamed");
    await app.vault.rename(app.vault.getAbstractFileByPath("Diary"), "Journal");
    await same(plugin, "daily folder renamed back", `Journal/${D(0)}.md`);
    await app.vault.delete(app.vault.getAbstractFileByPath(`Journal/${D(-10)}.md`));
    await app.vault.create(`Journal/${D(-10)}.md`, held("created again", 3));
    await same(plugin, "deleted and created again");
  });

  await t("index follows changes to the daily-notes folder and format settings", async () => {
    const app = await vault();
    const plugin = await load(app);
    await tick();
    await same(plugin, "Journal");
    plugin.settings.dailyNoteFolder = "Daily";
    await same(plugin, "folder setting set to Daily");
    await app.vault.create(`Daily/${D(-8)}.md`, held("new in Daily", 3));
    await same(plugin, "created in Daily");
    plugin.settings.dailyNoteFolder = "/Journal/";
    await same(plugin, "folder setting back to Journal");
    plugin.settings.dailyNoteFolder = "";
    await app.vault.create(`${D(-12)}.md`, held("at the top of the vault", 3));
    app.daily.folder = "";
    await same(plugin, "no folder: the top of the vault");
    assert.deepStrictEqual(plugin.notesBefore(moment(), 100).map((f) => f.path), [`${D(-12)}.md`], "notes at the top of the vault");
    app.daily.folder = "Journal";
    await same(plugin, "Daily notes folder back to Journal");
    await app.vault.create(`Journal/${moment().subtract(2, "day").format("DD.MM.YYYY")}.md`, held("dotted", 3));
    app.daily.format = "DD.MM.YYYY";
    await same(plugin, "format changed");
    assert.deepStrictEqual(plugin.notesBefore(moment(), 7).map((f) => f.path), [`Journal/${moment().subtract(2, "day").format("DD.MM.YYYY")}.md`], "only the dotted note is a daily note");
    app.daily.format = "YYYY-MM-DD";
    await same(plugin, "format changed back");
  });

  await t("index from a Periodic Notes format, and before layout ready the scan is used", async () => {
    const app = await vault({ format: "YYYY/MM/DD" });
    for (const n of [-1, -2]) {
      const p = `Journal/${moment().add(n, "day").format("YYYY/MM/DD")}.md`;
      await app.vault.create(p, held(`nested ${n}`, 3));
    }
    const plugin = await load(app);
    await same(plugin, "before layout ready"); // onLayoutReady has not run yet
    await tick();
    await same(plugin, "after layout ready");
    assert.strictEqual(plugin.notesBefore(moment(), 7).length, 2, "the nested notes are daily notes");
    await app.vault.create(`Journal/${moment().subtract(3, "day").format("DD.MM.YYYY")}.md`, held("dotted", 3));
    app.plugins.getPlugin = (id) => (id === "periodic-notes" ? { settings: { daily: { enabled: true, folder: "Journal", format: "DD.MM.YYYY" } } } : null);
    await same(plugin, "Periodic Notes turned on");
    assert.deepStrictEqual(plugin.notesBefore(moment(), 7).map((f) => f.path), [`Journal/${moment().subtract(3, "day").format("DD.MM.YYYY")}.md`], "Periodic Notes' format is used");
  });

  await t("a date format without a year: after New Year the notes are read in the new year", async () => {
    const RealDate = Date;
    clockAt("2026-12-31T12:00:00");
    try {
      const app = await vault({ format: "MM-DD" });
      for (const name of ["12-30", "12-31", "01-01"]) await app.vault.create(`Journal/${name}.md`, "");
      const plugin = await load(app);
      await tick();
      await same(plugin, "on 31 December");
      assert.deepStrictEqual(plugin.notesBefore(moment(), 7).map((f) => f.path), ["Journal/12-30.md", "Journal/01-01.md"], "01-01 is last January");
      global.Date = RealDate;
      clockAt("2027-01-02T12:00:00");
      await same(plugin, "on 2 January");
      assert.deepStrictEqual(plugin.notesBefore(moment(), 7).map((f) => f.path), ["Journal/01-01.md"], "01-01 is yesterday, 12-30 and 12-31 are next December");
    } finally {
      global.Date = RealDate;
    }
  });

  await t("a change of language: month names are read in the new language", async () => {
    const before = moment.locale();
    const german = moment().subtract(2, "day").locale("de").format("DD MMMM YYYY");
    const english = moment().subtract(3, "day").locale("en").format("DD MMMM YYYY");
    try {
      const app = await vault({ format: "DD MMMM YYYY" });
      await app.vault.create(`Journal/${german}.md`, held("German", 3));
      await app.vault.create(`Journal/${english}.md`, held("English", 3));
      const plugin = await load(app);
      await tick();
      await same(plugin, "in English");
      require("moment/locale/de");
      moment.locale("de");
      await same(plugin, "in German");
      assert.ok(plugin.notesBefore(moment(), 7).some((f) => f.path === `Journal/${german}.md`), "the German note is a daily note");
    } finally {
      moment.locale(before);
    }
  });

  // Obsidian (and the mock) fires an event for each file in a renamed or deleted folder, so these pass even without
  // the index's own reset on a folder event (src/notes.js registerDailyIndex), which stays as a second guard.
  await t("a deleted folder takes its daily notes with it", async () => {
    const app = await vault();
    const plugin = await load(app);
    await tick();
    await same(plugin, "before");
    plugin.settings.dailyNoteFolder = "Daily";
    await same(plugin, "Daily");
    await app.vault.delete(app.vault.getAbstractFileByPath("Daily"));
    await same(plugin, "Daily deleted");
    assert.deepStrictEqual(plugin.notesBefore(moment(), 7), [], "no daily notes left");
    plugin.settings.dailyNoteFolder = "";
    await app.vault.delete(app.vault.getAbstractFileByPath("Journal"));
    await same(plugin, "Journal deleted");
    assert.deepStrictEqual(plugin.notesBefore(moment(), 7), [], "no daily notes left");
  });

  await t("vault events are registered with registerEvent, so they end on unload", async () => {
    const app = await vault();
    const ours = [];
    const on = app.vault.on;
    app.vault.on = (ev, cb) => { const ref = on.call(app.vault, ev, cb); ours.push(ref); return ref; };
    const plugin = new Plugin(app, { id: "rollover-plus-next" });
    const registered = new Set();
    plugin.registerEvent = (ref) => { registered.add(ref); };
    await plugin.onload();
    await tick();
    const events = new Set(ours.map((r) => r.ev));
    for (const ev of ["create", "delete", "rename"]) assert.ok(events.has(ev), `listens to vault "${ev}"`);
    for (const ref of ours) assert.ok(registered.has(ref), `vault "${ref.ev}" passed to registerEvent`);
  });

  // 10k other files and 1k daily notes: lookups after the index is built do not walk the vault, and the work a
  // lookup does is the same with 10k or 20k other files.
  const big = async (others) => {
    const app = makeApp("Journal");
    await app.vault.createFolder("Journal");
    await app.vault.createFolder("Notes");
    for (let i = 0; i < others; i++) await app.vault.create(`Notes/n${i}.md`, "text");
    for (let i = 1; i <= 1000; i++) await app.vault.create(`Journal/${D(-i)}.md`, i % 100 ? "" : held(`held ${i}`, 2));
    const walks = countWalks(app);
    const plugin = await load(app);
    await tick();
    let dates = 0;
    const noteDate = plugin.noteDate;
    plugin.noteDate = function (...a) { dates++; return noteDate.apply(this, a); };
    walks.reset();
    const start = process.hrtime.bigint();
    for (let i = 0; i < 20; i++) {
      assert.strictEqual(plugin.notesBefore(moment(), 7).length, 7);
      assert.strictEqual((await plugin.heldTasks()).length, 10);
    }
    const ms = Number(process.hrtime.bigint() - start) / 1e6 / 20;
    return { walks: walks.total(), calls: walks.calls, dates: dates / 20, ms };
  };

  await t("lookups do not walk the vault once the index is built (10k other files, 1k daily notes)", async () => {
    const a = await big(10000);
    const b = await big(20000);
    console.log(`  per lookup pair: 10k others ${a.ms.toFixed(1)} ms, ${a.dates} date parses, walks ${JSON.stringify(a.calls)};`
      + ` 20k others ${b.ms.toFixed(1)} ms, ${b.dates} date parses, walks ${JSON.stringify(b.calls)}`);
    assert.strictEqual(a.walks, 0, `vault walks in 20 lookups: ${JSON.stringify(a.calls)}`);
    assert.strictEqual(b.walks, 0, `vault walks in 20 lookups: ${JSON.stringify(b.calls)}`);
    assert.ok(a.dates <= 1000, `date parses per lookup with 10k other files: ${a.dates}`);
    assert.strictEqual(b.dates, a.dates, "date parses do not grow with the number of other files");
  });
});
