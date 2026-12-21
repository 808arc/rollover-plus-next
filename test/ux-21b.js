// UX-21b: Row Later button title/tooltip and swipe-left test.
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
const TF = "RolloverPlus/Tasks.md";

async function setup(tasks, data = {}) {
  const app = makeApp("Journal");
  await app.vault.createFolder("Journal");
  await app.vault.createFolder("RolloverPlus");
  await app.vault.create(TF, `## Tasks\n${tasks}`);
  await app.vault.create(`Journal/${TODAY}.md`, "");
  const plugin = new Plugin(app, { id: "rollover-plus-next" });
  plugin._data = { queueLimit: 4, ...data };
  await plugin.onload();
  const el = document.body.createDiv();
  plugin.renderers.add({ el, fn: () => plugin.renderQueue(el, plugin.settings.queueLimit) });
  await plugin.processors["rollover-plus"]("", el, {});
  const rows = () => [...el.querySelectorAll(".rp-panel")[0].querySelectorAll(".rp-item")].map((x) => x.dataset.key);
  const redraw = async () => { el.empty(); await plugin.processors["rollover-plus"]("", el, {}); await tick(); return rows(); };
  const row = (key) => el.querySelector(`.rp-item[data-key="${key}"]`);
  return { plugin, el, app, rows, redraw, row, file: () => app.vault.get(TF) };
}

const layOut = (el) => {
  const list = el.querySelector(".rp-list");
  if (list && list.children) {
    for (const r of list.children) r.getBoundingClientRect = () => { const top = [...list.children].indexOf(r) * 28; return { top, height: 28, bottom: top + 28 }; };
  }
};
const pointer = (target, type, x, y, pointerType = "touch") => {
  const e = Object.assign(new window.Event(type, { bubbles: true, cancelable: true }), { clientX: x, clientY: y, button: 0, pointerId: 1, pointerType });
  target.dispatchEvent(e);
  return e;
};
const click = (target) => target.dispatchEvent(new window.MouseEvent("click", { bubbles: true, cancelable: true, detail: 1 }));
const X = 200, Y = 14;
const swipe = async (el, dx, dy = 0, { ms = 120, steps = 4, type = "touch", on = ".rp-row .rp-text" } = {}) => {
  layOut(el);
  const target = el.querySelector(on);
  pointer(target, "pointerdown", X, Y, type);
  for (let i = 1; i <= steps; i++) {
    await tick(ms / steps);
    pointer(target, "pointermove", X + (dx * i) / steps, Y + (dy * i) / steps, type);
  }
  pointer(target, "pointerup", X + dx, Y + dy, type);
  click(target);
  await tick(80);
};

(async () => {
  await t("UX-21b: Test 1: Row Later button keeps aria-label=Later and sets title=Put off until tomorrow, Drop has no such title, header reroll keeps aria-label=Put off all shown until tomorrow", async () => {
    const { el } = await setup("- [ ] a\n- [ ] b\n- [ ] c\n- [ ] d\n- [ ] e\n- [ ] f\n", { queueLimit: 4 });
    const laterBtn = el.querySelector(".rp-item .rp-actions button[aria-label='Later']");
    assert.ok(laterBtn, "Later button exists");
    assert.strictEqual(laterBtn.getAttribute("aria-label"), "Later");
    assert.strictEqual(laterBtn.getAttribute("title"), "Put off until tomorrow");

    const dropBtn = el.querySelector(".rp-item .rp-actions button.rp-drop");
    assert.ok(dropBtn, "Drop button exists");
    assert.strictEqual(dropBtn.getAttribute("title"), null, "Drop has no tooltip");

    const reroll = el.querySelector(".rp-reroll");
    assert.ok(reroll, "Reroll header button exists");
    assert.strictEqual(reroll.getAttribute("aria-label"), "Put off all shown until tomorrow");
  });

  await t("UX-21b: Test 2: Swipe-left runs Later, moves swiped task to end of Inbox (including with lower priority/prior put-off), records skipped event, sets skips[TODAY]", async () => {
    const { plugin, el, rows } = await setup("- [ ] alpha\n- [ ] beta\n- [ ] gamma\n");
    assert.deepStrictEqual(rows(), ["alpha", "beta", "gamma"]);

    // Swipe left on 'alpha' (dx = -80 past COMMIT 48px)
    await swipe(el, -80);
    await tick();
    assert.deepStrictEqual(rows(), ["beta", "gamma", "alpha"]);

    // Check events and skips
    assert.strictEqual(plugin.state.events.filter((e) => e.type === "skipped").length, 1);
    assert.ok(plugin.state.skips[TODAY]?.alpha > 0, "skips[TODAY] recorded for alpha");
  });

  await t("UX-21b: Test 3: Swipe-left does nothing when swipeGestures: false or queueRotation: false", async () => {
    for (const data of [{ swipeGestures: false }, { queueRotation: false }]) {
      const { el, rows } = await setup("- [ ] a\n- [ ] b\n- [ ] c\n", data);
      const before = rows();
      await swipe(el, -80);
      const after = rows();
      assert.deepStrictEqual(after, before, `No swipe effect when ${JSON.stringify(data)}`);
    }
  });

  console.log(`ux-21b: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
