#!/usr/bin/env node
// Step gate: `node tools/gate.js <step>` passes only when every test owned by steps 1..<step> passes.
// Steps and their tests are fixed here; docs/ROADMAP.md describes the same steps.
const { execFileSync } = require("child_process");
const fs = require("fs");
const os = require("os");
const path = require("path");

const STEPS = {
  1: [],                                   // harness only (baseline is recorded, not required)
  2: [],                                   // legacy removal: no new behaviour, no regressions
  3: ["parseTasks: blocks, children, fences, frontmatter"],
  4: [
    "rollover to today: previous note only, priority first, children, hold, empty removed",
    "past week picks up older note",
    "rollover to tomorrow creates note, strips 'tomorrow', holds later",
    "send selection to tomorrow",
    "source changed meanwhile → kept, no loss",
    "auto rollover once per day",
    "export log + saved data shape",
  ],
  5: [/^parse: /, "nextOccurrence"],
  6: [
    "queue block: priority first, subtask row, wins empty",
    "later rotates, file untouched",
    "complete → [x] + completion, win, undo removes both",
    "drop → [-] + cancelled",
    "repeat from queue: next occurrence once, held",
  ],
  7: [
    "typing: @date + ! parsed in place under Tasks",
    "typing in today's text → moved under Tasks",
    "typing: indented subtask stays",
    "typing in another journal note → today's note, undo restores",
    "capture scope: outside ignored, inside after setting",
    "moveToQueue off keeps the checkbox",
  ],
  8: ["ticking in editor: stamp + repeat once, same-day repeat counted again"],
  9: [/^task file/],
  10: ["splitSubtasks", /^subtasks: /],
  11: ["settings tab renders", /.*/],      // release: everything, and main.js identical to reference
};

const step = Number(process.argv[2]);
if (!STEPS[step]) { console.error(`usage: node tools/gate.js <1..${Object.keys(STEPS).length}>`); process.exit(2); }

const root = path.join(__dirname, "..");
execFileSync(process.execPath, ["--check", path.join(root, "main.js")], { stdio: "inherit" });

const out = path.join(os.tmpdir(), `rp-results-${process.pid}.json`);
try { execFileSync(process.execPath, [path.join(root, "test/test.js")], { env: { ...process.env, RP_RESULTS: out }, stdio: "inherit" }); }
catch { /* failures are judged below */ }
const results = fs.existsSync(out) ? JSON.parse(fs.readFileSync(out, "utf8")) : {};

const matchers = Object.entries(STEPS).filter(([n]) => Number(n) <= step).flatMap(([, m]) => m);
const owned = (name) => matchers.some((m) => (m instanceof RegExp ? m.test(name) : m === name));
const required = Object.keys(results).filter(owned);
const missing = matchers.filter((m) => typeof m === "string" && !(m in results));
const failed = required.filter((n) => !results[n]);

if (step === 11) {
  const same = fs.readFileSync(path.join(root, "main.js"), "utf8") === fs.readFileSync(path.join(root, "reference/main.js"), "utf8");
  if (!same) failed.push("main.js is not identical to reference/main.js");
}
console.log(`\nGATE step ${step}: ${required.length - failed.length + (step === 11 ? 1 : 0)} ok, ${failed.length + missing.length} blocking`);
for (const n of [...failed, ...missing.map((m) => `${m} (did not run)`)]) console.log(`  ✗ ${n}`);
process.exit(failed.length || missing.length ? 1 : 0);
