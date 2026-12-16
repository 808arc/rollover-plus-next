// SEC-08: a task tagged #private, a task in an excluded folder and a task with an excluded tag never reach an LLM,
// on any path: the label of a typed task, the win line, Regenerate, Rename everything, the duplicate check.
// Before an action sends more than one task, a preview shows the count and the first lines; Cancel sends nothing.
// requestUrl is stubbed: no network. The plugin starts no program (SEC-07), so the local bridges go through requestUrl too.
const fs = require("fs");
const path = require("path");
const helpers = require("./features/_helpers");
const { run, assert, obsidian, tick, claude, notices, TF, NOTE, TODAY, fakeEditor, Plugin } = helpers;
// The shared setup answers the preview by itself; here the real window opens.
const setup = async (...args) => { const x = await helpers.setup(...args); delete x.plugin.llm.preview; return x; };

const KEY = "sk-test-000";
const SECRET = /kessler|varga|ondrej/i; // words that only the left-out tasks contain
const PRIVATE = "Pay Kessler #private", FOLDER = "Call Varga", TAGGED = "Book Ondrej #health/teeth";
const PUBLIC = ["Buy milk", "Water plants", "Fix bike", "Read book", "Clean desk", "Wash car", "Plan trip"];
const HIDDEN_PATH = "Secret/plans.md";

// Every request body, and one answer that every prompt can read.
const bodies = [];
const ANSWER = { priority: null, effect: null, short: "", action: null, area: "Home", spends: false, subjects: [], topics: [], wins: [], tasks: [], same: [], names: [] };
obsidian.requestUrl = async (req) => { bodies.push(String(req.body)); return { status: 200, json: claude(ANSWER) }; };
const sentText = () => bodies.join("\n");

// The preview is an Obsidian modal: these tests open it and press `answer`.
const opened = [];
let answer = "Send";
obsidian.Modal.prototype.open = function () {
  this.onOpen?.();
  opened.push({ modal: this, text: `${this.titleEl?.textContent || ""} ${this.contentEl.textContent}` });
  const button = [...this.contentEl.querySelectorAll("button")].find((b) => b.textContent === answer);
  if (button) button.click();
};
obsidian.Modal.prototype.close = function () { this.onClose?.(); };

const settings = (extra = {}) => ({
  llm: true, llmProvider: "anthropic", llmApiKeys: { anthropic: KEY },
  llmExcludedFolders: "Secret", llmExcludedTags: "#health", captureFolders: "/", ...extra,
});
const event = (title, i, p = TF) => ({ ts: i + 1, day: TODAY, type: "created", key: title.toLowerCase(), title, path: p });
const winOf = (title, i, p = TF) => ({ id: `w${i}`, day: TODAY, key: title.toLowerCase(), title, outcome: title, path: p, ts: i + 1 });
// A log with the three left-out tasks among ordinary ones, as tasks and as wins.
const withLog = (extra) => {
  const all = [[PRIVATE, NOTE], [FOLDER, HIDDEN_PATH], [TAGGED, NOTE], ...PUBLIC.map((p) => [p, TF])];
  return settings({ ...extra, _state: { events: all.map(([title, p], i) => event(title, i, p)), wins: all.map(([title, p], i) => winOf(title, i, p)) } });
};
const fresh = () => { bodies.length = 0; opened.length = 0; notices.length = 0; answer = "Send"; };

run("sec-08", async (t) => {
  await t("label: a typed #private task, one in an excluded folder and one with an excluded tag are not sent", async () => {
    fresh();
    const { app, type } = await setup(undefined, settings({ moveToQueue: false }));
    await app.vault.createFolder("Secret");
    await app.vault.create(HIDDEN_PATH, "");
    await type(NOTE, [`- [ ] ${PRIVATE}`]);
    await type(NOTE, [`- [ ] ${TAGGED}`]);
    await type(HIDDEN_PATH, [`- [ ] ${FOLDER}`]);
    await tick(80);
    assert.doesNotMatch(sentText(), SECRET);
    await type(NOTE, ["- [ ] Buy milk"]);
    await tick(80);
    assert.match(sentText(), /Buy milk/, "an ordinary task is still labelled");
  });

  await t("label: #private is skipped in any case and with nothing excluded; quick capture too", async () => {
    fresh();
    const { plugin, type } = await setup(undefined, settings({ llmExcludedFolders: "", llmExcludedTags: "", moveToQueue: false }));
    await type(NOTE, ["- [ ] Pay Kessler #Private"]);
    await plugin.quickCapture("Pay Kessler #private");
    await tick(80);
    assert.strictEqual(bodies.length, 0, sentText());
  });

  await t("label: the local bridge (Claude Code) gets no #private task either", async () => {
    fresh();
    const { type } = await setup(undefined, settings({ llmProvider: "claude-code", moveToQueue: false }));
    await type(NOTE, [`- [ ] ${PRIVATE}`]);
    await type(NOTE, ["- [ ] Buy milk"]);
    await tick(80);
    assert.doesNotMatch(sentText(), SECRET);
    assert.match(sentText(), /Buy milk/);
  });

  await t("win line: finishing a left-out task asks the LLM for nothing", async () => {
    fresh();
    const { plugin, app } = await setup(undefined, settings());
    const note = app.vault.getAbstractFileByPath(NOTE);
    plugin.addWin(note, { key: PRIVATE.toLowerCase(), title: PRIVATE, children: [] });
    plugin.addWin(note, { key: TAGGED.toLowerCase(), title: TAGGED, children: [] });
    plugin.addWin({ path: HIDDEN_PATH }, { key: FOLDER.toLowerCase(), title: FOLDER, children: [] });
    await tick(80);
    assert.strictEqual(bodies.length, 0, sentText());
    plugin.addWin(note, { key: "buy milk", title: "Buy milk", children: [{ status: "done", indent: "    ", title: "Pay Kessler #private", children: [] }] });
    await tick(80);
    assert.match(sentText(), /Buy milk/);
    assert.doesNotMatch(sentText(), SECRET, "a #private step is left out of the win's steps");
  });

  await t("regenerate: no left-out task or win is in any request; the others are", async () => {
    fresh();
    const { plugin } = await setup(undefined, withLog());
    await plugin.regenerate({ tags: true, wins: true, all: true });
    assert.ok(bodies.length >= 2, `sent ${bodies.length}`);
    assert.doesNotMatch(sentText(), SECRET);
    for (const p of PUBLIC) assert.ok(sentText().includes(p), p);
  });

  await t("regenerate: the counts in Trail's menu leave them out too", async () => {
    fresh();
    const { plugin } = await setup(undefined, withLog());
    const plan = plugin.regenPlan({ tags: true, wins: true, all: true });
    assert.strictEqual(plan.tags, PUBLIC.length);
    assert.strictEqual(plan.wins.length, PUBLIC.length);
    assert.ok(plan.list.every((x) => !SECRET.test(x.title)));
  });

  await t("rename everything: names of left-out tasks are not sent", async () => {
    fresh();
    const { plugin } = await setup(undefined, withLog({ graphLanguage: "Spanish" }));
    const learnt = { area: "Home", spends: false, subjects: [], action: null };
    plugin.learn(PRIVATE.toLowerCase(), { ...learnt, short: "kessler visit" }, {});
    plugin.learn(FOLDER.toLowerCase(), { ...learnt, short: "varga call" }, {});
    plugin.learn(TAGGED.toLowerCase(), { ...learnt, short: "ondrej visit" }, {});
    plugin.learn("buy milk", { ...learnt, short: "milk run" }, {});
    await plugin.renameGraph({ all: true });
    assert.match(sentText(), /milk run/);
    assert.doesNotMatch(sentText(), SECRET);
  });

  await t("duplicates: left-out tasks are not in the list the LLM compares", async () => {
    fresh();
    const { plugin } = await setup(undefined, withLog());
    assert.strictEqual(await plugin.checkDuplicates(true), true);
    assert.match(sentText(), /Buy milk/);
    assert.doesNotMatch(sentText(), SECRET);
  });

  await t("preview: more than one task shows the count and the first 5 lines; Cancel sends nothing", async () => {
    fresh();
    answer = "Cancel";
    const { plugin } = await setup(undefined, withLog());
    await plugin.regenerate({ tags: true, all: true });
    assert.strictEqual(opened.length, 1, "one preview for the whole action");
    const { text } = opened[0];
    assert.match(text, new RegExp(`${PUBLIC.length} tasks`));
    for (const p of PUBLIC.slice(0, 5)) assert.ok(text.includes(p), p);
    for (const p of PUBLIC.slice(5)) assert.ok(!text.includes(p), `only the first 5: ${p}`);
    assert.doesNotMatch(text, SECRET, "the preview lists only what would be sent");
    assert.strictEqual(bodies.length, 0, "Cancel sends nothing");
    assert.ok(notices.some((n) => /Nothing was sent/.test(n)), notices.join(" | "));
  });

  await t("preview: Cancel on Rename everything and on Check now sends nothing; Send sends", async () => {
    fresh();
    answer = "Cancel";
    const { plugin } = await setup(undefined, withLog({ graphLanguage: "Spanish" }));
    plugin.learn("buy milk", { area: "Home", spends: false, subjects: [], action: null, short: "milk run" }, {});
    plugin.learn("fix bike", { area: "Home", spends: false, subjects: [], action: null, short: "bike repair" }, {});
    await plugin.renameGraph({ all: true });
    await plugin.checkDuplicates(true);
    assert.strictEqual(opened.length, 2);
    assert.strictEqual(bodies.length, 0);
    answer = "Send";
    await plugin.checkDuplicates(true);
    assert.strictEqual(opened.length, 3);
    assert.strictEqual(bodies.length, 1);
  });

  await t("preview: one task is sent without asking; the buttons are built without HTML", async () => {
    fresh();
    const { type } = await setup(undefined, settings({ moveToQueue: false }));
    await type(NOTE, ["- [ ] Buy milk"]);
    await tick(80);
    assert.strictEqual(opened.length, 0);
    assert.strictEqual(bodies.length, 1);
    const code = fs.readFileSync(path.join(__dirname, "..", "src", "llm.js"), "utf8");
    assert.doesNotMatch(code, /innerHTML|outerHTML|insertAdjacentHTML/);
  });

  await t("settings: Excluded folders and Excluded tags sit in the AI section, empty, hidden while the LLM is off", async () => {
    const { plugin } = await setup();
    assert.strictEqual(plugin.settings.llmExcludedFolders, "");
    assert.strictEqual(plugin.settings.llmExcludedTags, "");
    const tab = plugin.settingTab;
    const rows = async () => { await tab.display(); return [...tab.containerEl.querySelectorAll(".setting-item")].map((el) => ({ name: el.dataset.name, desc: el.dataset.desc || "", heading: el.classList.contains("setting-item-heading"), shown: el.style.display !== "none" })); };
    let all = await rows();
    const ai = all.findIndex((r) => r.heading && r.name === "AI");
    const at = (name) => all.findIndex((r) => r.name === name && !r.heading);
    for (const name of ["Excluded folders", "Excluded tags"]) {
      assert.ok(at(name) > ai, `${name} under AI`);
      assert.strictEqual(all[at(name)].shown, false, `${name} hidden while the LLM is off`);
    }
    assert.match(all[at("Excluded tags")].desc, /#private/);
    plugin.settings.llm = true;
    plugin.settings.llmProvider = "anthropic";
    all = await rows();
    assert.ok(all[at("Excluded folders")].shown && all[at("Excluded tags")].shown);
  });

  await t("settings: saved settings are kept; the new ones start empty", async () => {
    const saved = { llm: true, llmProvider: "openai", winTone: "warm", graphLanguage: "Spanish", captureFolders: "Journal, Inbox" };
    const { plugin } = await setup(undefined, { ...saved });
    for (const [k, v] of Object.entries(saved)) assert.strictEqual(plugin.settings[k], v, k);
    assert.deepStrictEqual([plugin.settings.llmExcludedFolders, plugin.settings.llmExcludedTags], ["", ""]);
  });

  // ---- subtasks inherit privacy from any ancestor
  const NESTED = /kessler|varga|ondrej|lutz/i; // only in subtasks (and a note) of left-out tasks
  await t("subtasks: typed under a #private parent, as a grandchild, or under an excluded tag, they are not labelled", async () => {
    fresh();
    const { type } = await setup(undefined, settings({ moveToQueue: false }));
    await type(NOTE, ["- [ ] Health #private", "    - [ ] Call Lutz"]);
    await type(NOTE, ["- [ ] Errands", "    - [ ] Kessler errands #private", "        - [ ] Varga visit"]);
    await type(NOTE, ["- Notes #private", "    - [ ] Kessler plain-list child"]);
    await type(NOTE, ["- [ ] Teeth #health", "    - [ ] Ondrej appointment"]);
    await tick(80);
    assert.doesNotMatch(sentText(), NESTED);
    await type(NOTE, ["- [ ] Errands", "    - [ ] Buy milk"]);
    await tick(80);
    assert.match(sentText(), /Buy milk/, "a subtask of an ordinary task is still labelled");
  });

  await t("subtasks: parseTasks records the items above a subtask, outermost first", () => {
    const [top] = Plugin.helpers.parseTasks("- [ ] Errands\n    - [ ] Kessler errands #private\n        - [ ] Varga visit\n    - [ ] Buy milk", "x");
    assert.deepStrictEqual(top.children.map((c) => c.above), [["errands"], ["errands", "kessler errands #private"], ["errands"]]);
  });

  // Ticks every box in a note through the plugin's own completion scan, then runs every bulk path.
  const NOTE_LINES = [
    "- [ ] Errands",
    "    Lutz pin 1234, a note line under an ordinary task",
    "    - [ ] Kessler errands #private",
    "        - [ ] Varga visit",
    "    - [ ] Buy milk",
    "- [ ] Teeth #health",
    "    - [ ] Ondrej appointment",
    "- [ ] Health #private",
    "    - [ ] Call Lutz",
    "        - [ ] Ondrej grandchild",
  ];
  const finishAll = async (plugin, app) => {
    const lines = NOTE_LINES.slice();
    const editor = fakeEditor(lines), file = app.vault.getAbstractFileByPath(NOTE);
    await plugin.scanCompletions(editor, file);
    lines.forEach((l, i) => { lines[i] = l.replace("[ ]", "[x]"); });
    await plugin.scanCompletions(editor, file);
    await tick(80);
  };

  await t("subtasks: finished under a #private or excluded parent, at any depth, nothing of them is sent on any path", async () => {
    fresh();
    const { plugin, app } = await setup(undefined, settings({ graphLanguage: "Spanish" }));
    await finishAll(plugin, app);
    assert.ok(plugin.state.wins.length >= 8, `wins: ${plugin.state.wins.map((w) => w.title)}`);
    assert.match(sentText(), /Errands/, "the win line of the ordinary parent is asked for");
    assert.match(sentText(), /Buy milk/, "with its ordinary step");
    assert.doesNotMatch(sentText(), NESTED, "the win line carries no #private step, nothing inside it, and no note lines");
    const learnt = { area: "Home", spends: false, subjects: [], action: null };
    for (const w of plugin.state.wins) plugin.learn(w.key, { ...learnt, short: `${w.title.split(" ")[0]} short` }, {});
    await plugin.regenerate({ tags: true, wins: true, all: true });
    await plugin.renameGraph({ all: true });
    await plugin.checkDuplicates(true);
    assert.match(sentText(), /Errands short|Buy short/);
    assert.doesNotMatch(sentText(), NESTED);
  });

  await t("subtasks: an edited subtask of a #private task stays private", async () => {
    fresh();
    const events = [event("Health #private", 0, NOTE), { ...event("Call Lutz", 1, NOTE), parent: "health #private" },
      { ts: 3, day: TODAY, type: "edited", key: "call lutz now", title: "Call Lutz now", path: NOTE, was: "call lutz" }, event("Buy milk", 3), event("Water plants", 4)];
    const { plugin } = await setup(undefined, settings({ _state: { events, wins: [] } }));
    await plugin.regenerate({ tags: true, all: true });
    assert.match(sentText(), /Buy milk/);
    assert.doesNotMatch(sentText(), NESTED);
  });

  await t("duplicates: on its own it never opens the preview while you type; Check now does", async () => {
    fresh();
    const { plugin } = await setup(undefined, withLog());
    const learnt = { area: "Home", spends: false, subjects: [], action: null, short: "" };
    for (const p of PUBLIC) plugin.learn(p.toLowerCase(), learnt, {}); // more than enough new for a check
    assert.strictEqual(await plugin.checkDuplicates(), false);
    assert.deepStrictEqual([opened.length, bodies.length], [0, 0]);
    assert.strictEqual(await plugin.checkDuplicates(true), true);
    assert.deepStrictEqual([opened.length, bodies.length], [1, 1]);
  });

  await t("changelog: #private is always skipped, said in the release note", () => {
    const log = fs.readFileSync(path.join(__dirname, "..", "CHANGELOG.md"), "utf8");
    const unreleased = log.split(/\n## /)[1];
    assert.match(unreleased, /#private/);
    assert.match(unreleased, /Excluded folders/);
  });
});
