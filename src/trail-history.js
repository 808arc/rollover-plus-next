// Versions of the graph: a file is written before every larger change, and any of them can be brought back.
// They hold tags, links, names and duplicates. The event log is not part of them: going back never loses a task or a win.
import { Notice, TFolder, moment, normalizePath } from "obsidian";
import { count, isoOf } from "./defaults";
import { pick } from "./pick";

const PARTS = ["links", "topics", "names", "pairs"];
const FILE = /(\d{4}-\d\d-\d\d) \d{6}-\d+\.json$/;
const KEEP = 30; // the newest ones; of older ones the last of each day
const KEEP_DAYS = 60;
const SAME_ACTION = 5000; // ms: a correction to several tasks at once is one version

const partsOf = (from) => Object.fromEntries(PARTS.map((part) => [part, from?.[part] || {}]));
const bare = (value) => JSON.stringify(value, (key, v) => (key === "at" && typeof v === "number" ? undefined : v)); // without clock values

// How many tags and tasks differ between two versions.
function differences(a, b) {
  let n = 0;
  for (const part of ["links", "topics"]) for (const key of new Set([...Object.keys(a[part]), ...Object.keys(b[part])])) if (bare(a[part][key]) !== bare(b[part][key])) n++;
  return n;
}

export const withTrailHistory = (Base) => class extends Base {
  historyFolder() { return normalizePath(`${this.settings.exportFolder || "RolloverPlus"}/Trail history`); }

  versionFiles() {
    const folder = this.app.vault.getAbstractFileByPath(this.historyFolder());
    return folder instanceof TFolder ? folder.children.filter((f) => FILE.test(f.path)).sort((a, b) => (a.path < b.path ? 1 : -1)) : [];
  }

  // Saves the graph as it is at this moment; `message` says what comes next. Resolves when the file is written.
  commitGraph(message) {
    const now = Date.now(), parts = partsOf(this.state), text = bare(parts);
    if (!Object.keys(parts.links).length && !Object.keys(parts.topics).length) return this.committing;
    if (message === this.lastCommit?.message && now - this.lastCommit.at < SAME_ACTION) return this.committing;
    this.lastCommit = { message, at: now };
    const json = JSON.stringify({ at: now, message, ...parts });
    this.committing = (this.committing || Promise.resolve()).then(async () => {
      const { vault } = this.app, dir = this.historyFolder();
      const [newest] = this.versionFiles();
      if (newest && bare(partsOf(await this.readVersion(newest))) === text) return; // nothing changed since
      for (const path of [dir.split("/").slice(0, -1).join("/"), dir]) if (path && !vault.getAbstractFileByPath(path)) await vault.createFolder(path);
      const name = moment(now).format("YYYY-MM-DD HHmmss"), ms = String(now % 1000).padStart(3, "0");
      await vault.create(`${dir}/${name}-${ms}.json`, json);
      await this.pruneVersions();
    }).catch((error) => {
      console.error("Rollover Plus Next: the graph was not backed up", error);
      new Notice("Rollover Plus Next: could not save a version of Trail.");
    });
    return this.committing;
  }

  async pruneVersions() {
    const days = new Set();
    for (const file of this.versionFiles().slice(KEEP)) {
      const day = file.path.match(FILE)[1];
      if (days.has(day) || days.size >= KEEP_DAYS) await this.app.vault.delete(file);
      days.add(day);
    }
  }

  async readVersion(file) {
    try {
      const version = JSON.parse(await this.app.vault.read(file));
      return version?.at && version.links && version.topics ? version : null;
    } catch { return null; } // half-synced
  }

  // Once a day, so that slow changes are kept too.
  dailyVersion() {
    if (this.versionFiles()[0]?.path.match(FILE)[1] !== isoOf()) void this.commitGraph("first of the day");
  }

  async chooseVersion() {
    await this.committing;
    const now = partsOf(this.state);
    const versions = (await Promise.all(this.versionFiles().map((f) => this.readVersion(f)))).filter(Boolean);
    if (!versions.length) return new Notice("No versions of Trail yet. One is saved before every larger change.");
    const chosen = await pick(this.app, versions.map((version) => {
      const n = differences(partsOf(version), now);
      return { version, text: `${moment(version.at).format("D MMM HH:mm")} · ${version.message} · ${count(Object.keys(version.topics).length, "tag")} · ${n ? `${count(n, "difference")} from now` : "same as now"}` };
    }), "Go back to…");
    if (chosen) await this.restoreGraph(chosen.version);
  }

  // Going back is saved as well, so it can be undone the same way.
  async restoreGraph(version) {
    const when = moment(version.at).format("D MMM HH:mm");
    await this.commitGraph(`before going back to ${when}`);
    const at = Date.now();
    this.state.graphReset = at; // entries up to now stay away, also those another device still has
    const parts = partsOf(version);
    for (const part of PARTS) {
      this.state[part] = Object.fromEntries(Object.entries(parts[part]).map(([key, entry]) =>
        [key, { ...entry, at: at + 1, ...(entry.fixed && { fixed: { ...entry.fixed, at: at + 1 } }) }]));
    }
    this.stateChanged();
    new Notice(`Trail is back to ${when}.`);
  }

  async clearVersions() {
    await this.committing;
    for (const file of this.versionFiles()) await this.app.vault.delete(file);
    this.lastCommit = null;
  }
};
