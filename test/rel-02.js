// REL-02: deterministic super-short per-release changelog summary in tools/release-bump.mjs and release.yml.
// Every test works on temp copies in os.tmpdir(), never the real repository files.
const assert = require("assert");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawnSync } = require("child_process");
const { pathToFileURL } = require("url");

const ROOT = path.join(__dirname, "..");
const SCRIPT = path.join(ROOT, "tools", "release-bump.mjs");
const FILES = ["manifest.json", "package.json", "package-lock.json", "CHANGELOG.md"];

let pass = 0, fail = 0;
async function t(name, fn) {
  try { await fn(); pass++; }
  catch (e) { fail++; console.log("FAIL", name, "\n  ", String(e?.stack).split("\n").slice(0, 6).join("\n   ")); }
}

const temps = [];
function fixture({ changelog, version = "5.6.21" } = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "rel-02-"));
  temps.push(dir);
  for (const f of FILES) fs.copyFileSync(path.join(ROOT, f), path.join(dir, f));
  for (const f of ["manifest.json", "package.json"]) setJson(dir, f, (j) => { j.version = version; });
  setJson(dir, "package-lock.json", (j) => { j.version = version; j.packages[""].version = version; });
  if (changelog !== undefined) fs.writeFileSync(path.join(dir, "CHANGELOG.md"), changelog);
  return dir;
}
function setJson(dir, f, fn) {
  const j = JSON.parse(fs.readFileSync(path.join(dir, f), "utf8"));
  fn(j);
  fs.writeFileSync(path.join(dir, f), JSON.stringify(j, null, 2) + "\n");
}
const read = (dir, f) => fs.readFileSync(path.join(dir, f), "utf8");
const run = (args, env = {}) => spawnSync(process.execPath, [SCRIPT, ...args], { encoding: "utf8", env: { PATH: process.env.PATH, ...env } });

const EMPTY = "# Changelog\n\n## Unreleased\n\n## 5.6.21\n\n- Old notes.\n";
const MULTI_BULLET = [
  "# Changelog",
  "",
  "## Unreleased",
  "",
  "### Changed",
  "",
  "- Hovering over a task's **Later** button now shows **Put off until tomorrow**. Existing aria labels stay the same.",
  "- Both `rollover-plus` and `rollover-plus-next` code blocks now render the Inbox.",
  "- Entering an existing open task title with subtasks now appends them to the matching parent.",
  "",
  "## 5.6.21",
  "",
  "- Old notes.",
  "",
].join("\n");

(async () => {
  let mod = null;
  await t("1. tools/release-bump.mjs exports shortSummary and cleanSubject", async () => {
    mod = await import(pathToFileURL(SCRIPT).href);
    assert.strictEqual(typeof mod.shortSummary, "function");
    assert.strictEqual(typeof mod.cleanSubject, "function");
  });

  await t("2. cleanSubject strips prefixes/PR refs and filters release & merge boilerplate", () => {
    assert.strictEqual(mod.cleanSubject("feat(queue): add Put off until tomorrow tooltip"), "add Put off until tomorrow tooltip");
    assert.strictEqual(mod.cleanSubject("fix!: drop legacy bridge (#42)"), "drop legacy bridge");
    assert.strictEqual(mod.cleanSubject("refactor(diff): pilot strict TypeScript on diff and takeBack helper"), "pilot strict TypeScript on diff and takeBack helper");
    assert.strictEqual(mod.cleanSubject("MOB-02: Show the Trail icon (#214)"), "Show the Trail icon");
    assert.strictEqual(mod.cleanSubject("ARC-09: Pilot strict TS"), "Pilot strict TS");
    for (const skip of [
      "Release 5.6.21",
      "Merge pull request #220 from 808arc/opt/ARC-09-ts-diff-pilot",
      "Merge branch 'main' into feature",
      "",
      "   ",
    ]) assert.strictEqual(mod.cleanSubject(skip), null, JSON.stringify(skip));
  });

  await t("3. shortSummary condenses a single long multi-sentence Unreleased bullet", () => {
    const body = "### Changed\n\n- Hovering over a task's **Later** button now shows **Put off until tomorrow**. Existing aria labels stay unchanged and `test/test.js` keeps passing without edits.";
    const s = mod.shortSummary({ body });
    assert.ok(!s.includes("\n"), "single line");
    assert.ok(!s.includes("**") && !s.includes("`"), "strips inline markdown");
    assert.ok(s.length <= 140, `too long (${s.length}): ${s}`);
    assert.strictEqual(s, "Hovering over a task's Later button now shows Put off until tomorrow.");
  });

  await t("4. shortSummary joins first 2 of 3+ Unreleased bullets and adds (+N more)", () => {
    const body = MULTI_BULLET.slice(MULTI_BULLET.indexOf("### Changed"), MULTI_BULLET.indexOf("## 5.6.21")).trim();
    const s = mod.shortSummary({ body });
    assert.ok(!s.includes("\n"), "single line");
    assert.ok(s.length <= 160, `too long (${s.length}): ${s}`);
    assert.ok(s.includes("; "), `expected '; ' in ${s}`);
    assert.ok(s.endsWith("(+1 more)"), `expected '(+1 more)' in ${s}`);
  });

  await t("5. shortSummary handles empty Unreleased from cleaned commit titles and falls back cleanly", () => {
    const s = mod.shortSummary({
      body: "",
      titles: [
        "Release 5.6.20",
        "Merge pull request #220 from 808arc/opt/ARC-09-ts-diff-pilot",
        "refactor(diff): pilot strict TypeScript on diff and takeBack helper",
        "fix(queue): keep scroll position (#123)",
      ].join("\n"),
    });
    assert.strictEqual(s, "Pilot strict TypeScript on diff and takeBack helper; Keep scroll position.");
    assert.strictEqual(mod.shortSummary({ body: "", titles: "Merge pull request #1 from a/b\nRelease 5.6.20\n" }), "Maintenance release.");
    assert.strictEqual(mod.shortSummary({}), "Maintenance release.");
  });

  await t("6. shortSummary includes uncovered PR commit in multi-PR release without duplicating covered PR", () => {
    const s = mod.shortSummary({
      body: "### Changed\n\n- Hovering over a task's **Later** button now shows **Put off until tomorrow**.",
      titles: [
        "Merge pull request #220 from 808arc/opt/ARC-09-ts-diff-pilot",
        "Merge pull request #219 from 808arc/opt/UX-21b-later-tooltip",
        "refactor(diff): pilot strict TypeScript on diff and takeBack helper",
        "feat(queue): add Put off until tomorrow tooltip to row Later button",
      ].join("\n"),
    });
    assert.strictEqual(
      s,
      "Hovering over a task's Later button now shows Put off until tomorrow; Pilot strict TypeScript on diff and takeBack helper."
    );
  });

  await t("7. Safety: headings, quotes, newlines, and shell syntax never break structure or execute", () => {
    const dir = fixture({ changelog: EMPTY });
    const out = mod.release({ dir, level: "patch", title: "## 9.9.9 $(touch pwned) `x`\n> quoted\n- dashed", summary: true });
    const log = read(dir, "CHANGELOG.md");
    assert.ok(!/^## 9\.9\.9/m.test(log), "title created a heading");
    const summaryLine = out.notes.split("\n")[0];
    assert.ok(summaryLine.startsWith("> **Summary:** "), summaryLine);
    assert.ok(!summaryLine.includes("\n"), "single line");
    assert.ok(!summaryLine.includes("`"), "backticks stripped from summary");
    assert.ok(!fs.existsSync(path.join(dir, "pwned")), "shell syntax never executed");
  });

  await t("8. release(summary: true) and CLI RELEASE_SUMMARY=true prepend > **Summary:** idempotently", () => {
    const dir = fixture({ changelog: MULTI_BULLET });
    const out = mod.release({ dir, version: "5.6.22", title: "chore(ci): extra check", summary: true });
    assert.ok(out.notes.startsWith("> **Summary:** "), out.notes);
    assert.ok(read(dir, "CHANGELOG.md").includes("## 5.6.22\n\n> **Summary:** "), read(dir, "CHANGELOG.md"));
    const once = read(dir, "CHANGELOG.md");
    const again = mod.release({ dir, version: "5.6.22", title: "chore(ci): extra check", summary: true });
    assert.strictEqual(again.changed, false);
    assert.strictEqual(read(dir, "CHANGELOG.md"), once);

    const cliDir = fixture({ changelog: EMPTY });
    const r = run(["patch", cliDir], {
      RELEASE_TITLE: "Merge pull request #214 from a/b\nMOB-02: Show Trail icon (#214)",
      RELEASE_SUMMARY: "true",
    });
    assert.strictEqual(r.status, 0, r.stderr);
    assert.strictEqual(r.stdout.trim(), "5.6.22");
    assert.match(read(cliDir, "CHANGELOG.md"), /## 5\.6\.22\n\n> \*\*Summary:\*\* Show Trail icon\.\n\n- Show Trail icon\n/);
  });

  await t("9. Backwards-compatible: default summary=false leaves release output unchanged", () => {
    const dir = fixture({ changelog: "# Changelog\n\n## Unreleased\n\n### Fixed\n\n- A fix.\n\n## 5.6.21\n\n- Old.\n" });
    const out = mod.release({ dir, level: "patch" });
    assert.strictEqual(out.notes, "### Fixed\n\n- A fix.");
    assert.ok(!read(dir, "CHANGELOG.md").includes("> **Summary:**"));
  });

  await t("10. workflow: release.yml enables RELEASE_SUMMARY=true, collects --no-merges titles, writes GITHUB_STEP_SUMMARY", () => {
    const wf = read(ROOT, ".github/workflows/release.yml");
    assert.ok(wf.includes("RELEASE_SUMMARY=true"), "missing RELEASE_SUMMARY=true");
    assert.ok(wf.includes("git log --no-merges --format=%s"), "missing --no-merges commit collection");
    assert.ok(wf.includes("grep -Ev '^Release [0-9]+\\.[0-9]+\\.[0-9]+$'"), "keeps exact Release subject filter");
    assert.ok(wf.includes("GITHUB_STEP_SUMMARY"), "missing GITHUB_STEP_SUMMARY output");
  });

  for (const d of temps) fs.rmSync(d, { recursive: true, force: true });
  console.log(`rel-02: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
