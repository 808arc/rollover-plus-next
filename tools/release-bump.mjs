// REL-01: bump the plugin version for a release. Node built-ins only; run by .github/workflows/release.yml.
//
//   node tools/release-bump.mjs <patch|minor|major|x.y.z> [dir]
//
// Sets the version in manifest.json, package.json and package-lock.json (root and packages[""]) and turns
// `## Unreleased` in CHANGELOG.md into `## x.y.z`, with a new empty `## Unreleased` above it. If Unreleased is
// empty, the note is RELEASE_TITLE (one line per title; the merged PR title), read from the environment so it
// never passes through a shell. Prints the new version. All version fields must agree first, or nothing is written.
// With an explicit x.y.z that is already applied, nothing changes (a re-run is safe).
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

// Unreleased → `## version`; a new empty Unreleased stays on top.
export function moveUnreleased(text, version, title) {
  if (sectionOf(text, version) !== null) return text;
  const head = /^## Unreleased[ \t]*$/m.exec(text);
  if (head) {
    const start = head.index + head[0].length;
    const rest = text.slice(start);
    const next = /^## /m.exec(rest);
    const body = (next ? rest.slice(0, next.index) : rest).trim();
    const after = next ? rest.slice(next.index) : "";
    const notes = body || noteLines(title);
    return text.slice(0, head.index) + `## Unreleased\n\n## ${version}\n\n${notes}\n` + (after ? "\n" + after : "");
  }
  const first = /^## /m.exec(text);
  const section = `## Unreleased\n\n## ${version}\n\n${noteLines(title)}\n`;
  if (!first) return text.replace(/\s*$/, "\n\n") + section;
  return text.slice(0, first.index) + section + "\n" + text.slice(first.index);
}

export function release({ dir = process.cwd(), level, version, title } = {}) {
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
  const nextLog = moveUnreleased(log, target, title);
  fs.writeFileSync(path.join(dir, "manifest.json"), jsonText(manifest));
  fs.writeFileSync(path.join(dir, "package.json"), jsonText(pkg));
  fs.writeFileSync(path.join(dir, "package-lock.json"), jsonText(lock));
  fs.writeFileSync(logPath, nextLog);
  return { version: target, notes: sectionOf(nextLog, target), changed: true };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [arg, dir] = process.argv.slice(2);
  try {
    if (!arg) throw new Error("usage: node tools/release-bump.mjs <patch|minor|major|x.y.z> [dir]");
    const explicit = SEMVER.test(arg);
    const out = release({ dir: dir || process.cwd(), level: explicit ? undefined : arg, version: explicit ? arg : undefined, title: process.env.RELEASE_TITLE });
    process.stdout.write(out.version + "\n");
  } catch (e) {
    process.stderr.write("release-bump: " + e.message + "\n");
    process.exit(1);
  }
}
