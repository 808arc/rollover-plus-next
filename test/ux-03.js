// UX-03: an Inbox task is edited from its edit button or a long-press, never from a tap on its text.
// Leaving the field saves, except after a touch, where it cancels.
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
  return { app, plugin, el, file: () => app.vault.get(TF) };
}
const press = (el, key = "Enter") => {
  const e = new window.KeyboardEvent("keydown", { key, bubbles: true, cancelable: true });
  el.dispatchEvent(e);
  return e;
};
const titles = (el) => [...el.querySelectorAll(".rp-row .rp-text")].map((x) => x.textContent).join();
const editing = (el) => el.querySelector(".rp-row .rp-text[contenteditable='true']");
// Rows 28px high, one under the other, for drag.js.
const layOut = (el) => {
  const list = el.querySelector(".rp-list");
  for (const r of list.children) r.getBoundingClientRect = () => { const top = [...list.children].indexOf(r) * 28; return { top, height: 28, bottom: top + 28 }; };
};
// A pointer event as a browser sends it, with a detail of 1 on the click as after a real tap or click.
const pointer = (target, type, y, pointerType = "touch") => {
  const e = Object.assign(new window.Event(type, { bubbles: true, cancelable: true }), { clientX: 100, clientY: y, button: 0, pointerId: 1, pointerType });
  target.dispatchEvent(e);
  return e;
};
const click = (target) => target.dispatchEvent(new window.MouseEvent("click", { bubbles: true, cancelable: true, detail: 1 }));
// A finger on the first title for `ms`, then lifted (moving to row `to` first, if given).
const hold = async (el, ms, to) => {
  layOut(el);
  const text = el.querySelector(".rp-row .rp-text");
  pointer(text, "pointerdown", 14);
  await tick(ms);
  if (to !== undefined) { pointer(text, "pointermove", 21); pointer(text, "pointermove", to * 28 + 16); }
  pointer(text, "pointerup", to === undefined ? 14 : to * 28 + 16);
  click(text);
  return text;
};

(async () => {
  await t("UX-03: a tap on a task's text does not edit it", async () => {
    const { el, plugin } = await setup();
    const text = await hold(el, 60);
    assert.strictEqual(text.getAttribute("contenteditable"), null, "a short tap");
    assert.strictEqual(editing(el), null);
    pointer(text, "pointerdown", 14, "mouse");
    pointer(text, "pointerup", 14, "mouse");
    click(text);
    assert.strictEqual(editing(el), null, "a mouse click");
    text.click();
    assert.strictEqual(editing(el), null, "a click from a screen reader");
    await tick(80);
    assert.strictEqual(plugin.state.order, undefined, "nothing moved");
  });

  await t("UX-03: the edit button is named after its task and starts the edit", async () => {
    const { el } = await setup();
    const b = el.querySelector(".rp-row .rp-edit");
    assert.ok(b, "an edit button");
    assert.strictEqual(b.tagName, "BUTTON");
    assert.strictEqual(b.getAttribute("aria-label"), "Edit alpha");
    assert.strictEqual(b.dataset.control, "edit");
    assert.ok(b.classList.contains("clickable-icon"), "the same style as the other buttons");
    assert.strictEqual(b.dataset.icon, "pencil", "a pencil icon");
    click(b);
    const text = el.querySelector(".rp-row .rp-text");
    assert.strictEqual(text.getAttribute("contenteditable"), "true");
    assert.strictEqual(text.getAttribute("role"), "textbox");
    assert.strictEqual(document.activeElement, text);
  });

  await t("UX-03: the task's text is no button of its own any more (one Tab stop: the edit button)", async () => {
    const { el } = await setup();
    const text = el.querySelector(".rp-row .rp-text");
    assert.strictEqual(text.getAttribute("tabindex"), null);
    assert.strictEqual(text.getAttribute("role"), null);
    press(text);
    assert.strictEqual(editing(el), null);
  });

  await t("UX-03: a long-press of 400 ms edits the task and does not move it", async () => {
    const { el, plugin, file } = await setup();
    const text = await hold(el, HOLD + 60);
    assert.strictEqual(text.getAttribute("contenteditable"), "true", "the long-press starts the edit");
    assert.strictEqual(document.activeElement, text);
    assert.ok(!el.querySelector(".is-dragging"), "no drag");
    await tick(80);
    assert.strictEqual(plugin.state.order, undefined, "no new order");
    assert.strictEqual(titles(el), "alpha,beta,gamma");
    text.textContent = "alpha held";
    press(text);
    await tick(80);
    assert.match(file(), /^- \[ \] alpha held$/m);
  });

  await t("UX-03: holding and then moving still drags, and does not edit", async () => {
    const { el, plugin } = await setup();
    await hold(el, HOLD + 60, 2);
    assert.strictEqual(editing(el), null);
    await tick(80);
    assert.deepStrictEqual(plugin.state.order?.keys, ["beta", "gamma", "alpha"]);
  });

  await t("UX-03: a mouse drag from the text still moves the task", async () => {
    const { el, plugin } = await setup();
    layOut(el);
    const text = el.querySelector(".rp-row .rp-text");
    pointer(text, "pointerdown", 14, "mouse");
    pointer(text, "pointermove", 21, "mouse");
    pointer(text, "pointermove", 44, "mouse");
    pointer(text, "pointerup", 44, "mouse");
    click(text);
    assert.strictEqual(editing(el), null);
    await tick(80);
    assert.deepStrictEqual(plugin.state.order?.keys, ["beta", "alpha", "gamma"]);
  });

  // Starts an edit of the first task as `how` would, types, then moves the focus into the note.
  const typeAndLeave = async (el, how) => {
    const b = el.querySelector(".rp-row .rp-edit");
    if (how === "long-press") await hold(el, HOLD + 60);
    else if (how === "keyboard") { b.focus(); press(b); }
    else if (how === "screen reader") click(b); // a click with detail 1 and no pointer before it
    else { pointer(b, "pointerdown", 14, how); b.focus(); pointer(b, "pointerup", 14, how); click(b); }
    const text = editing(el);
    assert.ok(text, `${how}: the edit started`);
    text.textContent = "alpha changed";
    const editor = document.body.createEl("textarea");
    editor.focus(); // the focus leaves the field
    await tick(80);
    editor.remove();
    assert.strictEqual(editing(el), null, `${how}: the edit ended`);
  };
  for (const how of ["mouse", "keyboard", "screen reader"]) {
    await t(`UX-03: leaving the field saves an edit begun from the edit button by ${how}`, async () => {
      const { el, file } = await setup();
      await typeAndLeave(el, how);
      assert.match(file(), /^- \[ \] alpha changed$/m, "the typing is kept");
    });
  }
  for (const how of ["touch", "long-press"]) {
    await t(`UX-03: leaving the field cancels an edit begun by ${how}`, async () => {
      const { el, file } = await setup();
      await typeAndLeave(el, how);
      assert.strictEqual(file(), TASKS, "nothing saved");
      assert.strictEqual(el.querySelector(".rp-row .rp-text").textContent, "alpha", "the old text is back");
    });
  }

  // A finger goes down on Edit but never clicks it; then `after` runs, and a screen reader edits. Its typing must be kept.
  const strayTouchThen = async (after) => {
    const { el, file } = await setup();
    const b = el.querySelector(".rp-row .rp-edit");
    pointer(b, "pointerdown", 14, "touch");
    const how = await after(b);
    const text = editing(el);
    assert.ok(text, "the edit started");
    text.textContent = "alpha kept";
    const editor = document.body.createEl("textarea");
    editor.focus();
    await tick(80);
    editor.remove();
    assert.match(file(), /^- \[ \] alpha kept$/m, `${how}: blur saves, the edit is not taken for a touch`);
  };
  await t("UX-03: a scroll that starts on Edit (pointercancel) does not make the next edit a touch edit", async () => {
    await strayTouchThen(async (b) => { pointer(b, "pointercancel", 14, "touch"); click(b); return "pointercancel"; });
  });
  await t("UX-03: a key on Edit after a stray touch is a keyboard edit", async () => {
    await strayTouchThen(async (b) => { b.focus(); press(b); return "keydown"; });
  });
  await t("UX-03: Edit losing the focus after a stray touch forgets it", async () => {
    await strayTouchThen(async (b) => { b.focus(); b.blur(); click(b); return "blur"; });
  });
  await t("UX-03: the origin is forgotten when an edit ends", async () => {
    const { el, plugin, file } = await setup();
    plugin.refresh = () => {}; // the same row stays, as when nothing redraws it
    const b = el.querySelector(".rp-row .rp-edit");
    b.focus(); press(b); // a keyboard edit
    const text = editing(el);
    pointer(b, "pointerdown", 14, "touch"); // a finger on Edit that never clicks it
    press(text, "Escape"); // the edit ends
    click(b); // then a screen reader edits
    assert.strictEqual(editing(el), text);
    text.textContent = "alpha kept";
    const editor = document.body.createEl("textarea");
    editor.focus();
    await tick(80);
    editor.remove();
    assert.match(file(), /^- \[ \] alpha kept$/m, "blur saves: not taken for a touch edit");
  });

  await t("UX-03: after an edit begun by a screen reader's click (detail 1, no pointer) the focus is back on the edit button", async () => {
    const { el, file } = await setup();
    const b = el.querySelector(".rp-row .rp-edit");
    b.focus();
    click(b);
    const text = editing(el);
    text.textContent = "alpha read";
    press(text);
    await tick(80);
    assert.match(file(), /^- \[ \] alpha read$/m);
    assert.ok(document.activeElement.matches(".rp-row .rp-edit"), `focus on ${document.activeElement.className}`);
  });

  await t("UX-03: Escape cancels an edit begun by mouse; Enter saves one begun by touch", async () => {
    const { el, file } = await setup();
    let b = el.querySelector(".rp-row .rp-edit");
    pointer(b, "pointerdown", 14, "mouse"); click(b);
    editing(el).textContent = "alpha nope";
    press(editing(el), "Escape");
    await tick(80);
    assert.strictEqual(file(), TASKS);
    b = el.querySelector(".rp-row .rp-edit");
    pointer(b, "pointerdown", 14, "touch"); click(b);
    editing(el).textContent = "alpha tapped";
    press(editing(el));
    await tick(80);
    assert.match(file(), /^- \[ \] alpha tapped$/m);
  });

  await t("UX-03: Enter saves", async () => {
    const { el, file } = await setup();
    click(el.querySelector(".rp-row .rp-edit"));
    const text = editing(el);
    text.textContent = "alpha saved";
    assert.ok(press(text).defaultPrevented, "no new line");
    await tick(80);
    assert.match(file(), /^- \[ \] alpha saved$/m);
    assert.strictEqual(editing(el), null);
  });

  await t("UX-03: Escape cancels", async () => {
    const { el, file } = await setup();
    click(el.querySelector(".rp-row .rp-edit"));
    const text = editing(el);
    text.textContent = "alpha nope";
    press(text, "Escape");
    await tick(80);
    assert.strictEqual(file(), TASKS);
    assert.strictEqual(el.querySelector(".rp-row .rp-text").textContent, "alpha");
  });

  for (const [name, key] of [["Enter", "Enter"], ["Space", " "]]) {
    await t(`UX-03: ${name} on the edit button edits; after Enter or Escape the focus is back on that button`, async () => {
      const { el, file } = await setup();
      el.querySelector(".rp-row .rp-edit").focus();
      assert.ok(press(document.activeElement, key).defaultPrevented);
      let text = editing(el);
      assert.ok(text, "the edit started");
      assert.strictEqual(document.activeElement, text);
      text.textContent = "alpha typed";
      press(text);
      await tick(80);
      assert.match(file(), /^- \[ \] alpha typed$/m);
      assert.ok(document.activeElement.matches(".rp-row .rp-edit"), `focus on ${document.activeElement.className}`);
      assert.strictEqual(document.activeElement.getAttribute("aria-label"), "Edit alpha typed");
      press(document.activeElement, key);
      text = editing(el);
      press(text, "Escape");
      await tick(80);
      assert.ok(document.activeElement.matches(".rp-row .rp-edit"), "back on the button after Escape");
    });
  }

  await t("UX-03: a mouse edit leaves no focus behind in the block", async () => {
    const { el, file } = await setup();
    const b = el.querySelector(".rp-row .rp-edit");
    pointer(b, "pointerdown", 14, "mouse");
    b.focus(); // a mouse focuses a button on mousedown
    click(b);
    const text = editing(el);
    text.textContent = "alpha moused";
    press(text);
    await tick(80);
    assert.match(file(), /^- \[ \] alpha moused$/m);
    assert.ok(!el.contains(document.activeElement), `nothing focused after a mouse edit: ${document.activeElement.className}`);
  });

  await t("UX-03: no edit button and no long-press edit when Edit in the Inbox is off", async () => {
    const { el } = await setup({ inlineEditing: false });
    assert.strictEqual(el.querySelector(".rp-edit"), null);
    const text = await hold(el, HOLD + 60);
    assert.strictEqual(text.getAttribute("contenteditable"), null);
  });

  await t("UX-03: the full list window has the edit button too", async () => {
    const { plugin } = await setup();
    const box = document.body.createDiv();
    await plugin.renderFullList(box, "Queue", { sorts: { ...plugin.settings }, sortedAt: {} });
    const b = box.querySelector(".rp-row .rp-edit");
    assert.strictEqual(b?.getAttribute("aria-label"), "Edit alpha");
    click(b);
    assert.ok(box.querySelector(".rp-text[contenteditable='true']"));
  });

  console.log(`ux-03: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
