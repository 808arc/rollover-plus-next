#!/usr/bin/env node
// npm run test-vault: builds the plugin, installs it into a scratch vault with sample notes and opens that vault
// in Obsidian, for checks by hand. Node built-ins only. See `npm run test-vault -- --help` and README "Test vault".
//
// Safety: it writes only inside a folder that is new, empty, or holds the marker file below. Programs are started
// with execFile, a fixed program and fixed arguments; the only variable argument is a percent-encoded obsidian:// URI.
import { execFile } from "node:child_process";
import fs from "node:fs";
import https from "node:https";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
export const MARKER = ".rollover-test-vault";
export const PLUGIN_ID = "rollover-plus-next";
const PLUGIN_FILES = ["main.js", "manifest.json", "styles.css"];
const JOURNAL = "Journal";
const TASK_FILE = "RolloverPlus/Tasks.md"; // the default task file: the Inbox reads it
const HEADING = "### ⭐ Tasks:"; // the default "Roll over to heading"
const BLOCK = "```rollover-plus\n```";
// Plugins that --with-* installs from their latest GitHub release. styles.css is optional (hot-reload has none).
const EXTRA_PLUGINS = {
  "--with-tasks": { repo: "obsidian-tasks-group/obsidian-tasks", label: "Tasks" },
  "--with-hot-reload": { repo: "pjeby/hot-reload", label: "Hot Reload" },
};

const HELP = `npm run test-vault [-- options]

Builds the plugin, installs it into a scratch vault with sample notes and opens the vault in Obsidian.

Options:
  --vault <path>     Vault folder (default: <repo>/.test-vault). It must be new, empty, or made by this command
                     (it holds the file ${MARKER}); any other folder is refused, and so is a folder
                     inside a vault (a parent holds .obsidian/).
  --reset            Write the sample notes and the plugin's test data again. Dated notes in Journal/ that are not
                     sample notes are deleted (so they do not roll over); other notes stay. Only in a marked vault.
  --watch            Rebuild when src/, styles.css or manifest.json change, and copy the result into the vault
                     (Node 20 or newer).
  --with-tasks       Also install the Tasks plugin from its latest GitHub release (needs the network).
  --with-hot-reload  Also install Hot Reload, so Obsidian reloads the plugin after each copy (needs the network).
  --no-open          Do not open Obsidian.
  --help             Show this help.

Examples:
  npm run test-vault
  npm run test-vault -- --reset --watch --with-hot-reload
  npm run test-vault -- --vault ~/scratch/rollover-vault --no-open`;

// ------------------------------------------------------------------ arguments

export function parseArgs(argv) {
  const opts = { vault: path.join(ROOT, ".test-vault"), reset: false, watch: false, open: true, help: false, with: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--help" || a === "-h") opts.help = true;
    else if (a === "--reset") opts.reset = true;
    else if (a === "--watch") opts.watch = true;
    else if (a === "--no-open") opts.open = false;
    else if (a in EXTRA_PLUGINS) { if (!opts.with.includes(a)) opts.with.push(a); }
    else if (a === "--vault" || a.startsWith("--vault=")) {
      const value = a === "--vault" ? argv[++i] : a.slice("--vault=".length);
      if (!value || value.startsWith("--")) throw new UsageError("--vault needs a folder path.");
      opts.vault = path.resolve(value.replace(/^~(?=$|[\\/])/u, os.homedir()));
    } else throw new UsageError(`Unknown option: ${a}`);
  }
  return opts;
}

class UsageError extends Error {}
class Refusal extends Error {}

// ------------------------------------------------------------------ dates (local time, as the plugin's moment())

const pad = (n) => String(n).padStart(2, "0");
const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export function addDays(todayIso, n) {
  const [y, m, d] = todayIso.split("-").map(Number);
  return iso(new Date(y, m - 1, d + n));
}
export const localToday = () => iso(new Date());

// ------------------------------------------------------------------ seed

// Held tasks as the plugin writes them after you type the phrase and press Enter. test/tool-01.js checks that the
// plugin's own parser turns each phrase into this title and date.
export const HELD = [
  { lang: "en", phrase: "Dentist appointment @tomorrow", title: "Dentist appointment", days: 1 },
  { lang: "ru", phrase: "завтра пить чай", title: "пить чай", days: 1 },
  { lang: "pl", phrase: "jutro kupić chleb", title: "kupić chleb", days: 1 },
  { lang: "he", phrase: "מחר לקנות חלב", title: "לקנות חלב", days: 1 },
  { lang: "en", phrase: "Quarterly review @in2w", title: "Quarterly review", days: 14 },
];

// Priorities as the plugin writes them after you type "!" (medium) or "!!" (high). Checked like HELD.
export const PRIORITY = [
  { phrase: "Reply to Anna !!", title: "Reply to Anna", priority: "high" },
  { phrase: "Clean the desk !", title: "Clean the desk", priority: "medium" },
];
// What "Rollover to today" does with the default settings (task file on, source = the previous note): open tasks
// from yesterday's note go into the task file; then "Rollover to-dos from the past week" brings the older days.
// test/tool-01.js runs both commands on the seeded vault in the built plugin and checks these lists.
export const ROLL = {
  yesterday: ["Water the plants", "Answer the landlord"],
  pastWeek: ["Renew passport", "Call the bank", "Water the plants", "Plan the trip"],
  same: "Water the plants", // in the notes of day -2 and day -1, not in the task file
};

const prio = (title) => { const p = PRIORITY.find((x) => x.title === title); return `- [ ] ${title} [priority:: ${p.priority}]`; };

// Every seeded file: vault-relative path → text. Notes are dated relative to `today` (YYYY-MM-DD).
export function seedFiles(today) {
  const day = (n) => addDays(today, n);
  const note = (n, tasks) => `# ${day(n)}\n\n${n === 0 ? `${BLOCK}\n\n` : ""}${HEADING}\n${tasks.join("\n")}\n`;
  const held = HELD.map((h) => `- [ ] ${h.title} [scheduled:: ${day(h.days)}]`);
  return {
    [`${JOURNAL}/${day(-3)}.md`]: note(-3, [
      `- [x] Send the invoice [completion:: ${day(-3)}]`,
      "- [ ] Renew passport [priority:: high]",
      "- [ ] Call the bank",
    ]),
    [`${JOURNAL}/${day(-2)}.md`]: note(-2, [
      `- [x] Fix the bike [completion:: ${day(-2)}]`,
      "- [ ] Water the plants",
      "- [ ] Plan the trip",
      "    - [x] Book flights",
      "    - [ ] Book a hotel",
      "    - [ ] Pack",
    ]),
    [`${JOURNAL}/${day(-1)}.md`]: note(-1, [
      "- [ ] Water the plants",
      "- [ ] Answer the landlord [priority:: medium]",
      ...held,
      `- [x] Clean the kitchen [completion:: ${day(-1)}]`,
    ]),
    [`${JOURNAL}/${day(0)}.md`]: note(0, [
      prio("Reply to Anna"),
      `- [ ] Take vitamins [scheduled:: ${day(0)}] [repeat:: every day]`,
      `- [x] Morning walk [completion:: ${day(0)}]`,
      `- [x] Answer the email [completion:: ${day(0)}]`,
    ]),
    [TASK_FILE]: [
      "## Tasks",
      "- [ ] Write the report [priority:: highest]",
      prio("Clean the desk"),
      "- [ ] Sort the photos",
      "- [ ] Fix the leaking tap",
      "- [ ] Return the library books",
      "- [ ] Buy groceries",
      "    - [ ] eggs",
      "    - [ ] milk",
      `- [ ] Draft the outline 🆔 abc123 📅 ${day(3)}`,
      "- [ ] Publish the post ⛔ abc123",
      `- [ ] Stretch 🔁 every day 📅 ${day(0)}`,
      "- [ ] Book the venue [id:: venue1]",
      "- [ ] Send the invitations [dependsOn:: venue1]",
      `- [ ] Pay the rent [scheduled:: ${day(5)}] [repeat:: every month on the 1st]`,
      "",
    ].join("\n"),
    "Templates/Daily.md": `${BLOCK}\n\n${HEADING}\n`,
    "README.md": readme(today),
  };
}

// The plugin's data.json for the test vault: a few wins, so Wins is not empty on first open.
export function seedData(today) {
  const win = (n, title, at) => ({
    id: `seed${n}`, day: addDays(today, at), key: title.toLowerCase(), title, outcome: title,
    path: `${JOURNAL}/${addDays(today, at)}.md`, ts: Date.parse(`${addDays(today, at)}T09:0${n}:00`),
  });
  return {
    futureCommands: true,
    _state: {
      wins: [win(1, "Send the invoice", -3), win(2, "Fix the bike", -2), win(3, "Book flights", -2),
        win(4, "Clean the kitchen", -1), win(5, "Morning walk", 0), win(6, "Answer the email", 0)],
    },
  };
}

function readme(today) {
  const typed = HELD.map((h) => `   - \`- [ ] ${h.phrase}\` (${h.lang}) is held until ${addDays(today, h.days)}`).join("\n");
  const prios = PRIORITY.map((p) => `\`- [ ] ${p.phrase}\` gets ${p.priority} priority`).join("; ");
  return `# Rollover Plus Next test vault

Made by \`npm run test-vault\` on ${today}. Everything here is sample data. \`npm run test-vault -- --reset\` writes the
sample notes again. Do not put real notes or real API keys here.

The first time, Obsidian asks whether you trust this vault's plugins: choose **Trust author and enable plugins**.

## Checklist

Open today's note: \`${JOURNAL}/${today}.md\`. The Inbox reads \`${TASK_FILE}\`.

1. **Rollover.** Command palette → **Rollover to today**. With the default settings it takes open tasks from
   yesterday's note (\`${JOURNAL}/${addDays(today, -1)}.md\`) only and moves them into the Inbox (\`${TASK_FILE}\`),
   not into today's note: ${ROLL.yesterday.map((x) => `**${x}**`).join(" and ")}. The held tasks and the done task stay
   in yesterday's note; the notes of the two days before are not touched.
   Then **Rollover to-dos from the past week**: ${ROLL.pastWeek.map((x) => `**${x}**`).join(", ")} (with its subtasks)
   move from those older notes. **${ROLL.same}** was in two notes, so the Inbox now has it twice: the plugin does not
   merge tasks with the same title. Check that both rows work (tick one, drag one).
2. **Keyboard.** Tab through the Inbox and Wins block. Enter and Space work each control; focus stays visible.
   Tick a task with the keyboard: it shows up under Wins.
3. **Mouse.** Start editing an Inbox title, then click a win. The edit is saved or cancelled cleanly, nothing jumps.
4. **Text selection.** Select text in the note around the block and inside a title: the block does not steal it.
5. **Typed tasks.** In today's note type each line, then press Enter:
${typed}
   - ${prios}; \`- [ ] stretch every monday\` repeats.
6. **Typed commands** (held tasks only). Type, then Enter:
   - \`- [ ] cancel Quarterly review\`
   - \`- [ ] move Dentist appointment to friday\`
   - \`- [ ] отмени пить чай\`
7. **Tasks plugin lines.** \`${TASK_FILE}\` has \`🆔\`, \`⛔\`, \`📅\`, \`🔁\` and \`[id:: ]\` / \`[dependsOn:: ]\` lines.
   Look at how their titles show in the Inbox; \`[id:: ]\` and \`[dependsOn:: ]\` must not show.
8. **Drag.** In the Inbox, drag a row up and down (mouse at once; touch after holding). Then press **+N** to open the
   full list and drag a row there too: it must move up and down, not only sideways (#105).
9. **Quick capture.** Command palette → **Quick capture task**. Try a date word and a command.
10. **Trail.** Ribbon icon or **Open Trail**. Filters, click a node, close it.
11. **Settings → LLM.** Keep **Use an LLM** off. Pick a provider and paste the dummy key \`sk-test-000\`: it is kept
    for that provider only. On \`main\` the confirmation that exists is **Use this address for …?**, shown only for an
    address that came from another device through sync, so a fresh vault does not show it. The **Use this API key?**
    question arrives with SEC-05 (#94); once that is merged, check that it names the provider and test both answers.
    Never use a real key here.
12. **Mobile.** Narrow the window (or open the vault on a phone): the block fits, rows are big enough to tap,
    swipe means Later, long press drags.

Note anything odd with the issue number it belongs to.
`;
}

// ------------------------------------------------------------------ safe file writing

// The nearest folder above `dir` that holds .obsidian/ (a real vault), or null. Checks the path as given and, for
// the part that exists, the real path behind any links.
function enclosingVault(dir) {
  const above = (p) => { const out = []; for (let d = path.dirname(p); ; d = path.dirname(d)) { out.push(d); if (d === path.dirname(d)) return out; } };
  let existing = dir;
  while (!fs.existsSync(existing) && existing !== path.dirname(existing)) existing = path.dirname(existing);
  const real = existing === dir ? fs.realpathSync(dir) : path.join(fs.realpathSync(existing), path.relative(existing, dir));
  for (const d of new Set([...above(dir), ...above(real)])) if (fs.existsSync(path.join(d, ".obsidian"))) return d;
  return null;
}

// Throws unless `dir` is a real folder (not a link) that is empty or carries the marker, and is not inside a
// vault. Creates it when missing.
export function claimVault(dir) {
  const parent = enclosingVault(dir);
  if (parent) {
    throw new Refusal(`Refusing ${dir}: it is inside the vault ${parent} (that folder holds .obsidian/), so the sample notes `
      + "would show up in that vault.\nNothing was changed. Give a folder outside any vault with --vault <path>.");
  }
  let st = null;
  try { st = fs.lstatSync(dir); } catch (e) { if (e.code !== "ENOENT") throw e; }
  if (!st) {
    fs.mkdirSync(dir, { recursive: true });
  } else {
    if (st.isSymbolicLink()) throw new Refusal(`Refusing ${dir}: it is a link. Give the real folder with --vault.`);
    if (!st.isDirectory()) throw new Refusal(`Refusing ${dir}: it is not a folder.`);
    const entries = fs.readdirSync(dir);
    if (entries.length && !entries.includes(MARKER)) {
      throw new Refusal(`Refusing ${dir}: the folder is not empty and has no ${MARKER} file, so it may be a real vault.\n`
        + "Nothing was changed. Use an empty or new folder with --vault <path>.");
    }
    if (entries.includes(MARKER) && !fs.lstatSync(path.join(dir, MARKER)).isFile()) throw new Refusal(`Refusing ${dir}: ${MARKER} is not a file.`);
  }
  const marker = path.join(dir, MARKER);
  if (!fs.existsSync(marker)) fs.writeFileSync(marker, "Made by `npm run test-vault` (rollover-plus-next). Sample data only.\n");
  return fs.realpathSync(dir);
}

// The absolute path of `rel` inside the vault, after making its folders. Refuses links and anything outside.
function inside(vault, rel, { mkdir = true } = {}) {
  const parts = rel.split("/");
  if (parts.some((p) => !p || p === "." || p === "..")) throw new Refusal(`Bad path in vault: ${rel}`);
  let at = vault;
  for (const [i, p] of parts.entries()) {
    at = path.join(at, p);
    let st = null;
    try { st = fs.lstatSync(at); } catch (e) { if (e.code !== "ENOENT") throw e; }
    if (st?.isSymbolicLink()) throw new Refusal(`Refusing to write through the link ${at}.`);
    const last = i === parts.length - 1;
    if (!st && !last && mkdir) fs.mkdirSync(at);
    else if (st && !last && !st.isDirectory()) throw new Refusal(`Refusing: ${at} is not a folder.`);
    else if (st && last && st.isFile() && st.nlink > 1) throw new Refusal(`Refusing to write through the hard link ${at}: the file also lives elsewhere.`);
  }
  if (path.relative(vault, at).startsWith("..")) throw new Refusal(`Refusing a path outside the vault: ${rel}`);
  return at;
}

const writeIn = (vault, rel, data) => fs.writeFileSync(inside(vault, rel), data);
const existsIn = (vault, rel) => fs.existsSync(inside(vault, rel, { mkdir: false }));
function readJsonIn(vault, rel) {
  try { return JSON.parse(fs.readFileSync(inside(vault, rel, { mkdir: false }), "utf8")); } catch { return null; }
}

// ------------------------------------------------------------------ steps

function build() {
  if (process.env.TEST_VAULT_SKIP_BUILD === "1") { // test/tool-01.js: use the main.js that is there
    console.log("Build skipped (TEST_VAULT_SKIP_BUILD=1).");
    return Promise.resolve();
  }
  return new Promise((resolve, reject) => {
    execFile(process.execPath, ["build.mjs"], { cwd: ROOT }, (error, stdout, stderr) => {
      if (error) reject(new Error(`Build failed:\n${stderr || stdout || error.message}`));
      else { console.log("Built main.js."); resolve(); }
    });
  });
}

function installPlugin(vault) {
  for (const f of PLUGIN_FILES) writeIn(vault, `.obsidian/plugins/${PLUGIN_ID}/${f}`, fs.readFileSync(path.join(ROOT, f)));
}

const CORE_PLUGINS = ["file-explorer", "global-search", "switcher", "graph", "backlink", "outgoing-link", "tag-pane",
  "page-preview", "daily-notes", "templates", "note-composer", "command-palette", "editor-status", "bookmarks",
  "outline", "word-count", "file-recovery"];

function configure(vault, pluginIds) {
  const enabled = readJsonIn(vault, ".obsidian/community-plugins.json");
  const ids = [...new Set([...(Array.isArray(enabled) ? enabled.filter((x) => typeof x === "string") : []), ...pluginIds])];
  writeIn(vault, ".obsidian/community-plugins.json", `${JSON.stringify(ids, null, 2)}\n`);

  // Both forms exist: an array of enabled ids (older Obsidian) and {id: true|false} (newer).
  const core = readJsonIn(vault, ".obsidian/core-plugins.json");
  let next;
  if (Array.isArray(core)) next = [...new Set([...core, "daily-notes"])];
  else if (core && typeof core === "object") next = { ...core, "daily-notes": true };
  else next = Object.fromEntries(CORE_PLUGINS.map((id) => [id, true]));
  writeIn(vault, ".obsidian/core-plugins.json", `${JSON.stringify(next, null, 2)}\n`);

  const daily = readJsonIn(vault, ".obsidian/daily-notes.json") || {};
  writeIn(vault, ".obsidian/daily-notes.json", `${JSON.stringify({ ...daily, folder: JOURNAL, format: "YYYY-MM-DD", template: "Templates/Daily" }, null, 2)}\n`);
}

const DATED = /^\d{4}-\d{2}-\d{2}\.md$/u;

function seed(vault, today, reset) {
  const files = seedFiles(today);
  const written = [];
  if (reset) { // old sample daily notes (other dates) go, so they do not roll over too; other files stay
    let names = [];
    try { names = fs.readdirSync(inside(vault, JOURNAL, { mkdir: false })); } catch { /* no journal yet */ }
    for (const name of names) {
      const rel = `${JOURNAL}/${name}`;
      const at = inside(vault, rel, { mkdir: false });
      if (DATED.test(name) && !(rel in files) && fs.lstatSync(at).isFile()) fs.unlinkSync(at);
    }
  }
  for (const [rel, text] of Object.entries(files)) {
    if (!reset && existsIn(vault, rel)) continue;
    writeIn(vault, rel, text);
    written.push(rel);
  }
  const data = `.obsidian/plugins/${PLUGIN_ID}/data.json`;
  if (reset || !existsIn(vault, data)) { writeIn(vault, data, `${JSON.stringify(seedData(today), null, 2)}\n`); written.push(data); }
  return written;
}

// ------------------------------------------------------------------ downloads (only with --with-*)

// Release files come from github.com and are served from these hosts after a redirect.
const DOWNLOAD_HOSTS = ["github.com", "objects.githubusercontent.com", "release-assets.githubusercontent.com"];
export const MAX_DOWNLOAD = 20 * 1024 * 1024; // bytes per file
export function allowedUrl(url) {
  let u;
  try { u = new URL(url); } catch { return false; }
  return u.protocol === "https:" && !u.username && !u.password && !u.port && DOWNLOAD_HOSTS.includes(u.hostname);
}

function get(url, redirects = 5) {
  return new Promise((resolve, reject) => {
    if (!allowedUrl(url)) return reject(new Error(`not an allowed https address: ${url}`));
    const req = https.get(url, { headers: { "User-Agent": "rollover-plus-next-test-vault", Accept: "application/octet-stream" } }, (res) => {
      const { statusCode: status, headers } = res;
      if ([301, 302, 303, 307, 308].includes(status) && headers.location && redirects > 0) {
        res.resume();
        return resolve(get(new URL(headers.location, url).href, redirects - 1));
      }
      const chunks = [];
      let size = 0;
      if (Number(headers["content-length"]) > MAX_DOWNLOAD) { res.destroy(); return reject(new Error(`larger than ${MAX_DOWNLOAD} bytes`)); }
      res.on("data", (c) => {
        size += c.length;
        if (size > MAX_DOWNLOAD) { res.destroy(); reject(new Error(`larger than ${MAX_DOWNLOAD} bytes`)); } else chunks.push(c);
      });
      res.on("end", () => resolve({ status, body: Buffer.concat(chunks) }));
      res.on("error", reject);
    });
    req.setTimeout(30000, () => req.destroy(new Error("timed out")));
    req.on("error", reject);
  });
}

// Downloads one plugin's release files and installs them. Returns its id, or null when it failed.
async function installRelease(vault, { repo, label }) {
  const files = {};
  for (const name of PLUGIN_FILES) {
    const url = `https://github.com/${repo}/releases/latest/download/${name}`;
    let res;
    try { res = await get(url); } catch (e) { res = { status: 0, error: e.message, body: Buffer.alloc(0) }; }
    if (res.status === 200 && res.body.length > 0) files[name] = res.body;
    else if (name !== "styles.css" || res.status !== 404) {
      console.warn(`${label}: could not download ${name} (${res.error || `status ${res.status}${res.status === 200 ? ", empty" : ""}`}). Skipped.`);
      if (process.env.HTTPS_PROXY && !process.env.NODE_USE_ENV_PROXY) console.warn("Behind a proxy? Try again with NODE_USE_ENV_PROXY=1 (Node 22.21 or newer).");
      return null;
    }
  }
  let id;
  try { id = JSON.parse(files["manifest.json"]).id; } catch { /* checked below */ }
  if (typeof id !== "string" || !/^[a-z0-9][a-z0-9-]*$/u.test(id) || id === PLUGIN_ID) {
    console.warn(`${label}: its manifest.json has no usable id. Skipped.`);
    return null;
  }
  for (const [name, body] of Object.entries(files)) writeIn(vault, `.obsidian/plugins/${id}/${name}`, body);
  console.log(`Installed ${label} (${id}) from its latest release.`);
  return id;
}

// ------------------------------------------------------------------ open

// Where Obsidian keeps its list of vaults (read only, to tell whether this vault is known yet).
function obsidianConfigs() {
  const home = os.homedir();
  if (process.platform === "darwin") return [path.join(home, "Library", "Application Support", "obsidian", "obsidian.json")];
  if (process.platform === "win32") return [path.join(process.env.APPDATA || path.join(home, "AppData", "Roaming"), "obsidian", "obsidian.json")];
  const config = process.env.XDG_CONFIG_HOME || path.join(home, ".config");
  return [path.join(config, "obsidian", "obsidian.json"),
    path.join(home, ".var", "app", "md.obsidian.Obsidian", "config", "obsidian", "obsidian.json"),
    path.join(home, "snap", "obsidian", "current", ".config", "obsidian", "obsidian.json")];
}

// true / false when Obsidian's vault list was found, null when it was not.
function isRegistered(vault) {
  const same = (a, b) => (process.platform === "linux" ? a === b : a.toLowerCase() === b.toLowerCase());
  for (const file of obsidianConfigs()) {
    let list;
    try { list = JSON.parse(fs.readFileSync(file, "utf8")).vaults; } catch { continue; }
    return Object.values(list || {}).some((v) => {
      try { return typeof v?.path === "string" && same(fs.realpathSync(v.path), vault); } catch { return false; }
    });
  }
  return null;
}

// Fixed program per OS; the URI is percent-encoded, so it holds no spaces, quotes or shell characters.
function openUri(uri) {
  let program, args;
  if (process.platform === "darwin") [program, args] = ["/usr/bin/open", [uri]];
  else if (process.platform === "win32") [program, args] = [path.join(process.env.SystemRoot || "C:\\Windows", "System32", "rundll32.exe"), ["url.dll,FileProtocolHandler", uri]];
  else [program, args] = ["/usr/bin/xdg-open", [uri]];
  return new Promise((resolve) => {
    execFile(program, args, { timeout: 15000 }, (error) => resolve(!error ? null
      : error.code === "ENOENT" ? `${program} was not found` : `${program}: ${error.message}`));
  });
}

function manualSteps(vault) {
  return `To open it by hand: start Obsidian → open the vault switcher (Open another vault) → Open folder as vault → ${vault}`;
}

async function open(vault) {
  const known = isRegistered(vault);
  // obsidian://open?path= finds the vault that holds the file, so it only works once Obsidian knows the vault.
  // Until then, choose-vault brings up the vault manager, where "Open folder as vault" adds it.
  const uri = known === false ? "obsidian://choose-vault" : `obsidian://open?path=${encodeURIComponent(path.join(vault, "README.md"))}`;
  const failed = await openUri(uri);
  if (failed) {
    console.log(`Could not open Obsidian (${failed}).\n${manualSteps(vault)}`);
  } else if (known === false) {
    console.log(`Obsidian does not know this vault yet: the vault manager is open.\n${manualSteps(vault)}\nNext time it opens directly.`);
  } else {
    console.log(`Opened ${uri}`);
    if (known === null) console.log(`If Obsidian shows no vault or the wrong one: ${manualSteps(vault)}`);
  }
}

// ------------------------------------------------------------------ watch

// fs.watch with { recursive: true } works on Linux from Node 20 on.
function checkWatch() {
  const major = Number(process.versions.node.split(".")[0]);
  if (major < 20) throw new UsageError(`--watch needs Node 20 or newer (this is ${process.version}).`);
}

function watch(vault) {
  let timer = null, running = false, again = false;
  const rebuild = async () => {
    if (running) { again = true; return; }
    running = true;
    try {
      await build();
      installPlugin(vault);
      console.log(`${new Date().toLocaleTimeString()} copied into the vault.`);
    } catch (e) { console.error(e.message); }
    running = false;
    if (again) { again = false; void rebuild(); }
  };
  const soon = () => { clearTimeout(timer); timer = setTimeout(rebuild, 200); };
  fs.watch(path.join(ROOT, "src"), { recursive: true }, soon);
  for (const f of ["styles.css", "manifest.json"]) fs.watch(path.join(ROOT, f), soon);
  console.log("Watching src/, styles.css and manifest.json. Ctrl+C stops.");
}

// ------------------------------------------------------------------ main

export async function main(argv) {
  const opts = parseArgs(argv);
  if (opts.help) { console.log(HELP); return; }
  if (opts.watch) checkWatch();
  const vault = claimVault(opts.vault); // before the build, so a refused folder is refused at once
  await build();
  installPlugin(vault);
  const extra = [];
  if (opts.with.includes("--with-hot-reload")) writeIn(vault, `.obsidian/plugins/${PLUGIN_ID}/.hotreload`, ""); // hot-reload watches plugins with this file
  for (const flag of opts.with) {
    const id = await installRelease(vault, EXTRA_PLUGINS[flag]);
    if (id) extra.push(id);
  }
  configure(vault, [PLUGIN_ID, ...extra]);
  const written = seed(vault, localToday(), opts.reset);
  console.log(`Test vault: ${vault}`);
  console.log(written.length ? `Wrote ${written.length} sample files.` : "Sample notes kept as they were (--reset writes them again).");
  if (opts.open) await open(vault);
  else console.log(manualSteps(vault));
  if (opts.watch) watch(vault);
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  main(process.argv.slice(2)).catch((e) => {
    if (e instanceof UsageError) console.error(`${e.message}\n\n${HELP}`);
    else console.error(e instanceof Refusal ? e.message : e.stack || e.message);
    process.exitCode = 1;
  });
}
