// Several devices, one vault: data.json is merged with what another device saved, never just replaced.
import { LOG_CAP } from "./defaults";
import { DEVICE_ONLY, RETIRED, withoutDevice } from "./device";

const LOCAL_KEY = "rollover-plus-next-log"; // this device's own copy, outside the synced files
const LOCAL_EVENTS = 1000;
const GONE_CAP = 500;
const LINKS_CAP = 1000;

// The same task finished on the same day in the same note is one win, whichever device recorded it.
export const winKey = (w) => `${w.day}|${w.key}|${w.path}`;
const eventKey = (e) => [e.ts, e.type, e.key, e.title, e.path].join("|");
const PLACES = ["origins", "renamed"];
export const PLACES_CAP = 1000;
// The newest PLACES_CAP entries of a map of {at} (origins, renames). The cap rule (SEC-08):
// - a `private` origin is never dropped for an ordinary one: ordinary entries go first, oldest first;
// - private origins go only past LOG_CAP, the most events and wins the log keeps, so such a task has left the log too;
// - a task with no origin left is still checked by its own and its parents' tags, its note's current folder (after
//   renames) and that note's frontmatter tags. Only when none of those excludes it is it sent.
export function keepPlaces(map = {}) {
  const all = Object.entries(map).sort((x, y) => x[1].at - y[1].at);
  if (all.length <= PLACES_CAP) return map;
  const kept = all.filter(([, v]) => v.private).slice(-LOG_CAP);
  const room = Math.max(0, PLACES_CAP - kept.length);
  const ordinary = room ? all.filter(([, v]) => !v.private).slice(-room) : [];
  return Object.fromEntries([...kept, ...ordinary].sort((x, y) => x[1].at - y[1].at));
}
// Origins merge field by field: newest `at`, the earliest note it came from (`from`, the others in `also`),
// all note tags, and `private` once any copy has it, so a newer record from another device cannot un-private a task.
export function mergeOrigins(a = {}, b = {}, cleared) {
  const out = {};
  for (const [k, v] of [...Object.entries(a), ...Object.entries(b)]) {
    if (!(v?.at > cleared)) continue;
    const o = Object.hasOwn(out, k) ? out[k] : null;
    if (!o) { out[k] = v; continue; }
    const [first, second] = v.at < o.at ? [v, o] : [o, v];
    const froms = [...new Set([first.from, ...(first.also || []), second.from, ...(second.also || [])].filter(Boolean))];
    const tags = [...new Set([...(o.tags || []), ...(v.tags || [])])];
    out[k] = { from: froms[0], at: second.at, ...(froms.length > 1 && { also: froms.slice(1, 6) }), ...(tags.length && { tags }), ...((o.private || v.private) && { private: true }) };
  }
  return sorted(Object.entries(keepPlaces(out)));
}
const any = (map) => Boolean(map && Object.keys(map).length);
const byTime = (a, b) => (a.ts || 0) - (b.ts || 0);
const sorted = (entries) => Object.fromEntries(entries.sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)));

function mergeCounts(a = {}, b = {}) {
  const day = [...Object.keys(a), ...Object.keys(b)].sort().pop(); // only the newest day is used
  if (!day) return {};
  const x = a[day] || {}, y = b[day] || {};
  return { [day]: sorted(Object.keys({ ...x, ...y }).map((k) => [k, Math.max(x[k] || 0, y[k] || 0)])) };
}

// {key: {at, ...}} maps: the entry written last stays, and so does the last correction by hand (`fixed`).
function mergeNewest(a = {}, b = {}, cleared) {
  const newer = (x, y) => !x || y.at > x.at || (y.at === x.at && JSON.stringify(y) > JSON.stringify(x));
  const kept = new Map(), byHand = new Map();
  for (const [k, { fixed, ...v }] of [...Object.entries(a), ...Object.entries(b)]) {
    if (!(v.at > cleared)) continue;
    if (newer(kept.get(k), v)) kept.set(k, v);
    if (fixed && newer(byHand.get(k), fixed)) byHand.set(k, fixed);
  }
  for (const [k, fixed] of byHand) kept.set(k, { ...kept.get(k), fixed });
  return sorted([...kept].sort((x, y) => x[1].at - y[1].at).slice(-LINKS_CAP));
}

// Of two versions of one win, the description written last.
function described(first, w) {
  const age = (x) => [x.describedAt || 0, x.phrased ? 1 : 0, x.buff || "", x.outcome || ""]; // phrased: 5.3
  const a = age(first), b = age(w);
  const i = a.findIndex((v, k) => v !== b[k]);
  if (i < 0 || a[i] > b[i]) return first;
  const { outcome = first.outcome, buff, describedAt } = w;
  return { ...first, outcome, ...(buff && { buff }), ...(describedAt && { describedAt }), ...(w.phrased && { phrased: true }) };
}

// Order does not matter: merge(a, b) equals merge(b, a), so devices settle on the same log.
// `gone` = when a win was undone, `cleared` = when the log was cleared; older entries stay away.
export function mergeState(a = {}, b = {}) {
  const cleared = Math.max(a.cleared || 0, b.cleared || 0);
  const graphReset = Math.max(a.graphReset || 0, b.graphReset || 0); // when an earlier version of the graph was brought back
  const since = Math.max(cleared, graphReset);
  const gone = new Map();
  for (const [k, ts] of [...Object.entries(a.gone || {}), ...Object.entries(b.gone || {})]) {
    if (ts > cleared) gone.set(k, Math.max(ts, gone.get(k) || 0));
  }
  const kept = (x) => !cleared || (x.ts || 0) > cleared;

  const wins = new Map();
  const all = [...(a.wins || []), ...(b.wins || [])].sort((x, y) => byTime(x, y) || String(x.id).localeCompare(String(y.id)));
  for (const w of all) {
    const k = winKey(w);
    if (!kept(w) || (gone.has(k) && (w.ts || 0) <= gone.get(k))) continue;
    const first = wins.get(k);
    wins.set(k, first ? described(first, w) : w);
  }

  const events = new Map();
  for (const e of [...(a.events || []), ...(b.events || [])]) if (kept(e) && !events.has(eventKey(e))) events.set(eventKey(e), e);

  return {
    links: mergeNewest(a.links, b.links, since),
    topics: mergeNewest(a.topics, b.topics, since),
    names: mergeNewest(a.names, b.names, since),
    pairs: mergeNewest(a.pairs, b.pairs, since),
    graphReset,
    checkedAt: Math.max(a.checkedAt || 0, b.checkedAt || 0),
    skips: mergeCounts(a.skips, b.skips),
    order: [a.order, b.order].filter((x) => x?.at > cleared).sort((x, y) => y.at - x.at || (JSON.stringify(x) < JSON.stringify(y) ? 1 : -1))[0] || null, // the one made last
    wins: [...wins.values()].slice(-LOG_CAP),
    events: [...events.entries()].sort(([x, p], [y, q]) => byTime(p, q) || (x < y ? -1 : 1)).map(([, e]) => e).slice(-LOG_CAP),
    gone: sorted([...gone].sort((x, y) => x[1] - y[1]).slice(-GONE_CAP)),
    cleared,
    // SEC-08, only once there is any: where moved tasks came from (paths and tags), and renamed notes and folders.
    ...Object.fromEntries(PLACES.filter((k) => any(a[k]) || any(b[k])).map((k) => [k, k === "origins" ? mergeOrigins(a[k], b[k], cleared) : mergeNewest(a[k], b[k], cleared)])),
  };
}

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
// A state as mergeState would give it back if nothing were added: its merged fields, in their order, with the
// value an empty merge gives for a missing one. Comparing this with the merge result tells whether the merge
// added anything, without merging a second time (PRF-02).
const EMPTY = mergeState();
const shape = (s) => JSON.stringify(Object.fromEntries([...Object.keys(EMPTY).map((k) => [k, s?.[k] ?? EMPTY[k]]), ...PLACES.filter((k) => any(s?.[k])).map((k) => [k, s[k]])]));

export const withSync = (Base) => class extends Base {
  // Adds what is on disk to what is in memory. Returns true when the disk lacks something.
  absorb(data) {
    const { _state, features, ...saved } = data || {};
    // A setting changed elsewhere is taken over, unless it was also changed here. What runs on this device is never taken over,
    // nor a setting that no longer exists.
    for (const [k, v] of Object.entries(saved)) if (!DEVICE_ONLY.includes(k) && !RETIRED.includes(k) && same(this.settings[k], this.savedSettings[k])) this.settings[k] = v;
    this.savedSettings = structuredClone(this.settings);
    const merged = mergeState(_state, this.state);
    Object.assign(this.state, merged);
    return shape(_state) !== JSON.stringify(merged);
  }

  // Brings wins back if a sync replaced data.json while Obsidian was closed.
  restoreLocal() {
    const local = this.app.loadLocalStorage?.(LOCAL_KEY);
    if (!local) return;
    const before = shape(this.state);
    const merged = mergeState(this.state, local);
    Object.assign(this.state, merged);
    if (before !== JSON.stringify(merged)) this.saveSoon();
  }

  keepLocal() {
    try { this.app.saveLocalStorage?.(LOCAL_KEY, { ...this.state, events: this.state.events.slice(-LOCAL_EVENTS) }); }
    catch (error) { console.warn("Rollover Plus Next: no local copy of the log", error); } // storage full
  }

  save() {
    window.clearTimeout(this.saveTimer);
    this.saveTimer = null;
    this.keepLocal();
    const local = this.keepDevice(); // only what is safely on this device leaves data.json
    const write = async () => {
      this.absorb(await this.readData());
      await this.saveData({ ...(local ? withoutDevice(this.settings) : this.deviceFallback()), _state: this.state });
      this.keepLocal();
    };
    const run = (this.saving || Promise.resolve()).then(write);
    this.saving = run.catch(() => {}); // a failed save must not block the next one
    return run;
  }

  async readData() {
    try { return await this.loadData(); }
    catch (error) { console.warn("Rollover Plus Next: data.json could not be read", error); return null; } // half-synced file
  }

  saveSoon() {
    window.clearTimeout(this.saveTimer);
    this.saveTimer = window.setTimeout(() => void this.save(), 1000);
  }

  stateChanged() {
    this.saveSoon();
    this.refresh();
  }

  // Obsidian calls this when a sync changed data.json.
  async onExternalSettingsChange() {
    const data = await this.readData();
    if (!data) return;
    if (this.absorb(data)) this.saveSoon();
    this.keepLocal();
    this.refresh();
  }
};
