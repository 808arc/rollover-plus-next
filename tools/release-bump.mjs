// REL-01: bump the plugin version for a release. Node built-ins only; run by .github/workflows/release.yml.
//
//   node tools/release-bump.mjs <patch|minor|major|x.y.z> [dir]
//
// Sets the version in manifest.json, package.json and package-lock.json (root and packages[""]) and turns
// `## Unreleased` in CHANGELOG.md into `## x.y.z`, with a new empty `## Unreleased` above it. If Unreleased is
// empty, the note is RELEASE_TITLE (one line per title; the merged PR title), read from the environment so it
// never passes through a shell. Prints the new version. All version fields must agree first, or nothing is written.
// With an explicit x.y.z that is already applied, nothing changes (a re-run is safe).
//
//   SUBJECT=<commit subject> node tools/release-bump.mjs subject
//     Prints x.y.z when the subject is exactly `Release x.y.z` (the bot's release commit), else nothing.
//   BUMPED=true|false HEAD_SHA=… TAG_SHA=… RELEASE_EXISTS=true|false node tools/release-bump.mjs decide
//     Prints what the workflow does with tag vx.y.z: create, publish, skip or fail (see decide below).
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const SEMVER = /^(\d+)\.(\d+)\.(\d+)$/;
const LEVELS = ["patch", "minor", "major"];

function parse(v) {
  const m = SEMVER.exec(String(v));
  if (!m) throw new Error(`version "${v}" is not x.y.z`);
  return m.slice(1).map(Number);
}
const compare = (a, b) => { const x = parse(a), y = parse(b); for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] - y[i]; return 0; };

export function nextVersion(current, level) {
  const [ma, mi, pa] = parse(current);
  if (level === "patch") return `${ma}.${mi}.${pa + 1}`;
  if (level === "minor") return `${ma}.${mi + 1}.0`;
  if (level === "major") return `${ma + 1}.0.0`;
  throw new Error(`level "${level}" must be patch, minor or major`);
}

const readJson = (dir, f) => JSON.parse(fs.readFileSync(path.join(dir, f), "utf8"));
const jsonText = (obj) => JSON.stringify(obj, null, 2) + "\n";

// Every version field, by name; they must all be the same.
export function readVersions(dir) {
  const lock = readJson(dir, "package-lock.json");
  return {
    "manifest.json": readJson(dir, "manifest.json").version,
    "package.json": readJson(dir, "package.json").version,
    "package-lock.json": lock.version,
    'package-lock.json packages[""]': lock.packages?.[""]?.version,
  };
}

const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const noteLines = (title) => {
  const lines = String(title || "").split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  return (lines.length ? lines : ["Maintenance release."]).map((l) => "- " + l).join("\n");
};

// The body of `## version` in a changelog (without blank lines around it), or null.
export function sectionOf(text, version) {
  const m = new RegExp(`^## ${escape(version)}[ \\t]*$`, "m").exec(text);
  if (!m) return null;
  const rest = text.slice(m.index + m[0].length);
  const next = /^## /m.exec(rest);
  return (next ? rest.slice(0, next.index) : rest).trim();
}

const MERGE_SUBJECT = /^(?:Merge pull request #\d+ from \S+|Merge branch )/i;
const CONV_PREFIX = /^(?:feat|fix|refactor|docs|test|style|chore|ci|build)(?:\([^)]*\))?!?:\s*/i;
const MATRIX_PREFIX = /^[A-Z]{2,6}-\d+[a-z]?:\s*/;
const STOP_WORDS = new Set(["this", "that", "with", "from", "into", "when", "then", "also", "now", "more", "most", "some", "have", "been", "will", "were", "what", "your", "their", "them", "only", "over", "under"]);

// Clean a commit subject for release notes; null for release/merge boilerplate or empty lines.
export function cleanSubject(line) {
  let s = String(line || "").replace(/[\r\n]+/g, " ").replace(/\s+/g, " ").trim();
  if (!s || RELEASE_SUBJECT.test(s) || MERGE_SUBJECT.test(s)) return null;
  s = s.replace(CONV_PREFIX, "").replace(MATRIX_PREFIX, "").replace(/\s*\(#\d+\)$/, "");
  s = s.replace(/^(?:[#>*+-]+\s+)+/, "").replace(/[\s.]+$/, "").trim();
  return s || null;
}

function shortenClause(text, max = 90) {
  let s = String(text || "").replace(/[\r\n]+/g, " ").replace(/(\*\*|__|`|~~)/g, "").replace(/\s+/g, " ").trim();
  s = s.replace(/^[-*+]\s+/, "").replace(/^(?:[#>]\s*)+/, "").trim();
  const sentenceEnd = s.indexOf(". ");
  if (sentenceEnd > 0) s = s.slice(0, sentenceEnd);
  s = s.replace(/[\s.,;:]+$/, "").trim();
  if (!s) return "";
  if (s.length > max) {
    const cut = s.slice(0, max - 1);
    const space = cut.lastIndexOf(" ");
    s = (space > Math.floor(max / 2) ? cut.slice(0, space) : cut).replace(/[\s.,;:]+$/, "") + "…";
  }
  return s[0].match(/[a-z]/) ? s[0].toUpperCase() + s.slice(1) : s;
}

const tokensOf = (text) => new Set(
  String(text || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").split(" ").filter((w) => w.length >= 4 && !STOP_WORDS.has(w))
);

function isCovered(candidate, bulletTokenSets) {
  const cTokens = tokensOf(candidate);
  if (!cTokens.size) return false;
  return bulletTokenSets.some((bTokens) => {
    let shared = 0;
    for (const w of cTokens) if (bTokens.has(w)) shared++;
    return shared >= 2 || shared / cTokens.size >= 0.5;
  });
}

// One-line deterministic summary from Unreleased body and/or commit subjects.
export function shortSummary({ body = "", titles = "" } = {}) {
  const rawBodyLines = String(body || "").split(/\r?\n/);
  const bulletLines = rawBodyLines.map((l) => /^\s*[-*+]\s+(.+)$/.exec(l)?.[1]).filter(Boolean);
  const sourceBullets = bulletLines.length
    ? bulletLines
    : rawBodyLines.map((l) => l.trim()).filter((l) => l && !/^#+/.test(l));
  const cleanedBullets = sourceBullets.map((b) => shortenClause(b, 90)).filter(Boolean);
  const bulletTokenSets = sourceBullets.map(tokensOf);

  const seen = new Set(cleanedBullets.map((b) => b.toLowerCase()));
  const parts = [...cleanedBullets];

  for (const raw of String(titles || "").split(/\r?\n/)) {
    const clean = cleanSubject(raw);
    if (!clean) continue;
    const short = shortenClause(clean, 90);
    if (!short) continue;
    const key = short.toLowerCase();
    if (seen.has(key)) continue;
    if (bulletTokenSets.length && isCovered(clean, bulletTokenSets)) continue;
    seen.add(key);
    parts.push(short);
  }

  if (!parts.length) return "Maintenance release.";
  const extra = parts.length > 2 ? ` (+${parts.length - 2} more)` : "";
  const chosen = parts.slice(0, 2);
  let out = chosen.join("; ") + extra;
  if (out.length > 160) {
    const budget = Math.max(20, Math.floor((160 - extra.length - (chosen.length - 1) * 2) / chosen.length));
    out = chosen.map((p) => shortenClause(p, budget)).join("; ") + extra;
  }
  out = out.replace(/[\r\n]+/g, " ").trim();
  if (!out.endsWith(".") && !out.endsWith("…") && !out.endsWith(")")) out += ".";
  return out;
}

// Unreleased → `## version`; a new empty Unreleased stays on top.
export function moveUnreleased(text, version, title, { summary = false } = {}) {
  if (sectionOf(text, version) !== null) return text;
  const formatNotes = (body) => {
    if (!summary) return body || noteLines(title);
    const oneLine = shortSummary({ body, titles: title });
    const cleanTitles = String(title || "").split(/\r?\n/).map(cleanSubject).filter(Boolean);
    const notes = body || (cleanTitles.length ? [...new Set(cleanTitles)].map((l) => "- " + l).join("\n") : noteLines(title));
    return `> **Summary:** ${oneLine}\n\n${notes}`;
  };
  const head = /^## Unreleased[ \t]*$/m.exec(text);
  if (head) {
    const start = head.index + head[0].length;
    const rest = text.slice(start);
    const next = /^## /m.exec(rest);
    const body = (next ? rest.slice(0, next.index) : rest).trim();
    const after = next ? rest.slice(next.index) : "";
    return text.slice(0, head.index) + `## Unreleased\n\n## ${version}\n\n${formatNotes(body)}\n` + (after ? "\n" + after : "");
  }
  const first = /^## /m.exec(text);
  const section = `## Unreleased\n\n## ${version}\n\n${formatNotes("")}\n`;
  if (!first) return text.replace(/\s*$/, "\n\n") + section;
  return text.slice(0, first.index) + section + "\n" + text.slice(first.index);
}

// The bot's release commit, and nothing else: `Release 5.6.1`, not `Release notes for …` or `Release 5.6.1 (#3)`.
const RELEASE_SUBJECT = /^Release (\d+\.\d+\.\d+)$/;
export function releaseOfSubject(subject) {
  const m = RELEASE_SUBJECT.exec(String(subject ?? ""));
  return m ? m[1] : null;
}

// What to do with tag vx.y.z, given what is already there.
//   bumped:        a new Release commit was made in this run (not yet pushed), so headSha is not on the remote
//   tagSha:        the commit the tag points at, or empty when there is no such tag
//   releaseExists: a GitHub release for the tag exists
// create:  push the commit and the tag together (--atomic), then publish
// publish: the tag is on this commit but its release is missing (an earlier run failed after the push)
// skip:    the tag is on this commit and released (a queued run after the release); nothing to do
// fail:    state nobody can explain (a tag on another commit, a Release commit without its tag, a release
//          without its tag): stop and look
export function decide({ bumped, headSha, tagSha, releaseExists }) {
  if (!tagSha) return bumped && !releaseExists ? "create" : "fail";
  // A tag on any other commit is never "already released": a bumped commit is new, so its tag cannot exist yet,
  // and skipping here would make every later merge release nothing.
  if (bumped || tagSha !== headSha) return "fail";
  return releaseExists ? "skip" : "publish";
}

export function release({ dir = process.cwd(), level, version, title, summary = false } = {}) {
  const found = readVersions(dir);
  const values = Object.values(found);
  const current = values[0];
  if (!values.every((v) => v === current)) {
    throw new Error("versions differ: " + Object.entries(found).map(([f, v]) => `${f} ${v}`).join(", "));
  }
  parse(current);
  const target = version !== undefined ? (parse(version), version) : nextVersion(current, level);
  const logPath = path.join(dir, "CHANGELOG.md");
  const log = fs.readFileSync(logPath, "utf8");
  if (current === target && sectionOf(log, target) !== null) {
    return { version: target, notes: sectionOf(log, target), changed: false };
  }
  if (compare(target, current) <= 0) throw new Error(`version ${target} is not after ${current}`);

  // Everything is computed before the first write, so a failure leaves the files as they were.
  const manifest = readJson(dir, "manifest.json"); manifest.version = target;
  const pkg = readJson(dir, "package.json"); pkg.version = target;
  const lock = readJson(dir, "package-lock.json"); lock.version = target; lock.packages[""].version = target;
  const nextLog = moveUnreleased(log, target, title, { summary });
  fs.writeFileSync(path.join(dir, "manifest.json"), jsonText(manifest));
  fs.writeFileSync(path.join(dir, "package.json"), jsonText(pkg));
  fs.writeFileSync(path.join(dir, "package-lock.json"), jsonText(lock));
  fs.writeFileSync(logPath, nextLog);
  return { version: target, notes: sectionOf(nextLog, target), changed: true };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [arg, dir] = process.argv.slice(2);
  const flag = (name) => {
    const v = process.env[name];
    if (v !== "true" && v !== "false") throw new Error(`${name} must be true or false`);
    return v === "true";
  };
  try {
    if (arg === "subject") {
      const v = releaseOfSubject(process.env.SUBJECT);
      if (v) process.stdout.write(v + "\n");
      process.exit(0);
    }
    if (arg === "decide") {
      const action = decide({ bumped: flag("BUMPED"), headSha: process.env.HEAD_SHA || "", tagSha: process.env.TAG_SHA || "", releaseExists: flag("RELEASE_EXISTS") });
      process.stdout.write(action + "\n");
      process.exit(0);
    }
    if (!arg) throw new Error("usage: node tools/release-bump.mjs <patch|minor|major|x.y.z> [dir]");
    const explicit = SEMVER.test(arg);
    const out = release({
      dir: dir || process.cwd(),
      level: explicit ? undefined : arg,
      version: explicit ? arg : undefined,
      title: process.env.RELEASE_TITLE,
      summary: process.env.RELEASE_SUMMARY === "true",
    });
    process.stdout.write(out.version + "\n");
  } catch (e) {
    process.stderr.write("release-bump: " + e.message + "\n");
    process.exit(1);
  }
}
