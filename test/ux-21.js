// UX-21: Later in the default dashboard Inbox: the task put off goes behind the others, in every order.
const assert = require("assert");
const Module = require("module");
const path = require("path");
const { obsidian, makeApp } = require("./mock-obsidian");
const load = Module._load;
Module._load = function (req, ...rest) { return req === "obsidian" ? obsidian : load.call(this, req, ...rest); };
const Plugin = require(path.join(__dirname, "..", "main.js"));
const TODAY = obsidian.moment().format("YYYY-MM-DD");
console.warn = () => {};

let pass = 0, fail = 0;
async function t(name, fn) {
  try { await fn(); pass++; }
  catch (e) { fail++; console.log("FAIL", name, "\n  ", String(e?.stack).split("\n").slice(0, 6).join("\n   ")); }
}
const tick = () => new Promise((r) => setTimeout(r, 0));

async function setup(tasks, data = {}) {
  const app = makeApp("Journal");
  await app.vault.createFolder("Journal");
  await app.vault.createFolder("RolloverPlus");
  await app.vault.create("RolloverPlus/Tasks.md", `## Tasks\n${tasks}`);
  await app.vault.create(`Journal/${TODAY}.md`, "");
  const plugin = new Plugin(app, { id: "rollover-plus-next" });
  plugin._data = { ...data }; // the defaults otherwise
  await plugin.onload();
  const el = document.body.createDiv();
  await plugin.processors["rollover-plus"]("", el, {});
  const rows = () => [...el.querySelectorAll(".rp-panel")[0].querySelectorAll(".rp-item")].map((x) => x.dataset.key);
  const redraw = async () => { el.empty(); await plugin.processors["rollover-plus"]("", el, {}); await tick(); return rows(); };
  const row = (key) => el.querySelector(`.rp-item[data-key="${key}"]`);
  const press = async (key) => {
    const b = row(key).querySelector(".rp-actions button:not(.rp-drop)");
    b.click();
    await tick(); await tick();
    return redraw();
  };
  return { plugin, el, app, rows, redraw, press, row };
}

const SORTS = ["priority", "newest", "oldest", "custom"];
const order = { keys: ["a", "b", "c"], at: 1, day: TODAY, back: {} };

(async () => {
  for (const queueSort of SORTS) {
    const data = { queueSort, ...(queueSort === "custom" && { _state: { order } }) };

    await t(`UX-21: Later on the top task moves it behind the others (${queueSort})`, async () => {
      const { press, rows } = await setup("- [ ] a\n- [ ] b\n- [ ] c\n", data);
      const top = rows()[0];
      const after = await press(top);
      assert.strictEqual(after[after.length - 1], top, `${top} last: ${after}`);
    });

    await t(`UX-21: Later on every task in turn always moves the one pressed to the end (${queueSort})`, async () => {
      const { press, rows } = await setup("- [ ] a\n- [ ] b\n- [ ] c\n", data);
      for (const step of [2, 0, 0, 1, 0, 2, 0]) { // the last one, then the top, …
        const key = rows()[step];
        const after = await press(key);
        assert.strictEqual(after[after.length - 1], key, `Later on ${key} puts it last: ${after}`);
      }
    });

    await t(`UX-21: the Inbox shows all its tasks: Later on the top one of two moves it down (${queueSort})`, async () => {
      const { press, rows } = await setup("- [ ] a\n- [ ] b\n", data);
      const [first, second] = rows();
      await press(second); // already last: stays last
      const after = await press(first);
      assert.deepStrictEqual(after, [second, first], "the one put off last is last");
    });

    await t(`UX-21: Later on a task with subtasks moves it with them, and it stays put off after a reload (${queueSort})`, async () => {
      const { press, rows, plugin, el } = await setup("- [ ] a\n    - [ ] a1\n- [ ] b\n- [ ] c\n", data);
      await press("b");
      const after = await press("a");
      assert.strictEqual(after[after.length - 1], "a", `a last: ${after}`);
      assert.ok(!after.includes("a1"), "the subtask is not a row of its own");
      // a reload of the plugin from what it saved
      const saved = structuredClone(plugin._saved || (await plugin.loadData()));
      const again = new Plugin(plugin.app, { id: "rollover-plus-next" });
      again._data = saved;
      await again.onload();
      const el2 = document.body.createDiv();
      await again.processors["rollover-plus"]("", el2, {});
      const keys = [...el2.querySelectorAll(".rp-panel")[0].querySelectorAll(".rp-item")].map((x) => x.dataset.key);
      assert.strictEqual(keys[keys.length - 1], "a", `a still last after a reload: ${keys}`);
      void rows; void el;
    });
  }

  await t("UX-21: Later after a task higher in priority was put off moves it down too (priority)", async () => {
    const { press, rows } = await setup("- [ ] a [priority:: high]\n- [ ] b\n- [ ] c\n");
    assert.deepStrictEqual(rows(), ["a", "b", "c"]);
    await press("c"); // a b c
    let after = await press("a"); // b c a
    assert.deepStrictEqual(after, ["b", "c", "a"]);
    after = await press("b");
    assert.strictEqual(after[after.length - 1], "b", `b last: ${after}`);
  });

  await t("UX-21: Later after drag-reordering moves the task behind the others", async () => {
    const { press, plugin, redraw } = await setup("- [ ] a\n- [ ] b\n- [ ] c\n");
    await plugin.reorder(["c", "a", "b"], "c", { sorts: plugin.settings, sortedAt: plugin.sortedAt });
    assert.deepStrictEqual(await redraw(), ["c", "a", "b"]);
    await press("b"); // last already
    const after = await press("c");
    assert.strictEqual(after[after.length - 1], "c", `c last: ${after}`);
  });

  await t("UX-21: a task put off and then dragged back up keeps its place; Later puts it last again", async () => {
    const { press, plugin, redraw } = await setup("- [ ] a\n- [ ] b\n- [ ] c\n");
    await press("a"); // b c a
    await plugin.reorder(["a", "b", "c"], "a", { sorts: plugin.settings, sortedAt: plugin.sortedAt });
    assert.deepStrictEqual(await redraw(), ["a", "b", "c"]);
    const after = await press("a");
    assert.strictEqual(after[after.length - 1], "a", `a last: ${after}`);
  });

  await t("UX-21: the Later top Inbox task command puts the top task last, also when another was put off", async () => {
    const { plugin, redraw } = await setup("- [ ] a\n- [ ] b\n");
    const cmd = plugin.commands.find((c) => c.id === "later-top-inbox-task");
    await plugin.later(await plugin.queueFile(false), (await plugin.queueTasks(await plugin.queueFile(false)))[1]);
    assert.deepStrictEqual(await redraw(), ["a", "b"]);
    cmd.checkCallback(false);
    await tick(); await tick();
    assert.deepStrictEqual(await redraw(), ["b", "a"]);
  });

  await t("UX-21: Later for all shown puts the shown tasks behind the hidden ones", async () => {
    const { el, redraw } = await setup("- [ ] a\n- [ ] b\n- [ ] c\n- [ ] d\n- [ ] e\n- [ ] f\n");
    el.querySelector(".rp-reroll").click();
    await tick(); await tick();
    assert.deepStrictEqual(await redraw(), ["e", "f", "a", "b", "c", "d"]);
  });

  await t("UX-21: Later still writes a skipped event and counts the skips per day", async () => {
    const { press, plugin } = await setup("- [ ] a\n- [ ] b\n");
    await press("a");
    await press("b");
    await press("b");
    assert.strictEqual(plugin.state.events.filter((e) => e.type === "skipped").length, 3);
    assert.deepStrictEqual(Object.keys(plugin.state.skips), [TODAY]);
    const s = plugin.state.skips[TODAY];
    assert.ok(s.b > s.a && s.a > 0, JSON.stringify(s));
  });

  // Option A (owner, 2026-12-18). The row's name stays "Later": the fixed 5.2 suite finds it by it (test/test.js:149).
  await t("UX-21: Later for all shown says it puts them off until tomorrow, apart from each row's Later", async () => {
    const { el } = await setup("- [ ] a\n- [ ] b\n- [ ] c\n- [ ] d\n- [ ] e\n");
    const all = el.querySelector(".rp-reroll");
    assert.strictEqual(all.getAttribute("aria-label"), "Put off all shown until tomorrow");
    assert.strictEqual(all.dataset.icon, "rotate-cw", "the icon stays");
    assert.ok(el.querySelector(".rp-item .rp-actions [aria-label='Later']"));
  });

  console.log(`ux-21: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
