// UX-14: Later all at the top of the Inbox uses the Later icon (rotate-cw); the names keep the two buttons apart.
const assert = require("assert");
const Module = require("module");
const path = require("path");
const { obsidian, makeApp } = require("./mock-obsidian");
const load = Module._load;
Module._load = function (req, ...rest) { return req === "obsidian" ? obsidian : load.call(this, req, ...rest); };
const Plugin = require(path.join(__dirname, "..", "main.js"));
const TODAY = obsidian.moment().format("YYYY-MM-DD");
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

(async () => {
  await t("UX-14: Later all uses the same icon as Later", async () => {
    const { el } = await setup(tasks(5), { queueLimit: 2, winsPanel: false });
    const one = el.querySelector(".rp-actions [aria-label='Later']"), all = el.querySelector(".rp-reroll");
    assert.ok(one && all);
    assert.strictEqual(one.dataset.icon, "rotate-cw");
    assert.strictEqual(all.dataset.icon, "rotate-cw");
    assert.ok(!el.querySelector("[data-icon='skip-forward']"), "no skip-forward left in the block");
  });
  await t("UX-14: the names still tell Later and Later all apart", async () => {
    const { el } = await setup(tasks(5), { queueLimit: 2, winsPanel: false });
    const one = el.querySelector(".rp-actions [aria-label='Later']"), all = el.querySelector(".rp-reroll");
    assert.strictEqual(all.getAttribute("aria-label"), "Put off all shown until tomorrow"); // UX-21
    assert.notStrictEqual(one.getAttribute("aria-label"), all.getAttribute("aria-label"));
  });

  console.log(`ux-14: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.log("CRASH", e); process.exit(1); });
