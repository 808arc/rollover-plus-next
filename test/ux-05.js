// UX-05: on a touch screen, swiping an Inbox task left puts it off (Later), right finishes it (Done), through the
// same later() and complete() as its buttons. Vertical moves scroll; holds still drag; a tap does nothing.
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
const HOLD = 400; // ms, as in src/drag.js
console.warn = () => {};

let pass = 0, fail = 0;
async function t(name, fn) {
  try { await fn(); pass++; }
  catch (e) { fail++; console.log("FAIL", name, "\n  ", String(e?.stack).split("\n").slice(0, 9).join("\n   ")); }
}

const TASKS = "## Tasks\n- [ ] alpha\n- [ ] beta\n- [ ] gamma\n";
async function setup(data = {}) {
  const app = makeApp("Journal");
  await app.vault.createFolder("Journal");
  await app.vault.createFolder("RolloverPlus");
  await app.vault.create(TF, TASKS);
  await app.vault.create(`Journal/${TODAY}.md`, "");
  const plugin = new Plugin(app, { id: "rollover-plus-next" });
  plugin._data = { queueLimit: 4, ...data };
  await plugin.onload();
  const el = document.body.createDiv();
  plugin.renderers.add({ el, fn: () => plugin.renderQueue(el, plugin.settings.queueLimit) });
  await plugin.processors["rollover-plus"]("", el, {});
  // Spies around the very functions the checkbox and the Later button call.
  const calls = { later: [], complete: [] };
  for (const name of ["later", "complete"]) {
    const real = plugin[name];
    plugin[name] = function (...args) { calls[name].push(args); return real.apply(this, args); };
  }
  return { app, plugin, el, calls, file: () => app.vault.get(TF) };
}
const titles = (el) => [...el.querySelectorAll(".rp-row .rp-text")].map((x) => x.textContent).join();
const editing = (el) => el.querySelector(".rp-row .rp-text.is-editing"); // UX-15: the text is always editable; this one has the focus
const layOut = (el) => {
  const list = el.querySelector(".rp-list");
  for (const r of list.children) r.getBoundingClientRect = () => { const top = [...list.children].indexOf(r) * 28; return { top, height: 28, bottom: top + 28 }; };
};
const pointer = (target, type, x, y, pointerType = "touch") => {
  const e = Object.assign(new window.Event(type, { bubbles: true, cancelable: true }), { clientX: x, clientY: y, button: 0, pointerId: 1, pointerType });
  target.dispatchEvent(e);
  return e;
};
const click = (target) => target.dispatchEvent(new window.MouseEvent("click", { bubbles: true, cancelable: true, detail: 1 }));
const X = 200, Y = 14; // where the finger goes down on the first task's text
// A finger moves (dx, dy) from the first task's text in `steps` moves spread over `ms`, then lifts.
// `during` runs before the lift, to look at the row mid-swipe.
const swipe = async (el, dx, dy = 0, { ms = 120, steps = 4, type = "touch", on = ".rp-row .rp-text", during } = {}) => {
  layOut(el);
  const target = el.querySelector(on);
  pointer(target, "pointerdown", X, Y, type);
  for (let i = 1; i <= steps; i++) {
    await tick(ms / steps);
    pointer(target, "pointermove", X + (dx * i) / steps, Y + (dy * i) / steps, type);
  }
  const seen = during && during(el.querySelector(".rp-list > .rp-item"));
  pointer(target, "pointerup", X + dx, Y + dy, type);
  click(target);
  await tick(80);
  return seen;
};
const untouched = (calls, file, el) => {
  assert.strictEqual(calls.later.length, 0, "no Later");
  assert.strictEqual(calls.complete.length, 0, "no Done");
  assert.strictEqual(file(), TASKS, "the note is unchanged");
  assert.strictEqual(titles(el), "alpha,beta,gamma");
  assert.strictEqual(el.querySelector(".rp-swipe-icon"), null, "no icon left behind");
  const item = el.querySelector(".rp-list > .rp-item");
  assert.ok(!item.classList.contains("rp-swipe-on"), "the row snapped back");
  assert.strictEqual(item.style.getPropertyValue("--rp-swipe-x"), "", "no offset left");
};

// A finger `id` on the first task's text at (x0, Y), moved through `points` ([dx, dy] from there), lifted after `ms`
// on a fake clock (only Date.now is faked: drag.js keeps its real timers and stay quiet).
// `during` sees the row before the lift. Returns what `during` returned.
const gesture = async (el, points, { x0 = X, ms = 100, id = 1, during } = {}) => {
  layOut(el);
  const target = el.querySelector(".rp-row .rp-text");
  const realNow = Date.now, base = realNow();
  let now = base;
  Date.now = () => now;
  try {
    const at = (type, dx, dy) => {
      const e = Object.assign(new window.Event(type, { bubbles: true, cancelable: true }), { clientX: x0 + dx, clientY: Y + dy, button: 0, pointerId: id, pointerType: "touch" });
      target.dispatchEvent(e);
    };
    at("pointerdown", 0, 0);
    for (const [dx, dy] of points) at("pointermove", dx, dy);
    const seen = during && during(el.querySelector(".rp-list > .rp-item"));
    now = base + ms;
    const [dx, dy] = points[points.length - 1] || [0, 0];
    at("pointerup", dx, dy);
    return seen;
  } finally { Date.now = realNow; await tick(80); }
};
const iconOf = (item) => item.querySelector(".rp-swipe-icon")?.dataset.icon || null;
const acted = (calls) => calls.later.length + calls.complete.length;

(async () => {
  await t("UX-05: a left swipe runs Later, through the same later() as the button", async () => {
    const { el, calls, file } = await setup();
    await swipe(el, -80);
    assert.strictEqual(calls.later.length, 1, "Later once");
    assert.strictEqual(calls.complete.length, 0, "not Done");
    assert.strictEqual(calls.later[0][0].path, TF, "the task file");
    assert.strictEqual(calls.later[0][1].key, "alpha");
    assert.strictEqual(file(), TASKS, "Later leaves the note alone");
    assert.strictEqual(titles(el), "beta,gamma,alpha", "alpha went last");
    // The button does the same.
    click(el.querySelector(".rp-row .clickable-icon[aria-label='Later']"));
    await tick(80);
    assert.strictEqual(calls.later.length, 2);
    assert.strictEqual(calls.later[1][1].key, "beta");
  });

  await t("UX-05: a right swipe runs Done, through the same complete() as the checkbox", async () => {
    const { el, calls, file } = await setup();
    await swipe(el, 80);
    assert.strictEqual(calls.complete.length, 1, "Done once");
    assert.strictEqual(calls.later.length, 0, "not Later");
    assert.strictEqual(calls.complete[0][1].key, "alpha");
    assert.match(file(), /^- \[x\] alpha/m);
    assert.strictEqual(titles(el), "beta,gamma");
  });

  await t("UX-05: Undo works after a swipe to Done", async () => {
    const { el, file } = await setup();
    let frag = null;
    const Real = obsidian.Notice;
    obsidian.Notice = class extends Real { constructor(msg, ms) { super(msg, ms); if (typeof msg !== "string") frag = msg; } };
    try { await swipe(el, 80); } finally { obsidian.Notice = Real; }
    assert.ok(frag, "a notice with Undo");
    const undo = [...frag.querySelectorAll("a")].find((a) => a.textContent === "Undo");
    assert.ok(undo, "an Undo link");
    undo.click();
    await tick(120);
    assert.strictEqual(file(), TASKS, "undone");
  });

  await t("UX-05: the icon shows the side: rotate-cw for Later, check for Done; the row follows the finger", async () => {
    const { el } = await setup();
    const left = await swipe(el, -30, 0, { during: (item) => ({
      icon: item.querySelector(".rp-swipe-icon")?.dataset.icon, on: item.classList.contains("rp-swipe-on"), x: item.style.getPropertyValue("--rp-swipe-x"),
    }) });
    assert.deepStrictEqual(left, { icon: "rotate-cw", on: true, x: "-30px" });
    const right = await swipe(el, 30, 0, { during: (item) => item.querySelector(".rp-swipe-icon")?.dataset.icon });
    assert.strictEqual(right, "check");
    const ready = await swipe(el, 60, 0, { during: (item) => item.querySelector(".rp-swipe-icon").classList.contains("is-ready") });
    assert.ok(ready, "the icon says when letting go would act");
  });

  await t("UX-05: a short swipe does nothing and snaps back", async () => {
    const { el, calls, file } = await setup();
    await swipe(el, -40);
    untouched(calls, file, el);
    await swipe(el, 40);
    untouched(calls, file, el);
  });

  await t("UX-05: a slow swipe does nothing", async () => {
    const { el, calls, file } = await setup();
    await swipe(el, -90, 0, { ms: 700, steps: 7 });
    untouched(calls, file, el);
  });

  await t("UX-05: a vertical move does nothing (the note scrolls)", async () => {
    const { el, calls, file } = await setup();
    await swipe(el, 10, 70);
    untouched(calls, file, el);
    await swipe(el, -10, -70);
    untouched(calls, file, el);
  });

  await t("UX-05: a move not clearly horizontal (under 1.5 times the vertical) does nothing, even if it ends far to the side", async () => {
    const { el, calls, file } = await setup();
    await swipe(el, -80, 60, { steps: 6 });
    untouched(calls, file, el);
  });

  await t("UX-05: a mouse or pen drag sideways does nothing", async () => {
    const { el, calls, file } = await setup();
    await swipe(el, -80, 0, { type: "mouse" });
    untouched(calls, file, el);
    await swipe(el, 80, 0, { type: "pen" });
    untouched(calls, file, el);
  });

  await t("UX-05: a swipe that the browser cancels does nothing", async () => {
    const { el, calls, file } = await setup();
    layOut(el);
    const text = el.querySelector(".rp-row .rp-text");
    pointer(text, "pointerdown", X, Y);
    pointer(text, "pointermove", X - 40, Y);
    pointer(text, "pointermove", X - 80, Y);
    pointer(text, "pointercancel", X - 80, Y);
    await tick(80);
    untouched(calls, file, el);
  });

  await t("UX-05: a swipe from a button or the checkbox does nothing", async () => {
    const { el, calls, file } = await setup();
    el.querySelector(".rp-row .clickable-icon[aria-label='Later']").onclick = null; // its own click is not the swipe's (UX-15 took the edit button)
    await swipe(el, -80, 0, { on: ".rp-row .clickable-icon[aria-label='Later']" });
    untouched(calls, file, el);
    await swipe(el, 80, 0, { on: ".rp-row input" });
    // The checkbox's own click ticks it, as a tap would; the swipe adds nothing.
    assert.strictEqual(calls.later.length, 0);
  });

  await t("UX-05: a tap does nothing", async () => {
    const { el, calls, file } = await setup();
    await swipe(el, 0, 0, { steps: 1, ms: 60 });
    untouched(calls, file, el);
    assert.strictEqual(editing(el), null, "no edit");
  });

  await t("UX-05: holding and then moving still drags, and swipes nothing", async () => {
    const { el, plugin, calls } = await setup();
    layOut(el);
    const text = el.querySelector(".rp-row .rp-text");
    pointer(text, "pointerdown", X, 14);
    await tick(HOLD + 60);
    pointer(text, "pointermove", X - 20, 21);
    pointer(text, "pointermove", X - 70, 2 * 28 + 16); // sideways too: still a drag
    pointer(text, "pointerup", X - 70, 2 * 28 + 16);
    click(text);
    await tick(80);
    assert.strictEqual(calls.later.length + calls.complete.length, 0, "no swipe");
    assert.strictEqual(editing(el), null, "no edit");
    assert.deepStrictEqual(plugin.state.order?.keys, ["beta", "gamma", "alpha"]);
  });

  await t("UX-05: holding still swipes nothing (UX-15: and edits nothing either)", async () => {
    const { el, calls, file } = await setup();
    layOut(el);
    const text = el.querySelector(".rp-row .rp-text");
    pointer(text, "pointerdown", X, Y);
    await tick(HOLD + 60);
    pointer(text, "pointerup", X, Y);
    click(text);
    assert.strictEqual(editing(el), null, "the long-press does not edit (UX-15)");
    assert.strictEqual(calls.later.length + calls.complete.length, 0, "no swipe");
    assert.strictEqual(file(), TASKS);
  });

  await t("UX-05: a swipe does not also start an edit or a drag", async () => {
    const { el, plugin, calls } = await setup();
    await swipe(el, -80, 0, { ms: 160 });
    assert.strictEqual(calls.later.length, 1);
    assert.strictEqual(editing(el), null);
    assert.strictEqual(el.querySelector(".is-dragging"), null);
    assert.ok(!plugin.state.order?.keys, "no new order (a drag would set one)");
  });

  await t("UX-05: with reduced motion the row does not slide, but the swipe still acts", async () => {
    const real = window.matchMedia;
    window.matchMedia = (q) => ({ matches: q.includes("reduce"), media: q, addEventListener() {}, removeEventListener() {} });
    try {
      const { el, calls } = await setup();
      const seen = await swipe(el, -80, 0, { during: (item) => ({
        on: item.classList.contains("rp-swipe-on"), x: item.style.getPropertyValue("--rp-swipe-x"), icon: item.querySelector(".rp-swipe-icon")?.dataset.icon,
      }) });
      assert.deepStrictEqual(seen, { on: false, x: "", icon: "rotate-cw" }, "no slide; the icon still tells the side");
      assert.strictEqual(calls.later.length, 1, "Later ran");
      await swipe(el, 80);
      assert.strictEqual(calls.complete.length, 1, "Done ran");
    } finally { window.matchMedia = real; }
  });

  await t("UX-05: no swipe when the Later button is off, or Swipe for later is off", async () => {
    for (const data of [{ queueRotation: false }, { swipeGestures: false }]) {
      const { el, calls, file } = await setup(data);
      await swipe(el, -80);
      await swipe(el, 80);
      assert.strictEqual(calls.later.length + calls.complete.length, 0, JSON.stringify(data));
      assert.strictEqual(file(), TASKS);
    }
  });

  await t("UX-05: Wins have no swipe", async () => {
    const { el, plugin, calls } = await setup();
    click(el.querySelector(".rp-row input"));
    el.querySelector(".rp-row input").dispatchEvent(new window.Event("change", { bubbles: true }));
    await tick(120);
    await plugin.processors["rollover-plus"]("", el, {});
    const win = el.querySelector(".rp-win");
    assert.ok(win, "a win is shown");
    const before = calls.complete.length;
    pointer(win, "pointerdown", X, Y);
    pointer(win, "pointermove", X - 40, Y);
    pointer(win, "pointermove", X - 80, Y);
    assert.strictEqual(win.closest(".rp-item").querySelector(".rp-swipe-icon"), null, "no icon on a win");
    pointer(win, "pointerup", X - 80, Y);
    await tick(80);
    assert.strictEqual(calls.later.length, 0);
    assert.strictEqual(calls.complete.length, before);
  });

  await t("UX-05: a second finger landing mid-swipe neither stops the swipe nor leaves the row stuck", async () => {
    const { el, plugin, calls } = await setup();
    layOut(el);
    const text = el.querySelector(".rp-row .rp-text");
    const finger = (type, id, x) => text.dispatchEvent(Object.assign(new window.Event(type, { bubbles: true, cancelable: true }), { clientX: x, clientY: Y, button: 0, pointerId: id, pointerType: "touch" }));
    finger("pointerdown", 1, X);
    finger("pointermove", 1, X - 40);
    finger("pointerdown", 2, X + 100); // a second finger
    finger("pointermove", 2, X + 160);
    finger("pointerup", 2, X + 160); // lifted first: ignored
    const item = el.querySelector(".rp-list > .rp-item");
    assert.ok(item.classList.contains("rp-swipe-on"), "the first finger still swipes");
    finger("pointermove", 1, X - 80);
    finger("pointerup", 1, X - 80);
    await tick(80);
    assert.strictEqual(calls.later.length, 1, "Later from the first finger");
    assert.strictEqual(calls.complete.length, 0);
    assert.strictEqual(el.querySelector(".rp-swipe-on, .rp-swipe, .rp-swipe-icon"), null, "nothing stuck");
    assert.strictEqual(titles(el), "beta,gamma,alpha", "the block was redrawn");
    // And a second finger on a swipe too short to act: the row still snaps back when the first one lifts.
    const again = el.querySelector(".rp-list > .rp-item .rp-text");
    const f = (type, id, x) => again.dispatchEvent(Object.assign(new window.Event(type, { bubbles: true, cancelable: true }), { clientX: x, clientY: Y, button: 0, pointerId: id, pointerType: "touch" }));
    f("pointerdown", 1, X); f("pointermove", 1, X - 30); f("pointerdown", 2, X + 50); f("pointerup", 1, X - 30); f("pointerup", 2, X + 50);
    await tick(80);
    assert.strictEqual(el.querySelector(".rp-swipe-on, .rp-swipe, .rp-swipe-icon"), null, "snapped back");
    assert.strictEqual(calls.later.length, 1);
    plugin.refresh();
  });

  await t("UX-05: boundary: a swipe starting within 28 px of a screen edge is left to the system", async () => {
    const W = window.innerWidth;
    for (const [x0, dx, acts] of [[27, 80, false], [28, 80, true], [W - 27, -80, false], [W - 28, -80, true]]) {
      const { el, calls } = await setup();
      await gesture(el, [[dx / 2, 0], [dx, 0]], { x0 });
      assert.strictEqual(acted(calls), acts ? 1 : 0, `start at ${x0}`);
    }
  });

  await t("UX-05: boundary: the side is decided at 12 px, not before", async () => {
    const { el } = await setup();
    assert.strictEqual(await gesture(el, [[-11, 0]], { during: iconOf }), null, "11 px: undecided");
    assert.strictEqual(await gesture(el, [[-12, 0]], { during: iconOf }), "rotate-cw", "12 px: Later");
    assert.strictEqual(await gesture(el, [[11, 0]], { during: iconOf }), null);
    assert.strictEqual(await gesture(el, [[12, 0]], { during: iconOf }), "check", "12 px: Done");
  });

  await t("UX-05: boundary: sideways means at least 1.5 times the vertical move", async () => {
    const { el, calls } = await setup();
    assert.strictEqual(await gesture(el, [[-15, 10], [-80, 10]], { during: iconOf }), "rotate-cw", "15 by 10: a swipe");
    assert.strictEqual(calls.later.length, 1);
    assert.strictEqual(await gesture(el, [[-14, 10], [-80, 10]], { during: iconOf }), null, "14 by 10: a scroll, for the whole touch");
    assert.strictEqual(await gesture(el, [[15, -10], [80, -10]], { during: iconOf }), "check");
    assert.strictEqual(calls.complete.length, 1);
    assert.strictEqual(await gesture(el, [[14, -10], [80, -10]], { during: iconOf }), null);
    assert.strictEqual(acted(calls), 2);
  });

  await t("UX-05: boundary: it acts from 48 px", async () => {
    const { el, calls } = await setup();
    const ready = (item) => item.querySelector(".rp-swipe-icon").classList.contains("is-ready");
    assert.strictEqual(await gesture(el, [[-20, 0], [-47, 0]], { during: ready }), false);
    assert.strictEqual(acted(calls), 0, "47 px: nothing");
    assert.strictEqual(await gesture(el, [[-20, 0], [-48, 0]], { during: ready }), true);
    assert.strictEqual(calls.later.length, 1, "48 px: Later");
    await gesture(el, [[20, 0], [47, 0]]);
    assert.strictEqual(calls.complete.length, 0, "47 px: nothing");
    await gesture(el, [[20, 0], [48, 0]]);
    assert.strictEqual(calls.complete.length, 1, "48 px: Done");
  });

  await t("UX-05: boundary: it acts only when lifted within 600 ms", async () => {
    const { el, calls } = await setup();
    await gesture(el, [[-40, 0], [-80, 0]], { ms: 601 });
    assert.strictEqual(acted(calls), 0, "601 ms: too slow");
    await gesture(el, [[-40, 0], [-80, 0]], { ms: 600 });
    assert.strictEqual(calls.later.length, 1, "600 ms: Later");
    await gesture(el, [[-40, 0], [-80, 0]], { ms: 450 });
    assert.strictEqual(calls.later.length, 2, "450 ms: Later");
    await gesture(el, [[40, 0], [80, 0]], { ms: 601 });
    assert.strictEqual(calls.complete.length, 0);
    await gesture(el, [[40, 0], [80, 0]], { ms: 450 });
    assert.strictEqual(calls.complete.length, 1, "450 ms: Done");
  });

  await t("UX-05: boundary: the row follows the finger up to 96 px", async () => {
    const { el } = await setup();
    const x = (item) => item.style.getPropertyValue("--rp-swipe-x");
    assert.strictEqual(await gesture(el, [[-96, 0]], { during: x, ms: 900 }), "-96px");
    assert.strictEqual(await gesture(el, [[-97, 0]], { during: x, ms: 900 }), "-96px");
    assert.strictEqual(await gesture(el, [[-250, 0]], { during: x, ms: 900 }), "-96px");
    assert.strictEqual(await gesture(el, [[95, 0]], { during: x, ms: 900 }), "95px");
    assert.strictEqual(await gesture(el, [[250, 0]], { during: x, ms: 900 }), "96px");
  });

  console.log(`ux-05: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
