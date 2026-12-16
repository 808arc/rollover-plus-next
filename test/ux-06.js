// UX-06: on a touch screen every control of the Inbox and Wins blocks has a hit area of at least 44×44 px.
// jsdom does no layout, so this reads the rules of styles.css that match each rendered control.
const assert = require("assert");
const fs = require("fs");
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

const MIN = 44;
const TOUCH = /\(hover: none\) and \(pointer: coarse\)/;
// Every rule of styles.css, with the media query it is in ("" outside any).
const sheet = () => {
  const style = document.createElement("style");
  style.textContent = fs.readFileSync(path.join(__dirname, "..", "styles.css"), "utf8");
  document.head.append(style);
  const out = [];
  const walk = (rules, media) => {
    for (const r of rules) {
      if (r.media) walk(r.cssRules, r.media.mediaText);
      else if (r.selectorText) out.push({ media, selectors: r.selectorText.split(",").map((x) => x.trim()), style: r.style, text: r.cssText });
    }
  };
  walk(style.sheet.cssRules, "");
  style.remove();
  return out;
};
const px = (v) => (/^\d+(\.\d+)?px$/.test(v) ? parseFloat(v) : 0);
// The size a finger can hit under the touch query: the box itself or a positioned ::before/::after on it.
// A control shown as a block (a win row) fills the width of its list.
const ROW = /^(block|flex|grid)$/;
function hitArea(el, rules, all = []) {
  let w = all.some((r) => r.selectors.some((s) => !/::/.test(s) && el.matches(s)) && ROW.test(r.style.getPropertyValue("display"))) ? Infinity : 0, h = 0;
  for (const r of rules) {
    for (const sel of r.selectors) {
      const pseudo = /::?(before|after)$/.test(sel);
      const base = sel.replace(/::?(before|after)$/, "");
      if (!el.matches(base)) continue;
      if (pseudo && r.style.getPropertyValue("position") !== "absolute") continue;
      w = Math.max(w, px(r.style.getPropertyValue("width")), px(r.style.getPropertyValue("min-width")));
      h = Math.max(h, px(r.style.getPropertyValue("height")), px(r.style.getPropertyValue("min-height")));
    }
  }
  return { w, h };
}

const TASKS = "## Tasks\n- [ ] alpha\n  - [x] alpha one\n  - [ ] alpha two\n- [ ] beta\n- [ ] gamma\n- [ ] delta\n- [ ] epsilon\n";
const wins = (n) => Array.from({ length: n }, (_, i) => ({ id: `w${i}`, day: TODAY, key: `k${i}`, title: `k${i}`, outcome: `k${i}`, path: TF, ts: Date.now() - i * 1000 }));
const stepped = { id: "ws", day: TODAY, key: "ks", title: "with steps", outcome: "with steps", path: TF, ts: Date.now() + 5, steps: [{ title: "one", depth: 0 }] };
async function setup() {
  const app = makeApp("Journal");
  await app.vault.createFolder("Journal");
  await app.vault.createFolder("RolloverPlus");
  await app.vault.create(TF, TASKS);
  await app.vault.create(`Journal/${TODAY}.md`, "");
  const plugin = new Plugin(app, { id: "rollover-plus-next" });
  plugin._data = { queueLimit: 3, _state: { wins: [stepped, ...wins(7)] } };
  await plugin.onload();
  const el = document.body.createDiv();
  plugin.renderers.add({ el, fn: () => plugin.renderQueue(el, plugin.settings.queueLimit) });
  await plugin.processors["rollover-plus"]("", el, {});
  return { plugin, el };
}
// Everything a finger can press in the block.
const CONTROLS = "button, input, [role='button'], [tabindex='0']";
const name = (c) => `${c.tagName.toLowerCase()}.${[...c.classList].join(".")} "${c.getAttribute("aria-label") || c.textContent}"`;

// The rules for the controls outside the touch query, as on main before UX-06 (desktop and the older hover: none
// rules). A change here is a change to the desktop rows and needs its own item.
const DESKTOP = [
    ".rp-head {display: flex; justify-content: space-between; align-items: center; min-height: 24px; padding-bottom: var(--size-4-1); margin-bottom: var(--size-4-2); border-bottom: 1px solid var(--background-modifier-border); font-size: var(--font-ui-smaller); color: var(--text-faint); text-transform: uppercase; letter-spacing: .05em;}",
    ".rp-row, .rp-win, .rp-sub {display: flex; align-items: center; gap: var(--size-4-2);}",
    ".rp-win .rp-text, .rp-sub {color: var(--text-muted);}",
    ".rp-win {cursor: pointer;}",
    ".rp-win .rp-text {overflow: hidden; text-overflow: ellipsis; white-space: nowrap;}",
    ".rp-block .rp-what {overflow: hidden; text-overflow: ellipsis; white-space: nowrap;}",
    ".rp-sub {padding-left: calc(var(--size-4-6) * (1 + var(--rp-depth, 0)));}",
    ".rp-dash .rp-fold {flex: none; height: 20px; padding: 0 var(--size-4-2); border-radius: 10px; background: var(--background-modifier-border); box-shadow: none; color: var(--text-muted); font-size: var(--font-ui-smaller); font-variant-numeric: tabular-nums;}",
    ".rp-dash .rp-fold:hover, .rp-dash .rp-fold.is-open {color: var(--interactive-accent);}",
    "@media (hover: none) .rp-dash .rp-fold {height: 28px; border-radius: 14px;}",
    ".rp-item.is-folded .rp-sub {display: none;}",
    ".rp-sub.is-done span {text-decoration: line-through;}",
    ".rp-actions {display: flex;}",
    ".rp-dash .clickable-icon {box-sizing: border-box; flex: none; width: 28px; height: 24px; padding: 0; justify-content: center; color: var(--text-muted); opacity: .7; transition: opacity .12s, color .12s; --icon-size: 16px;}",
    ".rp-dash .rp-more, .rp-row:hover .clickable-icon, .rp-row:focus-within .clickable-icon {opacity: 1;}",
    ".rp-dash .clickable-icon:hover, .rp-dash .clickable-icon:focus-visible {opacity: 1; color: var(--interactive-accent); background: var(--background-modifier-hover);}",
    "@media (hover: none) .rp-dash .clickable-icon {width: 36px; height: 32px; opacity: 1; --icon-size: 18px;}",
    ".rp-head button:first-of-type {margin-left: auto;}",
    ".rp-dash .rp-win:focus-visible, .rp-dash .rp-fold:focus-visible, .rp-dash input:focus-visible {outline: 2px solid var(--background-modifier-border-focus); outline-offset: -2px; border-radius: var(--radius-s);}",
    ".rp-win {overflow: hidden;}",
    ".rp-block {--rp-line: 24px;}",
    "@media (hover: none) .rp-block {--rp-line: 32px;}",
    "@media (min-width: 601px) .rp-block .rp-list {max-height: calc(var(--rp-rows) * (var(--rp-line) + var(--size-4-1)) - var(--size-4-1)); overflow-y: auto; margin-right: -8px; padding-right: 4px; scrollbar-gutter: stable; scrollbar-color: auto;}",
    "@media (min-width: 601px) .rp-block .rp-list.is-focus {height: calc(var(--rp-rows) * (var(--rp-line) + var(--size-4-1)) - var(--size-4-1));}",
    "@media (min-width: 601px) .rp-block .rp-item {flex: none; scroll-snap-align: start;}",
    "@media (min-width: 601px) .rp-block .rp-list {scroll-snap-type: y proximity;}",
    "@media (min-width: 601px) .rp-block .rp-list:has(.is-dragging), .rp-block .rp-list.is-turning {scroll-snap-type: none; overflow-anchor: none;}",
    "@media (min-width: 601px) .rp-block .rp-row, .rp-block .rp-win {min-height: var(--rp-line);}",
    "@media (min-width: 601px) .rp-block .rp-row .rp-text:not([contenteditable]) {overflow: hidden; text-overflow: ellipsis; white-space: nowrap;}",
    "@media (min-width: 601px) .rp-list.is-focus .rp-row, .rp-list.is-focus .rp-win {position: sticky; top: 0; z-index: 1; background: var(--background-primary);}",
    "@media (min-width: 601px) .rp-list.is-focus .rp-sub, .rp-list.is-focus .rp-details > div {min-height: var(--rp-line); margin-top: var(--size-4-1); scroll-snap-align: end;}",
    "@media (max-width: 600px) .rp-block .rp-item.is-more {display: none;}",
    ".rp-block .rp-list::-webkit-scrollbar {width: 4px; background: none;}",
    ".rp-block .rp-list::-webkit-scrollbar-track {background: none;}",
    ".rp-block .rp-list::-webkit-scrollbar-thumb {border: 0; border-radius: 2px; background: var(--background-modifier-border-hover);}",
    ".rp-block .rp-list::-webkit-scrollbar-thumb:hover {background: var(--interactive-accent);}",
    "@media (hover: none) .rp-row .rp-text:not([contenteditable]) {user-select: none; -webkit-user-select: none; -webkit-touch-callout: none;}",
    ".rp-more {font-size: var(--font-ui-smaller); font-variant-numeric: tabular-nums; letter-spacing: 0; white-space: nowrap;}",
    ".rp-graph .rp-page-actions button:not(.clickable-icon) {white-space: normal; height: auto; background: var(--background-modifier-border);}",
    ".cm-embed-block.cm-lang-rollover-plus .edit-block-button {display: none;}"
  ];

(async () => {
  const rules = sheet();
  const touch = rules.filter((r) => TOUCH.test(r.media));

  await t("UX-06: styles.css has a (hover: none) and (pointer: coarse) block", () => {
    assert.ok(touch.length, "no rule inside @media (hover: none) and (pointer: coarse)");
  });

  await t("UX-06: every control of the Inbox and Wins blocks is at least 44×44 px on a touch screen", async () => {
    const { el } = await setup();
    const controls = [...el.querySelectorAll(CONTROLS)];
    // The controls the issue names, so a change in the markup cannot make this pass by having none.
    for (const want of [".rp-row input[type=checkbox]", ".rp-sub input[type=checkbox]", ".rp-edit", ".rp-drop", "button[aria-label='Later']",
      ".rp-reroll", ".rp-more", ".rp-sort", ".rp-timer", ".rp-fold", ".rp-win"]) {
      assert.ok(controls.some((c) => c.matches(want)), `rendered block has no ${want}`);
    }
    const small = controls.map((c) => ({ c, ...hitArea(c, touch, rules) })).filter(({ w, h }) => w < MIN || h < MIN);
    assert.deepStrictEqual(small.map(({ c, w, h }) => `${name(c)}: ${w}×${h}`), []);
  });

  await t("UX-06: the full-list window's controls are at least 44×44 px on a touch screen", async () => {
    const { plugin } = await setup();
    const box = document.body.createDiv();
    await plugin.renderFullList(box, "Queue", { sorts: { ...plugin.settings }, sortedAt: {} });
    await plugin.renderFullList(box.createDiv(), "Wins", { sorts: { ...plugin.settings }, sortedAt: {} });
    const controls = [...box.querySelectorAll(CONTROLS)];
    assert.ok(controls.length > 3);
    const small = controls.map((c) => ({ c, ...hitArea(c, touch, rules) })).filter(({ w, h }) => w < MIN || h < MIN);
    assert.deepStrictEqual(small.map(({ c, w, h }) => `${name(c)}: ${w}×${h}`), []);
  });

  await t("UX-06: rows are at least 44 px high on a touch screen, so hit areas of rows one under the other do not overlap", () => {
    for (const row of [".rp-dash .rp-row", ".rp-dash .rp-win", ".rp-dash .rp-sub", ".rp-dash .rp-head"]) {
      const div = document.createElement("div");
      div.className = "rp-dash rp-block";
      const r = div.appendChild(document.createElement("div"));
      r.className = row.split(" ")[1].slice(1);
      document.body.append(div);
      assert.ok(hitArea(r, touch).h >= MIN, `${row} has no min-height of ${MIN}px`);
      div.remove();
    }
  });

  await t("UX-06: a hit area wider than its box keeps clear of its neighbours with margin", () => {
    // The checkbox stays small to look like Obsidian's; its ::before is 44 px wide, so the box gets side margins.
    const box = touch.find((r) => r.selectors.some((s) => /checkbox/.test(s) && !/::/.test(s)));
    assert.ok(box, "no rule for the checkbox box");
    assert.ok(box.style.getPropertyValue("margin-inline") || (box.style.getPropertyValue("margin-left") && box.style.getPropertyValue("margin-right")), box.text);
    assert.strictEqual(box.style.getPropertyValue("flex"), "none", "the checkbox must not shrink under its hit area");
  });

  await t("UX-06: the desktop rules of the controls are unchanged", () => {
    const CONTROL = /clickable-icon|rp-fold|rp-win|rp-row|rp-sub|rp-more|rp-head|rp-actions|rp-block|checkbox|input|button/;
    const now = rules.filter((r) => !TOUCH.test(r.media) && CONTROL.test(r.selectors.join(",")))
      .map((r) => (r.media ? `@media ${r.media} ` : "") + r.text);
    assert.deepStrictEqual(now, DESKTOP);
  });

  console.log(`ux-06: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
