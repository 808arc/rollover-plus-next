// UX-01: the settings tab is grouped under four headings, the LLM options hide while the LLM is off,
// and every description that was changed here is pinned to the behaviour it describes.
const fs = require("fs");
const path = require("path");
const { run, assert, setup, tick, TF, D } = require("./features/_helpers");

const GROUPS = {
  "Daily notes": [
    "Automatic rollover on daily note open", "Automatic rollover source", "Daily note folder", "Rollover to today source",
    "Roll over from heading", "Roll over to heading", "Delete tasks from source note", "Remove empty tasks in rollover",
    "Roll over task children", "Done status markers", "Undo link in notices", "Hold scheduled tasks", "Most important first",
    "Dates and priority in typed tasks", "Date words without @", "Languages for date words", "Typed commands for held tasks",
    "Guess high priority from words", "Move new checkboxes to the Inbox", "Capture from folders", "Commas make subtasks",
    "Repeating tasks", "Finish tasks with the Tasks plugin", "Completion date",
  ],
  Inbox: [
    "Task file", "Visible tasks", "Show the block", "Wins panel", "Keep earlier wins", "Rotate wins", "Edit in the Inbox",
    "Later button", "Swipe for later", "Drop button", "Finish the parent with its last subtask", "Win phrases",
    "Stock phrase for other wins", "Win tone", "Custom win prompt",
  ],
  History: ["Record events", "Export folder", "Trail", "Time in Trail", "Trail language", "Clear event log"],
  AI: ["Use an LLM", "Provider", "Graph prompt", "Excluded folders", "Excluded tags", "Address", "Model", "API key"],
};
const LLM_ONLY = ["Custom win prompt", ...GROUPS.AI.slice(1)];

// The tab as the user sees it: [{ name, desc, heading, shown, control, el }] in order.
async function open(settings = {}) {
  const x = await setup();
  Object.assign(x.plugin.settings, { llmProvider: "openai", winTone: "custom", ...settings });
  const tab = x.plugin.settingTab;
  await tab.display();
  const rows = () => [...tab.containerEl.querySelectorAll(".setting-item")].map((el) => ({
    el, name: el.dataset.name, desc: el.dataset.desc || "", heading: el.classList.contains("setting-item-heading"),
    shown: el.style.display !== "none", control: el.control,
  }));
  const row = (name) => rows().find((r) => r.name === name && !r.heading);
  return { ...x, tab, rows, row };
}
const src = (f) => fs.readFileSync(path.join(__dirname, "..", "src", f), "utf8");

run("ux-01", async (t) => {
  await t("groups: four headings, in order, and every setting sits under its group", async () => {
    const { rows } = await open({ llm: true });
    const all = rows();
    assert.deepStrictEqual(all.filter((r) => r.heading).map((r) => r.name), Object.keys(GROUPS));
    assert.ok(all[0].heading, "nothing above the first heading");
    const seen = {};
    let group = null;
    for (const r of all) {
      if (r.heading) { group = r.name; continue; }
      (seen[group] ||= []).push(r.name);
    }
    assert.deepStrictEqual(seen, GROUPS);
  });

  await t("groups: headings come from setHeading, and the tab writes no HTML", () => {
    const code = src("settings.js");
    assert.ok(!/innerHTML|outerHTML|insertAdjacentHTML/.test(code));
    assert.match(code, /setHeading\(\)/);
  });

  await t("LLM off: its options are hidden, the toggle is not", async () => {
    const { rows, row } = await open({ llm: false });
    assert.ok(row("Use an LLM").shown);
    for (const name of LLM_ONLY) assert.strictEqual(row(name)?.shown, false, `${name} hidden`);
    const shown = rows().filter((r) => r.shown && !r.heading).map((r) => r.name);
    assert.deepStrictEqual(shown.filter((n) => !LLM_ONLY.includes(n)), shown, "nothing else is hidden");
  });

  await t("LLM on: its options show at once, without drawing the tab again", async () => {
    const { tab, row, plugin } = await open({ llm: false });
    let redrawn = 0;
    const display = tab.display.bind(tab);
    tab.display = async () => { redrawn++; return display(); };
    const before = row("API key").el;
    await row("Use an LLM").control.changed(true);
    assert.strictEqual(plugin.settings.llm, true, "saved");
    assert.strictEqual(redrawn, 0);
    for (const name of LLM_ONLY) assert.strictEqual(row(name).shown, true, `${name} shown`);
    assert.strictEqual(row("API key").el, before, "the same rows, not new ones");
    await row("Use an LLM").control.changed(false);
    for (const name of LLM_ONLY) assert.strictEqual(row(name).shown, false, `${name} hidden again`);
  });

  await t("LLM off: Trail language stays shown, because its saved names and English need no LLM", async () => {
    const { row, plugin } = await open({ llm: false, graphLanguage: "Spanish" });
    assert.strictEqual(row("Trail language").shown, true);
    await row("Use an LLM").control.changed(false);
    assert.strictEqual(row("Trail language").shown, true, "turning the LLM off does not hide it");
    plugin.state.names = { "spanish|word:rent": { name: "alquiler" } };
    assert.strictEqual(plugin.nameOf({ id: "cat:rent", type: "Category", label: "rent" }), "alquiler", "saved names show with the LLM off");
    assert.match(row("Trail language").desc, /Names already translated show without the LLM/);
  });

  await t("LLM on: Custom win prompt shows only for the custom tone", async () => {
    const { row } = await open({ llm: true, winTone: "warm" });
    assert.strictEqual(row("Custom win prompt"), undefined);
  });

  // Each description changed in UX-01, next to the behaviour it describes.
  await t("label: Rollover to today source names the last daily note, which it uses even with gaps", async () => {
    const { row, plugin, app, tasks } = await open();
    assert.deepStrictEqual(row("Rollover to today source").control.options, { "previous-note": "Last daily note", "past-week": "Past week" });
    assert.match(row("Rollover to today source").desc, /most recent earlier daily note, even with gaps/);
    await app.vault.create(`Journal/${D(-3)}.md`, "- [ ] three days ago\n");
    await plugin.rolloverToToday();
    assert.match(tasks(), /three days ago/, "no note yesterday: the last one before it is used");
  });

  await t("label: Move new checkboxes to the Inbox names the task file, where they go", async () => {
    const { row, type, tasks } = await open();
    assert.match(row("Move new checkboxes to the Inbox").desc, /moves to the task file, or under the Tasks heading of today's note when the task file is blank/);
    const note = await type(`Journal/${D(0)}.md`, ["- [ ] call the bank"]);
    assert.match(tasks(), /call the bank/);
    assert.doesNotMatch(note.join("\n"), /call the bank/, "gone from the note");
  });

  await t("label: Task file says rolled-over tasks go there too", async () => {
    const { row, plugin, app, tasks } = await open();
    assert.match(row("Task file").desc, /Typed checkboxes and tasks rolled over to today move here/);
    await app.vault.create(`Journal/${D(-1)}.md`, "- [ ] from yesterday\n");
    await plugin.rolloverToToday();
    assert.match(tasks(), /from yesterday/);
    assert.strictEqual(TF, plugin.taskFilePath());
  });

  await t("label: Visible tasks says what it counts, its range, and that limit: wins", async () => {
    const { row, plugin, app } = await open();
    assert.strictEqual(row("Visible tasks").desc, "How many tasks the Inbox shows, from 1 to 99. `limit: 2` inside a rollover-plus code block overrides it for that block.");
    app.vault.set(TF, "## Tasks\n" + [1, 2, 3, 4, 5, 6].map((n) => `- [ ] task ${n}`).join("\n") + "\n");
    const shown = async (source) => {
      const el = document.body.createDiv();
      await plugin.processors["rollover-plus"](source, el, {});
      await tick();
      return el.querySelectorAll(".rp-item:not(.is-more) .rp-row .rp-text").length;
    };
    plugin.settings.queueLimit = 3;
    assert.strictEqual(await shown(""), 3);
    assert.strictEqual(await shown("limit: 2"), 2);
  });

  await t("label: Hold scheduled tasks says they stay out of the Inbox too", async () => {
    const { row, plugin, app } = await open();
    assert.match(row("Hold scheduled tasks").desc, /stays where it is, and out of the Inbox, until that day/);
    app.vault.set(TF, `## Tasks\n- [ ] later one [scheduled:: ${D(2)}]\n- [ ] now one\n`);
    const el = document.body.createDiv();
    await plugin.processors["rollover-plus"]("", el, {});
    await tick();
    assert.match(el.textContent, /now one/);
    assert.doesNotMatch(el.textContent, /later one/);
  });

  await t("label: Record events names every kind of event the log keeps", async () => {
    const { row } = await open();
    const desc = row("Record events").desc;
    const WORDS = { created: "added", edited: "edited", rolled: "rolled over", moved: "moved", skipped: "put off", completed: "finished", dropped: "dropped", reopened: "reopened" };
    const kinds = new Set();
    for (const f of fs.readdirSync(path.join(__dirname, "..", "src"))) for (const m of src(f).matchAll(/this\.log\("(\w+)"/g)) kinds.add(m[1]);
    assert.deepStrictEqual([...kinds].sort(), Object.keys(WORDS).sort(), "a new kind needs a word here and in the description");
    for (const [kind, word] of Object.entries(WORDS)) assert.ok(desc.includes(word), `${kind}: "${word}" in "${desc}"`);
  });

  await t("label: Export folder says earlier versions of Trail are kept there", async () => {
    const { row, plugin } = await open({ exportFolder: "Out" });
    assert.match(row("Export folder").desc, /where earlier versions of Trail are kept/);
    assert.ok(plugin.historyFolder().startsWith("Out/"));
  });

  await t("label: Clear event log names the Trail tags, links and names it removes", async () => {
    const { row, plugin } = await open();
    assert.match(row("Clear event log").desc, /Trail tags, links and names, the saved versions of Trail, and the task order you set by hand/);
    Object.assign(plugin.state, { topics: { a: {} }, links: { a: {} }, names: { "x|y": { name: "z" } }, order: { keys: ["a"], day: "x" } });
    await plugin.clearLog();
    assert.deepStrictEqual([plugin.state.topics, plugin.state.links, plugin.state.names, plugin.state.order], [{}, {}, {}, null]);
  });

  await t("label: the LLM texts call the graph Trail, and its button Regenerate…", async () => {
    const { row } = await open({ llm: true });
    assert.match(row("Use an LLM").desc, /in Trail\b/);
    assert.match(row("Graph prompt").desc, /Press Regenerate… in Trail/);
    assert.ok(src("graph-view.js").includes('text: "Regenerate…"'));
    for (const r of [row("Use an LLM"), row("Graph prompt")]) assert.doesNotMatch(r.desc, /\bgraph\b/);
  });
});
