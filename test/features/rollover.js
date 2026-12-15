// Regression tests for rollover, the path that deletes lines from earlier notes. Run alone with `node test/features/rollover.js`.
const { run, assert, D, TODAY, TF, NOTE, setup, notices } = require("./_helpers");

const YDAY = `Journal/${D(-1)}.md`;
const OLD = [
  "## Tasks",
  "- [ ] open one",
  "- [x] done one",
  "- [-] dropped one",
  "- [ ] open two [priority:: high]",
  "    - [ ] its child",
  "    - [x] its done child",
  `- [ ] later one [scheduled:: ${D(5)}]`,
  "",
  "## Journal",
  "wrote something",
].join("\n");
const times = (text, s) => text.split(s).length - 1;

// Today's note with a Tasks heading, tasks under it (daily mode, no task file).
async function daily() {
  const x = await setup();
  x.plugin.settings.taskFile = "";
  x.app.vault.set(NOTE, "## Tasks\n\n## Journal\n");
  await x.app.vault.create(YDAY, OLD);
  const undo = [];
  const notify = x.plugin.notify.bind(x.plugin);
  x.plugin.notify = (msg, changes = []) => { undo.push(changes); return notify(msg, changes); };
  return { ...x, undo };
}

run("features/rollover", async (t) => {
  await t("rollover: unfinished tasks move with their children, finished, dropped and held ones stay", async () => {
    const { plugin, get } = await daily();
    await plugin.rolloverToToday();
    const today = get(NOTE), yday = get(YDAY);
    for (const line of ["- [ ] open one", "- [ ] open two [priority:: high]", "    - [ ] its child", "    - [x] its done child"]) {
      assert.strictEqual(times(today, line), 1, `${line} once in today:\n${today}`);
      assert.strictEqual(times(yday, line), 0, `${line} gone from yesterday:\n${yday}`);
    }
    for (const line of ["- [x] done one", "- [-] dropped one", "later one"]) {
      assert.strictEqual(times(yday, line), 1, `${line} stays:\n${yday}`);
      assert.strictEqual(times(today, line), 0, `${line} not copied:\n${today}`);
    }
    assert.ok(yday.includes("## Journal\nwrote something"), "the rest of the note is untouched");
    assert.ok(today.indexOf("open two") < today.indexOf("open one"), "priority first");
    assert.ok(today.indexOf("open one") < today.indexOf("## Journal"), "under the Tasks heading");
    assert.strictEqual(plugin.state.events.filter((e) => e.type === "rolled").length, 2);
  });

  await t("rollover: a second run moves nothing and duplicates nothing", async () => {
    const { plugin, get } = await daily();
    await plugin.rolloverToToday();
    const today = get(NOTE), yday = get(YDAY), events = plugin.state.events.length;
    await plugin.rolloverToToday();
    await plugin.rolloverToToday(7);
    assert.strictEqual(get(NOTE), today);
    assert.strictEqual(get(YDAY), yday);
    assert.strictEqual(plugin.state.events.length, events, "no second 'rolled' events");
    assert.ok(/no unfinished tasks/.test(notices.at(-1)), notices.at(-1));
  });

  await t("rollover: into the task file, twice, keeps one copy of each task", async () => {
    const { plugin, app, tasks } = await setup("## Tasks\n- [ ] already here\n");
    await app.vault.create(YDAY, OLD);
    await plugin.rolloverToToday();
    await plugin.rolloverToToday();
    const text = tasks();
    for (const line of ["- [ ] already here", "- [ ] open one", "- [ ] open two [priority:: high]", "    - [ ] its child"]) assert.strictEqual(times(text, line), 1, `${line}:\n${text}`);
    assert.ok(!text.includes("done one") && !text.includes("later one"), text);
    assert.strictEqual(times(app.vault.get(YDAY), "- [ ]"), 1, "only the held task is left open there");
    assert.strictEqual(app.vault.get(TF), text);
  });

  await t("rollover: automatic rollover on note creation runs once a day, with no duplicates", async () => {
    const { plugin, app, get } = await daily();
    plugin.settings.rolloverOnFileCreate = true;
    const file = app.vault.getAbstractFileByPath(NOTE);
    await plugin.autoRollover(file);
    const today = get(NOTE);
    app.vault.set(YDAY, get(YDAY) + "\n- [ ] typed after the rollover");
    await plugin.autoRollover(file);
    assert.strictEqual(get(NOTE), today, "not a second time today");
    assert.strictEqual(times(today, "- [ ] open one"), 1);
    assert.deepStrictEqual(plugin.settings.lastAutomaticRollover, { day: TODAY, path: NOTE });
  });

  await t("rollover: undo puts both notes back exactly", async () => {
    const { plugin, get, undo } = await daily();
    const before = get(NOTE);
    await plugin.rolloverToToday();
    assert.strictEqual(undo.at(-1).length, 2, "the destination and the source");
    await plugin.undo(undo.at(-1));
    assert.strictEqual(get(NOTE), before);
    assert.strictEqual(get(YDAY), OLD);
  });

  await t("rollover: undo keeps what was written in both notes since", async () => {
    const { plugin, app, get, undo } = await daily();
    await plugin.rolloverToToday();
    assert.ok(get(NOTE).includes("\n## Journal\n"), get(NOTE));
    app.vault.set(NOTE, get(NOTE).replace("\n## Journal\n", "\n## Journal, renamed\n") + "later thought\n");
    app.vault.set(YDAY, get(YDAY) + "\nP.S.");
    await plugin.undo(undo.at(-1));
    assert.ok(get(NOTE).endsWith("later thought\n") && !get(NOTE).includes("open one"), get(NOTE));
    assert.ok(get(NOTE).includes("\n## Journal, renamed\n"), "an edited line is kept too");
    assert.strictEqual(get(YDAY), OLD + "\nP.S.");
  });

  await t("rollover: a source note edited meanwhile keeps its tasks, nothing is lost", async () => {
    const { plugin, app, get } = await daily();
    const real = app.vault.process;
    app.vault.process = async (f, fn) => {
      if (f.path === YDAY) app.vault.set(YDAY, get(YDAY) + "\n- [ ] typed meanwhile");
      return real(f, fn);
    };
    try { await plugin.rolloverToToday(); } finally { app.vault.process = real; }
    assert.ok(get(YDAY).includes("- [ ] open one") && get(YDAY).includes("typed meanwhile"), "source kept as it is");
    assert.ok(get(NOTE).includes("- [ ] open one"), "copied to today");
    assert.ok(/changed meanwhile/.test(notices.at(-1)), notices.at(-1));
  });
});
