// SEC-09: every GitHub Action a workflow uses is pinned to a full commit SHA, so a moved tag cannot change what runs.
const fs = require("fs");
const path = require("path");

const dir = path.join(__dirname, "..", ".github", "workflows");
let passed = 0, failed = 0;
function t(name, fn) {
  try { fn(); passed++; console.log("  ok    " + name); }
  catch (e) { failed++; console.log("  FAIL  " + name + "\n        " + e.message); }
}
function assert(cond, msg) { if (!cond) throw new Error(msg); }

// owner/repo[/path]@<40 hex>, optionally followed by a comment (the tag).
const PINNED = /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+(\/[A-Za-z0-9_./-]+)?@[0-9a-f]{40}$/;
const LOCAL = /^\.\/[A-Za-z0-9_./-]*$/;

function usesOf(text) {
  const out = [];
  text.split(/\r?\n/).forEach((line, i) => {
    const m = /^\s*(?:-\s+)?uses\s*:\s*(.*)$/.exec(line);
    if (!m) return;
    let value = m[1].replace(/\s+#.*$/, "").trim();
    value = value.replace(/^(['"])(.*)\1$/, "$2");
    out.push({ line: i + 1, value });
  });
  return out;
}

function check(file, text) {
  const bad = usesOf(text).filter(u => !LOCAL.test(u.value) && !PINNED.test(u.value));
  return bad.map(u => `${file}:${u.line} ${u.value}`);
}

const files = fs.existsSync(dir) ? fs.readdirSync(dir).filter(f => /\.ya?ml$/.test(f)).sort() : [];

t("sec-09: workflows exist and use actions", () => {
  assert(files.length > 0, "no workflow files in .github/workflows");
  const total = files.reduce((n, f) => n + usesOf(fs.readFileSync(path.join(dir, f), "utf8")).length, 0);
  assert(total > 0, "no uses: lines found");
});

for (const f of files) {
  t(`sec-09: ${f} pins every uses: to a 40-hex commit SHA`, () => {
    const bad = check(f, fs.readFileSync(path.join(dir, f), "utf8"));
    assert(bad.length === 0, "not pinned: " + bad.join("; "));
  });
}

t("sec-09: the checker rejects tags, branches and short SHAs", () => {
  const sample = [
    "      - uses: actions/checkout@v4",
    "      - uses: actions/checkout@main",
    "      - uses: actions/checkout@11d5960",
    "      - uses: 'actions/setup-node@v4.4.0'",
    "      - uses: docker://alpine:3",
  ].join("\n");
  assert(check("x.yml", sample).length === 5, "expected 5 rejections, got " + check("x.yml", sample).length);
});

t("sec-09: the checker accepts a full SHA with a tag comment, a sub-path and a local action", () => {
  const sample = [
    "      - uses: actions/checkout@11d5960a326750d5838078e36cf38b85af677262 # v4.4.0",
    "        uses: \"github/codeql-action/init@11d5960a326750d5838078e36cf38b85af677262\"",
    "      - uses: ./.github/actions/local",
  ].join("\n");
  const bad = check("x.yml", sample);
  assert(bad.length === 0, "rejected: " + bad.join("; "));
});

t("sec-09: every workflow declares top-level permissions", () => {
  const missing = files.filter(f => !/^permissions\s*:/m.test(fs.readFileSync(path.join(dir, f), "utf8")));
  assert(missing.length === 0, "no top-level permissions in " + missing.join(", "));
});

console.log(`sec-09: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
