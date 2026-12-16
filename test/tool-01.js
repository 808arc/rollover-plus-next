// TOOL-01: `npm run test-vault` builds a scratch vault. No network and no Obsidian here: the build is skipped
// (TEST_VAULT_SKIP_BUILD=1, the committed main.js is copied) and --no-open is always given.
const assert = require("assert");
const fs = require("fs");
const Module = require("module");
const os = require("os");
const path = require("path");
const { spawnSync } = require("child_process");
const { pathToFileURL } = require("url");
const { obsidian, makeApp } = require("./mock-obsidian");
const load = Module._load;
Module._load = function (req, ...rest) { return req === "obsidian" ? obsidian : load.call(this, req, ...rest); };
const Plugin = require(path.join(__dirname, "..", "main.js"));
const { helpers } = Plugin;
console.warn = () => {};

const ROOT = path.join(__dirname, "..");
const SCRIPT = path.join(ROOT, "tools", "test-vault.mjs");
const TODAY = obsidian.moment().format("YYYY-MM-DD");
const PID = "rollover-plus-next";
const MARKERS = "xX-";

let pass = 0, fail = 0;
async function t(name, fn) {
  try { await fn(); pass++; }
  catch (e) { fail++; console.log("FAIL", name, "\n  ", String(e?.stack).split("\n").slice(0, 9).join("\n   ")); }
}

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "tool-01-"));
const run = (...args) => spawnSync(process.execPath, [SCRIPT, ...args], {
  encoding: "utf8", cwd: ROOT, env: { ...process.env, TEST_VAULT_SKIP_BUILD: "1" }, timeout: 30000,
});
const read = (...p) => fs.readFileSync(path.join(...p), "utf8");
const json = (...p) => JSON.parse(read(...p));
// Every file under dir, relative, with its contents.
function snapshot(dir) {
  const out = {};
  const walk = (d) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const at = path.join(d, e.name);
      if (e.isDirectory()) walk(at); else out[path.relative(dir, at)] = fs.readFileSync(at, "utf8");
    }
  };
  walk(dir);
  return out;
}

(async () => {
  const tool = await import(pathToFileURL(SCRIPT).href);
  const vault = path.join(tmp, "vault");
  const first = run("--no-open", "--vault", vault);

  await t("TOOL-01: a new folder becomes a test vault with the plugin installed and enabled", () => {
    assert.strictEqual(first.status, 0, first.stderr + first.stdout);
    assert.ok(fs.statSync(path.join(vault, tool.MARKER)).isFile(), "marker file");
    for (const f of ["main.js", "manifest.json", "styles.css"]) {
      assert.ok(fs.readFileSync(path.join(vault, ".obsidian", "plugins", PID, f)).equals(fs.readFileSync(path.join(ROOT, f))), f);
    }
    assert.deepStrictEqual(json(vault, ".obsidian", "community-plugins.json"), [PID]);
    const core = json(vault, ".obsidian", "core-plugins.json");
    assert.ok(Array.isArray(core) ? core.includes("daily-notes") : core["daily-notes"] === true, "daily notes on");
    const daily = json(vault, ".obsidian", "daily-notes.json");
    assert.strictEqual(daily.folder, "Journal");
    assert.strictEqual(daily.format, "YYYY-MM-DD");
    assert.match(first.stdout, /Open folder as vault → /u, "the manual step is printed with --no-open");
  });

  await t("TOOL-01: daily notes for the past 3 days and today, the task file, a README checklist", () => {
    for (const n of [-3, -2, -1, 0]) assert.ok(fs.existsSync(path.join(vault, "Journal", `${tool.addDays(TODAY, n)}.md`)), `day ${n}`);
    assert.ok(fs.existsSync(path.join(vault, "RolloverPlus", "Tasks.md")));
    const readme = read(vault, "README.md");
    for (const s of ["Tab", "Enter and Space", "click a win", "Select text", "cancel Quarterly review", "move Dentist appointment to friday",
      "отмени пить чай", "Quick capture task", "Trail", "#105", "full list", "Use this API key?", "sk-test-000", "Mobile"]) {
      assert.ok(readme.includes(s), `README mentions ${s}`);
    }
    assert.deepStrictEqual(Object.keys(tool.seedFiles(TODAY)).sort(),
      Object.keys(snapshot(vault)).filter((f) => !f.startsWith(".")).map((f) => f.split(path.sep).join("/")).sort());
  });

  await t("TOOL-01: held phrases (en, ru завтра, pl jutro, he מחר) parse to the seeded title and date", () => {
    const langs = tool.HELD.map((h) => h.lang);
    for (const l of ["en", "ru", "pl", "he"]) assert.ok(langs.includes(l), l);
    const notes = Object.values(tool.seedFiles(TODAY)).join("\n");
    for (const h of tool.HELD) {
      const p = helpers.parseTokens(h.phrase, TODAY);
      assert.strictEqual(p.title, h.title, h.phrase);
      assert.strictEqual(p.scheduled, tool.addDays(TODAY, h.days), h.phrase);
      assert.ok(notes.includes(`- [ ] ${h.title} [scheduled:: ${p.scheduled}]`), `seeded: ${h.title}`);
    }
    const ru = tool.HELD.find((h) => h.lang === "ru");
    const [task] = helpers.parseTasks(`- [ ] ${ru.title} [scheduled:: ${tool.addDays(TODAY, 1)}]`, MARKERS);
    assert.strictEqual(task.scheduled, tool.addDays(TODAY, 1), "the Russian held task has a scheduled date");
  });

  await t("TOOL-01: ! and !! give the seeded priorities; commands find held tasks", () => {
    const notes = Object.values(tool.seedFiles(TODAY)).join("\n");
    assert.deepStrictEqual(tool.PRIORITY.map((p) => p.priority).sort(), ["high", "medium"]);
    for (const p of tool.PRIORITY) {
      const parsed = helpers.parseTokens(p.phrase, TODAY);
      assert.deepStrictEqual([parsed.title, parsed.priority], [p.title, p.priority], p.phrase);
      assert.ok(notes.includes(`- [ ] ${p.title} [priority:: ${p.priority}]`), `seeded: ${p.title}`);
    }
    assert.deepStrictEqual(helpers.detectCommand("отмени пить чай", TODAY), { mode: "cancel", query: "пить чай" });
    assert.strictEqual(helpers.detectCommand("move Dentist appointment to friday", TODAY)?.mode, "move");
  });

  await t("TOOL-01: seeded notes hold every kind of task the checklist needs", () => {
    const files = tool.seedFiles(TODAY);
    const all = Object.entries(files).filter(([f]) => f !== "README.md").flatMap(([, text]) => helpers.parseTasks(text, MARKERS));
    const flat = all.flatMap((x) => [x, ...x.children]);
    assert.ok(flat.some((x) => x.status === "done"), "done tasks for Wins");
    assert.ok(all.some((x) => x.children.length >= 2), "subtasks");
    const repeating = flat.find((x) => x.repeat);
    assert.ok(repeating && helpers.nextOccurrence(TODAY, repeating.repeat), "a repeating task the plugin understands");
    const titles = Object.entries(files).filter(([f]) => f.startsWith("Journal/"))
      .map(([, text]) => new Set(helpers.parseTasks(text, MARKERS).map((x) => x.key)));
    assert.ok([...titles[0], ...titles[1], ...titles[2], ...titles[3]].some((k) => titles.filter((s) => s.has(k)).length >= 2), "same title in two notes");
    const tasksFile = files["RolloverPlus/Tasks.md"];
    for (const s of ["🆔", "⛔", "📅", "🔁", "[id:: ", "[dependsOn:: "]) assert.ok(tasksFile.includes(s), s);
    const venue = helpers.parseTasks(tasksFile, MARKERS).find((x) => x.raw.includes("[id:: "));
    assert.strictEqual(venue.title, "Book the venue", "[id:: ] is not part of the title");
    const open = helpers.parseTasks(tasksFile, MARKERS).filter((x) => x.status === "todo" && !(x.scheduled > TODAY));
    assert.ok(open.length > 4 * 2, `enough Inbox tasks for +N and the full list (${open.length})`);
    const data = json(vault, ".obsidian", "plugins", PID, "data.json");
    assert.ok(data._state.wins.length > 4, "enough wins for +N");
    assert.ok(!/sk-|apiKey|llmApiKeys/iu.test(JSON.stringify(data)), "no keys in the seeded data");
  });

  await t("TOOL-01: a second run keeps edited notes; --reset writes them again and keeps other notes", () => {
    const note = path.join(vault, "Journal", `${TODAY}.md`);
    const seeded = read(note);
    fs.writeFileSync(note, "edited by hand\n");
    fs.writeFileSync(path.join(vault, "Mine.md"), "my note\n");
    fs.writeFileSync(path.join(vault, "Journal", "2000-01-01.md"), "old sample day\n");
    let r = run("--no-open", "--vault", vault);
    assert.strictEqual(r.status, 0, r.stderr);
    assert.strictEqual(read(note), "edited by hand\n", "kept without --reset");
    r = run("--no-open", "--reset", "--vault", vault);
    assert.strictEqual(r.status, 0, r.stderr);
    assert.strictEqual(read(note), seeded, "written again");
    assert.strictEqual(read(vault, "Mine.md"), "my note\n", "other notes stay");
    assert.ok(!fs.existsSync(path.join(vault, "Journal", "2000-01-01.md")), "old dated notes in Journal go");
    assert.deepStrictEqual(json(vault, ".obsidian", "community-plugins.json"), [PID], "enabled once");
  });

  await t("TOOL-01: a non-empty folder without the marker is refused and left as it was", () => {
    const real = path.join(tmp, "real");
    fs.mkdirSync(path.join(real, ".obsidian"), { recursive: true });
    fs.mkdirSync(path.join(real, "Journal"));
    fs.writeFileSync(path.join(real, "Note.md"), "real note\n");
    fs.writeFileSync(path.join(real, "Journal", `${tool.addDays(TODAY, -5)}.md`), "- [ ] real task\n");
    const before = snapshot(real);
    for (const args of [["--no-open", "--vault", real], ["--no-open", "--reset", "--vault", real]]) {
      const r = run(...args);
      assert.strictEqual(r.status, 1, args.join(" "));
      assert.match(r.stderr, /Refusing .*not empty.*\.rollover-test-vault/su);
      assert.deepStrictEqual(snapshot(real), before, `unchanged after ${args.join(" ")}`);
    }
  });

  await t("TOOL-01: --reset changes nothing outside the marked vault; links are refused", () => {
    const outside = path.join(tmp, "outside.md");
    fs.writeFileSync(outside, "outside\n");
    const before = fs.readdirSync(tmp).sort();
    const r = run("--no-open", "--reset", "--vault", vault);
    assert.strictEqual(r.status, 0, r.stderr);
    assert.deepStrictEqual(fs.readdirSync(tmp).sort(), before);
    assert.strictEqual(read(outside), "outside\n");
    if (process.platform !== "win32") {
      const link = path.join(tmp, "link");
      fs.symlinkSync(vault, link);
      const l = run("--no-open", "--vault", link);
      assert.strictEqual(l.status, 1);
      assert.match(l.stderr, /link/u);
      // A link inside the vault is not written through.
      const target = path.join(tmp, "target");
      fs.mkdirSync(target);
      fs.rmSync(path.join(vault, "Templates"), { recursive: true });
      fs.symlinkSync(target, path.join(vault, "Templates"));
      const w = run("--no-open", "--reset", "--vault", vault);
      assert.strictEqual(w.status, 1);
      assert.deepStrictEqual(fs.readdirSync(target), []);
      fs.unlinkSync(path.join(vault, "Templates"));
    }
  });

  await t("TOOL-01: --help, unknown options, and no exec or shell strings in the script", () => {
    const h = run("--help");
    assert.strictEqual(h.status, 0);
    for (const f of ["--vault", "--reset", "--watch", "--with-tasks", "--with-hot-reload", "--no-open", "--help"]) assert.ok(h.stdout.includes(f), f);
    const u = run("--bogus");
    assert.strictEqual(u.status, 1);
    assert.match(u.stderr, /Unknown option: --bogus/u);
    const src = read(SCRIPT);
    assert.ok(!/\bexec\(|execSync|spawn|shell\s*:/u.test(src), "execFile only");
    assert.ok(!/require\(|from "(?!node:)/u.test(src), "Node built-ins only");
    const pkg = json(ROOT, "package.json");
    assert.strictEqual(pkg.scripts["test-vault"], "node tools/test-vault.mjs");
    assert.ok(read(ROOT, ".gitignore").split(/\r?\n/u).includes(".test-vault/"));
  });

  await t("TOOL-01: a folder inside a real vault (any parent holds .obsidian/) is refused, nothing written", () => {
    const realv = path.join(tmp, "realv");
    fs.mkdirSync(path.join(realv, ".obsidian"), { recursive: true });
    fs.writeFileSync(path.join(realv, "Note.md"), "real\n");
    const before = snapshot(realv);
    for (const sub of [path.join(realv, "scratch"), path.join(realv, "deep", "er", "scratch")]) {
      const r = run("--no-open", "--vault", sub);
      assert.strictEqual(r.status, 1, sub);
      assert.match(r.stderr, /Refusing .*inside the vault .*realv.*--vault/su);
    }
    fs.mkdirSync(path.join(realv, "empty"));
    const r = run("--no-open", "--reset", "--vault", path.join(realv, "empty"));
    assert.strictEqual(r.status, 1);
    assert.deepStrictEqual(snapshot(realv), before, "nothing written into the real vault");
    assert.deepStrictEqual(fs.readdirSync(path.join(realv, "empty")), []);
  });

  await t("TOOL-01: a hard-linked file inside the vault is not written through", () => {
    const hv = path.join(tmp, "hv");
    assert.strictEqual(run("--no-open", "--vault", hv).status, 0);
    const outside = path.join(tmp, "hard-outside.md");
    fs.writeFileSync(outside, "outside\n");
    fs.rmSync(path.join(hv, "README.md"));
    fs.linkSync(outside, path.join(hv, "README.md"));
    const r = run("--no-open", "--reset", "--vault", hv);
    assert.strictEqual(r.status, 1);
    assert.match(r.stderr, /hard link/u);
    assert.strictEqual(read(outside), "outside\n");
  });

  await t("TOOL-01: downloads follow only GitHub hosts", () => {
    for (const ok of ["https://github.com/pjeby/hot-reload/releases/latest/download/main.js",
      "https://objects.githubusercontent.com/x", "https://release-assets.githubusercontent.com/x"]) assert.ok(tool.allowedUrl(ok), ok);
    for (const bad of ["http://github.com/x", "https://evil.example/x", "https://github.com.evil.example/x",
      "https://user@github.com/x", "https://raw.githubusercontent.com/x", "notaurl"]) assert.ok(!tool.allowedUrl(bad), bad);
    assert.ok(tool.MAX_DOWNLOAD <= 20 * 1024 * 1024);
  });

  await t("TOOL-01: the seeded vault in the built plugin does what checklist step 1 says", async () => {
    const files = tool.seedFiles(TODAY);
    const app = makeApp("Journal");
    for (const dir of ["Journal", "RolloverPlus", "Templates"]) await app.vault.createFolder(dir);
    for (const [rel, text] of Object.entries(files)) await app.vault.create(rel, text);
    const plugin = new Plugin(app, { id: PID });
    plugin._data = tool.seedData(TODAY);
    await plugin.onload();
    const TF = "RolloverPlus/Tasks.md";
    const keys = (p) => helpers.parseTasks(app.vault.get(p), MARKERS).filter((x) => x.status === "todo").map((x) => x.title);
    const count = (p, title) => keys(p).filter((k) => k === title).length;
    const before = keys(TF);
    assert.strictEqual(count(TF, tool.ROLL.same), 0, "the same-title task is not in the Inbox before rollover");

    await plugin.rolloverToToday();
    const y = `Journal/${tool.addDays(TODAY, -1)}.md`;
    assert.deepStrictEqual(keys(TF).slice(before.length).sort(), [...tool.ROLL.yesterday].sort(), "from yesterday into the task file");
    assert.deepStrictEqual(keys(y).sort(), tool.HELD.map((h) => h.title).sort(), "only held tasks stay in yesterday's note");
    assert.ok(helpers.parseTasks(app.vault.get(y), MARKERS).some((x) => x.status === "done"), "done task stays");
    assert.strictEqual(count(TF, tool.ROLL.same), 1);
    for (const n of [-2, -3]) assert.ok(keys(`Journal/${tool.addDays(TODAY, n)}.md`).length > 0, `day ${n} untouched`);
    assert.ok(!app.vault.get(`Journal/${TODAY}.md`).includes(tool.ROLL.yesterday[0]), "not into today's note");

    await plugin.rolloverToToday(7);
    const added = keys(TF).slice(before.length + tool.ROLL.yesterday.length);
    assert.deepStrictEqual(added.sort(), [...tool.ROLL.pastWeek].sort(), "past week brings the older days");
    for (const n of [-2, -3]) assert.deepStrictEqual(keys(`Journal/${tool.addDays(TODAY, n)}.md`), [], `day ${n} emptied`);
    assert.strictEqual(count(TF, tool.ROLL.same), 2, "the same title is then in the Inbox twice, as the checklist says");
    const readme = files["README.md"];
    for (const title of [...tool.ROLL.yesterday, ...tool.ROLL.pastWeek]) assert.ok(readme.includes(title), `README names ${title}`);
    assert.ok(readme.includes("Rollover to-dos from the past week") && readme.includes("twice"));
    assert.ok(readme.includes("Use this address for") && readme.includes("#94"), "API step matches main");
  });

  fs.rmSync(tmp, { recursive: true, force: true });
  console.log(`tool-01: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
