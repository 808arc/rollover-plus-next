// REL-01: tools/release-bump.mjs bumps the version in manifest.json, package.json and package-lock.json and turns
// `## Unreleased` in CHANGELOG.md into `## x.y.z`. Every test works on copies in a temp folder, never the real files.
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
// A temp copy of the four files. `changelog` replaces CHANGELOG.md; `version` sets every version field.
function fixture({ changelog, version = "5.6.0", lockVersion } = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "rel-01-"));
  temps.push(dir);
  for (const f of FILES) fs.copyFileSync(path.join(ROOT, f), path.join(dir, f));
  for (const f of ["manifest.json", "package.json"]) setJson(dir, f, (j) => { j.version = version; });
  setJson(dir, "package-lock.json", (j) => { j.version = lockVersion || version; j.packages[""].version = lockVersion || version; });
  if (changelog !== undefined) fs.writeFileSync(path.join(dir, "CHANGELOG.md"), changelog);
  return dir;
}
function setJson(dir, f, fn) {
  const j = JSON.parse(fs.readFileSync(path.join(dir, f), "utf8"));
  fn(j);
  fs.writeFileSync(path.join(dir, f), JSON.stringify(j, null, 2) + "\n");
}
const read = (dir, f) => fs.readFileSync(path.join(dir, f), "utf8");
const versions = (dir) => {
  const lock = JSON.parse(read(dir, "package-lock.json"));
  return [JSON.parse(read(dir, "manifest.json")).version, JSON.parse(read(dir, "package.json")).version, lock.version, lock.packages[""].version];
};
const snapshot = (dir) => FILES.map((f) => read(dir, f)).join("\n\u0000\n");
const run = (args, env = {}) => spawnSync(process.execPath, [SCRIPT, ...args], { encoding: "utf8", env: { PATH: process.env.PATH, ...env } });

const LOG = "# Changelog\n\n## Unreleased\n\n### Fixed\n\n- A fix.\n\n## 5.6.0\n\n- Old notes.\n";
const EMPTY = "# Changelog\n\n## Unreleased\n\n## 5.6.0\n\n- Old notes.\n";

(async () => {
  let mod = null;
  await t("tools/release-bump.mjs exists and exports release", async () => {
    assert.ok(fs.existsSync(SCRIPT), "tools/release-bump.mjs is missing");
    mod = await import(pathToFileURL(SCRIPT).href);
    assert.strictEqual(typeof mod.release, "function");
    assert.strictEqual(typeof mod.nextVersion, "function");
  });

  await t("nextVersion: patch, minor and major", () => {
    assert.strictEqual(mod.nextVersion("5.6.0", "patch"), "5.6.1");
    assert.strictEqual(mod.nextVersion("5.6.9", "patch"), "5.6.10");
    assert.strictEqual(mod.nextVersion("5.6.3", "minor"), "5.7.0");
    assert.strictEqual(mod.nextVersion("5.6.3", "major"), "6.0.0");
    assert.throws(() => mod.nextVersion("5.6", "patch"), /x\.y\.z/);
    assert.throws(() => mod.nextVersion("5.6.0", "huge"), /patch, minor or major/);
  });

  for (const [level, want] of [["patch", "5.6.1"], ["minor", "5.7.0"], ["major", "6.0.0"]]) {
    await t(`release ${level}: every version field becomes ${want}, Unreleased becomes ## ${want}`, () => {
      const dir = fixture({ changelog: LOG });
      const out = mod.release({ dir, level });
      assert.strictEqual(out.version, want);
      assert.deepStrictEqual(versions(dir), [want, want, want, want]);
      assert.strictEqual(read(dir, "CHANGELOG.md"), `# Changelog\n\n## Unreleased\n\n## ${want}\n\n### Fixed\n\n- A fix.\n\n## 5.6.0\n\n- Old notes.\n`);
      assert.strictEqual(out.notes, "### Fixed\n\n- A fix.");
    });
  }

  await t("release keeps the JSON layout: two spaces, key order, final newline", () => {
    const dir = fixture({ changelog: LOG });
    const before = read(dir, "package-lock.json");
    mod.release({ dir, level: "patch" });
    const after = read(dir, "package-lock.json");
    assert.strictEqual(after, JSON.stringify(JSON.parse(after), null, 2) + "\n");
    assert.strictEqual(after.split("\n").length, before.split("\n").length);
    assert.strictEqual(after.replace(/"5\.6\.1"/g, '"5.6.0"'), before);
  });

  await t("empty Unreleased: the PR title becomes the note", () => {
    const dir = fixture({ changelog: EMPTY });
    const out = mod.release({ dir, level: "patch", title: "UX-03: Inbox rows wrap long titles (#130)" });
    assert.strictEqual(read(dir, "CHANGELOG.md"), "# Changelog\n\n## Unreleased\n\n## 5.6.1\n\n- UX-03: Inbox rows wrap long titles (#130)\n\n## 5.6.0\n\n- Old notes.\n");
    assert.strictEqual(out.notes, "- UX-03: Inbox rows wrap long titles (#130)");
  });

  await t("empty Unreleased with several titles: one line each; no title: a plain note", () => {
    const dir = fixture({ changelog: EMPTY });
    mod.release({ dir, level: "patch", title: "A (#1)\n\nB (#2)\n" });
    assert.match(read(dir, "CHANGELOG.md"), /## 5\.6\.1\n\n- A \(#1\)\n- B \(#2\)\n\n## 5\.6\.0/);
    const bare = fixture({ changelog: EMPTY });
    mod.release({ dir: bare, level: "patch" });
    assert.match(read(bare, "CHANGELOG.md"), /## 5\.6\.1\n\n- Maintenance release\.\n\n## 5\.6\.0/);
  });

  await t("no Unreleased heading: the new section goes above the latest release", () => {
    const dir = fixture({ changelog: "# Changelog\n\n## 5.6.0\n\n- Old notes.\n" });
    mod.release({ dir, level: "patch", title: "Fix (#9)" });
    assert.strictEqual(read(dir, "CHANGELOG.md"), "# Changelog\n\n## Unreleased\n\n## 5.6.1\n\n- Fix (#9)\n\n## 5.6.0\n\n- Old notes.\n");
  });

  await t("the title is text, never Markdown structure or a command", () => {
    const dir = fixture({ changelog: EMPTY });
    mod.release({ dir, level: "patch", title: "## 9.9.9 $(touch pwned) `x`" });
    const log = read(dir, "CHANGELOG.md");
    assert.ok(!/^## 9\.9\.9/m.test(log), "a title made a heading");
    assert.match(log, /^- ## 9\.9\.9 \$\(touch pwned\) `x`$/m);
    assert.ok(!fs.existsSync(path.join(dir, "pwned")));
  });

  await t("idempotent: applying the same version twice changes nothing the second time", () => {
    const dir = fixture({ changelog: LOG });
    const first = mod.release({ dir, version: "5.6.1", title: "T (#1)" });
    const once = snapshot(dir);
    const second = mod.release({ dir, version: "5.6.1", title: "T (#1)" });
    assert.strictEqual(snapshot(dir), once);
    assert.strictEqual(first.changed, true);
    assert.strictEqual(second.changed, false);
    assert.strictEqual(second.notes, first.notes);
  });

  await t("a version that does not match across the files fails and writes nothing", () => {
    const dir = fixture({ changelog: LOG, lockVersion: "5.5.0" });
    const before = snapshot(dir);
    assert.throws(() => mod.release({ dir, level: "patch" }), /versions differ.*package-lock\.json.*5\.5\.0/s);
    assert.strictEqual(snapshot(dir), before);
    const half = fixture({ changelog: LOG });
    setJson(half, "package-lock.json", (j) => { j.packages[""].version = "5.6.1"; });
    assert.throws(() => mod.release({ dir: half, level: "patch" }), /versions differ/);
  });

  await t("explicit version must move forward", () => {
    const dir = fixture({ changelog: LOG });
    assert.throws(() => mod.release({ dir, version: "5.5.9" }), /not after 5\.6\.0/);
    assert.throws(() => mod.release({ dir, version: "v5.7.0" }), /x\.y\.z/);
  });

  await t("CLI: level argument, title from RELEASE_TITLE, prints the version", () => {
    const dir = fixture({ changelog: EMPTY });
    const r = run(["patch", dir], { RELEASE_TITLE: "REL-01: Every merge releases (#140)" });
    assert.strictEqual(r.status, 0, r.stderr);
    assert.strictEqual(r.stdout.trim(), "5.6.1");
    assert.match(read(dir, "CHANGELOG.md"), /## 5\.6\.1\n\n- REL-01: Every merge releases \(#140\)\n/);
    assert.deepStrictEqual(versions(dir), ["5.6.1", "5.6.1", "5.6.1", "5.6.1"]);
  });

  await t("CLI: a mismatch or a bad level exits 1 with a message", () => {
    const dir = fixture({ changelog: LOG, lockVersion: "5.5.0" });
    const r = run(["patch", dir]);
    assert.strictEqual(r.status, 1);
    assert.match(r.stderr, /versions differ/);
    const bad = run(["huge", fixture({ changelog: LOG })]);
    assert.strictEqual(bad.status, 1);
    assert.match(bad.stderr, /patch, minor or major/);
  });

  await t("the repository's own version fields agree (the first release would fail otherwise)", () => {
    const lock = JSON.parse(read(ROOT, "package-lock.json"));
    const all = [JSON.parse(read(ROOT, "manifest.json")).version, JSON.parse(read(ROOT, "package.json")).version, lock.version, lock.packages[""].version];
    assert.ok(all.every((v) => v === all[0]), "versions: " + all.join(", "));
  });


  await t("releaseOfSubject: only the exact `Release x.y.z` subject", () => {
    assert.strictEqual(mod.releaseOfSubject("Release 5.6.1"), "5.6.1");
    assert.strictEqual(mod.releaseOfSubject("Release 10.0.12"), "10.0.12");
    for (const s of ["Release notes for the Inbox (#140)", "Release 5.6.1 (#3)", "Release 5.6", "Release v5.6.1", "release 5.6.1",
      " Release 5.6.1", "Release 5.6.1 ", "Release  5.6.1", "REL-01: Release on merge (#152)", "Release 5.6.1\nmore", "", undefined]) {
      assert.strictEqual(mod.releaseOfSubject(s), null, JSON.stringify(s));
    }
  });

  await t("decide: create, publish, skip or fail from the tag and release state", () => {
    const H = "a".repeat(40), O = "b".repeat(40);
    const cases = [
      [{ bumped: true, headSha: H, tagSha: "", releaseExists: false }, "create"],   // normal merge
      [{ bumped: true, headSha: H, tagSha: "", releaseExists: true }, "fail"],      // a release without its tag
      [{ bumped: false, headSha: H, tagSha: H, releaseExists: false }, "publish"],  // pushed, Publish failed: re-run publishes
      [{ bumped: false, headSha: H, tagSha: H, releaseExists: true }, "skip"],      // a queued run after the release
      [{ bumped: true, headSha: H, tagSha: O, releaseExists: true }, "fail"],       // next version already tagged and released elsewhere: never a silent skip
      [{ bumped: false, headSha: H, tagSha: O, releaseExists: true }, "fail"],      // Release commit whose tag and release sit on another commit
      [{ bumped: true, headSha: H, tagSha: O, releaseExists: false }, "fail"],      // stray tag on another commit
      [{ bumped: false, headSha: H, tagSha: O, releaseExists: false }, "fail"],     // tag moved away from the Release commit
      [{ bumped: false, headSha: H, tagSha: "", releaseExists: false }, "fail"],    // Release commit without its tag
      [{ bumped: true, headSha: H, tagSha: H, releaseExists: false }, "fail"],      // a bumped commit is never already tagged
    ];
    for (const [input, want] of cases) assert.strictEqual(mod.decide(input), want, JSON.stringify(input));
  });

  await t("CLI: subject and decide read their input from env", () => {
    assert.strictEqual(run(["subject"], { SUBJECT: "Release 5.6.1" }).stdout, "5.6.1\n");
    const other = run(["subject"], { SUBJECT: "Release notes (#3)" });
    assert.strictEqual(other.status, 0);
    assert.strictEqual(other.stdout, "");
    const d = run(["decide"], { BUMPED: "false", HEAD_SHA: "abc", TAG_SHA: "abc", RELEASE_EXISTS: "false" });
    assert.strictEqual(d.stdout, "publish\n");
    const bad = run(["decide"], { BUMPED: "yes", RELEASE_EXISTS: "false" });
    assert.strictEqual(bad.status, 1);
    assert.match(bad.stderr, /BUMPED must be true or false/);
  });

  // The workflow, read as text (no YAML library), like test/sec-09.js.
  const wf = read(ROOT, ".github/workflows/release.yml");
  const stepsNamed = (re) => wf.split(/\n(?=      - )/).filter((s) => re.test(s));
  await t("workflow: runs on pushes to main and by hand, never on a tag", () => {
    assert.match(wf, /^on:\n  push:\n    branches: \[main\]\n  workflow_dispatch:/m);
    assert.ok(!/tags\s*:/.test(wf), "a tag trigger would release a version twice");
    assert.match(wf, /options: \[patch, minor, major\]/);
    assert.ok(!fs.existsSync(path.join(ROOT, ".github", "workflows", "release-on-merge.yml")), "one release workflow only");
  });
  await t("workflow: one run at a time, never cancelled; only the exact Release commit is recognised", () => {
    assert.match(wf, /^concurrency:\n  group: release\n  cancel-in-progress: false$/m);
    assert.ok(!/startsWith\([^)]*'Release '/.test(wf), "a prefix match on 'Release ' is too broad");
    assert.ok(!/\^Release '/.test(wf) && !/subject#Release/.test(wf), "a prefix match on 'Release ' is too broad");
    assert.match(wf, /SUBJECT="\$\(git log -1 --format=%s\)" node tools\/release-bump\.mjs subject/);
    assert.ok(wf.includes("grep -Ev '^Release [0-9]+\\.[0-9]+\\.[0-9]+$'"), "notes filter is not the exact Release subject");
    assert.match(wf, /node tools\/release-bump\.mjs decide/);
    assert.match(wf, /if: needs\.gate\.outputs\.action == 'create' \|\| needs\.gate\.outputs\.action == 'publish'/);
    assert.match(wf, /git commit -q -am "Release \$version"/);
    assert.match(wf, /git tag -a "v\$version"/);
  });
  await t("workflow: the gate runs first; the write job installs nothing", () => {
    for (const step of ["npm ci --ignore-scripts", "npm run build && git diff --exit-code -- main.js", "npm test", "npm run lint"]) assert.ok(wf.includes("run: " + step), "gate lacks " + step);
    const release = wf.slice(wf.indexOf("\n  release:"));
    assert.match(release, /needs: gate/);
    assert.ok(!/npm (ci|install|run|test)/.test(release), "the write job runs npm");
  });
  await t("workflow: the push credential is only in the push step, through env; the push is atomic", () => {
    const releaseJob = wf.slice(wf.indexOf("\n  release:"));
    const withToken = releaseJob.split(/\n(?=      - )/).filter((x) => /github\.token/.test(x));
    assert.deepStrictEqual(withToken.map((x) => /name: ([^\n]+)/.exec(x)[1]), ["Push release commit and tag", "Publish"]);
    const gateJob = wf.slice(wf.indexOf("\n  gate:"), wf.indexOf("\n  release:"));
    assert.ok(!/permissions:/.test(gateJob), "the gate job must keep the read-only top-level permissions");
    const pushes = stepsNamed(/git push/);
    assert.strictEqual(pushes.length, 1);
    assert.match(pushes[0], /run: git push --atomic "https:\/\/x-access-token:\$\{GH_TOKEN\}@github\.com\/\$\{GITHUB_REPOSITORY\}" HEAD:refs\/heads\/main "refs\/tags\/v\$\{VERSION\}"$/m);
    assert.ok(!/git push/.test(stepsNamed(/name: Publish/)[0]), "Publish pushes");
  });
  // Each run: value with its continuation lines (those indented deeper than the run: key).
  const runBlocks = (text) => {
    const lines = text.split("\n"), out = [];
    lines.forEach((l, i) => {
      const m = /^(\s*)(?:- )?run:/.exec(l);
      if (!m) return;
      const col = l.indexOf("run:");
      const block = [l];
      for (let j = i + 1; j < lines.length && (!lines[j].trim() || /^\s*/.exec(lines[j])[0].length > col); j++) block.push(lines[j]);
      out.push(block.join("\n"));
    });
    return out;
  };
  await t("workflow: no ${{ }} inside run:", () => {
    const runs = runBlocks(wf);
    assert.ok(runs.length >= 7, "found " + runs.length + " run: blocks");
    assert.deepStrictEqual(runs.filter((r) => r.includes("${{")), []);
    assert.strictEqual(runBlocks("      - run: |\n          echo ok\n          echo ${{ github.event.head_commit.message }}\n      - run: x").filter((r) => r.includes("${{")).length, 1, "checker misses a run block");
  });

  for (const d of temps) fs.rmSync(d, { recursive: true, force: true });
  console.log(`rel-01: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
