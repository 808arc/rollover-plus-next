// UX-13: the list in the daily-note block is the Inbox wherever users read it.
// Code identifiers, CSS classes, saved setting keys and command ids keep "queue"; text people see does not.
const assert = require("assert");
const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");
const QUEUE = /queue/i;

let pass = 0, fail = 0;
function t(name, fn) {
  try { fn(); pass++; }
  catch (e) { fail++; console.log("FAIL", name, "\n  ", String(e?.message).split("\n").slice(0, 12).join("\n   ")); }
}

// Every string literal in a JS source, comments skipped. Template literals give their text parts only.
function strings(src) {
  const out = [];
  let i = 0, line = 1;
  const stack = []; // open template literals: brace depth inside their ${ }
  const template = () => {
    let text = "", start = line;
    while (i < src.length) {
      const c = src[i];
      if (c === "\\") { text += src.slice(i, i + 2); i += 2; continue; }
      if (c === "`") { i++; out.push({ text, line: start }); stack.pop(); return; }
      if (c === "$" && src[i + 1] === "{") { i += 2; out.push({ text, line: start }); stack[stack.length - 1] = 1; return; }
      if (c === "\n") line++;
      text += c; i++;
    }
  };
  while (i < src.length) {
    const c = src[i];
    if (c === "\n") { line++; i++; continue; }
    if (c === "/" && src[i + 1] === "/") { while (i < src.length && src[i] !== "\n") i++; continue; }
    if (c === "/" && src[i + 1] === "*") { const end = src.indexOf("*/", i + 2); line += (src.slice(i, end).match(/\n/g) || []).length; i = end + 2; continue; }
    if (c === "'" || c === '"') {
      let text = "", j = i + 1;
      while (j < src.length && src[j] !== c) { if (src[j] === "\\") { text += src[j]; j++; } text += src[j]; j++; }
      out.push({ text, line });
      i = j + 1; continue;
    }
    if (c === "`") { i++; stack.push(0); template(); continue; }
    if (stack.length && stack[stack.length - 1] > 0) {
      if (c === "{") stack[stack.length - 1]++;
      if (c === "}" && --stack[stack.length - 1] === 0) { i++; template(); continue; }
    }
    i++;
  }
  return out;
}

// Strings that name code, not text: saved setting keys, the panel key that TITLES turns into "Inbox",
// and the scroll-position key on a list (data-view).
const ALLOWED = new Set(["queueSort", "queueRotation", "queueLimit", "moveToQueue", "Queue", "queue "]);

t("UX-13: no user-visible string in src/ says queue", () => {
  const bad = [];
  for (const f of fs.readdirSync(path.join(ROOT, "src")).filter((f) => /\.(?:js|ts)$/.test(f) && !f.endsWith(".d.ts"))) {
    for (const s of strings(read(`src/${f}`))) {
      if (QUEUE.test(s.text) && !ALLOWED.has(s.text) && !/^\.?\/?queue(\.js)?$/.test(s.text)) bad.push(`src/${f}:${s.line}: ${JSON.stringify(s.text)}`);
    }
  }
  assert.deepStrictEqual(bad, []);
});

t("UX-13: the string scanner sees strings and skips comments", () => {
  const found = strings("// queue\nconst a = 'Move to the queue'; /* Queue */ const b = `x ${y ? \"in\" : 'q'} Queue`;").map((s) => s.text);
  assert.deepStrictEqual(found, ["Move to the queue", "x ", "in", "q", " Queue"]);
});

t("UX-13: the panel key is shown as Inbox", () => {
  assert.match(read("src/queue.js"), /TITLES = \{ Queue: "Inbox" \}/);
});

// Docs: the gif keeps its file name; that is a path, not text.
const docText = (p) => read(p).replace(/images\/queue\.gif/g, "");
const DOCS = ["README.md", "manifest.json", ...fs.readdirSync(path.join(ROOT, "docs/guide")).filter((f) => f.endsWith(".md")).map((f) => `docs/guide/${f}`)];

t("UX-13: README, manifest.json and docs/guide say Inbox, never queue", () => {
  const bad = [];
  for (const p of DOCS) docText(p).split("\n").forEach((l, n) => { if (QUEUE.test(l)) bad.push(`${p}:${n + 1}: ${l.trim()}`); });
  assert.deepStrictEqual(bad, []);
});

t("UX-13: the guide page is inbox-and-wins.md", () => {
  assert.ok(fs.existsSync(path.join(ROOT, "docs/guide/inbox-and-wins.md")), "docs/guide/inbox-and-wins.md exists");
  assert.ok(!fs.existsSync(path.join(ROOT, "docs/guide/queue-and-wins.md")), "docs/guide/queue-and-wins.md is gone");
});

// GitHub's heading anchors: lower case, punctuation dropped, spaces to dashes.
const slug = (h) => h.trim().toLowerCase().replace(/[^\p{L}\p{N}\s-]/gu, "").replace(/\s/g, "-");
const anchors = (p) => new Set(read(p).split("\n").filter((l) => /^#{1,6} /.test(l)).map((l) => slug(l.replace(/^#+ /, ""))));

t("UX-13: every link in README and docs/guide points at a page and heading that exist", () => {
  const bad = [];
  for (const p of DOCS.filter((d) => d.endsWith(".md"))) {
    for (const [, href] of read(p).matchAll(/\]\(([^)\s]+)\)/g)) {
      if (/^[a-z]+:/i.test(href)) continue;
      const [file, hash] = href.split("#");
      const target = file ? path.posix.join(path.posix.dirname(p), file) : p;
      if (!fs.existsSync(path.join(ROOT, target))) { bad.push(`${p}: ${href} (no file)`); continue; }
      if (hash && target.endsWith(".md") && !anchors(target).has(hash)) bad.push(`${p}: ${href} (no heading)`);
    }
  }
  assert.deepStrictEqual(bad, []);
});

console.log(`ux-13: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
