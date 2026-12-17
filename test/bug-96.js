// BUG-96 (#96): test/run.js must not count a suite as passed unless it ran tests and said so.
// Each case copies test/run.js into a fresh temp folder with small fixture suites (test.js plus one more file)
// and runs that copy, so the real suite is never run from here. No Obsidian, no vault.
const assert = require("assert");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawn, spawnSync } = require("child_process");

const RUNNER = path.join(__dirname, "run.js");
const OK = `console.log("ok-suite: 3 passed, 0 failed"); process.exit(0);`;

// Runs the runner over { "test.js": src, "name.js": src, ... }. A runner that never stops is killed after 30 s.
function writeRunner(files) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "bug-96-"));
  fs.copyFileSync(RUNNER, path.join(dir, "run.js"));
  for (const [rel, src] of Object.entries({ "test.js": OK, ...files })) {
    fs.mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true });
    fs.writeFileSync(path.join(dir, rel), src);
  }
  return dir;
}

function runWith(files, env = {}) {
  const dir = writeRunner(files);
  try {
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

// A suite that starts a grandchild (a plain node child in the suite's own process group, as `npm run` or a test
// server would be), waits until the grandchild has written its pid to PIDFILE, then hangs.
// The grandchild ends on its own after 60 s at the latest, so a failing case leaks nothing for long.
const grandchildSuite = (pidFile) => `
  const { spawn } = require("child_process");
  const fs = require("fs");
  const pidFile = ${JSON.stringify(pidFile)};
  fs.writeFileSync(pidFile + ".suite", String(process.pid));
  spawn(process.execPath, ["-e", "require('fs').writeFileSync(" + JSON.stringify(pidFile) + ", String(process.pid)); setTimeout(() => {}, 60000);"],
    { stdio: "ignore" });
  const wait = setInterval(() => { if (fs.existsSync(pidFile) && fs.readFileSync(pidFile, "utf8")) { clearInterval(wait); console.log("started"); } }, 20);
  setInterval(() => {}, 1000);
`;

const alive = (pid) => { try { process.kill(pid, 0); return true; } catch { return false; } };
const readPid = (file) => (fs.existsSync(file) ? Number(fs.readFileSync(file, "utf8")) || 0 : 0);
// A killed process can take a moment to be reaped; give it up to 2 s.
async function gone(pid) {
  for (let i = 0; i < 40 && alive(pid); i++) await new Promise((r) => setTimeout(r, 50));
  return !alive(pid);
}
const stop = (pid) => { if (pid && alive(pid)) try { process.kill(pid, "SIGKILL"); } catch { /* already gone */ } };

let pass = 0, fail = 0;
const cases = [];
function t(name, fn) { cases.push([name, fn]); }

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
  const r = runWith({ "hang.js": `setInterval(() => {}, 1000);` }, { TEST_FILE_TIMEOUT: "1" });
  failsNaming(r, "hang.js", /timed out after 1 s/);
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

t("a suite printing CRLF line endings passes, and its counts are added up", () => {
  const r = runWith({ "crlf.js": `process.stdout.write("  ok    one\\r\\ncrlf: 2 passed, 0 failed, 1 pending\\r\\n\\r\\n");` });
  assert.strictEqual(r.status, 0, r.out);
  assert.match(r.out, /all: 2 files, 5 passed, 0 failed/);
});

t("a suite with CRLF output whose count line is not last fails the run", () => {
  failsNaming(runWith({ "crlf2.js": `process.stdout.write("crlf2: 1 passed, 0 failed\\r\\nstill going\\r\\n");` }),
    "crlf2.js", /count line is not last/);
});

t("on timeout the whole process tree of the suite is stopped, grandchildren included", async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "bug-96-pid-"));
  const pidFile = path.join(tmp, "grandchild.pid");
  let pid = 0;
  try {
    // 1 s: enough for the suite and its grandchild to start (two node startups), short enough to keep the file quick.
    const r = runWith({ "tree.js": grandchildSuite(pidFile) }, { TEST_FILE_TIMEOUT: "1" });
    pid = readPid(pidFile);
    assert.ok(pid > 0, `the fixture never started its grandchild\n${r.out}`);
    failsNaming(r, "tree.js", /timed out after 1 s/);
    assert.ok(await gone(pid), `grandchild ${pid} outlived the timed-out suite`);
  } finally {
    stop(pid);
    stop(readPid(pidFile + ".suite"));
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

t("Ctrl-C (SIGINT) and SIGTERM to the runner stop the suite and its grandchildren, and the runner exits non-zero", async () => {
  if (process.platform === "win32") return; // POSIX signals; Windows uses taskkill /T (see test/run.js)
  for (const sig of ["SIGINT", "SIGTERM"]) {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "bug-96-pid-"));
    const pidFile = path.join(tmp, "grandchild.pid");
    const dir = writeRunner({ "tree.js": grandchildSuite(pidFile) });
    let pid = 0, runner;
    try {
      runner = spawn(process.execPath, [path.join(dir, "run.js")], {
        stdio: ["ignore", "pipe", "pipe"], env: { ...process.env, TEST_FILE_TIMEOUT: "60" },
      });
      let out = "";
      runner.stdout.on("data", (d) => { out += d; });
      runner.stderr.on("data", (d) => { out += d; });
      const exited = new Promise((res) => runner.on("exit", (code, signal) => res({ code, signal })));
      for (let i = 0; i < 200 && !(pid = readPid(pidFile)); i++) await new Promise((r) => setTimeout(r, 50));
      assert.ok(pid > 0, `${sig}: the fixture never started its grandchild\n${out}`);
      const started = Date.now();
      runner.kill(sig);
      const timer = setTimeout(() => runner.kill("SIGKILL"), 10000);
      const { code, signal } = await exited;
      clearTimeout(timer);
      assert.ok(Date.now() - started < 9000, `${sig}: the runner did not stop (${Date.now() - started} ms)\n${out}`);
      assert.ok(code !== 0 || signal, `${sig}: runner exit ${code}, want non-zero\n${out}`);
      assert.ok(await gone(pid), `${sig}: grandchild ${pid} outlived the runner`);
    } finally {
      if (runner && runner.exitCode === null && runner.signalCode === null) runner.kill("SIGKILL");
      stop(pid);
      stop(readPid(pidFile + ".suite"));
      fs.rmSync(dir, { recursive: true, force: true });
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  }
});

(async () => {
  for (const [name, fn] of cases) {
    try { await fn(); pass++; console.log("  ok   ", name); }
    catch (e) { fail++; console.log("FAIL", name, "\n  ", String(e?.stack || e).split("\n").slice(0, 8).join("\n   ")); }
  }
  console.log(`bug-96: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
