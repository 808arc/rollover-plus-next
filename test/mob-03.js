// MOB-03: opening the configured Inbox file has an icon in the mobile toolbar.
const assert = require("assert");
const { run, setup } = require("./features/_helpers");

run("mob-03", async (t) => {
  await t("Open Inbox task file command has a file icon", async () => {
    const { plugin } = await setup();
    const command = plugin.commands.find((item) => item.id === "open-inbox-task-file");
    assert.ok(command, "Open Inbox task file command exists");
    assert.strictEqual(command.icon, "file-text");
  });
});
