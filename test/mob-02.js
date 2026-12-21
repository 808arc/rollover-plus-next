// MOB-02: Open Trail has an icon so it can be recognized in the mobile toolbar.
const assert = require("assert");
const { run, setup } = require("./features/_helpers");

run("mob-02", async (t) => {
  await t("Open Trail command has a recognizable icon", async () => {
    const { plugin } = await setup();
    const command = plugin.commands.find((item) => item.id === "open-self-study-graph");
    assert.ok(command, "Open Trail command exists");
    assert.strictEqual(command.icon, "git-fork");
  });
});
