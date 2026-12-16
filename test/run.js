// Runs every test file, one after another, each in its own node process:
// test/test.js first, then every other test/*.js, then every test/features/*.js.
// A .js file in those two folders is a suite unless it is listed in HELPERS below: add a new helper module there.
// Exits 1 if any file fails (the rule is above the loop below), naming each failed file and why.
// `node test/run.js sync rollover` runs only files whose path contains one of the words, and exits 1 if none does.
const { spawnSync } = require("child_process");
const fs = require("fs");
const path = require("path");

const here = __dirname;
// Modules that are required by suites (or run them) and are not suites themselves.
const HELPERS = new Set(["mock-obsidian.js", "run.js", "features/_helpers.js"]);
const suites = (dir) => (fs.existsSync(path.join(here, dir)) ? fs.readdirSync(path.join(here, dir)) : [])
  .filter((f) => f.endsWith(".js"))
  .map((f) => path.posix.join(dir, f).replace(/^\.\//, ""))
  .filter((rel) => rel !== "test.js" && !HELPERS.has(rel))
  .sort();

const files = ["test.js", ...suites("."), ...suites("features")].map((rel) => path.join(here, rel));
const only = process.argv.slice(2);
const chosen = only.length ? files.filter((f) => only.some((w) => path.relative(here, f).includes(w))) : files;

if (!chosen.length) {
  console.log(`no test file matches: ${only.join(" ")}`);
  process.exit(1);
}

// A file passes only if it exits 0 within the time limit, its last non-empty line of stdout is a count line
// "N passed, M failed" (", K pending …" or ", K skipped" may follow), it reports at least one test, and 0 failed.
// A count line earlier in the output (a sub-count) is not enough: the suite may have stopped after it.
// Only stdout is read: stderr is a separate stream, so its order against stdout is lost, and warnings land there.
// TEST_FILE_TIMEOUT (seconds, default 120) is the limit per file; a file that runs past it is killed.
const COUNT = /(\d+) passed, (\d+) failed(?:, (\d+) pending)?/;
const limit = Number(process.env.TEST_FILE_TIMEOUT) > 0 ? Number(process.env.TEST_FILE_TIMEOUT) : 120;

let pass = 0, fail = 0;
const failed = [];
for (const file of chosen) {
  const name = path.relative(path.join(here, ".."), file);
  const r = spawnSync(process.execPath, [file], {
    encoding: "utf8", maxBuffer: 64 * 1024 * 1024, timeout: limit * 1000, killSignal: "SIGKILL",
  });
  process.stdout.write(r.stdout || "");
  process.stderr.write(r.stderr || "");
  const lines = (r.stdout || "").split(/\r?\n/).filter((l) => l.trim());
  const counts = lines.length ? COUNT.exec(lines[lines.length - 1]) : null;
  if (counts) { pass += +counts[1]; fail += +counts[2]; }
  const why = [];
  if (r.error?.code === "ETIMEDOUT") why.push(`timed out after ${limit} s (TEST_FILE_TIMEOUT)`);
  else if (r.error) why.push(`stopped: ${r.error.message}`);
  else if (r.status !== 0) why.push(`exit ${r.status ?? r.signal}`);
  if (!counts) why.push(lines.some((l) => COUNT.test(l)) ? "count line is not last" : "printed no count line (\"N passed, M failed\")");
  else if (+counts[2] > 0) why.push(`${counts[2]} failed`);
  else if (+counts[1] + +(counts[3] || 0) === 0) why.push("ran 0 tests");
  if (why.length) failed.push(`${name}: ${why.join("; ")}`);
}

console.log(`\nall: ${chosen.length} files, ${pass} passed, ${fail} failed`);
if (failed.length) console.log(`FAILED: ${failed.length} of ${chosen.length} files\n  ` + failed.join("\n  "));
process.exit(failed.length ? 1 : 0);
