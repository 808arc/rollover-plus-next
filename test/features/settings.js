// Feature tests: settings, migration of old data, the settings tab. Run alone with `node test/features/settings.js`.
const { run, assert, Plugin, TODAY, tick, setup, keys } = require("./_helpers");

run("features/settings", async (t) => {
  await t("settings: a path is used once it is typed, and leaves no folders behind", async () => {
    const { plugin, app } = await setup("", { taskFile: "" });
    const tab = plugin.settingTab, files = () => [...app.vault.files.keys()].length;
    const before = files();
    for (const v of ["T", "Tas", "Tasks/Q"]) tab.saveLater("taskFile", v);
    assert.strictEqual(plugin.settings.taskFile, "");
    tab.hide(); await tick();
    assert.deepStrictEqual([plugin.settings.taskFile, plugin._data.taskFile, files()], ["Tasks/Q", "Tasks/Q", before]);
    tab.saveLater("exportFolder", "X"); await tab.display();
    assert.strictEqual(plugin.settings.exportFolder, "X", "redrawing the tab keeps what was typed");
  });
  await t("settings: a daily note folder that does not exist gets a warning, and is not replaced", async () => {
    const { plugin, app } = await setup("", { dailyNoteFolder: "journal" });
    const tab = plugin.settingTab, warning = () => tab.containerEl.querySelector(".rp-warning").textContent;
    const core = app.internalPlugins.getPluginById("daily-notes").instance.options;
    app.internalPlugins.getPluginById = () => ({ instance: { options: core } });
    const type = async (v) => { tab.saveLater("dailyNoteFolder", v); await tab.saveTyped(); };
    await tab.display();
    assert.strictEqual(warning(), 'There is no folder "journal", so no daily notes are found. Leave this blank to use "Journal".');
    assert.strictEqual(plugin.dailyConfig().folder, "journal", "no other folder is used silently");
    await type("Journal");
    assert.strictEqual(warning(), "", "gone once the folder is right, without opening the tab again");
    await type("Later");
    assert.ok(warning().startsWith('There is no folder "Later"'));
    await app.vault.createFolder("Later"); await tab.display();
    assert.strictEqual(warning(), "");
    await type("");
    assert.strictEqual(warning(), "");
    await type("/");
    assert.strictEqual(warning(), "", "the main folder of the vault always exists");
    core.folder = ""; await type("Typo");
    assert.ok(warning().endsWith("Leave this blank to use the main folder of the vault."));
    core.folder = "Gone"; await type("Typo/");
    assert.strictEqual(warning(), 'There is no folder "Typo", so no daily notes are found.', "a folder that is missing too is no advice");
    await app.vault.create("Typo", ""); await tab.display();
    assert.ok(warning(), "a file with that name is not a folder");
    await app.vault.createFolder("a/b"); await type("a//b");
    assert.strictEqual(warning(), "", "the path is read as the note path is: a//b is a/b");
  });
  await t("settings: wins that never took turns still do not", async () => {
    const { plugin } = await setup("", { rotateWins: 0 });
    assert.strictEqual(plugin.settings.winSeconds, 0);
    assert.ok(!("rotateWins" in plugin.settings));
    assert.strictEqual((await setup("", { rotateWins: 5 })).plugin.settings.winSeconds, 30);
  });
  await t("data from 1.0, 4.0 and 5.2 is taken over", async () => {
    const { plugin } = await setup(undefined, {
      winTone: "warm", settings: { llmModel: "m1", winTone: "rpg", journalFolder: "J" }, features: { winsPanel: false, dashboard: true },
      _state: { wins: [{ day: TODAY, key: "a", title: "a", outcome: "a", ts: 1 }], events: [] },
    });
    assert.deepStrictEqual([plugin.settings.winTone, plugin.settings.llmModel, plugin.settings.winsPanel, plugin.settings.llm], ["warm", "m1", false, false]);
    assert.ok(plugin.state.wins[0].id);
    await plugin.save();
    assert.strictEqual(plugin._data.settings.journalFolder, "J", "unknown saved data is kept");
  });
  await t("settings tab renders for every provider", async () => {
    const { plugin } = await setup();
    for (const llmProvider of Object.keys(Plugin.helpers.PROVIDERS)) {
      Object.assign(plugin.settings, { llmProvider, winTone: "custom" });
      await plugin.settingTab.display();
      assert.ok(plugin.settingTab.containerEl.childElementCount > 40);
    }
  });
  await t("renamed", () => {
    const manifest = require("../../manifest.json");
    assert.deepStrictEqual([manifest.id, manifest.name, manifest.version], ["rollover-plus-next", "Rollover Plus Next", require("../../package.json").version]);
  });
});
