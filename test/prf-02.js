// PRF-02: one state merge per sync transition. `absorb` (data.json read from disk) and `restoreLocal` (this device's
// own copy brought back on load) each merge the full log once, and give exactly what they gave before PRF-02.
// The expected results in test/prf-02.json were recorded from the code before PRF-02 (`node test/prf-02.js --record`
// on that build); they are not rewritten by a normal run. A benchmark with 1k and 5k events is printed at the end.
const fs = require("fs");
const path = require("path");
const { run, assert, setup, mergeState } = require("./features/_helpers");

const RECORDED = path.join(__dirname, "prf-02.json");
const DAY = "2026-01-05", P = "Journal/2026-01-05.md", OTHER = "Journal/2026-01-04.md";
const win = (key, ts, extra = {}) => ({ id: `w-${key}-${ts}`, day: DAY, key, title: key, outcome: key, path: P, ts, ...extra });
const ev = (ts, type, key, extra = {}) => ({ ts, day: DAY, type, key, title: key, path: P, ...extra });
const clone = (x) => (x === undefined ? undefined : JSON.parse(JSON.stringify(x)));
// What onload makes of a saved _state before restoreLocal runs.
const loaded = (s) => ({ skips: {}, wins: [], events: [], links: {}, topics: {}, names: {}, pairs: {}, ...clone(s) });

// Two devices, one data.json: the same win described on both, events seen by both, a win undone on one,
// hand-corrected links, an Inbox order, skips on several days. No aliases: tasks are matched by key only.
const deviceA = () => ({
  wins: [win("tea", 100), win("run", 200, { buff: "Fit", describedAt: 210 }), win("old", 50), win("both", 300, { outcome: "Both A" })],
  events: [ev(100, "completed", "tea"), ev(200, "completed", "run"), ev(250, "rolled", "x"), ev(300, "completed", "both")],
  links: { tea: { at: 10, area: "Treats" }, run: { at: 20, area: "Health", fixed: { area: "Sport", at: 25 } } },
  topics: { t1: { at: 5, name: "tea" } },
  names: { "en|word:tea": { name: "tea", at: 7 } },
  pairs: { "a|b": { a: "a", b: "b", no: true, at: 30 } },
  skips: { "2026-01-04": { x: 1 }, [DAY]: { x: 2, y: 1 } },
  order: { keys: ["tea", "run"], at: 400, day: DAY, back: [] },
  checkedAt: 500,
  gone: {},
  cleared: 0,
});
const deviceB = () => ({
  wins: [win("run", 200, { buff: "Strong", describedAt: 220, phrased: true }), win("new", 600), win("both", 300, { outcome: "Both B", describedAt: 5 })],
  events: [ev(200, "completed", "run"), ev(250, "rolled", "x", { path: OTHER }), ev(600, "completed", "new"), ev(610, "reopened", "old")],
  links: { tea: { at: 15, area: "Food" }, run: { at: 22, area: "Health" }, new: { at: 40, area: "Work" } },
  topics: { t1: { at: 5, name: "tea" }, t2: { at: 8, name: "new" } },
  names: { "en|word:tea": { name: "tea!", at: 9 } },
  pairs: {},
  skips: { [DAY]: { x: 1, z: 3 } },
  order: { keys: ["new"], at: 450, day: DAY, back: [] },
  checkedAt: 450,
  gone: { [`${DAY}|old|${P}`]: 610 },
  cleared: 0,
  graphReset: 0,
});
const settled = () => mergeState(deviceA(), deviceB());

// absorb(disk) with this device's state in memory.
const ABSORB = {
  "two devices, conflicting wins, events and an undo": [deviceA(), deviceB()],
  "the other way round": [deviceB(), deviceA()],
  "disk has everything memory has": [settled(), settled()],
  "memory has a win the disk lacks": [settled(), { ...settled(), wins: [...settled().wins, win("later", 900)], events: [...settled().events, ev(900, "completed", "later")] }],
  "disk was cleared after memory's entries": [{ ...deviceA(), cleared: 250, wins: [win("fresh", 260)] }, deviceB()],
  "disk brought back an earlier graph": [{ ...deviceA(), graphReset: 21 }, deviceB()],
  "no data.json yet": [undefined, deviceA()],
  "data.json from an older version: fields missing, events out of order": [{ wins: [win("tea", 100)], events: [ev(300, "completed", "b"), ev(100, "completed", "tea")] }, loaded({ wins: [win("tea", 100)], events: [ev(100, "completed", "tea")] })],
};
// Fixtures whose data.json is not in the form mergeState writes (an older version wrote it, or it was edited by hand).
// The state after the transition is the same as before PRF-02; the transition may now also schedule one save, which
// writes that same state in mergeState's form. Telling "nothing added" from "not in merged form" exactly would take
// the second merge that PRF-02 removes.
const UNMERGED = new Set(["data.json from an older version: fields missing, events out of order", "local copy is older than a clear"]);
// restoreLocal with onload's state (from data.json) and this device's local copy.
const RESTORE = {
  "sync replaced data.json while closed: local has more": [deviceA(), deviceB()],
  "local copy has a win data.json lacks": [settled(), { wins: [win("later", 900)], events: [ev(900, "completed", "later")] }],
  "local copy adds nothing": [settled(), deviceA()],
  "local copy equals data.json": [settled(), settled()],
  "no local copy": [settled(), null],
  "local copy is older than a clear": [{ ...settled(), cleared: 1000, wins: [], events: [] }, deviceA()],
  "data.json from an older version, local copy adds nothing": [{ wins: [win("tea", 100)], events: [ev(100, "completed", "tea")] }, { wins: [win("tea", 100)] }],
};

let plugin;
const doAbsorb = (disk, memory) => {
  plugin.state = clone(memory);
  const data = disk === undefined ? null : { _state: clone(disk) };
  const ret = plugin.absorb(data);
  return { ret, state: clone(plugin.state) };
};
const doRestore = (state, local) => {
  plugin.state = loaded(state);
  let saves = 0;
  plugin.saveSoon = () => saves++;
  plugin.app.loadLocalStorage = () => clone(local);
  plugin.restoreLocal();
  return { saves, state: clone(plugin.state) };
};

// mergeState is the only code in absorb and restoreLocal that makes a Map, and every call makes the same number;
// counting new Maps while a transition runs counts its merges.
const RealMap = global.Map;
const mapsDuring = (fn) => {
  let n = 0;
  global.Map = class extends RealMap { constructor(...a) { super(...a); n++; } };
  try { fn(); } finally { global.Map = RealMap; }
  return n;
};
const perMerge = mapsDuring(() => mergeState({}, {}));
const merges = (fn) => mapsDuring(fn) / perMerge;

// Many events and wins over two devices, for the benchmark.
const big = (n, device) => ({
  ...deviceA(),
  events: Array.from({ length: n }, (_, i) => ev(1000 + i * 2 + device, i % 3 ? "completed" : "created", `k${i % 700}`)),
  wins: Array.from({ length: Math.round(n / 5) }, (_, i) => win(`k${i}`, 1000 + i * 10 + device)),
});
// absorb and restoreLocal as they were before PRF-02, for the benchmark only.
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const absorbBefore = (state, _state) => { Object.assign(state, mergeState(_state, state)); return !same(mergeState(_state), mergeState(state)); };
const restoreBefore = (state, local) => { const before = mergeState(state); Object.assign(state, mergeState(state, local)); return !same(before, mergeState(state)); };
const time = (fn, reps) => {
  fn(); // warm up
  const t0 = process.hrtime.bigint();
  for (let i = 0; i < reps; i++) fn();
  return Number(process.hrtime.bigint() - t0) / 1e6 / reps;
};

run("prf-02", async (t) => {
  ({ plugin } = await setup());
  plugin.saveSoon = () => {};

  if (process.argv.includes("--record")) {
    const out = { absorb: {}, restoreLocal: {} };
    for (const [name, [disk, memory]] of Object.entries(ABSORB)) out.absorb[name] = doAbsorb(disk, memory);
    for (const [name, [state, local]] of Object.entries(RESTORE)) out.restoreLocal[name] = doRestore(state, local);
    fs.writeFileSync(RECORDED, JSON.stringify(out, null, 1) + "\n");
    console.log(`recorded ${RECORDED}`);
    return;
  }
  const recorded = JSON.parse(fs.readFileSync(RECORDED, "utf8"));

  await t("prf-02: absorb merges the state once", () => {
    for (const [name, [disk, memory]] of Object.entries(ABSORB)) {
      assert.strictEqual(merges(() => doAbsorb(disk, memory)), 1, name);
    }
  });

  await t("prf-02: restoreLocal merges the state once", () => {
    for (const [name, [state, local]] of Object.entries(RESTORE)) {
      if (local) assert.strictEqual(merges(() => doRestore(state, local)), 1, name);
    }
  });

  await t("prf-02: no local copy, no merge", () => {
    const state = settled();
    assert.strictEqual(merges(() => doRestore(state, null)), 0);
  });

  await t("prf-02: absorb gives the recorded state and answer on every fixture", () => {
    for (const [name, [disk, memory]] of Object.entries(ABSORB)) {
      const got = doAbsorb(disk, memory), want = recorded.absorb[name];
      assert.deepStrictEqual(got.state, want.state, name);
      if (UNMERGED.has(name)) assert.ok(got.ret || !want.ret, `${name}: an answer of true stays true`);
      else assert.strictEqual(got.ret, want.ret, name);
    }
  });

  await t("prf-02: restoreLocal gives the recorded state and saves on every fixture", () => {
    for (const [name, [state, local]] of Object.entries(RESTORE)) {
      const got = doRestore(state, local), want = recorded.restoreLocal[name];
      assert.deepStrictEqual(got.state, want.state, name);
      if (UNMERGED.has(name)) assert.ok(got.saves >= want.saves && got.saves <= 1, `${name}: a save stays`);
      else assert.strictEqual(got.saves, want.saves, name);
    }
  });

  await t("prf-02: after the extra save of a data.json not in merged form, the next transition adds nothing", () => {
    for (const [name, [disk, memory]] of Object.entries(ABSORB)) {
      const { state } = doAbsorb(disk, memory);
      assert.strictEqual(doAbsorb(state, state).ret, false, name); // what save() writes, read back
    }
    for (const [name, [state, local]] of Object.entries(RESTORE)) {
      if (!local) continue;
      const after = doRestore(state, local).state;
      assert.strictEqual(doRestore(after, local).saves, 0, name);
    }
  });

  await t("prf-02: the fixtures cover both answers", () => {
    const answers = Object.values(recorded.absorb).map((r) => r.ret);
    const saves = Object.values(recorded.restoreLocal).map((r) => r.saves);
    assert.deepStrictEqual([answers.includes(true), answers.includes(false), saves.includes(1), saves.includes(0)], [true, true, true, true]);
  });

  await t("prf-02: benchmark, 1k and 5k events (printed)", () => {
    const rows = [];
    for (const n of [1000, 5000]) {
      const disk = big(n, 0), memory = big(n, 1), reps = n > 1000 ? 5 : 20;
      const absorbOld = time(() => absorbBefore(clone(memory), disk), reps);
      const absorbNew = time(() => { plugin.state = clone(memory); plugin.absorb({ _state: disk }); }, reps);
      const restoreOld = time(() => restoreBefore(loaded(disk), memory), reps);
      const restoreNew = time(() => { plugin.state = loaded(disk); plugin.app.loadLocalStorage = () => memory; plugin.restoreLocal(); }, reps);
      // The clone of the state is in both columns; it is timed alone so it can be taken off.
      const copy = time(() => clone(memory), reps);
      rows.push({ events: n, "absorb before ms": absorbOld - copy, "absorb after ms": absorbNew - copy, "restoreLocal before ms": restoreOld - copy, "restoreLocal after ms": restoreNew - copy });
    }
    const fmt = (x) => (typeof x === "number" && !Number.isInteger(x) ? x.toFixed(1) : x);
    for (const r of rows) console.log("  bench", Object.entries(r).map(([k, v]) => `${k}: ${fmt(v)}`).join(", "));
  });
});
