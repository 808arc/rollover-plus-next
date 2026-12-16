// A11Y-01: the Inbox/Wins block works by keyboard and screen reader, and looks exactly as before.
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

const TASKS = "## Tasks\n- [ ] alpha\n  - [x] alpha one\n  - [ ] alpha two\n- [ ] beta\n- [ ] gamma\n- [ ] delta\n- [ ] epsilon\n- [ ] zeta\n";
const wins = (n) => Array.from({ length: n }, (_, i) => ({ id: `w${i}`, day: TODAY, key: `k${i}`, title: `k${i}`, outcome: `k${i}`, path: TF, ts: Date.now() - i * 1000 }));
const stepped = () => ({ id: "ws", day: TODAY, key: "ks", title: "with steps", outcome: "with steps", path: TF, ts: Date.now() + 5, steps: [{ title: "one", depth: 0 }, { title: "two", depth: 1 }] });

async function setup(data = {}, tasks = TASKS) {
  const app = makeApp("Journal");
  await app.vault.createFolder("Journal");
  await app.vault.createFolder("RolloverPlus");
  await app.vault.create(TF, tasks);
  await app.vault.create(`Journal/${TODAY}.md`, "");
  const plugin = new Plugin(app, { id: "rollover-plus-next" });
  plugin._data = { queueLimit: 4, _state: { wins: [stepped(), ...wins(7)] }, ...data };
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
const KEYS = [["Enter", "Enter"], ["Space", " "]];

// Everything a mouse can click in the block.
const CLICKABLE = "button, input, [contenteditable], .rp-win";
const hidden = (el) => el.closest("[aria-hidden='true']");
const focusable = (el) => el.getAttribute("tabindex") !== "-1" && el.matches("button:not([disabled]), input:not([disabled])") || el.getAttribute("tabindex") === "0";
// The accessible name, as far as the block needs it: aria-label, then the text, then title.
const nameOf = (el) => (el.getAttribute("aria-label") || (el.matches("input") ? "" : el.textContent) || el.getAttribute("title") || "").trim();

// The block's elements and classes, without attributes or text: what a mouse user sees.
const shape = (el, depth = 0) => {
  if (el.tagName.toLowerCase() === "svg") return `${"  ".repeat(depth)}svg\n`;
  const cls = [...el.classList].sort().join(".");
  return `${"  ".repeat(depth)}${el.tagName.toLowerCase()}${cls ? `.${cls}` : ""}\n` + [...el.children].map((c) => shape(c, depth + 1)).join("");
};
// The shape on main before A11Y-01, from the same setup(), plus the edit button of UX-03.
const BEFORE = `div
  div.rp-block.rp-dash
    div.rp-panel
      div.rp-head
        button.clickable-icon.rp-sort
        button.clickable-icon.rp-reroll
        button.clickable-icon.rp-more
      div.rp-list
        div.is-folded.rp-item
          div.rp-row
            input.task-list-item-checkbox
            span.rp-text
            button.rp-fold
            div.rp-actions
              button.clickable-icon.rp-edit
              button.clickable-icon
              button.clickable-icon.rp-drop
          div.is-done.rp-sub
            input.task-list-item-checkbox
            span
          div.rp-sub
            input.task-list-item-checkbox
            span
        div.is-folded.rp-item
          div.rp-row
            input.task-list-item-checkbox
            span.rp-text
            div.rp-actions
              button.clickable-icon.rp-edit
              button.clickable-icon
              button.clickable-icon.rp-drop
        div.is-folded.rp-item
          div.rp-row
            input.task-list-item-checkbox
            span.rp-text
            div.rp-actions
              button.clickable-icon.rp-edit
              button.clickable-icon
              button.clickable-icon.rp-drop
        div.is-folded.rp-item
          div.rp-row
            input.task-list-item-checkbox
            span.rp-text
            div.rp-actions
              button.clickable-icon.rp-edit
              button.clickable-icon
              button.clickable-icon.rp-drop
        div.is-folded.is-more.rp-item
          div.rp-row
            input.task-list-item-checkbox
            span.rp-text
            div.rp-actions
              button.clickable-icon.rp-edit
              button.clickable-icon
              button.clickable-icon.rp-drop
        div.is-folded.is-more.rp-item
          div.rp-row
            input.task-list-item-checkbox
            span.rp-text
            div.rp-actions
              button.clickable-icon.rp-edit
              button.clickable-icon
              button.clickable-icon.rp-drop
    div.rp-panel
      div.rp-head
        button.clickable-icon.rp-sort
        button.clickable-icon.rp-sand.rp-timer
          svg
        button.clickable-icon.rp-more
      div.rp-list
        div.rp-item
          div.rp-win
            span.rp-check
            span.rp-text
            button.rp-fold
            span.rp-note.rp-when
        div.rp-item
          div.rp-win
            span.rp-check
            span.rp-text
            span.rp-note.rp-when
        div.rp-item
          div.rp-win
            span.rp-check
            span.rp-text
            span.rp-note.rp-when
        div.rp-item
          div.rp-win
            span.rp-check
            span.rp-text
            span.rp-note.rp-when
        div.is-more.rp-item
          div.rp-win
            span.rp-check
            span.rp-text
            span.rp-note.rp-when
        div.is-more.rp-item
          div.rp-win
            span.rp-check
            span.rp-text
            span.rp-note.rp-when
        div.is-more.rp-item
          div.rp-win
            span.rp-check
            span.rp-text
            span.rp-note.rp-when
        div.is-more.rp-item
          div.rp-win
            span.rp-check
            span.rp-text
            span.rp-note.rp-when
`;

(async () => {
  await t("A11Y-01: the default block has the same elements and classes as before", async () => {
    const { el } = await setup();
    assert.strictEqual(shape(el), BEFORE);
  });

  await t("A11Y-01: every control in the Inbox/Wins block has a name and can be reached with Tab", async () => {
    const { el, plugin } = await setup({ winSort: "oldest" });
    plugin.focusedWin = "ks"; plugin.unfolded.add("alpha");
    await plugin.renderQueue(el, 4);
    const controls = [...el.querySelectorAll(CLICKABLE)].filter((c) => !hidden(c));
    assert.ok(controls.length > 20, `only ${controls.length}`);
    for (const c of controls) {
      const what = `${c.tagName} ${c.className} "${c.textContent}"`;
      assert.ok(focusable(c), `not focusable: ${what}`);
      assert.ok(nameOf(c), `no name: ${what}`);
    }
    for (const c of el.querySelectorAll("[aria-hidden='true']")) assert.ok(!focusable(c), "hidden but focusable");
  });

  await t("A11Y-01: the checkboxes are named after their task", async () => {
    const { el } = await setup();
    const boxes = [...el.querySelectorAll(".rp-row input")];
    assert.deepStrictEqual(boxes.slice(0, 3).map((b) => b.getAttribute("aria-label")), ["alpha", "beta", "gamma"]);
    assert.deepStrictEqual([...el.querySelectorAll(".rp-sub input")].map((b) => b.getAttribute("aria-label")), ["alpha one", "alpha two"]);
  });

  await t("A11Y-01: a win row is a button that says whether it is open", async () => {
    const { el } = await setup();
    const row = el.querySelector(".rp-win");
    assert.strictEqual(row.getAttribute("role"), "button");
    assert.strictEqual(row.getAttribute("tabindex"), "0");
    assert.strictEqual(row.getAttribute("aria-expanded"), "false");
    const fold = row.querySelector(".rp-fold"); // the row does the same: Tab stops once
    assert.strictEqual(fold.getAttribute("tabindex"), "-1");
    assert.strictEqual(fold.getAttribute("aria-hidden"), "true");
  });

  for (const [name, key] of KEYS) {
    await t(`A11Y-01: ${name} ticks a task`, async () => {
      const { el, file } = await setup();
      press(el.querySelector(".rp-row input"), key);
      await tick(80);
      assert.match(file(), /^- \[x\] alpha(?! one)/m);
    });
    await t(`A11Y-01: ${name} on Later puts a task off`, async () => {
      const { el, plugin } = await setup();
      press(el.querySelector(".rp-actions [aria-label='Later']"), key);
      await tick();
      assert.strictEqual(plugin.state.skips[TODAY].alpha, 1);
    });
    await t(`A11Y-01: ${name} on Drop drops a task`, async () => {
      const { el, file } = await setup();
      press(el.querySelector(".rp-drop"), key);
      await tick(80);
      assert.match(file(), /- \[-\] alpha/);
    });
    await t(`A11Y-01: ${name} on +N opens the full list`, async () => {
      const { el, plugin } = await setup();
      const opened = [];
      plugin.openFullList = (label) => opened.push(label);
      for (const b of el.querySelectorAll(".rp-more")) press(b, key);
      assert.deepStrictEqual(opened, ["Queue", "Wins"]);
    });
    await t(`A11Y-01: ${name} on sort changes the order`, async () => {
      const { el, plugin } = await setup();
      const [q, w] = el.querySelectorAll(".rp-sort");
      press(q, key);
      await tick();
      assert.strictEqual(plugin.settings.queueSort, "newest");
      press(w, key);
      await tick();
      assert.strictEqual(plugin.settings.winSort, "oldest");
    });
    await t(`A11Y-01: ${name} opens a win and a task's subtasks`, async () => {
      const { el, plugin } = await setup();
      press(el.querySelector(".rp-win"), key);
      assert.strictEqual(plugin.focusedWin, "ks");
      press(el.querySelector(".rp-row .rp-fold"), key);
      assert.strictEqual(plugin.focused, "alpha");
    });
  }

  await t("A11Y-01: one press does one thing (Later once, not twice)", async () => {
    const { el, plugin } = await setup();
    const later = el.querySelector(".rp-actions [aria-label='Later']");
    const e = press(later);
    assert.ok(e.defaultPrevented, "the browser does not click it a second time");
    await tick();
    assert.strictEqual(plugin.state.skips[TODAY].alpha, 1);
  });

  await t("A11Y-01: Enter on the edit button starts editing the title; a typed space is left alone", async () => {
    const { el } = await setup();
    const text = el.querySelector(".rp-row .rp-text");
    el.querySelector(".rp-row .rp-edit").focus();
    press(document.activeElement);
    assert.strictEqual(text.getAttribute("contenteditable"), "true");
    assert.strictEqual(document.activeElement, text);
    const e = press(text, " ");
    assert.ok(!e.defaultPrevented, "a space can be typed");
    press(text, "Escape");
    assert.strictEqual(text.getAttribute("contenteditable"), null);
    const other = el.querySelectorAll(".rp-row .rp-text")[1];
    press(el.querySelectorAll(".rp-row .rp-edit")[1], " ");
    assert.strictEqual(other.getAttribute("contenteditable"), "true", "Space starts it too, as on a button");
  });

  await t("A11Y-01: a title edited by keyboard gives the focus back to its edit button; one edited with the mouse does not", async () => {
    const { el, file } = await setup();
    let text = el.querySelector(".rp-row .rp-text");
    el.querySelector(".rp-row .rp-edit").focus();
    press(document.activeElement);
    text.textContent = "alpha renamed";
    press(text);
    await tick(80);
    assert.match(file(), /^- \[ \] alpha renamed$/m);
    assert.ok(document.activeElement.matches(".rp-row .rp-edit"), "back on the edit button");
    text = el.querySelector(".rp-row .rp-text");
    const edit = el.querySelector(".rp-row .rp-edit");
    edit.dispatchEvent(Object.assign(new window.Event("pointerdown", { bubbles: true }), { pointerType: "mouse" }));
    edit.dispatchEvent(new window.MouseEvent("click", { bubbles: true, detail: 1 }));
    text.textContent = "alpha again";
    press(text);
    await tick(80);
    assert.match(file(), /^- \[ \] alpha again$/m);
    assert.ok(!el.contains(document.activeElement), "nothing focused after a mouse edit");
  });

  // What a browser does on a click: pointerdown, mousedown (which focuses a focusable target), pointerup, click.
  const clickLikeBrowser = (target, focusTarget = target) => {
    const ev = (type, Kind = window.MouseEvent) => {
      const e = new Kind(type, { bubbles: true, cancelable: true, detail: 1 });
      target.dispatchEvent(e);
      return e;
    };
    ev("pointerdown");
    const down = ev("mousedown");
    if (!down.defaultPrevented) focusTarget.focus();
    ev("pointerup");
    ev("click");
    return down;
  };

  await t("A11Y-01: a click on a win row gives the focus back to the note; the edit button gives it to the title", async () => {
    const { el, plugin } = await setup();
    const editor = document.body.createEl("textarea");
    editor.focus();
    const row = el.querySelector(".rp-win");
    const down = clickLikeBrowser(row);
    assert.ok(!down.defaultPrevented, "mousedown is not cancelled: text can still be selected");
    assert.strictEqual(document.activeElement, editor, "the note has the focus again");
    await tick(80);
    assert.strictEqual(plugin.focusedWin, "ks", "the click still opens the win");
    editor.focus();
    const text = el.querySelector(".rp-row .rp-text");
    clickLikeBrowser(text);
    assert.strictEqual(text.getAttribute("contenteditable"), null, "a click on a title does not edit it (UX-03)");
    clickLikeBrowser(el.querySelector(".rp-row .rp-edit"));
    assert.strictEqual(text.getAttribute("contenteditable"), "true", "the edit button starts the edit");
    assert.strictEqual(document.activeElement, text, "the title being edited keeps the focus");
    editor.remove();
  });

  await t("A11Y-01: a click on a win while a title is edited saves the title and opens the win", async () => {
    const { el, plugin, file } = await setup();
    const text = el.querySelector(".rp-row .rp-text");
    el.querySelector(".rp-row .rp-edit").click();
    text.textContent = "alpha saved";
    const row = el.querySelector(".rp-win");
    const down = clickLikeBrowser(row);
    assert.ok(!down.defaultPrevented, "mousedown is not cancelled");
    await tick(120);
    assert.match(file(), /^- \[ \] alpha saved$/m);
    assert.strictEqual(plugin.focusedWin, "ks");
    assert.ok(el.querySelector(".rp-list.is-focus"), "the win is open");
  });

  await t("A11Y-01: Enter on a win row is not undone by the click focus rule", async () => {
    const { el } = await setup();
    el.querySelector(".rp-win").focus();
    press(document.activeElement);
    await tick(80);
    assert.ok(document.activeElement.matches(".rp-win"), "keyboard focus stays on the row");
  });

  await t("A11Y-01: the subtask count keeps the focus when it opens and closes", async () => {
    const { el } = await setup();
    for (const open of [true, false]) {
      el.querySelector(".rp-row .rp-fold").focus();
      press(document.activeElement);
      await tick(80);
      const now = document.activeElement;
      assert.ok(now.matches(".rp-row .rp-fold"), `${open ? "open" : "closed"}: focus on ${now.className}`);
      assert.strictEqual(now.getAttribute("aria-expanded"), String(open));
    }
  });

  await t("A11Y-01: no title to tab to when inline editing is off", async () => {
    const { el } = await setup({ inlineEditing: false });
    assert.strictEqual(el.querySelector(".rp-row .rp-text").getAttribute("tabindex"), null);
  });

  await t("A11Y-01: after Later the focus stays on Later, now of the next task", async () => {
    const { el } = await setup();
    el.querySelector(".rp-actions [aria-label='Later']").focus();
    press(document.activeElement);
    await tick(80);
    const now = document.activeElement;
    assert.ok(el.contains(now), "focus is still in the block");
    assert.strictEqual(now.getAttribute("aria-label"), "Later");
    assert.strictEqual(now.closest(".rp-item").dataset.key, "beta");
  });

  await t("A11Y-01: after a tick the focus goes to the task that took its place", async () => {
    const { el } = await setup();
    el.querySelector(".rp-row input").focus();
    press(document.activeElement);
    await tick(80);
    const now = document.activeElement;
    assert.ok(el.contains(now), "focus is still in the block");
    assert.ok(now.matches(".rp-row input"));
    assert.strictEqual(now.closest(".rp-item").dataset.key, "beta");
  });

  await t("A11Y-01: the sort button keeps the focus when the order changes", async () => {
    const { el } = await setup();
    el.querySelector(".rp-sort").focus();
    press(document.activeElement);
    await tick(80);
    assert.ok(document.activeElement.matches(".rp-sort"));
    assert.strictEqual(document.activeElement.closest(".rp-panel"), el.querySelector(".rp-panel"));
  });

  await t("A11Y-01: wins do not turn while one of them has the keyboard focus", async () => {
    const { el, plugin } = await setup({ winSeconds: 1 });
    const first = () => el.querySelectorAll(".rp-win")[0].textContent;
    const was = first();
    el.querySelector(".rp-win").focus();
    plugin.winsTurnedAt = Date.now() - 5000;
    plugin.autoTurnWins();
    assert.strictEqual(first(), was);
  });

  await t("A11Y-01: the full list window works by keyboard too", async () => {
    const { plugin, file } = await setup();
    const box = document.body.createDiv();
    await plugin.renderFullList(box, "Queue", { sorts: { ...plugin.settings }, sortedAt: {} });
    for (const c of box.querySelectorAll(CLICKABLE)) assert.ok(focusable(c) && nameOf(c), c.className);
    plugin.renderers.add({ el: box, fn: () => plugin.renderFullList(box, "Queue", { sorts: { ...plugin.settings }, sortedAt: {} }) });
    box.querySelector(".rp-row input").focus();
    press(document.activeElement, " ");
    await tick(80);
    assert.match(file(), /^- \[x\] alpha(?! one)/m);
    assert.ok(box.contains(document.activeElement), "focus is still in the window");
  });

  await t("A11Y-01: the focus ring uses theme variables and :focus-visible only", () => {
    const css = require("fs").readFileSync(path.join(__dirname, "..", "styles.css"), "utf8");
    const rules = css.match(/[^{}]*:focus[^{}]*\{[^}]*\}/g) || [];
    assert.ok(rules.some((r) => /rp-win/.test(r) && /outline/.test(r)), "win rows have a ring");
    for (const r of rules) {
      assert.ok(!/:focus(?!-visible|-within)/.test(r), `plain :focus in ${r.trim()}`);
      assert.ok(!/#[0-9a-f]{3,8}\b|rgb/i.test(r), `fixed colour in ${r.trim()}`);
    }
  });

  await t("A11Y-01: Trail has a text list of what the graph shows", async () => {
    const data = { _state: { wins: [{ id: "w1", day: TODAY, key: "buy milk", title: "Buy milk", outcome: "Milk bought", path: TF, ts: Date.now() }],
      events: [{ ts: Date.now() - 1000, day: TODAY, type: "created", key: "buy milk", title: "Buy milk", path: TF }] } };
    const { plugin } = await setup(data);
    const view = plugin.views["rollover-plus-graph"]({});
    const real = global.requestAnimationFrame; global.requestAnimationFrame = () => 1;
    await view.onOpen();
    global.requestAnimationFrame = real;
    const root = view.containerEl.children[1];
    const canvas = root.querySelector("canvas");
    assert.strictEqual(canvas.getAttribute("role"), "img");
    assert.ok(canvas.getAttribute("aria-label"));
    const list = root.querySelector("ul");
    assert.ok(list, "a list");
    assert.ok(list.matches(".rp-sr-only"), "seen only by screen readers");
    assert.ok(list.getAttribute("aria-label"));
    const items = [...list.querySelectorAll("li")].map((li) => li.textContent);
    assert.ok(items.some((s) => /Buy milk/.test(s)), items.join(" | "));
    assert.ok(items.length >= view.visibleNodes().length);
    // A filter that hides wins and tasks hides them from the list too.
    const chip = [...root.querySelectorAll(".rp-chip")].find((c) => c.textContent === "Task");
    assert.strictEqual(chip.getAttribute("aria-pressed"), "true");
    chip.click();
    assert.strictEqual(chip.getAttribute("aria-pressed"), "false");
    assert.ok(![...list.querySelectorAll("li")].some((li) => /^Task: /.test(li.textContent)));
    await view.onClose();
  });

  console.log(`a11y-01: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
