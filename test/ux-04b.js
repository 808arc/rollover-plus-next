// UX-04b, focus mode: one task or win is shown alone, so +N counts all the others.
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
// The first task has a subtask, so it can be put in focus. n tasks in all.
const tasks = (n) => "## Tasks\n- [ ] p\n  - [ ] p1\n" + Array.from({ length: n - 1 }, (_, i) => `- [ ] t${i}\n`).join("");
const wins = (n) => Array.from({ length: n }, (_, i) => ({ id: `w${i}`, day: TODAY, key: `k${i}`, title: `k${i}`, outcome: `k${i}`, path: TF, ts: i + 1 }));
const more = (el, i) => el.querySelectorAll(".rp-more")[i];

(async () => {
  await t("UX-04b focus: Inbox with more tasks than the limit counts the ones not shown", async () => {
    const { el } = await setup(tasks(5), { queueLimit: 2, winsPanel: false });
    el.querySelector(".rp-fold").click();
    await tick();
    assert.strictEqual(more(el, 0).textContent, "+4");
    assert.strictEqual(more(el, 0).getAttribute("aria-label"), "Show 4 more tasks in the full list");
  });
  await t("UX-04b focus: Inbox with fewer tasks than the limit still counts the ones hidden", async () => {
    const { el } = await setup(tasks(3), { queueLimit: 5, winsPanel: false });
    el.querySelector(".rp-fold").click();
    await tick();
    assert.strictEqual(more(el, 0).textContent, "+2");
    assert.strictEqual(el.querySelector(".rp-reroll"), null, "Later for all shown does not appear in focus");
  });
  await t("UX-04b focus: leaving focus brings the old count back", async () => {
    const { el } = await setup(tasks(5), { queueLimit: 2, winsPanel: false });
    el.querySelector(".rp-fold").click();
    await tick();
    el.querySelector(".rp-fold.is-open").click();
    await tick();
    assert.strictEqual(more(el, 0).textContent, "+3");
  });
  await t("UX-04b focus: Wins counts the wins not shown", async () => {
    const { el } = await setup(tasks(5), { queueLimit: 2, _state: { wins: wins(9) } });
    el.querySelector(".rp-win").click();
    await tick();
    const w = more(el, 1);
    assert.strictEqual(w.textContent, "+8");
    assert.strictEqual(w.getAttribute("aria-label"), "Show 8 more wins in the full list");
  });
  await t("UX-04b focus: leaving a win brings the Wins count back", async () => {
    const { el } = await setup(tasks(5), { queueLimit: 2, _state: { wins: wins(9) } });
    el.querySelector(".rp-win").click();
    await tick();
    el.querySelector(".rp-win").click();
    await tick();
    assert.strictEqual(more(el, 1).textContent, "+7");
  });
  await t("UX-04b focus: a single task in focus has no +N", async () => {
    const { el } = await setup("## Tasks\n- [ ] p\n  - [ ] p1\n", { queueLimit: 5, winsPanel: false });
    el.querySelector(".rp-fold").click();
    await tick();
    assert.strictEqual(el.querySelector(".rp-more"), null);
  });

  console.log(`ux-04b: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.log("CRASH", e); process.exit(1); });
