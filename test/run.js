// Runs every test file, one after another, each in its own node process:
// test/test.js first, then every other test/*.js and every test/features/*.js.
// Files whose name starts with "_" are shared helpers, not suites.
// Exits 1 if any file fails. `node test/run.js sync rollover` runs only files whose path contains one of the words.
const { spawnSync } = require("child_process");
const fs = require("fs");
const path = require("path");

const here = __dirname;
const NOT_SUITES = new Set(["test.js", "mock-obsidian.js", "run.js"]);
const js = (dir) => fs.readdirSync(dir).filter((f) => f.endsWith(".js") && !f.startsWith("_")).sort();

const files = [
  path.join(here, "test.js"),
  ...js(here).filter((f) => !NOT_SUITES.has(f)).map((f) => path.join(here, f)),
  ...(fs.existsSync(path.join(here, "features")) ? js(path.join(here, "features")).map((f) => path.join(here, "features", f)) : []),
];
const only = process.argv.slice(2);
const chosen = only.length ? files.filter((f) => only.some((w) => path.relative(here, f).includes(w))) : files;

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
