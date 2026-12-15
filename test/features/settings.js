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
