// UX-18: wins can be sorted by priority, like the Inbox. Priority comes from the task line when it is ticked; ties
// and wins without one fall back to newest first. The default stays newest, and saved choices are left alone.
const assert = require("assert");
const Module = require("module");
const path = require("path");
const { obsidian, makeApp } = require("./mock-obsidian");
const load = Module._load;
Module._load = function (req, ...rest) { return req === "obsidian" ? obsidian : load.call(this, req, ...rest); };
const Plugin = require(path.join(__dirname, "..", "main.js"));
const TODAY = obsidian.moment().format("YYYY-MM-DD");
const tick = (ms = 40) => new Promise((r) => setTimeout(r, ms));
const TF = "RolloverPlus/Tasks.md";
console.warn = () => {};

let pass = 0, fail = 0;
async function t(name, fn) {
  try { await fn(); pass++; }
  catch (e) { fail++; console.log("FAIL", name, "\n  ", String(e?.stack).split("\n").slice(0, 9).join("\n   ")); }
}

const TASKS = "## Tasks\n- [ ] plain\n- [ ] urgent [priority:: highest]\n- [ ] soon [priority:: high]\n- [ ] later [priority:: low]\n- [ ] also high [priority:: high]\n";
async function setup(data) {
  const app = makeApp("Journal");
  await app.vault.createFolder("Journal");
  await app.vault.createFolder("RolloverPlus");
  await app.vault.create(TF, TASKS);
  await app.vault.create(`Journal/${TODAY}.md`, "");
  const plugin = new Plugin(app, { id: "rollover-plus-next" });
  plugin._data = data;
  await plugin.onload();
  const el = document.body.createDiv();
  plugin.renderers.add({ el, fn: () => plugin.renderQueue(el, 10) });
  await plugin.processors["rollover-plus"]("limit: 10", el, {});
  return { plugin, el };
}
// Ticks the tasks in this order, a millisecond apart, so the last one ticked is the newest.
async function tickAll(plugin, el, titles) {
  const realNow = Date.now;
  let now = realNow() - 100000;
  Date.now = () => (now += 1000);
  try {
    for (const title of titles) {
      const box = [...el.querySelectorAll(".rp-row input")].find((b) => b.getAttribute("aria-label") === title);
      box.checked = true;
      box.dispatchEvent(new window.Event("change", { bubbles: true }));
      await tick(60);
    }
  } finally { Date.now = realNow; }
  await tick(60);
}
const winNames = (el) => [...el.querySelectorAll(".rp-panel")[1].querySelectorAll(".rp-win .rp-text")].map((x) => x.textContent);

(async () => {
  await t("UX-18: the default order of wins is still newest first", async () => {
    const { plugin } = await setup();
    assert.strictEqual(plugin.settings.winSort, "newest");
  });

  for (const saved of ["newest", "oldest"]) {
    await t(`UX-18: a saved winSort "${saved}" is left as it is`, async () => {
      const { plugin } = await setup({ winSort: saved });
      assert.strictEqual(plugin.settings.winSort, saved);
      assert.strictEqual((await plugin.loadData()).winSort, saved);
    });
  }

  await t("UX-18: a win keeps the priority of its task line; one without priority gets none", async () => {
    const { plugin, el } = await setup({ winPhrases: false });
    await tickAll(plugin, el, ["plain", "urgent", "also high"]);
    const by = Object.fromEntries(plugin.state.wins.map((w) => [w.key, w]));
    assert.strictEqual(by.urgent.priority, "highest");
    assert.strictEqual(by["also high"].priority, "high");
    assert.ok(!("priority" in by.plain), "no field for no priority");
  });

  await t("UX-18: by priority: highest first, ties and no priority newest first", async () => {
    const { plugin, el } = await setup({ winPhrases: false });
    await tickAll(plugin, el, ["urgent", "soon", "plain", "later", "also high"]);
    // no priority ranks between medium and low, as in the Inbox
    assert.deepStrictEqual(plugin.latestWins("priority").map((w) => w.key), ["urgent", "also high", "soon", "plain", "later"]);
    assert.deepStrictEqual(plugin.latestWins("newest").map((w) => w.key), ["also high", "later", "plain", "soon", "urgent"], "newest unchanged");
    assert.deepStrictEqual(plugin.latestWins("oldest").map((w) => w.key), ["urgent", "soon", "plain", "later", "also high"], "oldest unchanged");
  });

  await t("UX-18: the sort button goes newest → oldest → by priority → newest, and is saved", async () => {
    const { plugin, el } = await setup({ winPhrases: false });
    await tickAll(plugin, el, ["urgent", "soon", "plain"]);
    const sort = () => el.querySelectorAll(".rp-panel")[1].querySelector(".rp-sort");
    assert.deepStrictEqual(winNames(el), ["plain", "soon", "urgent"]);
    sort().click(); await tick(80);
    assert.strictEqual(plugin.settings.winSort, "oldest");
    sort().click(); await tick(80);
    assert.strictEqual(plugin.settings.winSort, "priority");
    assert.strictEqual((await plugin.loadData()).winSort, "priority");
    assert.deepStrictEqual(winNames(el), ["urgent", "soon", "plain"]);
    assert.match(sort().getAttribute("aria-label"), /^Sorted by priority/);
    sort().click(); await tick(80);
    assert.strictEqual(plugin.settings.winSort, "newest");
  });

  await t("UX-18: the full list window sorts wins by priority too", async () => {
    const { plugin, el } = await setup({ winPhrases: false });
    await tickAll(plugin, el, ["later", "urgent", "plain"]);
    const box = document.body.createDiv();
    await plugin.renderFullList(box, "Wins", { sorts: { ...plugin.settings, winSort: "priority" }, sortedAt: {} });
    assert.deepStrictEqual([...box.querySelectorAll(".rp-win .rp-text")].map((x) => x.textContent), ["urgent", "plain", "later"]);
  });

  console.log(`ux-18: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
