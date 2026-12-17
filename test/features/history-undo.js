// Feature tests: undo and clearing the log. Run alone with `node test/features/history-undo.js`.
const { run, assert, notices, Plugin, TF, setup, tickBox } = require("./_helpers");

run("features/history-undo", async (t) => {
  await t("clear log", async () => {
    const { plugin, el } = await setup("## Tasks\n- [ ] a\n");
    await tickBox(el.querySelector(".rp-row input"));
    await plugin.clearLog();
    assert.deepStrictEqual([plugin._data._state.events, plugin._data._state.wins], [[], []]);
  });
  await t("undo takes back one change and keeps later ones", async () => {
    const { takeBack, parseTasks } = Plugin.helpers;
    assert.strictEqual(takeBack("a\nb\nc", "a\nc", "a\nc\nd"), "a\nb\nc\nd");
    assert.strictEqual(takeBack("a\nb", "a\nB", "x\na\nB\ny"), "x\na\nb\ny");
    assert.strictEqual(takeBack("a\nb", "a\nB", "a\nZ"), null, "the same line was edited");
    assert.strictEqual(takeBack("a\nb", "a\nB", "a\nb"), "a\nb", "already taken back");
    assert.strictEqual(takeBack("a\nb", "a\nB\nnext", "a\r\nB\r\nnext\r\nz"), "a\r\nb\r\nz");
    const { plugin, app, tasks } = await setup("## Tasks\n- [ ] a\n- [ ] b\n- [ ] c\n");
    const file = app.vault.getAbstractFileByPath(TF), at = (title) => parseTasks(tasks(), "xX-").find((x) => x.title === title);
    const undos = [];
    plugin.notify = (_, changes) => undos.push(changes);
    await plugin.complete(file, at("a")); await plugin.complete(file, at("b"));
    app.vault.set(TF, `${tasks()}- [ ] later\n`);
    await plugin.undo(undos[0]);
    assert.ok(/- \[ \] a\n- \[x\] b.*\n- \[ \] c\n- \[ \] later/.test(tasks()), tasks());
    assert.deepStrictEqual(plugin.state.wins.map((w) => w.key), ["b"]);
    app.vault.set(TF, tasks().replace(/- \[x\] b.*/, "- [x] b, rewritten"));
    const now = tasks();
    await plugin.undo(undos[1]);
    assert.strictEqual(tasks(), now);
    assert.ok(/edited since/.test(String(notices.at(-1))));
  });

  // ---- regression: undo restores exactly what was there and nothing else
  const undoable = async (body) => {
    const x = await setup(body);
    const undos = [];
    x.plugin.notify = (_, changes) => undos.push(changes);
    const file = x.app.vault.getAbstractFileByPath(TF);
    const at = (title) => Plugin.helpers.parseTasks(x.tasks(), "xX-").find((y) => y.title === title && y.status === "todo");
    return { ...x, undos, file, at };
  };

  await t("undo: a finished repeating task comes back byte for byte, next occurrence and win gone", async () => {
    const body = "## Tasks\r\n- [ ] gym [repeat:: every day] [priority:: high] ^gym1\r\n\t- [ ] warm up\r\n- [ ] other  \r\n";
    const { plugin, tasks, undos, file, at } = await undoable(body);
    await plugin.complete(file, at("gym"));
    assert.notStrictEqual(tasks(), body);
    await plugin.undo(undos[0]);
    assert.strictEqual(tasks(), body);
    assert.deepStrictEqual(plugin.state.wins, []);
  });

  await t("undo: taking back the same change twice leaves the text alone the second time", async () => {
    const { plugin, app, tasks, undos, file, at } = await undoable("## Tasks\n- [ ] a\n- [ ] b\n");
    await plugin.complete(file, at("a"));
    await plugin.undo(undos[0]);
    app.vault.set(TF, `${tasks()}- [ ] typed after\n`);
    const now = tasks();
    await plugin.undo(undos[0]);
    assert.strictEqual(tasks(), now);
  });

  await t("undo: lines typed right above and right below the finished task are kept", async () => {
    const { plugin, app, tasks, undos, file, at } = await undoable("## Tasks\n- [ ] a [repeat:: every week]\n- [ ] b\n");
    await plugin.complete(file, at("a"));
    const lines = tasks().split("\n");
    lines.splice(1, 0, "- [ ] above");
    lines.splice(4, 0, "- [ ] below");
    app.vault.set(TF, lines.join("\n"));
    await plugin.undo(undos[0]);
    assert.strictEqual(tasks(), "## Tasks\n- [ ] above\n- [ ] a [repeat:: every week]\n- [ ] below\n- [ ] b\n");
  });

  await t("undo: an edit to the new next occurrence stops the undo, and nothing is written", async () => {
    const { plugin, app, tasks, undos, file, at } = await undoable("## Tasks\n- [ ] a [repeat:: every day]\n");
    await plugin.complete(file, at("a"));
    app.vault.set(TF, tasks().replace(/- \[ \] a (.*)/, "- [ ] a, moved to Friday $1"));
    const now = tasks(), wins = plugin.state.wins.length;
    await plugin.undo(undos[0]);
    assert.strictEqual(tasks(), now);
    assert.strictEqual(plugin.state.wins.length, wins, "the win stays as the text does");
    assert.ok(/edited since/.test(String(notices.at(-1))));
  });

  await t("undo: an older change is taken back without touching a newer one on another task", async () => {
    const { plugin, tasks, undos, file, at } = await undoable("## Tasks\n- [ ] a\n- [ ] b\n- [ ] c\n");
    await plugin.complete(file, at("a"));
    await plugin.complete(file, at("c"));
    const c = tasks().split("\n")[3];
    await plugin.undo(undos[0]);
    assert.deepStrictEqual(tasks().split("\n").slice(1, 4), ["- [ ] a", "- [ ] b", c]);
    assert.deepStrictEqual(plugin.state.wins.map((w) => w.key), ["c"]);
  });

  await t("undo: a file that changes between the read and the write keeps its newer text and the win", async () => {
    const { plugin, app, tasks, undos, file, at } = await undoable("## Tasks\n- [ ] a\n- [ ] b\n");
    await plugin.complete(file, at("a"));
    const newer = `${tasks()}- [ ] typed in between \u00e9\r\n`, wins = plugin.state.wins.length;
    const { read } = app.vault;
    let raced = false;
    app.vault.read = async (f) => {
      const text = await read.call(app.vault, f);
      if (f === file && !raced) { raced = true; app.vault.set(TF, newer); }
      return text; // undo gets the old text, the file already has the new one
    };
    await plugin.undo(undos[0]);
    app.vault.read = read;
    assert.ok(raced);
    assert.strictEqual(tasks(), newer);
    assert.ok(/changed meanwhile/.test(String(notices.at(-1))), String(notices.at(-1)));
    assert.strictEqual(plugin.state.wins.length, wins, "the win stays as the text does");
  });
});
