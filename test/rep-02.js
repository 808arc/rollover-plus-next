// REP-02: the agent guide in reference/AGENTS.md must not go stale. Every src/*.js file is in its module table
// (and nothing that no longer exists), the gate command matches package.json, and the test files it names exist.
const assert = require("assert");
const fs = require("fs");
const path = require("path");

const root = path.join(__dirname, "..");
const read = (rel) => fs.readFileSync(path.join(root, rel), "utf8");

let pass = 0, fail = 0;
function t(name, fn) {
  try { fn(); pass++; }
  catch (e) { fail++; console.log("FAIL", name, "\n  ", String(e?.stack).split("\n").slice(0, 6).join("\n   ")); }
}

const guidePath = path.join(root, "reference", "AGENTS.md");
const guide = fs.existsSync(guidePath) ? fs.readFileSync(guidePath, "utf8") : "";
const listed = [...guide.matchAll(/^\| `src\/([\w.-]+\.(?:js|ts))` \|/gm)].map((m) => m[1]);

t("reference/AGENTS.md exists", () => assert.ok(guide.length > 0, "reference/AGENTS.md is missing or empty"));

t("every src source file has a row in the module table", () => {
  const files = fs.readdirSync(path.join(root, "src")).filter((f) => /\.(?:js|ts)$/.test(f) && !f.endsWith(".d.ts"));
  const missing = files.filter((f) => !listed.includes(f));
  assert.deepStrictEqual(missing, [], `add a row to the module table in reference/AGENTS.md for: ${missing.join(", ")}`);
});

t("the module table names no file that is gone, and none twice", () => {
  const gone = listed.filter((f) => !fs.existsSync(path.join(root, "src", f)));
  assert.deepStrictEqual(gone, [], `remove from reference/AGENTS.md: ${gone.join(", ")}`);
  assert.strictEqual(new Set(listed).size, listed.length, "a file is listed twice");
});

t("the gate command matches package.json scripts", () => {
  const { scripts } = JSON.parse(read("package.json"));
  const gate = "npm ci --ignore-scripts && npm run build && git diff --exit-code -- main.js && npm test && npm run lint";
  assert.ok(guide.includes(gate), "reference/AGENTS.md lost the gate command");
  assert.strictEqual(`npm ci --ignore-scripts && ${scripts.check} && npm run lint`, gate, "package.json `check` changed: update the gate in reference/AGENTS.md");
  assert.strictEqual(scripts.test, "node test/run.js", "package.json `test` changed: update the Tests section");
  assert.ok(scripts.build && scripts.lint, "build and lint scripts exist");
});

t("the test files the guide names exist", () => {
  for (const rel of ["test/test.js", "test/run.js", "test/mock-obsidian.js", "test/features/_helpers.js"]) {
    assert.ok(guide.includes("`" + rel + "`"), `${rel} not described`);
    assert.ok(fs.existsSync(path.join(root, rel)), `${rel} named in the guide but missing`);
  }
});

t("root AGENT.md points to the guide", () => assert.ok(read("AGENT.md").includes("reference/AGENTS.md")));

console.log(`rep-02: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
