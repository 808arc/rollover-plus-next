// BUG-96 (#96): test/run.js must not count a suite as passed unless it ran tests and said so.
// Each case copies test/run.js into a fresh temp folder with small fixture suites (test.js plus one more file)
// and runs that copy, so the real suite is never run from here. No Obsidian, no vault.
const assert = require("assert");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawnSync } = require("child_process");

const RUNNER = path.join(__dirname, "run.js");
const OK = `console.log("ok-suite: 3 passed, 0 failed"); process.exit(0);`;

// Runs the runner over { "test.js": src, "name.js": src, ... }. A runner that never stops is killed after 30 s.
function runWith(files, env = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "bug-96-"));
  try {
    fs.copyFileSync(RUNNER, path.join(dir, "run.js"));
    for (const [rel, src] of Object.entries({ "test.js": OK, ...files })) {
      fs.mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true });
      fs.writeFileSync(path.join(dir, rel), src);
    }
    const started = Date.now();
    const r = spawnSync(process.execPath, [path.join(dir, "run.js")], {
      encoding: "utf8", timeout: 30000, killSignal: "SIGKILL",
      env: { ...process.env, TEST_FILE_TIMEOUT: "2", ...env },
    });
    return { status: r.status, signal: r.signal, out: (r.stdout || "") + (r.stderr || ""), ms: Date.now() - started };
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

// The runner failed, and its summary names the file and why.
function failsNaming(r, file, why) {
  assert.ok(r.signal === null, `the runner itself did not stop (killed by ${r.signal})\n${r.out}`);
  assert.strictEqual(r.status, 1, `runner exit ${r.status}, want 1\n${r.out}`);
  const summary = r.out.slice(r.out.lastIndexOf("\nall:"));
  assert.ok(summary.includes(file), `summary does not name ${file}:\n${summary}`);
  assert.ok(why.test(summary), `summary does not say ${why}:\n${summary}`);
}

let pass = 0, fail = 0;
function t(name, fn) {
  try { fn(); pass++; console.log("  ok   ", name); }
  catch (e) { fail++; console.log("FAIL", name, "\n  ", String(e?.stack || e).split("\n").slice(0, 8).join("\n   ")); }
}

t("a normal suite passes and its counts are added up", () => {
  const r = runWith({ "a.js": `console.log("a: 2 passed, 0 failed");` });
  assert.strictEqual(r.status, 0, r.out);
  assert.match(r.out, /all: 2 files, 5 passed, 0 failed/);
});

t("a features/ suite and a dat-01 style line with pending tests pass", () => {
  const r = runWith({
    "features/b.js": `console.log("features/b: 1 passed, 0 failed");`,
    "c.js": `console.log("PENDING (DAT-01 design) x -- y"); console.log("c: 4 passed, 0 failed, 2 pending (DAT-01 design)");`,
    "d.js": `console.log("\\n6 passed, 0 failed, 1 skipped");`,
  });
  assert.strictEqual(r.status, 0, r.out);
  assert.match(r.out, /all: 4 files, 14 passed, 0 failed/);
});

t("a suite that exits 0 without a count line fails the run", () => {
  // As a suite that awaits a modal nobody answers: the event loop empties and node exits 0, silently.
  failsNaming(runWith({ "silent.js": `new Promise(() => {}).then(() => console.log("silent: 1 passed, 0 failed"));` }),
    "silent.js", /no count line/);
});

t("a suite that reports 0 tests fails the run", () => {
  failsNaming(runWith({ "empty.js": `console.log("empty: 0 passed, 0 failed");` }), "empty.js", /0 tests/);
});

t("a suite that exits non-zero fails the run, even with a clean count line", () => {
  failsNaming(runWith({ "crash.js": `console.log("crash: 1 passed, 0 failed"); process.exit(3);` }), "crash.js", /exit 3/);
});

t("a suite that reports failures fails the run, even when it exits 0", () => {
  failsNaming(runWith({ "liar.js": `console.log("liar: 1 passed, 2 failed");` }), "liar.js", /2 failed/);
});

t("a suite that hangs is killed after TEST_FILE_TIMEOUT and fails the run", () => {
  const r = runWith({ "hang.js": `setInterval(() => {}, 1000);` });
  failsNaming(r, "hang.js", /timed out after 2 s/);
  assert.ok(r.ms < 20000, `took ${r.ms} ms`);
});

t("every failing file is named, and the rest still run", () => {
  const r = runWith({
    "a.js": `console.log("a: 1 passed, 0 failed");`,
    "b.js": `process.exit(0);`,
    "c.js": `console.log("c: 0 passed, 0 failed");`,
  });
  failsNaming(r, "b.js", /no count line/);
  failsNaming(r, "c.js", /0 tests/);
  assert.match(r.out, /all: 4 files, 4 passed, 0 failed/);
});

t("a suite that prints a sub-count line and then stops silently with exit 0 fails the run", () => {
  // As DAT-03 would if it printed a count line per time zone and then hung on the next zone: the last count line
  // in the output is clean, but the suite never reached its own count line.
  const sub = `console.log("tz A: 2 passed, 0 failed"); console.log("tz B: checking"); new Promise(() => {});`;
  failsNaming(runWith({ "sub.js": sub }), "sub.js", /count line is not last/);
});

t("a suite with only pending tests passes, and the pending ones count as tests", () => {
  const r = runWith({ "p.js": `console.log("p: 0 passed, 0 failed, 5 pending (DAT-01 design)");` });
  assert.strictEqual(r.status, 0, r.out);
  assert.match(r.out, /all: 2 files, 3 passed, 0 failed/);
});

t("blank lines and stderr after the count line do not count", () => {
  const r = runWith({ "w.js": `console.log("w: 1 passed, 0 failed\\n\\n"); console.error("a warning on stderr");` });
  assert.strictEqual(r.status, 0, r.out);
  assert.match(r.out, /all: 2 files, 4 passed, 0 failed/);
});

console.log(`bug-96: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
