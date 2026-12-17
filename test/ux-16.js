// UX-16: Later for all shown (the Inbox head) stands in the same column as each task's Later button.
// Both are right-aligned rows of equal-width icon buttons, so they line up when as many buttons stand right of each.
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
  catch (e) { fail++; console.log("FAIL", name, "\n  ", String(e?.stack).split("\n").slice(0, 9).join("\n   ")); }
}

const TASKS = "## Tasks\n- [ ] a\n    - [ ] a1\n- [ ] b\n- [ ] c\n- [ ] d\n- [ ] e\n- [ ] f\n";
async function setup(data = {}) {
  const app = makeApp("Journal");
  await app.vault.createFolder("Journal");
  await app.vault.createFolder("RolloverPlus");
  await app.vault.create("RolloverPlus/Tasks.md", TASKS);
  await app.vault.create(`Journal/${TODAY}.md`, "");
  const plugin = new Plugin(app, { id: "rollover-plus-next" });
  plugin._data = { queueLimit: 4, ...data };
  await plugin.onload();
  const el = document.body.createDiv();
  await plugin.processors["rollover-plus"]("", el, {});
  return { plugin, el };
}
// The elements right of `el` in its line, up to the end of the head or the row.
const rightOf = (el, line) => {
  const all = [...line.querySelectorAll("*")].filter((x) => x.parentElement === line || x.parentElement.matches(".rp-actions"));
  const flat = all.filter((x) => !x.matches(".rp-actions"));
  return flat.slice(flat.indexOf(el) + 1);
};

(async () => {
  for (const dropTasks of [true, false]) {
    await t(`UX-16: Later for all stands over each row's Later (Drop ${dropTasks ? "on" : "off"})`, async () => {
      const { el } = await setup({ dropTasks });
      const head = el.querySelector(".rp-panel .rp-head");
      const all = head.querySelector(".rp-reroll");
      assert.ok(all, "Later for all is shown");
      const headRight = rightOf(all, head);
      const rows = [...el.querySelectorAll(".rp-panel")[0].querySelectorAll(".rp-row")];
      assert.ok(rows.length >= 4);
      for (const row of rows) {
        const later = row.querySelector(".clickable-icon[aria-label='Later']");
        const rowRight = rightOf(later, row);
        assert.strictEqual(headRight.length, rowRight.length,
          `right of Later for all: ${headRight.map((x) => x.className)}; right of Later: ${rowRight.map((x) => x.className)}`);
        for (const x of [...headRight, ...rowRight]) assert.ok(x.matches("button.clickable-icon"), `${x.className} has the one icon width`);
      }
      assert.ok(head.querySelector(".rp-more"), "+N is still in the head");
    });
  }

  await t("UX-16: the head and the rows end at the same right edge (scrollbar gutter included)", () => {
    const css = fs.readFileSync(path.join(__dirname, "..", "styles.css"), "utf8");
    const list = css.match(/\.rp-block \.rp-list \{[^}]*max-height[^}]*\}/)[0];
    const px = (prop) => Number((list.match(new RegExp(`${prop}:\\s*(-?\\d+)px`)) || [])[1] || 0);
    const bar = Number(css.match(/\.rp-block \.rp-list::-webkit-scrollbar \{ width: (\d+)px/)[1]);
    assert.strictEqual(px("margin-right") + px("padding-right") + bar, 0, "the list's right edge is the head's");
    assert.match(css, /\.rp-dash \.clickable-icon \{[^}]*width: 28px/, "one width for every icon button");
    assert.match(css, /@media \(hover: none\) \{ \.rp-dash \.clickable-icon \{ width: 36px/, "one width on a phone too");
  });

  console.log(`ux-16: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
