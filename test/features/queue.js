// Feature tests: the queue block: editing, subtasks, switches, sorting, windows and dragging. Run alone with `node test/features/queue.js`.
const { run, assert, obsidian, Plugin, D, TODAY, tick, TF, setup, tickBox, open, mergeState, keys, inWindow, order, drag } = require("./_helpers");

run("features/queue", async (t) => {
  await t("queue: edit a title, dates work, a ! marker sets the priority (UX-19), Escape cancels", async () => {
    const { plugin, el, tasks } = await setup("## Tasks\n- [ ] milk [priority:: high] ^m\n");
    const edit = async (value, key) => {
      const text = el.querySelector(".rp-row .rp-text");
      assert.strictEqual(text.getAttribute("contenteditable"), "true"); // editable as it stands (UX-15)
      text.focus();
      text.textContent = value;
      plugin.refresh(); await tick();
      assert.ok(text.isConnected, "a refresh does not interrupt the edit");
      text.dispatchEvent(new window.KeyboardEvent("keydown", { key }));
      await tick();
    };
    await edit("nothing", "Escape");
    assert.strictEqual(tasks(), "## Tasks\n- [ ] milk [priority:: high] ^m\n");
    assert.strictEqual(el.querySelector(".rp-row .rp-text").textContent, "milk");
    await edit("oat milk !", "Enter");
    assert.strictEqual(tasks(), "## Tasks\n- [ ] oat milk [priority:: medium] ^m\n");
    await edit("oat milk !!! @tomorrow", "Enter");
    assert.strictEqual(tasks(), `## Tasks\n- [ ] oat milk [scheduled:: ${D(1)}] [priority:: highest] ^m\n`);
    assert.ok(el.textContent.includes("Clear for today."));
    assert.ok(plugin.state.events.some((e) => e.type === "edited" && e.was === "milk"));
  });
  await t("queue: last subtask finishes the parent, undo reopens both", async () => {
    const start = "## Tasks\n- [ ] trip\n    - [ ] tickets\n    - [ ] bags\n";
    const { plugin, el, tasks } = await setup(start);
    let undo;
    plugin.notify = (_, changes) => { undo = changes; };
    await tickBox(el.querySelectorAll(".rp-sub input")[0]);
    assert.ok(tasks().includes("- [ ] trip"));
    plugin.settings.completeParent = false;
    await tickBox(el.querySelectorAll(".rp-sub input")[1]);
    assert.ok(tasks().includes("- [ ] trip"), "off: parent stays open");
    await tickBox(el.querySelectorAll(".rp-sub input")[1], false);
    plugin.settings.completeParent = true;
    const before = tasks();
    plugin.state.wins = plugin.state.wins.filter((w) => w.key !== "bags");
    await tickBox(el.querySelectorAll(".rp-sub input")[1]);
    assert.ok(tasks().includes(`- [x] trip [completion:: ${TODAY}]`), tasks());
    assert.deepStrictEqual(plugin.state.wins.map((w) => w.key), ["tickets", "bags", "trip"]);
    await plugin.undo(undo);
    assert.strictEqual(tasks(), before);
    assert.deepStrictEqual(plugin.state.wins.map((w) => w.key), ["tickets"]);
  });
  await t("queue: switches hide the wins panel, buttons, or the block", async () => {
    const { plugin, el } = await setup("## Tasks\n- [ ] a\n");
    Object.assign(plugin.settings, { winsPanel: false, queueRotation: false, dropTasks: false, inlineEditing: false });
    plugin.refresh(); await tick();
    assert.ok(el.querySelector(".rp-single") && !el.textContent.includes("Wins") && !el.querySelector(".rp-actions button"));
    el.querySelector(".rp-text").click();
    assert.ok(!el.querySelector("[contenteditable]"));
    plugin.settings.dashboard = false;
    plugin.refresh(); await tick();
    assert.strictEqual(el.childElementCount, 0);
  });
  await t("the number opens all tasks or all wins in a window that stays up to date", async () => {
    const { plugin, el, tasks } = await setup("## Tasks\n- [ ] a\n- [ ] b\n- [ ] c\n");
    for (const [key, ts] of [["x", 2], ["y", 1]]) plugin.state.wins.push({ id: key, day: TODAY, key, title: key, outcome: key, path: TF, ts }); // fixed: newest first, b is newer
    const e2 = document.body.createDiv();
    await plugin.processors["rollover-plus"]("limit: 1", e2, {});
    let modal;
    const { open } = obsidian.Modal.prototype;
    obsidian.Modal.prototype.open = function () { modal = this; document.body.append(this.contentEl); this.onOpen(); };
    obsidian.Modal.prototype.close = function () { this.onClose(); };
    const press = async (n) => { e2.querySelectorAll(".rp-more")[n].click(); await tick(); };
    const rows = (cls) => [...modal.contentEl.querySelectorAll(`${cls} .rp-text`)].map((x) => x.textContent).join();
    await press(0);
    assert.strictEqual(rows(".rp-row"), "a,b,c");
    await tickBox(modal.contentEl.querySelectorAll(".rp-row input")[1]);
    await tick();
    assert.strictEqual(rows(".rp-row"), "a,c");
    assert.ok(/\[x\] b/.test(tasks()) && el.isConnected);
    modal.contentEl.querySelector(".rp-row .rp-text").focus(); // UX-15: no edit button, the text takes the focus
    modal.close();
    assert.strictEqual(modal.contentEl.querySelector(".rp-text.is-editing"), null);
    assert.ok(modal.contentEl.querySelector(".rp-row") || (await tick(), modal.contentEl.querySelector(".rp-row")), "Escape ends the edit first");
    const before = plugin.renderers.size;
    modal.close();
    assert.strictEqual(plugin.renderers.size, before - 1);
    await press(1);
    assert.strictEqual(rows(".rp-win"), "b,x,y");
    modal.close();
    obsidian.Modal.prototype.open = open;
  });
  await t("queue: a task that moved to another line is still the one that gets ticked", async () => {
    const { plugin, app, tasks } = await setup("## Tasks\n- [ ] a\n- [ ] b\n");
    const a = Plugin.helpers.parseTasks(tasks(), "xX-")[0];
    app.vault.set(TF, "## Tasks\n- [ ] new\n- [ ] a\n- [ ] b\n");
    await plugin.complete(app.vault.getAbstractFileByPath(TF), a);
    assert.ok(/- \[ \] new\n- \[x\] a/.test(tasks()), tasks());
  });
  await t("queue: one button puts off all shown tasks and brings up the hidden ones", async () => {
    const { plugin, el } = await setup("## Tasks\n- [ ] a\n- [ ] b\n- [ ] c\n- [ ] d\n- [ ] e\n", { queueLimit: 2 });
    const shown = () => [...el.querySelectorAll(".rp-item:not(.is-more) .rp-row .rp-text")].map((x) => x.textContent).join();
    const press = async () => { el.querySelector(".rp-reroll").click(); await tick(); return shown(); };
    plugin.state.skips = { [TODAY]: { c: 3 } };
    plugin.refresh(); await tick();
    assert.deepStrictEqual([shown(), await press(), await press()], ["a,b", "d,e", "c,a"]);
    assert.strictEqual(plugin.state.events.filter((e) => e.type === "skipped").length, 4);
    plugin.settings.queueLimit = 9;
    const all = document.body.createDiv();
    await plugin.renderQueue(all, 9);
    assert.strictEqual(all.querySelector(".rp-reroll"), null, "nothing hidden, nothing to bring up");
  });
  await t("queue: the sort button goes from priority to newest, oldest and back", async () => {
    const { plugin, el } = await setup("## Tasks\n- [ ] a\n- [ ] b [priority:: high]\n- [ ] c [created:: 2020-01-02]\n- [ ] d\n- [ ] e renamed\n", { queueLimit: 9 });
    const shown = () => [...el.querySelectorAll(".rp-row .rp-text")].map((x) => x.textContent[0]).join("");
    const press = async () => { el.querySelector(".rp-sort").click(); await tick(); return shown(); };
    const typed = (key, n) => ({ ts: Date.now() - n * 60000, day: TODAY, type: "created", key, title: key });
    plugin.state.events = [typed("e", 5), typed("b", 4), { ts: Date.now(), day: TODAY, type: "edited", key: "e renamed", title: "e renamed", was: "e" }];
    plugin.refresh(); await tick();
    assert.strictEqual(shown(), "bacde");
    assert.strictEqual(await press(), "becda", "newest: typed, then dated, then by line");
    assert.ok(/newest first/i.test(el.querySelector(".rp-head").textContent));
    plugin.sortedAt.queueSort -= 3000; plugin.refresh(); await tick();
    assert.ok(!/first/i.test(el.querySelector(".rp-head").textContent), "the words go away");
    assert.strictEqual(await press(), "adceb", "oldest is the exact reverse");
    assert.strictEqual((await plugin.loadData()).queueSort, "oldest", "remembered");
    plugin.state.skips = { [TODAY]: { a: 1 } };
    plugin.refresh(); await tick();
    assert.strictEqual(shown(), "dceba", "put off today = last");
    plugin.state.skips = {};
    assert.strictEqual(await press(), "bacde");
  });
  await t("queue: a click on the count shows only that task, with its subtasks", async () => {
    const { plugin, el } = await setup("## Tasks\n- [ ] move\n    - [x] sign\n    - [ ] pack\n- [ ] plain\n");
    const folded = () => el.querySelector(".rp-item").classList.contains("is-folded");
    assert.deepStrictEqual([...el.querySelectorAll(".rp-fold")].map((x) => x.textContent), ["1/2"]);
    const tasks = () => [...el.querySelectorAll(".rp-row .rp-text")].map((x) => x.textContent).join();
    assert.ok(folded());
    assert.strictEqual(tasks(), "move,plain");
    el.querySelector(".rp-fold").click(); await tick();
    assert.ok(!folded());
    assert.strictEqual(tasks(), "move");
    assert.ok(el.querySelector(".rp-list.is-focus").style.getPropertyValue("--rp-rows") === "4", "as high as the wins");
    await tickBox(el.querySelectorAll(".rp-sub input")[0], false); await tick();
    assert.strictEqual(el.querySelector(".rp-fold").textContent, "0/2");
    assert.ok(!folded(), "stays open when the list is redrawn");
    el.querySelector(".rp-fold").click(); await tick();
    assert.ok(folded());
    assert.strictEqual(tasks(), "move,plain");
    el.querySelector(".rp-fold").click(); await tick();
    await tickBox(el.querySelector(".rp-row input")); await tick();
    assert.strictEqual(tasks(), "plain", "a finished task gives way to the others");
  });
  await t("lists: everything is there to scroll to; the timer waits meanwhile", async () => {
    const wins = Array.from({ length: 60 }, (_, i) => ({ id: `w${i}`, day: TODAY, key: `k${i}`, title: `k${i}`, outcome: `k${i}`, path: TF, ts: i + 1 }));
    const { plugin, el } = await setup("## Tasks\n" + "abcdef".split("").map((x) => `- [ ] ${x}\n`).join(""), { _state: { wins } });
    assert.strictEqual(order(el), "abcdef");
    assert.deepStrictEqual([el.querySelectorAll(".rp-win").length, el.querySelectorAll(".rp-more")[1].textContent], [50, "+56"]);
    const list = el.querySelectorAll(".rp-list")[1];
    list.scrollTop = 40;
    plugin.winsTurnedAt = 0; plugin.winsTickedAt = 0; plugin.autoTurnWins();
    assert.strictEqual(el.querySelector(".rp-win .rp-text").textContent, "k59");
    plugin.refresh(); await tick();
    assert.strictEqual(el.querySelectorAll(".rp-list")[1].scrollTop, 40, "a redraw keeps the place");
    el.querySelectorAll(".rp-list")[1].scrollTop = 0;
    plugin.winsTurnedAt = 0; plugin.autoTurnWins();
    assert.deepStrictEqual([...el.querySelectorAll(".rp-win .rp-text")].slice(0, 2).map((x) => x.textContent), ["k55", "k58"], "slot 1 took the next win (UX-17)");
  });
  await t("window: sorting there leaves the block alone until it is pinned", async () => {
    const { plugin, el } = await setup("## Tasks\n- [ ] a\n- [ ] b [priority:: high]\n- [ ] c\n- [ ] d\n- [ ] e\n");
    await inWindow(el, 0, async (w) => {
      assert.strictEqual(w.querySelector(".rp-pin"), null);
      w.querySelector(".rp-sort").click(); await tick();
      assert.deepStrictEqual([order(w), order(el), plugin.settings.queueSort], ["edcba", "bacde", "priority"]);
      w.querySelector(".rp-pin").click(); await tick();
      assert.deepStrictEqual([order(w), order(el), (await plugin.loadData()).queueSort, w.querySelector(".rp-pin")], ["edcba", "edcba", "newest", null]);
    });
  });
  await t("queue: dragging makes an order of its own, which stays the next day", async () => {
    const { plugin, el, tasks } = await setup("## Tasks\n- [ ] a\n- [ ] b [priority:: high]\n- [ ] c\n- [ ] d\n");
    el.parentElement.setAttribute("contenteditable", "true"); // as in Live Preview
    const text = tasks();
    assert.strictEqual(order(el), "bacd");
    await drag(el, 3, 0);
    assert.deepStrictEqual([order(el), plugin.settings.queueSort, tasks()], ["dbac", "custom", text]);
    assert.strictEqual(el.querySelector(".rp-text.is-editing"), null, "the end of a drag is not a click");
    assert.deepStrictEqual((await plugin.loadData())._state.order.keys, ["d", "b", "a", "c"]);
    plugin.state.skips = { [TODAY]: { d: 1 } }; plugin.refresh(); await tick();
    assert.strictEqual(order(el), "bacd", "put off = last for today");
    await drag(el, 2, 0);
    assert.strictEqual(order(el), "cbad");
    plugin.state.skips = { [D(-1)]: { d: 1 } }; plugin.refresh(); await tick();
    assert.strictEqual(order(el), "dcba", "back in its place the next day");
    plugin.state.skips = { [TODAY]: { d: 1 } }; plugin.refresh(); await tick();
    await drag(el, 3, 1);
    assert.strictEqual(order(el), "cdba", "a drag brings back what was put off");
    await plugin.app.vault.modify(plugin.app.vault.getAbstractFileByPath(TF), "## Tasks\n- [ ] new\n" + tasks().split("\n").slice(1).join("\n"));
    plugin.refresh(); await tick();
    assert.strictEqual(order(el), "cdbanew", "new ones come last");
    el.querySelector(".rp-sort").click(); await tick();
    assert.strictEqual(plugin.settings.queueSort, "priority");
    for (const want of ["newest", "oldest", "custom"]) { el.querySelector(".rp-sort").click(); await tick(); assert.strictEqual(plugin.settings.queueSort, want); }
    assert.strictEqual(order(el), "cdbanew", "kept while other orders were used");
    el.parentElement.removeAttribute("contenteditable");
  });
  await t("queue: in your own order a new !!! task comes first until it is dragged or put off", async () => {
    const { plugin, el, tasks } = await setup("## Tasks\n- [ ] a\n- [ ] b\n- [ ] c\n");
    await drag(el, 2, 0);
    assert.strictEqual(order(el), "cab");
    await plugin.app.vault.modify(plugin.app.vault.getAbstractFileByPath(TF), `${tasks().trimEnd()}\n- [ ] h [priority:: high]\n- [ ] u [priority:: highest]\n`);
    plugin.refresh(); await tick();
    assert.strictEqual(order(el), "ucabh");
    plugin.state.skips = { [TODAY]: { u: 1 } }; plugin.refresh(); await tick();
    assert.strictEqual(order(el), "cabhu", "put off = last for today");
    plugin.state.skips = {}; plugin.refresh(); await tick();
    await drag(el, 2, 1);
    assert.strictEqual(order(el), "uacbh", "still first after another task was moved");
    await drag(el, 0, 2);
    assert.strictEqual(order(el), "acubh", "stays where it was put");
  });
  await t("queue: on a touch screen a task moves only after it was held; the newest order wins a sync", async () => {
    const { plugin, el } = await setup("## Tasks\n- [ ] a\n- [ ] b\n- [ ] c\n");
    await drag(el, 0, 2, "touch");
    assert.deepStrictEqual([order(el), plugin.state.order], ["abc", undefined]);
    plugin.refresh(); await tick();
    await drag(el, 0, 2, "touch", 450);
    assert.strictEqual(order(el), "bca");
    const { mergeState } = Plugin.helpers;
    const x = { order: { keys: ["a"], at: 1 } }, y = { order: { keys: ["b"], at: 2 } };
    assert.deepStrictEqual([mergeState(x, y).order.keys, mergeState(y, x).order.keys, mergeState(x, { cleared: 5 }).order], [["b"], ["b"], null]);
  });
  await t("queue: a subtask inside a subtask is indented further", async () => {
    const { el } = await setup("## Tasks\n- [ ] move\n    - [ ] pack\n        - [ ] glasses\n            - [ ] wrap\n        - [ ] boxes\n\t- [ ] keys\n");
    const depth = [...el.querySelectorAll(".rp-sub")].map((x) => x.textContent + x.style.getPropertyValue("--rp-depth"));
    assert.deepStrictEqual(depth, ["pack0", "glasses1", "wrap2", "boxes1", "keys0"]);
  });
});
