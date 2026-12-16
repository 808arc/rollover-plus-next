// UX-04: a count is only on a control that brings up more, says what a click does; Later and Later-all have different names.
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

async function setup(tasks, data) {
  const app = makeApp("Journal");
  await app.vault.createFolder("Journal");
  await app.vault.createFolder("RolloverPlus");
  await app.vault.create(TF, tasks);
  await app.vault.create(`Journal/${TODAY}.md`, "");
  const plugin = new Plugin(app, { id: "rollover-plus-next" });
  plugin._data = data;
  await plugin.onload();
  const el = document.body.createDiv();
  await plugin.processors["rollover-plus"]("", el, {});
  return { plugin, el };
}
const tasks = (n) => "## Tasks\n" + Array.from({ length: n }, (_, i) => `- [ ] t${i}\n`).join("");
const wins = (n) => Array.from({ length: n }, (_, i) => ({ id: `w${i}`, day: TODAY, key: `k${i}`, title: `k${i}`, outcome: `k${i}`, path: TF, ts: i + 1 }));
// Every button whose text has a digit in it.
const counted = (el) => [...el.querySelectorAll("button")].filter((b) => /\d/.test(b.textContent));

(async () => {
  await t("UX-04: +N names what it shows (tasks and wins)", async () => {
    const { el } = await setup(tasks(5), { queueLimit: 2, _state: { wins: wins(9) } });
    const [q, w] = el.querySelectorAll(".rp-more");
    assert.strictEqual(q.textContent, "+3");
    assert.strictEqual(q.getAttribute("aria-label"), "Show 3 more tasks in the full list");
    assert.strictEqual(w.textContent, "+7"); // as many rows as the queue: 2
    assert.strictEqual(w.getAttribute("aria-label"), "Show 7 more wins in the full list");
  });
  await t("UX-04: +N says 1 more task, not tasks", async () => {
    const { el } = await setup(tasks(3), { queueLimit: 2, winsPanel: false });
    assert.strictEqual(el.querySelector(".rp-more").getAttribute("aria-label"), "Show 1 more task in the full list");
  });
  await t("UX-04: counts are only on controls that bring up more", async () => {
    const { el } = await setup("## Tasks\n- [ ] a\n  - [x] a1\n  - [ ] a2\n- [ ] b\n- [ ] c\n", { queueLimit: 2, _state: { wins: wins(9) } });
    const buttons = counted(el);
    assert.ok(buttons.length >= 3);
    for (const b of buttons) {
      assert.ok(b.matches(".rp-more, .rp-fold"), `count on ${b.className}`);
      assert.match(b.getAttribute("aria-label"), /^(Show|Hide) /);
    }
    assert.strictEqual(el.querySelector(".rp-reroll").textContent, "", "Later all has no count");
  });
  await t("UX-04: nothing hidden, no +N", async () => {
    const { el } = await setup(tasks(2), { queueLimit: 5, _state: { wins: wins(2) } });
    assert.strictEqual(el.querySelector(".rp-more"), null);
    assert.deepStrictEqual(counted(el), []);
  });
  await t("UX-04: the full list window has no +N", async () => {
    const { plugin } = await setup(tasks(5), { queueLimit: 2 });
    const box = document.body.createDiv();
    await plugin.renderFullList(box, "Queue", { sorts: plugin.settings, sortedAt: {} });
    assert.strictEqual(box.querySelector(".rp-more"), null);
  });
  await t("UX-04: Later and Later all have different names", async () => { // same icon since UX-14
    const { el } = await setup(tasks(5), { queueLimit: 2 });
    const one = el.querySelector(".rp-actions [aria-label='Later']"), all = el.querySelector(".rp-reroll");
    assert.ok(one && all);
    assert.notStrictEqual(one.getAttribute("aria-label"), all.getAttribute("aria-label"));
  });

  console.log(`ux-04: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.log("CRASH", e); process.exit(1); });
