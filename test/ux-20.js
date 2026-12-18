// UX-20 (#173): on a phone the Inbox and Wins lists of a block keep the desktop's height (--rp-rows) and scroll inside
// the block, as on a desktop. Before, styles.css gave the block its fixed height only from 601px up, and on a phone the
// lists grew to their full length with what did not fit hidden. The full-list window stays as it was.
const assert = require("assert");
const fs = require("fs");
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
  catch (e) { fail++; console.log("FAIL", name, "\n  ", String(e?.stack).split("\n").slice(0, 8).join("\n   ")); }
}

const raw = fs.readFileSync(path.join(__dirname, "..", "styles.css"), "utf8");
const css = raw.replace(/\/\*[\s\S]*?\*\//g, "");
// Each rule with the @media conditions it stands in ("" = every width).
const rules = (() => {
  const out = [], stack = [];
  let sel = "", i = 0;
  for (; i < css.length; i++) {
    const c = css[i];
    if (c === "{") {
      const s = sel.trim();
      sel = "";
      if (s.startsWith("@")) { stack.push(s); continue; }
      const end = css.indexOf("}", i);
      const body = css.slice(i + 1, end);
      out.push({
        media: stack.filter((m) => m.startsWith("@media")).join(" "),
        sels: s.split(",").map((x) => x.trim()),
        decls: Object.fromEntries(body.split(";").map((d) => { const k = d.indexOf(":"); return [d.slice(0, k).trim(), d.slice(k + 1).trim()]; }).filter(([k, v]) => k && v)),
      });
      i = end;
    } else if (c === "}") { stack.pop(); sel = ""; }
    else sel += c;
  }
  return out;
})();
const widthMedia = (m) => /(min|max)-width/.test(m);
// What `selector` gets at every width (rules under a width query left out), later rules winning.
const always = (selector) => Object.assign({}, ...rules.filter((r) => !widthMedia(r.media) && r.sels.includes(selector)).map((r) => r.decls));

const TASKS = "## Tasks\n" + Array.from({ length: 12 }, (_, i) => `- [ ] task ${i + 1}`).join("\n") + "\n";
async function setup(data = {}, { tasks = TASKS, winCount = 9 } = {}) {
  const app = makeApp("Journal");
  await app.vault.createFolder("Journal");
  await app.vault.createFolder("RolloverPlus");
  await app.vault.create("RolloverPlus/Tasks.md", tasks);
  await app.vault.create(`Journal/${TODAY}.md`, "");
  const plugin = new Plugin(app, { id: "rollover-plus-next" });
  const wins = Array.from({ length: winCount }, (_, i) => ({ id: `w${i}`, day: TODAY, key: `win ${i}`, title: `Win ${i}`, outcome: `Win ${i}`, path: "RolloverPlus/Tasks.md", ts: Date.now() - i * 60000 }));
  plugin._data = { queueLimit: 4, winSeconds: 0, ...data, _state: { wins } };
  await plugin.onload();
  const el = document.body.createDiv();
  await plugin.processors["rollover-plus"]("", el, {});
  return { plugin, el };
}
const pointer = (target, type, x, y, pointerType = "touch") => {
  const e = Object.assign(new window.Event(type, { bubbles: true, cancelable: true }), { clientX: x, clientY: y, button: 0, pointerId: 1, pointerType });
  target.dispatchEvent(e);
  return e;
};
const rect = (top, height) => ({ top, bottom: top + height, height, left: 0, right: 300, width: 300, x: 0, y: top });

(async () => {
  await t("UX-20: a block's lists are --rp-rows high and scroll inside at every width, a phone's too", () => {
    const list = always(".rp-block .rp-list");
    assert.match(list["max-height"] || "", /var\(--rp-rows\)/, "fixed height from --rp-rows outside any width query");
    assert.strictEqual(list["overflow-y"], "auto", "scrolls inside the block");
    assert.match(always(".rp-block .rp-list.is-focus").height || "", /var\(--rp-rows\)/, "an open task keeps the height too");
  });

  await t("UX-20: overscroll-behavior: contain only on a list that overflows, so a short list lets the page scroll", () => {
    assert.strictEqual(always(".rp-block .rp-list")["overscroll-behavior"], undefined, "not on every list");
    assert.strictEqual(always(".rp-block .rp-list.is-overflowing")["overscroll-behavior"], "contain");
  });

  // jsdom lays nothing out: here a row is 36px, and a list shows --rp-rows of them.
  const layout = () => {
    const P = window.HTMLElement.prototype, saved = ["scrollHeight", "clientHeight"].map((k) => [k, Object.getOwnPropertyDescriptor(P, k) || Object.getOwnPropertyDescriptor(window.Element.prototype, k)]);
    Object.defineProperty(P, "scrollHeight", { configurable: true, get() { return this.children.length * 36; } });
    Object.defineProperty(P, "clientHeight", { configurable: true, get() { return Math.min(this.children.length, Number(this.style.getPropertyValue("--rp-rows")) || Infinity) * 36; } });
    return () => { for (const [k] of saved) delete P[k]; };
  };
  const frames = () => new Promise((r) => setTimeout(r, 40));

  await t("UX-20: a list with more rows than fit is marked as overflowing", async () => {
    const undo = layout();
    try {
      const { el } = await setup();
      await frames();
      const [inbox, wins] = el.querySelectorAll(".rp-block .rp-list");
      assert.ok(inbox.matches(".is-overflowing"), "12 tasks in 4 rows");
      assert.ok(wins.matches(".is-overflowing"), "9 wins in 4 rows");
    } finally { undo(); }
  });

  await t("UX-20: a short or empty list is not marked, so the page scrolls over it", async () => {
    const undo = layout();
    try {
      const { el } = await setup({}, { tasks: "## Tasks\n- [ ] one\n- [ ] two\n", winCount: 0 });
      await frames();
      const [inbox, wins] = el.querySelectorAll(".rp-block .rp-list");
      assert.strictEqual(inbox.querySelectorAll(".rp-item").length, 2);
      assert.ok(!inbox.matches(".is-overflowing"), "2 tasks fit");
      assert.ok(!wins.matches(".is-overflowing"), "no wins");
    } finally { undo(); }
  });

  await t("UX-20: rows past --rp-rows can be scrolled to on a phone: no width hides them", () => {
    const hides = rules.filter((r) => r.sels.some((s) => /\.is-more\b/.test(s)) && /none/.test(r.decls.display || ""));
    assert.deepStrictEqual(hides.map((r) => `${r.media} ${r.sels.join(", ")}`), []);
  });

  await t("UX-20 / UX-16b: the head keeps the list's right edge at every width, so its buttons stay over the rows' on a phone", () => {
    const list = always(".rp-block .rp-list"), head = always(".rp-block .rp-head");
    for (const prop of ["margin-right", "padding-right", "scrollbar-gutter", "scrollbar-color", "scrollbar-width"]) {
      assert.strictEqual(head[prop], list[prop], `${prop}: head ${head[prop]} vs list ${list[prop]}`);
    }
    assert.strictEqual(list["scrollbar-gutter"], "stable");
    assert.strictEqual(always(".rp-block .rp-head::after").right, head["padding-right"], "the head's line stops at its buttons");
  });

  await t("UX-20: one line per row and snapping on a phone as on a desktop", () => {
    assert.strictEqual(always(".rp-block .rp-row .rp-text:not(.is-editing)")["white-space"], "nowrap");
    assert.strictEqual(always(".rp-block .rp-list")["scroll-snap-type"], "y proximity");
    assert.strictEqual(always(".rp-block .rp-list:has(.is-dragging)")["scroll-snap-type"], "none", "no snapping while a row is dragged");
  });

  await t("UX-20: the full-list window is left as it was: only a block's lists get a height and a scroll", () => {
    const scrolled = rules.filter((r) => r.sels.some((s) => /\.rp-list\b/.test(s)) && (r.decls["max-height"] || r.decls["overflow-y"] || r.decls.height));
    for (const r of scrolled) for (const s of r.sels) assert.match(s, /\.rp-block\b/, `${s} reaches the window`);
  });

  await t("UX-20: the window has no .rp-block, the block has", async () => {
    const { plugin, el } = await setup();
    assert.ok(el.querySelector(".rp-dash.rp-block"));
    const host = document.body.createDiv();
    await plugin.renderFullList(host, "Queue", { sorts: plugin.settings, sortedAt: {} });
    assert.ok(host.querySelector(".rp-dash"), "the window draws its list");
    assert.strictEqual(host.querySelector(".rp-block"), null);
  });

  await t("UX-20: the block holds every row it can scroll to, with --rp-rows on each list", async () => {
    const { el } = await setup();
    const [inbox, wins] = el.querySelectorAll(".rp-block .rp-list");
    assert.strictEqual(inbox.style.getPropertyValue("--rp-rows"), "4");
    assert.strictEqual(inbox.querySelectorAll(".rp-item").length, 12, "all tasks are in the list, past 4 by scrolling");
    assert.strictEqual(inbox.querySelectorAll(".rp-item.is-more").length, 8);
    assert.strictEqual(wins.style.getPropertyValue("--rp-rows"), "4");
    assert.strictEqual(wins.querySelectorAll(".rp-item").length, 9);
  });

  // jsdom applies the plugin's stylesheet, but no width query: what it computes is what holds at every width.
  await t("UX-20: a touch drag held near the bottom of a phone's list scrolls that list, not the note", async () => {
    const style = document.head.appendChild(document.createElement("style"));
    style.textContent = raw;
    const realSet = global.setInterval, realClear = global.clearInterval, realTimeout = global.setTimeout;
    const ticks = [];
    global.setInterval = (fn) => { ticks.push(fn); return ticks.length; };
    global.clearInterval = () => {};
    try {
      const { el } = await setup();
      const list = el.querySelector(".rp-block .rp-list");
      assert.strictEqual(getComputedStyle(list).overflowY, "auto", "the list scrolls on a phone");
      Object.defineProperty(list, "scrollHeight", { value: 12 * 36 });
      Object.defineProperty(list, "clientHeight", { value: 4 * 36 });
      list.getBoundingClientRect = () => rect(0, 4 * 36);
      const items = [...list.querySelectorAll(".rp-item")];
      items.forEach((it, i) => { it.getBoundingClientRect = () => rect(i * 36 - list.scrollTop, 32); });
      const text = items[0].querySelector(".rp-text");
      // Hold (src/drag.js HOLD = 400 ms), then move to the bottom edge.
      let hold;
      global.setTimeout = (fn, ms) => (ms === 400 ? (hold = fn, 0) : realTimeout(fn, ms));
      pointer(text, "pointerdown", 100, 14);
      global.setTimeout = realTimeout;
      assert.ok(hold, "a touch waits for the hold");
      hold();
      assert.ok(items[0].matches(".is-dragging"), "the row is lifted");
      pointer(items[0], "pointermove", 100, 4 * 36 - 4);
      assert.ok(ticks.length, "auto-scroll runs");
      for (let i = 0; i < 10; i++) ticks.at(-1)();
      assert.ok(list.scrollTop > 0, "the list itself scrolled");
      pointer(items[0], "pointerup", 100, 4 * 36 - 4);
    } finally {
      global.setInterval = realSet; global.clearInterval = realClear; global.setTimeout = realTimeout;
      style.remove();
    }
  });

  console.log(`ux-20: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
