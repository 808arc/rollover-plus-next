// UX-17: when wins take turns, one shown slot changes per turn, slot 1, then slot 2, ... then slot 1 again; the win that
// comes in is the next one not shown. The sand timer and pause keep working.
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

// n wins k1..kn, newest first; the Inbox has `tasks` rows so the Wins list is max(tasks, 4) high.
async function setup(n, data = {}, tasks = 1) {
  const app = makeApp("Journal");
  await app.vault.createFolder("Journal");
  await app.vault.createFolder("RolloverPlus");
  await app.vault.create(TF, "## Tasks\n" + Array.from({ length: tasks }, (_, i) => `- [ ] t${i}\n`).join(""));
  await app.vault.create(`Journal/${TODAY}.md`, "");
  const plugin = new Plugin(app, { id: "rollover-plus-next" });
  const now = Date.now();
  const wins = Array.from({ length: n }, (_, i) => ({ id: `w${i + 1}`, day: TODAY, key: `k${i + 1}`, title: `k${i + 1}`, outcome: `k${i + 1}`, path: TF, ts: now - 60000 - i }));
  plugin._data = { queueLimit: 4, winSeconds: 30, ...data, _state: { wins } };
  await plugin.onload();
  const el = document.body.createDiv();
  plugin.renderers.add({ el, fn: () => plugin.renderQueue(el, plugin.settings.queueLimit) });
  await plugin.processors["rollover-plus"]("", el, {});
  const list = () => el.querySelectorAll(".rp-list")[1];
  const shown = () => [...list().querySelectorAll(".rp-item:not(.is-more) .rp-win .rp-text")].map((x) => x.textContent);
  const all = () => [...list().querySelectorAll(".rp-win .rp-text")].map((x) => x.textContent);
  const turn = () => { plugin.winsTurnedAt = Date.now() - 31000; plugin.autoTurnWins(); };
  return { plugin, el, list, shown, all, turn };
}

(async () => {
  await t("UX-17: one slot changes per turn, slot by slot, each time the next win not shown", async () => {
    const { shown, turn } = await setup(6);
    assert.deepStrictEqual(shown(), ["k1", "k2", "k3", "k4"]);
    const want = [
      ["k5", "k2", "k3", "k4"],
      ["k5", "k6", "k3", "k4"],
      ["k5", "k6", "k1", "k4"],
      ["k5", "k6", "k1", "k2"],
      ["k3", "k6", "k1", "k2"],
    ];
    for (const [i, w] of want.entries()) {
      turn();
      assert.deepStrictEqual(shown(), w, `turn ${i + 1}`);
    }
  });

  for (const n of [5, 7, 9, 13]) {
    await t(`UX-17: with ${n} wins in 4 slots, 3 rounds: one slot per turn, in order, no win twice, all come round`, async () => {
      const { shown, turn } = await setup(n);
      let was = shown();
      const seen = new Set(was);
      for (let i = 0; i < 3 * n; i++) {
        turn();
        const now = shown();
        const changed = now.map((x, s) => x !== was[s] && s).filter((s) => s !== false);
        assert.deepStrictEqual(changed, [i % 4], `turn ${i + 1}: ${was} → ${now}`);
        assert.strictEqual(new Set(now).size, 4, `no win twice: ${now}`);
        assert.ok(!was.includes(now[i % 4]), "the one coming in was not shown");
        now.forEach((x) => seen.add(x));
        was = now;
      }
      assert.strictEqual(seen.size, n, "every win was shown");
    });
  }

  await t("UX-17: a redraw keeps the slots as they are; the list still holds every win once", async () => {
    const { plugin, shown, all, turn } = await setup(7);
    turn(); turn();
    const was = shown();
    plugin.refresh(); await tick();
    assert.deepStrictEqual(shown(), was);
    assert.deepStrictEqual([...all()].sort(), ["k1", "k2", "k3", "k4", "k5", "k6", "k7"], "the ones not shown follow, to scroll to");
  });

  await t("UX-17: only the row that changes is animated, the others stay where they are", async () => {
    const { prototype } = window.Element, runs = [];
    prototype.animate = function (frames) { const run = { el: this, frames, cancel() {} }; runs.push(run); return run; };
    try {
      const { list, shown, turn } = await setup(6);
      const before = [...list().children].slice(0, 4);
      turn();
      runs.filter((r) => r.onfinish).forEach((r) => r.onfinish({ target: r }));
      const moved = runs.filter((r) => r.el.matches(".rp-list, .rp-item"));
      assert.ok(moved.length >= 1, "something is animated");
      assert.ok(moved.every((r) => r.el.matches(".rp-item")), "not the whole list");
      assert.ok(moved.every((r) => !r.frames.height && !r.frames.marginTop && !r.frames.transform), "nothing slides");
      const now = [...list().children].slice(0, 4);
      assert.deepStrictEqual(shown(), ["k5", "k2", "k3", "k4"]);
      for (const s of [1, 2, 3]) assert.ok(!moved.some((r) => r.el === before[s] || r.el === now[s]), `slot ${s + 1} is not animated`);
    } finally { delete prototype.animate; }
  });

  await t("UX-17: pause stops the turns; the sand timer starts over after each turn", async () => {
    const { plugin, el, shown, turn } = await setup(6);
    turn();
    assert.deepStrictEqual(shown(), ["k5", "k2", "k3", "k4"]);
    const fallen = () => [...el.querySelectorAll(".rp-glass circle")].slice(30).filter((g) => !g.classList.contains("is-off")).length;
    assert.strictEqual(fallen(), 0, "the timer starts over");
    el.querySelector(".rp-timer").click(); await tick();
    assert.ok(plugin.settings.winsPaused);
    turn(); turn();
    assert.deepStrictEqual(shown(), ["k5", "k2", "k3", "k4"], "paused");
    el.querySelector(".rp-timer").click(); await tick();
    turn();
    assert.deepStrictEqual(shown(), ["k5", "k6", "k3", "k4"], "goes on with the next slot");
  });

  await t("UX-17: changing the order of wins starts the slots over; the next turn is slot 1 again", async () => {
    const { plugin, el, shown, turn } = await setup(6);
    turn(); turn();
    assert.deepStrictEqual(shown(), ["k5", "k6", "k3", "k4"]);
    const sort = () => el.querySelectorAll(".rp-panel")[1].querySelector(".rp-sort");
    sort().click(); await tick(80);
    assert.strictEqual(plugin.settings.winSort, "oldest");
    assert.strictEqual(plugin.winTurn, 0, "the turn count starts over");
    assert.deepStrictEqual(shown(), ["k6", "k5", "k4", "k3"], "the first four in the new order, no slot kept from before");
    turn();
    assert.deepStrictEqual(shown(), ["k2", "k5", "k4", "k3"], "slot 1 turns first");
  });

  await t("UX-17: wins that all fit do not turn", async () => {
    const { shown, turn } = await setup(4);
    turn(); turn();
    assert.deepStrictEqual(shown(), ["k1", "k2", "k3", "k4"]);
  });

  console.log(`ux-17: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
