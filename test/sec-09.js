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
const meaningful = (line) => line.trim() !== "";

// Drops a YAML comment: `#` at the start or after a space, outside a quoted string. A quote opens a
// string only where a value can start (after a space, `:`, `[`, `{`, `,`), so `it's` stays plain text.
function stripComment(line) {
  let quote = null;
  for (let i = 0; i < line.length; i++) {
    const c = line[i], prev = i ? line[i - 1] : " ";
    if (quote === '"') { if (c === "\\") i++; else if (c === '"') quote = null; continue; }
    if (quote === "'") { if (c === "'") quote = null; continue; }
    if ((c === '"' || c === "'") && /[\s:[{,]/.test(prev)) quote = c;
    else if (c === "#" && /\s/.test(prev)) return line.slice(0, i).replace(/\s+$/, "");
  }
  return line.replace(/\s+$/, "");
}
const clean = (text) => text.split(/\r?\n/).map(stripComment);

// Lines from `from` (exclusive) while they are indented deeper than `indent`.
function blockAfter(lines, from, indent) {
  const out = [];
  for (let i = from + 1; i < lines.length; i++) {
    if (meaningful(lines[i]) && indentOf(lines[i]) <= indent) break;
    out.push(lines[i]);
  }
  return out;
}

// `permissions:` at `indent` among `lines` (inline value plus its block); null when absent.
function permissionsIn(lines, indent) {
  const i = lines.findIndex(l => indentOf(l) === indent && /^\s*permissions\s*:/.test(l));
  if (i < 0) return null;
  return [lines[i].replace(/^\s*permissions\s*:/, "")].concat(blockAfter(lines, i, indent)).join("\n");
}
const topPermissions = (text) => permissionsIn(clean(text), 0);
const grantsWrite = (p) => p !== null && /write/.test(p);

// Each step that uses actions/checkout, with the lines of its step (comments removed).
function checkoutSteps(text) {
  const lines = clean(text);
  const out = [];
  for (const u of usesOf(lines.join("\n"))) {
    if (!/^actions\/checkout@/.test(u.value)) continue;
    const at = u.line - 1;
    let start = at;
    const col = lines[at].search(/["']?uses/);
    while (start > 0 && !(/^\s*-\s/.test(lines[start]) && indentOf(lines[start]) < col)) start--;
    out.push({ line: u.line, lines: [lines[start]].concat(blockAfter(lines, start, indentOf(lines[start]))) });
  }
  return out;
}
const persistsOff = (step) => step.lines.some(l => /(?:^|[\s{,])["']?persist-credentials["']?\s*:\s*(["']?)false\1\s*(?:[,}]|$)/.test(l));

// Every job under `jobs:`: { name, lines, permissions } (comments removed).
function jobs(text) {
  const lines = clean(text);
  const j = lines.findIndex(l => /^jobs\s*:/.test(l));
  if (j < 0) return [];
  const body = blockAfter(lines, j, 0);
  const first = body.find(meaningful);
  if (!first) return [];
  const indent = indentOf(first);
  const out = [];
  body.forEach((l, i) => {
    const m = indentOf(l) === indent && /^\s*["']?([A-Za-z0-9_-]+)["']?\s*:/.exec(l);
    if (!m) return;
    const own = blockAfter(body, i, indent);
    const keys = own.find(meaningful);
    out.push({ name: m[1], lines: own, permissions: keys ? permissionsIn(own, indentOf(keys)) : null });
  });
  return out;
}
const npmCache = (lines) => lines.filter(l => /^\s*(?:-\s+)?["']?cache["']?\s*:/.test(l) || /[{,]\s*["']?cache["']?\s*:/.test(l) || /actions\/cache[@/]/.test(l));

for (const f of files) {
  const text = fs.readFileSync(path.join(dir, f), "utf8");
  t(`sec-09b: ${f} top-level permissions grant no write`, () => {
    const p = topPermissions(text);
    assert(p !== null, "no top-level permissions");
    assert(!grantsWrite(p), "top-level permissions grant write:" + p.replace(/\s+/g, " "));
  });
  t(`sec-09b: ${f} every checkout sets persist-credentials: false`, () => {
    const bad = checkoutSteps(text).filter(s => !persistsOff(s)).map(s => `${f}:${s.line}`);
    assert(bad.length === 0, "checkout keeps the token in .git/config: " + bad.join("; "));
  });
  t(`sec-09b: ${f} no job with write access restores a cache`, () => {
    const bad = jobs(text).filter(j => grantsWrite(j.permissions) && npmCache(j.lines).length).map(j => j.name);
    assert(bad.length === 0, "cache in a job holding a write token: " + bad.join(", "));
  });
}

t("sec-09b: release.yml: only the release job writes, and no job uses a cache", () => {
  const all = jobs(fs.readFileSync(path.join(dir, "release.yml"), "utf8"));
  const release = all.find(j => j.name === "release");
  assert(release, "no release job");
  assert(/^\s*contents\s*:\s*write\s*$/m.test(release.permissions || ""), "release job does not declare contents: write");
  const writers = all.filter(j => j.name !== "release" && grantsWrite(j.permissions)).map(j => j.name);
  assert(writers.length === 0, "other jobs with write access: " + writers.join(", "));
  const cached = all.filter(j => npmCache(j.lines).length).map(j => j.name);
  assert(cached.length === 0, "jobs with a cache: " + cached.join(", "));
});

t("sec-09b: comments are stripped outside quoted strings only", () => {
  const cases = [
    ["          # persist-credentials: false", ""],
    ["          persist-credentials: true # false", "          persist-credentials: true"],
    ["          persist-credentials: false # keep off", "          persist-credentials: false"],
    ["        run: echo \"a # b\" # c", "        run: echo \"a # b\""],
    ["        name: 'x # y'", "        name: 'x # y'"],
    ["        run: echo it's # done", "        run: echo it's"],
    ["        uses: actions/checkout@abc#frag", "        uses: actions/checkout@abc#frag"],
  ];
  for (const [line, want] of cases) assert(stripComment(line) === want, `stripComment(${JSON.stringify(line)}) = ${JSON.stringify(stripComment(line))}`);
});

t("sec-09b: the checks reject write access, caches and persisted credentials, also behind comments", () => {
  const bad = [
    "permissions:",
    "  contents: read",
    "  # contents: read only",
    "  actions: write # read",
    "jobs:",
    "  release:",
    "    permissions:",
    "      contents: write",
    "    steps:",
    "      - uses: actions/checkout@11d5960a326750d5838078e36cf38b85af677262",
    "        with:",
    "          # persist-credentials: false",
    "          persist-credentials: true # false",
    "      - name: Node",
    "        uses: actions/setup-node@49933ea5288caeca8642d1e84afbd3f7d6820020",
    "        with:",
    "          cache: npm # off",
    "      - { uses: actions/checkout@11d5960a326750d5838078e36cf38b85af677262 } # persist-credentials: false",
    "  sidecar:",
    "    permissions: write-all",
    "    steps:",
    "      - uses: actions/setup-node@49933ea5288caeca8642d1e84afbd3f7d6820020",
    "        with: { node-version: '22', cache: npm }",
  ].join("\n");
  assert(grantsWrite(topPermissions(bad)), "top-level write behind a comment not seen");
  assert(grantsWrite(topPermissions("permissions: write-all\njobs: {}")), "write-all not seen");
  const steps = checkoutSteps(bad);
  assert(steps.length === 2 && steps.every(s => !persistsOff(s)), "commented-out persist-credentials: false was accepted");
  const all = jobs(bad);
  assert(all.map(j => j.name).join() === "release,sidecar", "jobs read as " + all.map(j => j.name).join());
  assert(all.every(j => grantsWrite(j.permissions)), "job-level write not seen");
  assert(all.every(j => npmCache(j.lines).length === 1), "cache not seen in every job");
  const good = [
    "permissions:",
    "  contents: read # never write here",
    "  # contents: write",
    "jobs:",
    "  build:",
    "    steps:",
    "      - uses: actions/setup-node@49933ea5288caeca8642d1e84afbd3f7d6820020",
    "        with: { node-version: '22' } # cache: npm",
    "  release:",
    "    permissions:",
    "      contents: write",
    "    steps:",
    "      - uses: actions/checkout@11d5960a326750d5838078e36cf38b85af677262",
    "        with:",
    "          persist-credentials: false # the Publish step uses GH_TOKEN",
    "      # - uses: actions/cache@0123456789abcdef0123456789abcdef01234567",
    "      - { uses: actions/checkout@11d5960a326750d5838078e36cf38b85af677262, with: { persist-credentials: false } }",
  ].join("\n");
  assert(!grantsWrite(topPermissions(good)), "read flagged as write");
  assert(checkoutSteps(good).length === 2 && checkoutSteps(good).every(persistsOff), "persist-credentials: false not seen");
  const ok = jobs(good);
  assert(ok.map(j => j.name).join() === "build,release", "jobs read as " + ok.map(j => j.name).join());
  assert(!grantsWrite(ok[0].permissions) && grantsWrite(ok[1].permissions), "job permissions misread");
  assert(ok.every(j => npmCache(j.lines).length === 0), "cache seen where there is none");
});

console.log(`sec-09: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
