// ARC-09: Pilot strict TypeScript on the pure diff and Undo helper.
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const os = require("os");
const { execFileSync } = require("child_process");
const Module = require("module");
const { obsidian } = require("./mock-obsidian");
const load = Module._load;
Module._load = function (req, ...rest) { return req === "obsidian" ? obsidian : load.call(this, req, ...rest); };

const root = path.join(__dirname, "..");
let pass = 0, fail = 0;
function t(name, fn) {
  try {
    fn();
    pass++;
  } catch (e) {
    fail++;
    console.log("FAIL", name, "\n  ", String(e?.stack).split("\n").slice(0, 6).join("\n   "));
  }
}

t("ARC-09 src/diff.ts exists and src/diff.js removed", () => {
  assert.strictEqual(fs.existsSync(path.join(root, "src", "diff.ts")), true, "src/diff.ts should exist");
  assert.strictEqual(fs.existsSync(path.join(root, "src", "diff.js")), false, "src/diff.js should be removed");
});

t("ARC-09 tsconfig.json exists with strict and noUncheckedIndexedAccess", () => {
  const tsconfigPath = path.join(root, "tsconfig.json");
  assert.strictEqual(fs.existsSync(tsconfigPath), true, "tsconfig.json should exist");
  const cfg = JSON.parse(fs.readFileSync(tsconfigPath, "utf8"));
  assert.strictEqual(cfg.compilerOptions?.strict, true, "strict should be true");
  assert.strictEqual(cfg.compilerOptions?.noUncheckedIndexedAccess, true, "noUncheckedIndexedAccess should be true");
});

t("ARC-09 package.json scripts.build includes tsc --noEmit and typescript devDependency pinned", () => {
  const pkgPath = path.join(root, "package.json");
  const pkg = JSON.parse(fs.readFileSync(pkgPath, "utf8"));
  assert.match(pkg.scripts?.build || "", /tsc --noEmit/, "scripts.build should include tsc --noEmit");
  assert.ok(pkg.devDependencies?.typescript, "typescript devDependency should be present");
});

t("ARC-09 takeBack behavior via built main.js", () => {
  const Plugin = require(path.join(root, "main.js"));
  const { takeBack } = Plugin.helpers;
  assert.strictEqual(typeof takeBack, "function", "takeBack helper exists");

  // unchanged: now === after returns before
  assert.strictEqual(takeBack("line1\nline2", "line1\nline2\nline3", "line1\nline2\nline3"), "line1\nline2");

  // intervening edits above/below kept
  const before = "a\nb\nc";
  const after = "a\nb\nc\nd";
  const now = "a0\nb\nc\nd\ne0";
  const restored = takeBack(before, after, now);
  assert.strictEqual(restored, "a0\nb\nc\ne0");

  // CRLF line endings preserved
  const beforeCrLf = "a\r\nb\r\nc";
  const afterCrLf = "a\r\nb\r\nc\r\nd";
  const nowCrLf = "a\r\nb\r\nc\r\nd";
  const restoredCrLf = takeBack(beforeCrLf, afterCrLf, nowCrLf);
  assert.strictEqual(restoredCrLf, "a\r\nb\r\nc");

  // overlapping conflict returns null
  const beforeC = "a\nb\nc";
  const afterC = "a\nb2\nc";
  const conflictNow = "a\nb3\nc";
  assert.strictEqual(takeBack(beforeC, afterC, conflictNow), null);

  // already-undone returns before
  assert.strictEqual(takeBack(before, after, before), before);

  // large-diff (MAX_CELLS fallback — e.g. 2001 vs 2001 unique changed lines) round-trips cleanly
  const bLines = [];
  const aLines = [];
  for (let i = 0; i < 2005; i++) {
    bLines.push(`line ${i}`);
    aLines.push(`line ${i} modified`);
  }
  const bLarge = bLines.join("\n");
  const aLarge = aLines.join("\n");
  const resLarge = takeBack(bLarge, aLarge, aLarge);
  assert.strictEqual(resLarge, bLarge);
});

t("ARC-09 strict compiler catches unsafe indexing without narrowing", () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "arc-09-"));
  const tempFile = path.join(tmpDir, "test-mistake.ts");
  try {
    const diffTsPath = path.join(root, "src", "diff.ts");
    const code = `
import { diff } from ${JSON.stringify(diffTsPath)};
const hunks = diff(["a"], ["b"]);
const x: number = hunks[0].from; // Under noUncheckedIndexedAccess, hunks[0] is DiffHunk | undefined
`;
    fs.writeFileSync(tempFile, code, "utf8");
    const tscBin = path.join(root, "node_modules", ".bin", "tsc");
    let failed = false;
    let stdout = "";
    try {
      stdout = execFileSync(tscBin, [
        tempFile,
        "--strict",
        "--noUncheckedIndexedAccess",
        "--noEmit",
        "--target", "ES2021",
        "--module", "ESNext",
        "--moduleResolution", "Bundler"
      ], { encoding: "utf8", stdio: "pipe" });
    } catch (err) {
      failed = true;
      stdout = err.stdout + "\n" + err.stderr;
    }
    assert.strictEqual(failed, true, "tsc should fail compilation on unsafe index access under noUncheckedIndexedAccess");
    assert.ok(stdout.includes("TS2532") || stdout.includes("TS18048") || stdout.includes("is possibly 'undefined'"), `should report TS error for undefined indexing: ${stdout}`);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

console.log(`arc-09: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
