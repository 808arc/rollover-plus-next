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

// A uses: key in block form (`- uses: x`, `uses: x`), in a flow mapping (`- { name: a, uses: x }`),
// and with a quoted key (`"uses": x`, `'uses': x`).
const USES_KEY = /(?:^\s*(?:-\s+)?|[{,]\s*)(["']?)uses\1\s*:\s*/g;

function valueAt(line, start, flow) {
  const rest = line.slice(start);
  const q = /^(['"])(.*?)\1/.exec(rest);
  if (q) return q[2];
  let value = rest.replace(/\s+#.*$/, "");
  if (flow) value = value.split(/[,}]/)[0];
  return value.trim();
}

function usesOf(text) {
  const out = [];
  text.split(/\r?\n/).forEach((line, i) => {
    USES_KEY.lastIndex = 0;
    let m;
    while ((m = USES_KEY.exec(line))) {
      const flow = line.lastIndexOf("{", m.index + m[0].length) !== -1;
      out.push({ line: i + 1, value: valueAt(line, m.index + m[0].length, flow) });
    }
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
    "      - uses: actions/checkout@11d5960a326750d5838078e36cf38b85af677262x",
    "      - uses: actions/checkout@11d5960a326750d5838078e36cf38b85af677262 main",
    "      - { name: Checkout, uses: actions/checkout@v4 }",
    "      - {uses: actions/checkout@main, with: {fetch-depth: 0}}",
    "      - \"uses\": actions/checkout@v4",
    "        'uses': actions/setup-node@v4",
  ].join("\n");
  const n = check("x.yml", sample).length;
  assert(n === 11, "expected 11 rejections, got " + n + ": " + check("x.yml", sample).join("; "));
});

t("sec-09: the checker accepts a full SHA with a tag comment, a sub-path and a local action", () => {
  const sample = [
    "      - uses: actions/checkout@11d5960a326750d5838078e36cf38b85af677262 # v4.4.0",
    "        uses: \"github/codeql-action/init@11d5960a326750d5838078e36cf38b85af677262\"",
    "      - uses: ./.github/actions/local",
    "      - { name: Checkout, uses: actions/checkout@11d5960a326750d5838078e36cf38b85af677262 }",
    "      - \"uses\": 'actions/checkout@11d5960a326750d5838078e36cf38b85af677262' # v4.4.0",
  ].join("\n");
  const bad = check("x.yml", sample);
  assert(bad.length === 0, "rejected: " + bad.join("; "));
  assert(usesOf(sample).length === 5, "expected 5 uses:, found " + usesOf(sample).length);
});

t("sec-09: every workflow declares top-level permissions", () => {
  const missing = files.filter(f => !/^permissions\s*:/m.test(fs.readFileSync(path.join(dir, f), "utf8")));
  assert(missing.length === 0, "no top-level permissions in " + missing.join(", "));
});

// SEC-09b: least privilege in the workflows. Same line-based reading as above, no YAML library.
const indentOf = (line) => /^\s*/.exec(line)[0].length;
const meaningful = (line) => line.trim() !== "" && !/^\s*#/.test(line);

// Lines from `from` (exclusive) while they are indented deeper than `indent`.
function blockAfter(lines, from, indent) {
  const out = [];
  for (let i = from + 1; i < lines.length; i++) {
    if (meaningful(lines[i]) && indentOf(lines[i]) <= indent) break;
    out.push(lines[i]);
  }
  return out;
}

// Top-level `permissions:` (inline value or block); null when absent.
function topPermissions(text) {
  const lines = text.split(/\r?\n/);
  const i = lines.findIndex(l => /^permissions\s*:/.test(l));
  if (i < 0) return null;
  return [lines[i].replace(/^permissions\s*:/, "")].concat(blockAfter(lines, i, 0)).join("\n").replace(/#.*$/gm, "");
}

// Each step that uses actions/checkout, with the lines of its step.
function checkoutSteps(text) {
  const lines = text.split(/\r?\n/);
  const out = [];
  for (const u of usesOf(text)) {
    if (!/^actions\/checkout@/.test(u.value)) continue;
    const at = u.line - 1;
    let start = at;
    const col = lines[at].search(/["']?uses/);
    while (start > 0 && !(/^\s*-\s/.test(lines[start]) && indentOf(lines[start]) < col)) start--;
    out.push({ line: u.line, lines: [lines[start]].concat(blockAfter(lines, start, indentOf(lines[start]))) });
  }
  return out;
}
const persistsOff = (step) => step.lines.some(l => /(?:^|[\s{,])["']?persist-credentials["']?\s*:\s*(["']?)false\1\s*(?:[,}#]|$)/.test(l));

// The lines of jobs.<name>; null when absent.
function job(text, name) {
  const lines = text.split(/\r?\n/);
  const j = lines.findIndex(l => /^jobs\s*:/.test(l));
  if (j < 0) return null;
  for (let i = j + 1; i < lines.length; i++) {
    if (meaningful(lines[i]) && indentOf(lines[i]) === 0) break;
    const m = /^(\s+)["']?([A-Za-z0-9_-]+)["']?\s*:/.exec(lines[i]);
    if (m && m[2] === name && meaningful(lines[i])) return blockAfter(lines, i, m[1].length);
  }
  return null;
}
const npmCache = (lines) => lines.filter(l => /^\s*(?:-\s+)?cache\s*:/.test(l) || /actions\/cache[@/]/.test(l));

for (const f of files) {
  const text = fs.readFileSync(path.join(dir, f), "utf8");
  t(`sec-09b: ${f} top-level permissions grant no write`, () => {
    const p = topPermissions(text);
    assert(p !== null, "no top-level permissions");
    assert(!/write/.test(p), "top-level permissions grant write:" + p.replace(/\s+/g, " "));
  });
  t(`sec-09b: ${f} every checkout sets persist-credentials: false`, () => {
    const steps = checkoutSteps(text);
    const bad = steps.filter(s => !persistsOff(s)).map(s => `${f}:${s.line}`);
    assert(bad.length === 0, "checkout keeps the token in .git/config: " + bad.join("; "));
  });
}

t("sec-09b: release.yml release job has no npm cache and holds contents: write itself", () => {
  const text = fs.readFileSync(path.join(dir, "release.yml"), "utf8");
  const lines = job(text, "release");
  assert(lines, "no release job");
  const cached = npmCache(lines);
  assert(cached.length === 0, "cache in the release job: " + cached.map(l => l.trim()).join("; "));
  assert(lines.some(l => /^\s*contents\s*:\s*write\s*$/.test(l.replace(/#.*$/, ""))), "release job does not declare contents: write");
});

t("sec-09b: the checks reject a write-all workflow with a cached, credentialed checkout", () => {
  const bad = [
    "permissions:",
    "  contents: write",
    "jobs:",
    "  release:",
    "    steps:",
    "      - uses: actions/checkout@11d5960a326750d5838078e36cf38b85af677262",
    "        with:",
    "          persist-credentials: true",
    "      - name: Node",
    "        uses: actions/setup-node@49933ea5288caeca8642d1e84afbd3f7d6820020",
    "        with:",
    "          cache: npm",
    "      - { uses: actions/checkout@11d5960a326750d5838078e36cf38b85af677262 }",
  ].join("\n");
  assert(/write/.test(topPermissions(bad)), "block write not seen");
  assert(/write/.test(topPermissions("permissions: write-all\njobs: {}")), "write-all not seen");
  assert(checkoutSteps(bad).length === 2 && checkoutSteps(bad).every(s => !persistsOff(s)), "credentialed checkout not seen");
  assert(npmCache(job(bad, "release")).length === 1, "npm cache not seen");
  const good = [
    "permissions:",
    "  contents: read",
    "jobs:",
    "  release:",
    "    steps:",
    "      - uses: actions/checkout@11d5960a326750d5838078e36cf38b85af677262",
    "        with:",
    "          persist-credentials: false",
    "      - name: Node",
    "        uses: actions/setup-node@49933ea5288caeca8642d1e84afbd3f7d6820020",
    "        with: { node-version: '22' }",
    "      - { uses: actions/checkout@11d5960a326750d5838078e36cf38b85af677262, with: { persist-credentials: false } }",
  ].join("\n");
  assert(!/write/.test(topPermissions(good)), "read flagged as write");
  assert(checkoutSteps(good).length === 2 && checkoutSteps(good).every(persistsOff), "persist-credentials: false not seen");
  assert(npmCache(job(good, "release")).length === 0, "cache seen where there is none");
});

console.log(`sec-09: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
