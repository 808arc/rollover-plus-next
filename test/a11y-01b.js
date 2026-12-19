// A11Y-01b: use the same visible nodes and details as the pointer, with one tab stop.
const { run, assert, setup, TF, TODAY } = require("./features/_helpers");

async function trail(keys = ["bravo", "alpha"]) {
  const events = keys.map((key, i) => ({ key, title: key, type: "created", ts: Date.now() + i, day: TODAY, path: TF }));
  const { plugin } = await setup(undefined, { graphTime: false, _state: { events } });
  const view = plugin.views["rollover-plus-graph"]({});
  view.kick = () => {}; // no animation loop in jsdom
  document.body.appendChild(view.containerEl);
  await view.onOpen();
  return view;
}

function press(el, key, modifiers = {}) {
  const event = new window.KeyboardEvent("keydown", { key, bubbles: true, cancelable: true, ...modifiers });
  el.dispatchEvent(event);
  return event.defaultPrevented;
}
const active = (el) => el.ownerDocument.getElementById(el.getAttribute("aria-activedescendant"));

run("a11y-01b", async (t) => {
  await t("Trail: one tab stop, sorted by kind and name, with links read out", async () => {
    const { listEl: list, inspectorEl } = await trail();
    assert.strictEqual(list.tabIndex, 0);
    assert.strictEqual(list.getAttribute("role"), "listbox");
    assert.strictEqual(list.querySelectorAll("[tabindex]").length, 0);
    list.focus();
    assert.match(active(list).textContent, /^Task: alpha\. About: General/);
    assert.strictEqual(inspectorEl.querySelector("h4").textContent, "alpha");
    assert.strictEqual(list.querySelectorAll('[aria-selected="true"]').length, 1);
  });

  await t("Trail: arrows, Home and End stop at the ends and leave shortcuts alone", async () => {
    const view = await trail(), list = view.listEl;
    list.focus();
    assert.ok(press(list, "ArrowUp"));
    assert.strictEqual(view.selectedId, "task:alpha");
    assert.ok(press(list, "ArrowDown"));
    assert.strictEqual(view.selectedId, "task:bravo");
    for (const key of ["altKey", "ctrlKey", "metaKey", "shiftKey", "isComposing"]) {
      assert.ok(!press(list, "ArrowUp", { [key]: true }));
    }
    assert.ok(!press(list, "Tab"));
    assert.strictEqual(view.selectedId, "task:bravo");
    press(list, "End");
    press(list, "ArrowDown");
    assert.strictEqual(active(list), list.lastElementChild);
    press(list, "Home");
    assert.strictEqual(active(list), list.firstElementChild);
  });

  await t("Trail: filters and clearing cannot leave a hidden option active", async () => {
    const view = await trail(), list = view.listEl;
    list.focus();
    view.chips.Task.click();
    assert.ok(active(list)?.textContent.startsWith("Tag: "));
    view.chips.Category.click();
    assert.strictEqual(list.querySelectorAll('[role="option"]').length, 0);
    assert.ok(!list.hasAttribute("aria-activedescendant"));
    assert.ok(!press(list, "ArrowDown"));
    assert.strictEqual(view.selectedId, null);
    assert.strictEqual(view.inspectorEl.querySelector("h4").textContent, "Details");
    assert.strictEqual(document.activeElement, view.chips.Task);
    view.chips.Task.click();
    list.focus();
    assert.strictEqual(view.selectedId, "task:alpha");
  });

  await t("Trail: refresh keeps the node by id, never steals focus or shares ids", async () => {
    const a = await trail(), b = await trail();
    a.listEl.focus();
    press(a.listEl, "ArrowDown");
    a.plugin.state.events.unshift({ ...a.plugin.state.events[0], key: "aardvark", title: "aardvark" });
    a.refresh();
    assert.strictEqual(a.selectedId, "task:bravo");
    assert.ok(a.listEl.contains(active(a.listEl)));
    b.listEl.focus();
    a.refresh();
    assert.strictEqual(document.activeElement, b.listEl);
    assert.ok(b.listEl.contains(active(b.listEl)));
    assert.strictEqual(b.selectedId, "task:alpha");
  });

  await t("Trail: activating an option opens its existing details and actions", async () => {
    const view = await trail(), list = view.listEl;
    list.focus();
    list.children[1].click();
    assert.strictEqual(view.selectedId, "task:bravo");
    assert.strictEqual(active(list), list.children[1]);
    assert.match(view.inspectorEl.textContent, /Open note/);
    assert.ok(press(list, "Enter"));
    assert.strictEqual(document.activeElement, view.inspectorEl.querySelector("h4"));
    const link = view.inspectorEl.querySelector(".rp-links a");
    link.focus();
    link.click();
    assert.strictEqual(document.activeElement, view.inspectorEl.querySelector("h4"));
    assert.strictEqual(view.selectedId, "cat:General");
    assert.match(active(list).textContent, /^Tag: General/);
  });

  await t("Trail: moving to an offscreen point preserves zoom and pointer selection", async () => {
    const view = await trail();
    view.graph.nodes.forEach((node, i) => view.pos.set(node.id, { x: 50 + i * 60, y: 50, vx: 0, vy: 0 }));
    view.moved = true;
    view.view = { x: 5000, y: 5000, k: 2 };
    view.listEl.focus();
    assert.deepStrictEqual(view.onScreen(view.selectedId), { x: 320, y: 210 });
    assert.strictEqual(view.view.k, 2);
    const node = view.graph.nodes.find((n) => n.id === "task:bravo");
    const p = view.onScreen(node.id);
    view.canvas.dispatchEvent(new window.MouseEvent("pointerdown", { clientX: p.x, clientY: p.y }));
    assert.strictEqual(view.selectedId, node.id);
    assert.match(active(view.listEl).textContent, /^Task: bravo/);
  });

  await t("Trail: empty graph is skipped, first real node can be reached", async () => {
    const view = await trail([]), list = view.listEl;
    assert.strictEqual(list.tabIndex, -1);
    assert.match(list.textContent, /Nothing to show/);
    view.plugin.log("created", { key: "x", title: "x" }, null);
    view.refresh();
    assert.strictEqual(list.tabIndex, 0);
    list.focus();
    assert.strictEqual(view.selectedId, "task:x");
  });
});
