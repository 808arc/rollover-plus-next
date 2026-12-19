// PRF-03: how long `buildGraph` (Trail) takes, and how often it runs. Not part of `npm test`.
// `node tools/bench-graph.mjs` (needs `npm ci`). Synthetic state only, under test/mock-obsidian.js: no vault, no network.
// 1. Times buildGraph, and the whole Trail refresh (buildGraph + tidyGraph + findDuplicates), median of 7 runs.
// 2. Counts buildGraph calls on a Trail open, a refresh and a state change, with the real view code.
import { build } from "esbuild";
import { createRequire } from "module";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(import.meta.url);
const RUNS = 7;
globalThis.calls = { buildGraph: 0, graphOf: 0 };

// The plugin bundled as main.js is, with every buildGraph call counted, and every real build (graphOf, behind the
// PRF-03 cache; before it, each call was a build).
fs.mkdirSync(path.join(root, "node_modules/.cache"), { recursive: true }); // inside the repository, so the bundle finds @codemirror/state
const dir = fs.mkdtempSync(path.join(root, "node_modules/.cache/bench-graph-"));
const outfile = path.join(dir, "main.cjs");
const cached = fs.readFileSync(path.join(root, "src/graph-data.js"), "utf8").includes("function graphOf(");
const counted = {
  name: "count-buildGraph",
  setup(b) {
    b.onLoad({ filter: /graph-data\.js$/ }, ({ path: file }) => ({
      loader: "js",
      contents: fs.readFileSync(file, "utf8").replace("export function buildGraph(", "function rawBuildGraph(")
        .replace("function graphOf(", "function rawGraphOf(")
        + "\nexport function buildGraph(...args) { globalThis.calls.buildGraph++; return rawBuildGraph(...args); }\n"
        + "\nfunction graphOf(...args) { globalThis.calls.graphOf++; return rawGraphOf(...args); }\n",
    }));
  },
};
await build({
  entryPoints: [path.join(root, "src/plugin.js")], outfile, bundle: true, format: "cjs", platform: "node",
  external: ["obsidian", "@codemirror/state"], target: "es2021", plugins: [counted], logLevel: "error",
  footer: { js: "module.exports = module.exports.default;" },
});

const { obsidian, makeApp } = require(path.join(root, "test/mock-obsidian.js"));
const Module = require("module");
const load = Module._load;
Module._load = function (req, ...rest) { return req === "obsidian" ? obsidian : load.call(this, req, ...rest); };
const Plugin = require(outfile);
const { buildGraph, tidyGraph, findDuplicates } = Plugin.helpers;
console.warn = () => {};

// Synthetic state: `tasks` tasks over 90 days, `events` events (created, rolled, skipped, edited, completed, reopened),
// a win per completion, LLM links for half the tasks, a few subjects.
function synth(events, tasks) {
  let seed = 7;
  const rnd = (n) => { seed = (seed * 1103515245 + 12345) % 2147483648; return Math.floor(seed / 65536) % n; }; // the high bits: the low bits of this generator repeat
  const day0 = Date.UTC(2026, 0, 1);
  const words = ["pay", "call", "buy", "clean", "write", "fix", "read", "book", "plan", "send"];
  const things = ["rent", "mom", "milk", "kitchen", "report", "bike", "chapter", "dentist", "trip", "invoice", "gym", "car"];
  const title = (i) => `${words[i % words.length]} ${things[(i * 7) % things.length]} ${i}`;
  const ev = [], wins = [], links = {}, topics = { phone: { area: "Home" }, netflix: { parent: "subscription", area: "Treats" }, subscription: { area: "Treats" } };
  for (let i = 0; i < events; i++) {
    const t = i < tasks ? i : rnd(tasks);
    const ts = day0 + Math.floor((i / events) * 90 * 864e5) + rnd(36e5);
    const day = new Date(ts).toISOString().slice(0, 10);
    const key = title(t);
    const type = i < tasks ? "created" : ["rolled", "rolled", "skipped", "completed", "reopened", "edited"][rnd(6)];
    const e = { ts, day, type, key, title: key, path: `Journal/${day}.md` };
    if (type === "edited") e.was = key;
    ev.push(e);
    if (type === "completed") wins.push({ id: `w${i}`, ts, day, key, title: key, outcome: key, path: e.path });
  }
  for (let t = 0; t < tasks; t += 2) links[title(t)] = { at: 1, area: ["Work", "Home", "Health"][t % 3], subjects: t % 4 ? ["phone"] : ["netflix"], related: [title((t + 2) % tasks)] };
  return { events: ev, wins, links, topics, names: {}, pairs: {}, skips: {}, gone: {}, order: null, checkedAt: 0, cleared: 0 };
}

const median = (xs) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)];
const time = (fn) => { fn(); const ms = []; for (let i = 0; i < RUNS; i++) { const t = performance.now(); fn(); ms.push(performance.now() - t); } return median(ms); };

console.log(`Median of ${RUNS} runs (ms). "cold": rotate the event list on the same state before each build;`);
console.log(`"warm": the same state again. "refresh" = buildGraph + tidyGraph + findDuplicates, as one Trail refresh does, cold.`);
console.log("| events | tasks | wins | nodes | buildGraph cold | buildGraph warm | refresh |");
console.log("|---:|---:|---:|---:|---:|---:|---:|");
for (const events of [1000, 5000, 20000]) {
  for (const tasks of [200, 1000, 5000]) {
    const state = synth(events, tasks), original = state.events, rotated = [...original.slice(1), original[0]];
    // Alternating two independent owners would warm both caches after their first build.
    const next = () => {
      state.events = state.events === original ? rotated : original;
      return state;
    };
    const nodes = buildGraph(state).nodes.length;
    const cold = time(() => buildGraph(next()));
    const warm = time(() => buildGraph(state));
    const full = time(() => { const s = next(); tidyGraph(buildGraph(s)); findDuplicates(s); });
    console.log(`| ${events} | ${tasks} | ${state.wins.length} | ${nodes} | ${cold.toFixed(1)} | ${warm.toFixed(4)} | ${full.toFixed(1)} |`);
  }
}

// How often it runs, with the real view and plugin code.
const app = makeApp("Journal");
await app.vault.createFolder("Journal");
await app.vault.createFolder("RolloverPlus");
await app.vault.create("RolloverPlus/Tasks.md", "## Tasks\n- [ ] pay rent\n");
await app.vault.create(`Journal/${obsidian.moment().format("YYYY-MM-DD")}.md`, "");
const plugin = new Plugin(app, { id: "rollover-plus-next" });
await plugin.onload();
const inbox = document.body.createDiv();
await plugin.processors["rollover-plus"]("", inbox, {});
Object.assign(plugin.state, synth(5000, 1000));
const view = plugin.views["rollover-plus-graph"]({});
document.body.appendChild(view.containerEl);
app.workspace.getLeavesOfType = (type) => (type === "rollover-plus-graph" ? [{ view }] : []);
const calls = async (fn) => {
  globalThis.calls = { buildGraph: 0, graphOf: 0 };
  await fn();
  await new Promise((r) => setTimeout(r, 400));
  return `${globalThis.calls.buildGraph} calls, ${cached ? globalThis.calls.graphOf : globalThis.calls.buildGraph} builds`;
};
const opened = await calls(() => view.onOpen());
const refreshed = await calls(() => plugin.refreshGraph());
const changed = await calls(() => { // tick a task in the Inbox: an event is logged, the Inbox and Trail redraw
  const box = inbox.querySelector(".rp-row input");
  box.checked = true;
  box.dispatchEvent(new window.Event("change"));
});
console.log(`\nbuildGraph with 5k events, 1k tasks. Trail open: ${opened}. Refresh: ${refreshed}. State change (tick in the Inbox): ${changed}.`);
console.log(`(The tick logged its event: ${plugin.state.events.at(-1)?.key === "pay rent"}.)`);
await view.onClose();
fs.rmSync(dir, { recursive: true, force: true });
process.exit(0);
