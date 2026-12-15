// Runs every test file, one after another, each in its own node process:
// test/test.js first, then every other test/*.js, then every test/features/*.js.
// A .js file in those two folders is a suite unless it is listed in HELPERS below: add a new helper module there.
// Exits 1 if any file fails. `node test/run.js sync rollover` runs only files whose path contains one of the words,
// and exits 1 if none does.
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

let pass = 0, fail = 0;
const failed = [];
for (const file of chosen) {
  const name = path.relative(path.join(here, ".."), file);
  const r = spawnSync(process.execPath, [file], { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
  process.stdout.write(r.stdout);
  process.stderr.write(r.stderr);
  const counts = [...r.stdout.matchAll(/(\d+) passed, (\d+) failed/g)].at(-1);
  if (counts) { pass += +counts[1]; fail += +counts[2]; }
  if (r.status !== 0) failed.push(`${name} (exit ${r.status ?? r.signal})`);
}

console.log(`\nall: ${chosen.length} files, ${pass} passed, ${fail} failed`);
if (failed.length) console.log("failed files:\n  " + failed.join("\n  "));
process.exit(failed.length ? 1 : 0);
