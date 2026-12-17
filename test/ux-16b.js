// UX-16b: on a desktop-wide block the Inbox head's buttons stand exactly above the rows' buttons, whatever the
// scrollbar: the head reserves the same scrollbar gutter as the row list beside it, so both end at the same x.
// Before, the list alone had the gutter (4px from ::-webkit-scrollbar), and the head assumed 4px: with overlay
// scrollbars (0px) or another scrollbar width the rows' buttons moved away from the head's.
const assert = require("assert");
const fs = require("fs");
const path = require("path");

let pass = 0, fail = 0;
function t(name, fn) {
  try { fn(); pass++; }
  catch (e) { fail++; console.log("FAIL", name, "\n  ", String(e?.stack).split("\n").slice(0, 6).join("\n   ")); }
}

const css = fs.readFileSync(path.join(__dirname, "..", "styles.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
// The rules inside `@media (min-width: 601px) { … }`, the desktop layout of a block.
const desktop = (() => {
  const at = css.indexOf("@media (min-width: 601px)");
  let depth = 0, i = css.indexOf("{", at);
  const start = i + 1;
  for (; i < css.length; i++) {
    if (css[i] === "{") depth++;
    else if (css[i] === "}" && --depth === 0) break;
  }
  return css.slice(start, i);
})();
const rules = (text) => [...text.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(([, sel, body]) => ({
  sels: sel.split(",").map((s) => s.trim()),
  decls: Object.fromEntries(body.split(";").map((d) => d.split(":").map((x) => x.trim())).filter(([k, v]) => k && v)),
}));
// What `selector` gets from these rules, later rules winning.
const styleOf = (text, selector) => Object.assign({}, ...rules(text).filter((r) => r.sels.includes(selector)).map((r) => r.decls));
const EDGE = ["margin-right", "padding-right", "scrollbar-gutter", "scrollbar-color", "scrollbar-width"];

t("UX-16b: the head has the same right edge as the row list on desktop: margin, padding and scrollbar gutter", () => {
  const list = styleOf(desktop, ".rp-block .rp-list"), head = styleOf(desktop, ".rp-block .rp-head");
  assert.strictEqual(list["scrollbar-gutter"], "stable", "the list keeps a gutter for its bar");
  for (const prop of EDGE) assert.strictEqual(head[prop], list[prop], `${prop}: head ${head[prop]} vs list ${list[prop]}`);
  assert.ok(/hidden|auto|scroll/.test(head.overflow || head["overflow-y"] || ""), "a gutter needs an overflow other than visible");
});

t("UX-16b: the head's gutter is as wide as the list's (one ::-webkit-scrollbar rule for both)", () => {
  const bar = rules(css).filter((r) => r.sels.some((s) => s.endsWith("::-webkit-scrollbar")));
  const width = (sel) => Object.assign({}, ...bar.filter((r) => r.sels.includes(sel)).map((r) => r.decls)).width;
  assert.ok(width(".rp-block .rp-list::-webkit-scrollbar"), "the list's bar has a width");
  assert.strictEqual(width(".rp-block .rp-head::-webkit-scrollbar"), width(".rp-block .rp-list::-webkit-scrollbar"));
});

t("UX-16b: the head's line ends where its buttons end, not under the gutter", () => {
  const head = styleOf(desktop, ".rp-block .rp-head"), line = styleOf(desktop, ".rp-block .rp-head::after");
  assert.ok(!head["border-bottom"] || /^(0|none)/.test(head["border-bottom"]), "no border across the gutter");
  assert.ok(line["border-bottom"], "a line under the head");
  assert.strictEqual(line.right, head["padding-right"], "it stops at the content edge");
  assert.strictEqual(head.position, "relative");
});

t("UX-16b: head and row icon buttons share one width, on desktop and on touch", () => {
  assert.match(css, /\.rp-dash \.clickable-icon \{[^}]*width: 28px/);
  assert.match(css, /@media \(hover: none\) \{ \.rp-dash \.clickable-icon \{ width: 36px/);
  assert.ok(!/\.rp-head[^{]*\.clickable-icon[^{]*\{[^}]*(width|padding|margin)/.test(css), "no head-only size for its buttons");
});

console.log(`ux-16b: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
