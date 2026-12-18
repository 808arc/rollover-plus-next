// SRCH-01: the Inbox's full list (the window +N opens) has a search field that filters the tasks by title as you type.
// Case does not matter, the field is labelled, Escape clears it, and Later, Drop, ticking and editing still work on the
// rows it shows. The dashboard block and the Wins list get no search field.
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

// Synthetic tasks only. One Cyrillic title checks that matching is not limited to Latin letters.
const ALL = ["Buy Milk", "milk for tea", "Call dentist", "Пошта до banku", "Pay rent"];
const TASKS = `## Tasks\n${ALL.map((x) => `- [ ] ${x}`).join("\n")}\n`;
async function setup(data = {}) {
  const app = makeApp("Journal");
  await app.vault.createFolder("Journal");
  await app.vault.createFolder("RolloverPlus");
  await app.vault.create(TF, TASKS);
  await app.vault.create(`Journal/${TODAY}.md`, "");
  const plugin = new Plugin(app, { id: "rollover-plus-next" });
  plugin._data = { queueLimit: 2, ...data };
  await plugin.onload();
  const el = document.body.createDiv();
  plugin.renderers.add({ el, fn: () => plugin.renderQueue(el, plugin.settings.queueLimit) });
  await plugin.processors["rollover-plus"]("", el, {});
  // The window as ListModal builds it: its view is kept by the renderer, so every redraw keeps the typed query.
  const open = async (label = "Queue") => {
    const box = document.body.createDiv();
    const view = { sorts: { ...plugin.settings }, sortedAt: {}, query: "" };
    plugin.renderers.add({ el: box, fn: () => plugin.renderFullList(box, label, view) });
    await plugin.renderFullList(box, label, view);
    return { box, view };
  };
  return { app, plugin, el, open, file: () => app.vault.get(TF) };
}
const field = (box) => box.querySelector("input[type='search']");
const titlesIn = (box) => [...box.querySelectorAll(".rp-row .rp-text")].map((x) => x.textContent);
const rowOf = (box, title) => [...box.querySelectorAll(".rp-item")].find((i) => i.querySelector(".rp-text")?.textContent === title);
const typeIn = async (input, value) => {
  input.value = value;
  input.dispatchEvent(new window.Event("input", { bubbles: true }));
  await tick(80);
};
const press = (el, key = "Enter") => {
  const e = new window.KeyboardEvent("keydown", { key, bubbles: true, cancelable: true });
  el.dispatchEvent(e);
  return e;
};
const click = (target) => target.dispatchEvent(new window.MouseEvent("click", { bubbles: true, cancelable: true, detail: 1 }));

(async () => {
  await t("SRCH-01: the Inbox full list has a search field, labelled 'Search by title'", async () => {
    const x = await setup();
    const { box } = await x.open();
    assert.ok(field(box), "a search input in the window");
    const label = field(box).closest("label");
    assert.ok(label, "the input is inside a label");
    assert.match(label.textContent, /Search by title/);
  });

  await t("SRCH-01: the search field is in the window opened by +N (the modal)", async () => {
    const x = await setup();
    let modal;
    const { open, close } = obsidian.Modal.prototype;
    obsidian.Modal.prototype.open = function () { modal = this; document.body.append(this.contentEl); this.onOpen(); };
    obsidian.Modal.prototype.close = function () { this.onClose(); };
    try {
      x.plugin.openFullList("Queue");
      await tick(80);
      assert.ok(field(modal.contentEl), "the field is in the modal");
      assert.strictEqual(modal.contentEl.querySelectorAll(".rp-row").length, ALL.length, "all tasks are listed to start with");
    } finally { Object.assign(obsidian.Modal.prototype, { open, close }); }
  });

  await t("SRCH-01: the dashboard block gets no search field", async () => {
    const { el } = await setup();
    assert.strictEqual(el.querySelector("input[type='search'], .rp-search"), null);
  });

  await t("SRCH-01: the Wins window gets no search field", async () => {
    const { open } = await setup();
    const { box } = await open("Wins");
    assert.strictEqual(field(box), null);
  });

  await t("SRCH-01: typing shows the tasks whose title contains the text, in any case", async () => {
    const { open } = await setup();
    const { box } = await open();
    await typeIn(field(box), "MILK");
    assert.deepStrictEqual(titlesIn(box), ["Buy Milk", "milk for tea"]);
    await typeIn(field(box), "ОШТА");
    assert.deepStrictEqual(titlesIn(box), ["Пошта до banku"]);
    await typeIn(field(box), "rent");
    assert.deepStrictEqual(titlesIn(box), ["Pay rent"]);
  });

  await t("SRCH-01: the results change on every keystroke", async () => {
    const { open } = await setup();
    const { box } = await open();
    const input = field(box);
    for (const [typed, shown] of [
      ["m", ["Buy Milk", "milk for tea"]],
      ["mi", ["Buy Milk", "milk for tea"]],
      ["milk f", ["milk for tea"]],
      ["milk fo", ["milk for tea"]],
      ["milk fox", []],
    ]) {
      await typeIn(input, typed);
      assert.deepStrictEqual(titlesIn(box), shown, `after "${typed}"`);
    }
  });

  await t("SRCH-01: clearing the field shows every task again, in the same order", async () => {
    const { open } = await setup();
    const { box } = await open();
    const before = titlesIn(box);
    await typeIn(field(box), "dentist");
    assert.deepStrictEqual(titlesIn(box), ["Call dentist"]);
    await typeIn(field(box), "");
    assert.deepStrictEqual(titlesIn(box), before);
    assert.strictEqual(before.length, ALL.length);
  });

  await t("SRCH-01: Escape clears the field and is not passed on; with nothing typed it is left alone", async () => {
    const { open } = await setup();
    const { box } = await open();
    const input = field(box);
    let reached = 0;
    box.addEventListener("keydown", () => { reached++; });
    await typeIn(input, "dentist");
    const e = press(input, "Escape");
    await tick(80);
    assert.ok(e.defaultPrevented, "Escape is taken by the field");
    assert.strictEqual(reached, 0, "the window does not see this Escape");
    assert.strictEqual(field(box), input, "the same field, cleared");
    assert.strictEqual(input.value, "");
    assert.deepStrictEqual(titlesIn(box), ALL);
    const idle = press(input, "Escape");
    assert.ok(!idle.defaultPrevented, "an empty field lets Escape close the window");
  });

  await t("SRCH-01: the head shows how many match, and sorting still works", async () => {
    const { open } = await setup();
    const { box } = await open();
    assert.match(box.querySelector(".rp-head").textContent, /5 tasks/);
    await typeIn(field(box), "milk");
    assert.match(box.querySelector(".rp-head").textContent, /2 of 5 tasks/);
    assert.ok(box.querySelector(".rp-head .rp-sort"), "the sort button is still there");
    await typeIn(field(box), "dentist");
    assert.match(box.querySelector(".rp-head").textContent, /1 of 5 tasks/);
    await typeIn(field(box), "nothing");
    assert.match(box.querySelector(".rp-head").textContent, /0 of 5 tasks/);
  });

  await t("SRCH-01: ticking a filtered task completes it in the file and the filter stays", async () => {
    const { open, file } = await setup();
    const { box } = await open();
    await typeIn(field(box), "dentist");
    const tickBox = rowOf(box, "Call dentist").querySelector("input[type='checkbox']");
    tickBox.checked = true;
    tickBox.dispatchEvent(new window.Event("change"));
    await tick(120);
    assert.match(file(), /- \[x\] Call dentist/);
    assert.match(file(), /- \[ \] Buy Milk/, "other tasks untouched");
    assert.strictEqual(field(box).value, "dentist", "the typed text is still there");
    assert.deepStrictEqual(titlesIn(box), []);
  });

  await t("SRCH-01: Later on a filtered task moves it down and the filter stays", async () => {
    const { open, plugin } = await setup();
    const { box } = await open();
    await typeIn(field(box), "milk");
    assert.deepStrictEqual(titlesIn(box), ["Buy Milk", "milk for tea"]);
    click(rowOf(box, "Buy Milk").querySelector("button[aria-label='Later']"));
    await tick(120);
    assert.deepStrictEqual(titlesIn(box), ["milk for tea", "Buy Milk"]);
    assert.strictEqual(field(box).value, "milk");
    assert.ok(Object.values(plugin.state.skips).some((day) => Object.values(day).includes(1)), "it was put off once today");
  });

  await t("SRCH-01: Drop on a filtered task cancels it in the file and the filter stays", async () => {
    const { open, file } = await setup();
    const { box } = await open();
    await typeIn(field(box), "pay");
    assert.deepStrictEqual(titlesIn(box), ["Pay rent"]);
    click(rowOf(box, "Pay rent").querySelector("button[aria-label='Drop']"));
    await tick(400); // Drop redraws when the file changes (300 ms after the save), as on the dashboard
    assert.match(file(), /- \[-\] Pay rent/);
    assert.strictEqual(field(box).value, "pay");
    assert.deepStrictEqual(titlesIn(box), []);
  });

  await t("SRCH-01: editing the title of a filtered task saves it and the filter stays", async () => {
    const { open, file } = await setup();
    const { box } = await open();
    await typeIn(field(box), "dentist");
    const text = rowOf(box, "Call dentist").querySelector(".rp-text");
    text.focus();
    text.textContent = "Call the dentist";
    press(text, "Enter");
    await tick(160);
    assert.match(file(), /- \[ \] Call the dentist/);
    assert.strictEqual(field(box).value, "dentist");
    assert.deepStrictEqual(titlesIn(box), ["Call the dentist"]);
  });

  await t("SRCH-01: typing keeps the same input element; only the list is redrawn", async () => {
    const { open } = await setup();
    const { box } = await open();
    const input = field(box);
    await typeIn(input, "m");
    await typeIn(input, "mi");
    await typeIn(input, "milk");
    assert.strictEqual(field(box), input, "the element is the same one");
    assert.ok(input.isConnected, "it is still in the window");
    assert.deepStrictEqual(titlesIn(box), ["Buy Milk", "milk for tea"]);
  });

  await t("SRCH-01: the field keeps the focus and the caret when the window is redrawn", async () => {
    const { open, plugin } = await setup();
    const { box } = await open();
    const input = field(box);
    await typeIn(input, "milk");
    input.focus();
    input.setSelectionRange(2, 2);
    plugin.refresh();
    await tick(120);
    assert.strictEqual(field(box), input, "the same element");
    assert.strictEqual(document.activeElement, input, "still focused after the redraw");
    assert.strictEqual(input.selectionStart, 2, "the caret stays where it was");
  });

  // Drags the row with this title up to the top, with the mouse, as a user would.
  const dragUp = (box, title) => {
    const rows = [...box.querySelectorAll(".rp-item")];
    rows.forEach((r, i) => { r.getBoundingClientRect = () => ({ top: i * 28, height: 28, bottom: i * 28 + 28 }); });
    const row = rowOf(box, title);
    const from = rows.indexOf(row) * 28 + 14;
    const ev = (type, y) => row.querySelector(".rp-text").dispatchEvent(Object.assign(
      new window.Event(type, { bubbles: true, cancelable: true }),
      { clientX: 100, clientY: y, button: 0, pointerId: 1, pointerType: "mouse" },
    ));
    ev("pointerdown", from);
    ev("pointermove", from - 8);
    ev("pointermove", 10);
    ev("pointerup", 10);
  };

  await t("SRCH-01: an unfiltered list can still be dragged, and that saves the order", async () => {
    const { open, plugin } = await setup({ queueSort: "custom" });
    const { box } = await open();
    dragUp(box, "Call dentist");
    await tick(120);
    assert.ok(plugin.state.order?.keys.length, "the order is saved");
    assert.strictEqual(plugin.state.order.keys[0], "call dentist");
  });

  await t("SRCH-01: a filtered list cannot be dragged, so no order is saved for the rows shown", async () => {
    const { open, plugin } = await setup({ queueSort: "custom" });
    const { box } = await open();
    const before = plugin.state.order ?? null;
    // "i" shows three tasks. Dragging the last up would save an order for those three and cut the others out of it.
    await typeIn(field(box), "i");
    const shown = titlesIn(box);
    assert.deepStrictEqual(shown, ["Buy Milk", "milk for tea", "Call dentist"]);
    dragUp(box, "Call dentist");
    await tick(120);
    assert.deepStrictEqual(plugin.state.order ?? null, before, "no order is saved while filtering");
    assert.deepStrictEqual(titlesIn(box), shown, "the row did not move");
  });

  await t("SRCH-01: drag works again once the filter is cleared", async () => {
    const { open, plugin } = await setup({ queueSort: "custom" });
    const { box } = await open();
    await typeIn(field(box), "i");
    dragUp(box, "Call dentist");
    await tick(120);
    assert.deepStrictEqual(plugin.state.order ?? null, null, "no order while filtering");
    await typeIn(field(box), "");
    assert.strictEqual(titlesIn(box).length, ALL.length, "all tasks are shown again");
    dragUp(box, "Pay rent");
    await tick(120);
    assert.ok(plugin.state.order?.keys.length, "the drag saves an order once the filter is cleared");
    assert.strictEqual(plugin.state.order.keys[0], "pay rent");
  });

  console.log(`srch-01: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
