// SEC-06: the real data.json (settings incl. API keys) must never be committed.
const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");

const root = path.join(__dirname, "..");
let passed = 0, failed = 0, skipped = 0;
function t(name, fn) {
  try {
    const r = fn();
    if (r === "skip") { skipped++; console.log("  skip  " + name); return; }
    passed++; console.log("  ok    " + name);
  } catch (e) { failed++; console.log("  FAIL  " + name + "\n        " + e.message); }
}
function assert(cond, msg) { if (!cond) throw new Error(msg); }

function git(args) {
  return execFileSync("git", args, { cwd: root, stdio: ["ignore", "pipe", "pipe"] }).toString();
}
let haveGit = true;
try { git(["rev-parse", "--is-inside-work-tree"]); } catch { haveGit = false; }

t("sec-06: data.json is ignored by git", () => {
  if (!haveGit) return "skip";
  try { git(["check-ignore", "-q", "data.json"]); }
  catch { throw new Error("git check-ignore data.json failed: data.json is not ignored"); }
});

t("sec-06: data.json is not tracked", () => {
  if (!haveGit) return "skip";
  assert(git(["ls-files", "--", "data.json"]).trim() === "", "data.json is tracked");
});

t("sec-06: a nested data.json is ignored", () => {
  if (!haveGit) return "skip";
  try { git(["check-ignore", "-q", "--no-index", ".obsidian/plugins/x/data.json"]); }
  catch { throw new Error("git check-ignore .obsidian/plugins/x/data.json failed: nested data.json is not ignored"); }
});

t("sec-06: no data.json is tracked anywhere", () => {
  if (!haveGit) return "skip";
  const hits = git(["ls-files", "--", "*data.json"]).trim();
  assert(hits === "", "tracked: " + hits.split("\n").join(", "));
});

t("sec-06: data.example.json exists and holds no key values", () => {
  const file = path.join(root, "data.example.json");
  assert(fs.existsSync(file), "data.example.json is missing");
  const data = JSON.parse(fs.readFileSync(file, "utf8"));
  const bad = [];
  (function walk(obj, at) {
    for (const [k, v] of Object.entries(obj || {})) {
      if (v && typeof v === "object") walk(v, at + k + ".");
      else if (/key|token|secret|password/i.test(k) && v !== "" && v != null) bad.push(at + k);
    }
  })(data, "");
  assert(bad.length === 0, "key fields with values: " + bad.join(", "));
});

console.log(`\n${passed} passed, ${failed} failed` + (skipped ? `, ${skipped} skipped` : ""));
if (failed) process.exit(1);
