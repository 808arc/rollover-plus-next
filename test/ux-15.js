// UX-15: the text of every Inbox task is editable where it stands, with no edit button and no long-press.
// Enter or leaving the field saves, Escape restores, empty text never saves; ticking, dragging and swiping still work.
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

const TASKS = "# Note\nSome text\n## Tasks\n- [ ] alpha\n- [ ] beta\n- [ ] gamma\nAfter\n";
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
  const calls = { later: [], complete: [] };
  for (const name of ["later", "complete"]) {
    const real = plugin[name];
    plugin[name] = function (...args) { calls[name].push(args); return real.apply(this, args); };
  }
  return { app, plugin, el, calls, file: () => app.vault.get(TF) };
}
const press = (el, key = "Enter") => {
  const e = new window.KeyboardEvent("keydown", { key, bubbles: true, cancelable: true });
  el.dispatchEvent(e);
  return e;
};
const texts = (el) => [...el.querySelectorAll(".rp-row .rp-text")];
const titles = (el) => texts(el).map((x) => x.textContent).join();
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
// The focus goes into the note, as a click outside the block does.
const leave = async () => {
  const editor = document.body.createEl("textarea");
  editor.focus();
  await tick(80);
  editor.remove();
};

(async () => {
  await t("UX-15: no edit button, in the block or in the full list", async () => {
    const { el, plugin } = await setup();
    assert.strictEqual(el.querySelector(".rp-edit"), null, "no pencil in the block");
    assert.strictEqual(el.querySelector("[data-icon='pencil']"), null);
    const box = document.body.createDiv();
    await plugin.renderFullList(box, "Queue", { sorts: { ...plugin.settings }, sortedAt: {} });
    assert.strictEqual(box.querySelector(".rp-edit"), null, "no pencil in the window");
    assert.ok(box.querySelector(".rp-row .rp-text[contenteditable='true']"), "the window's text is editable too");
  });

  await t("UX-15: every task's text is editable by default, a text box named after its task", async () => {
    const { el } = await setup();
    const all = texts(el);
    assert.strictEqual(all.length, 3);
    for (const text of all) {
      assert.strictEqual(text.getAttribute("contenteditable"), "true", `${text.textContent} is editable without a click`);
      assert.strictEqual(text.getAttribute("role"), "textbox");
      assert.strictEqual(text.getAttribute("aria-label"), `Edit ${text.textContent}`);
    }
  });

  await t("UX-15: typing then Enter saves to the task line only", async () => {
    const { el, file } = await setup();
    const text = texts(el)[1];
    text.focus();
    text.textContent = "beta changed";
    assert.ok(press(text).defaultPrevented, "no new line");
    await tick(80);
    assert.strictEqual(file(), TASKS.replace("- [ ] beta\n", "- [ ] beta changed\n"), "only that line changed");
    assert.strictEqual(titles(el), "alpha,beta changed,gamma");
  });

  for (const how of ["mouse", "touch", "keyboard"]) {
    await t(`UX-15: leaving the field saves (focused by ${how})`, async () => {
      const { el, file } = await setup();
      const text = texts(el)[0];
      if (how !== "keyboard") { pointer(text, "pointerdown", 100, 14, how); pointer(text, "pointerup", 100, 14, how); }
      text.focus();
      if (how !== "keyboard") click(text);
      text.textContent = "alpha left";
      await leave();
      assert.match(file(), /^- \[ \] alpha left$/m);
      assert.strictEqual(titles(el), "alpha left,beta,gamma");
    });
  }

  await t("UX-15: Escape restores the text and saves nothing, also when the field is left after", async () => {
    const { el, file } = await setup();
    const text = texts(el)[0];
    text.focus();
    text.textContent = "alpha nope";
    press(text, "Escape");
    await tick(80);
    assert.strictEqual(texts(el)[0].textContent, "alpha");
    await leave();
    assert.strictEqual(file(), TASKS);
    assert.strictEqual(titles(el), "alpha,beta,gamma");
  });

  await t("UX-15: empty text never saves", async () => {
    const { el, file } = await setup();
    let text = texts(el)[0];
    text.focus();
    text.textContent = "   ";
    press(text);
    await tick(80);
    assert.strictEqual(file(), TASKS);
    assert.strictEqual(texts(el)[0].textContent, "alpha", "the old text is back");
    text = texts(el)[0];
    text.focus();
    text.textContent = "";
    await leave();
    assert.strictEqual(file(), TASKS);
    assert.strictEqual(texts(el)[0].textContent, "alpha");
  });

  await t("UX-15: the block redraws while nothing is being typed, and waits while a text has the focus", async () => {
    const { el, app, plugin } = await setup();
    await app.vault.modify(app.vault.getAbstractFileByPath(TF), TASKS.replace("- [ ] gamma\n", "- [ ] gamma\n- [ ] delta\n"));
    plugin.refresh();
    await tick(80);
    assert.strictEqual(titles(el), "alpha,beta,gamma,delta", "editable text does not hold back a redraw");
    const text = texts(el)[0];
    text.focus();
    await app.vault.modify(app.vault.getAbstractFileByPath(TF), TASKS);
    plugin.refresh();
    await tick(80);
    assert.strictEqual(texts(el)[0], text, "the row being typed in is not redrawn");
    await leave();
    assert.strictEqual(titles(el), "alpha,beta,gamma", "redrawn once the field is left");
  });

  await t("UX-15: after Enter from the keyboard the focus stays in that task's text", async () => {
    const { el } = await setup();
    const text = texts(el)[1];
    text.focus();
    text.textContent = "beta kept";
    press(text);
    await tick(80);
    assert.strictEqual(document.activeElement, texts(el)[1], `focus on ${document.activeElement.className}`);
    assert.strictEqual(document.activeElement.textContent, "beta kept");
  });

  await t("UX-15: after Enter on a touch screen the field is left (the keyboard goes away)", async () => {
    const { el } = await setup();
    const text = texts(el)[1];
    pointer(text, "pointerdown", 100, 42); pointer(text, "pointerup", 100, 42);
    text.focus();
    text.textContent = "beta tapped";
    press(text);
    await tick(80);
    assert.ok(!el.contains(document.activeElement), `nothing focused: ${document.activeElement.className}`);
  });

  await t("UX-15: typing and Enter in the text never tick the task; the checkbox still does", async () => {
    const { el, calls, file } = await setup();
    const text = texts(el)[0];
    text.focus();
    press(text, " ");
    press(text);
    await tick(80);
    assert.strictEqual(calls.complete.length, 0, "not done");
    const box = el.querySelector(".rp-row input");
    box.checked = true;
    box.dispatchEvent(new window.Event("change", { bubbles: true }));
    await tick(80);
    assert.strictEqual(calls.complete.length, 1);
    assert.match(file(), /^- \[x\] alpha/m);
  });

  await t("UX-15: a long-press on the text neither edits nor moves anything", async () => {
    const { el, plugin, file } = await setup();
    layOut(el);
    const text = texts(el)[0];
    pointer(text, "pointerdown", 100, 14);
    await tick(HOLD + 60);
    pointer(text, "pointerup", 100, 14);
    click(text);
    await tick(80);
    assert.notStrictEqual(document.activeElement, text, "a hold gives no focus of its own");
    assert.strictEqual(plugin.state.order, undefined, "no new order");
    assert.strictEqual(file(), TASKS);
  });

  await t("UX-15: holding then moving drags the task, also from a text that had the focus before", async () => {
    const { el, plugin } = await setup();
    layOut(el);
    const text = texts(el)[0];
    pointer(text, "pointerdown", 100, 14);
    await tick(HOLD + 60);
    pointer(text, "pointermove", 100, 21);
    pointer(text, "pointermove", 100, 2 * 28 + 16);
    pointer(text, "pointerup", 100, 2 * 28 + 16);
    click(text);
    await tick(80);
    assert.deepStrictEqual(plugin.state.order?.keys, ["beta", "gamma", "alpha"]);
  });

  await t("UX-15: a mouse drag from a text moves the task and leaves the field", async () => {
    const { el, plugin, file } = await setup();
    layOut(el);
    const text = texts(el)[0];
    pointer(text, "pointerdown", 100, 14, "mouse");
    text.focus(); // a mouse focuses the text on mousedown
    pointer(text, "pointermove", 100, 21, "mouse");
    pointer(text, "pointermove", 100, 44, "mouse");
    pointer(text, "pointerup", 100, 44, "mouse");
    click(text);
    await tick(80);
    assert.deepStrictEqual(plugin.state.order?.keys, ["beta", "alpha", "gamma"]);
    assert.ok(!el.contains(document.activeElement), "no text keeps the focus after a drag");
    assert.strictEqual(file(), TASKS);
  });

  await t("UX-15: in a text being typed in, a mouse move selects text: no drag", async () => {
    const { el, plugin } = await setup();
    layOut(el);
    const text = texts(el)[0];
    text.focus();
    pointer(text, "pointerdown", 100, 14, "mouse");
    pointer(text, "pointermove", 100, 21, "mouse");
    pointer(text, "pointermove", 100, 44, "mouse");
    pointer(text, "pointerup", 100, 44, "mouse");
    await tick(80);
    assert.strictEqual(plugin.state.order, undefined);
    assert.strictEqual(document.activeElement, text, "still typing");
  });

  await t("UX-15: a swipe on the text still swipes (UX-05)", async () => {
    const { el, calls } = await setup();
    layOut(el);
    const text = texts(el)[0];
    pointer(text, "pointerdown", 200, 14);
    for (const dx of [-20, -40, -60, -80]) pointer(text, "pointermove", 200 + dx, 14);
    pointer(text, "pointerup", 120, 14);
    click(text);
    await tick(80);
    assert.strictEqual(calls.later.length, 1, "Later");
    assert.strictEqual(titles(el), "beta,gamma,alpha");
  });

  await t("UX-15: with Edit in the Inbox off, the text is not editable", async () => {
    const { el } = await setup({ inlineEditing: false });
    for (const text of texts(el)) {
      assert.strictEqual(text.getAttribute("contenteditable"), null);
      assert.strictEqual(text.getAttribute("role"), null);
    }
  });

  await t("UX-15: Escape in the full list window restores the text first and keeps the window open", async () => {
    const { plugin, file } = await setup();
    let modal;
    const { open, close } = obsidian.Modal.prototype;
    obsidian.Modal.prototype.open = function () { modal = this; document.body.append(this.contentEl); this.onOpen(); };
    obsidian.Modal.prototype.close = function () { this.onClose(); };
    try {
      plugin.openFullList("Queue");
      await tick(80);
      const text = modal.contentEl.querySelector(".rp-row .rp-text");
      assert.strictEqual(text.getAttribute("contenteditable"), "true");
      text.focus();
      text.textContent = "alpha nope";
      const before = plugin.renderers.size;
      modal.close(); // what Escape does in a window
      await tick(80);
      assert.strictEqual(plugin.renderers.size, before, "the window stays open");
      assert.strictEqual(modal.contentEl.querySelector(".rp-row .rp-text").textContent, "alpha", "the old text is back");
      assert.ok(!modal.contentEl.contains(document.activeElement), "the edit ended");
      await tick(80);
      assert.strictEqual(file(), TASKS, "nothing saved");
      modal.close();
      assert.strictEqual(plugin.renderers.size, before - 1, "a second Escape closes it");
    } finally { Object.assign(obsidian.Modal.prototype, { open, close }); }
  });

  console.log(`ux-15: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
