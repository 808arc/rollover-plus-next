// Daily notes, the task file and which notes are captured.
import { TFile, TFolder, moment, normalizePath } from "obsidian";
import { ISO, isoOf } from "./defaults";
import { DailyIndex } from "./daily-index";

const cleanFolder = (path) => (path || "").trim().replace(/^\/+|\/+$/g, "");
// Reads a private Obsidian object, which an update may remove or change: undefined instead of an error.
const privateApi = (read) => { try { return read(); } catch { return undefined; } };

export const withNotes = (Base) => class extends Base {
  dailyConfig() {
    const periodic = privateApi(() => this.app.plugins?.getPlugin?.("periodic-notes")?.settings?.daily);
    const core = privateApi(() => this.app.internalPlugins?.getPluginById?.("daily-notes")?.instance?.options) || {};
    const o = periodic?.enabled ? periodic : core;
    const folder = cleanFolder(this.settings.dailyNoteFolder || o.folder);
    return { folder, blankFolder: cleanFolder(o.folder), format: o.format || ISO, template: (o.template || "").trim() };
  }

  // The folder set in the settings, when the vault has no such folder, and the one a blank setting would use (null if missing too).
  // Only reported, never replaced: the folder may be set before it is created.
  missingDailyFolder() {
    const { folder, blankFolder } = this.dailyConfig();
    const exists = (path) => !path || this.app.vault.getAbstractFileByPath(normalizePath(path)) instanceof TFolder;
    if (!this.settings.dailyNoteFolder || exists(folder)) return null;
    return { folder, instead: exists(blankFolder) ? blankFolder : null };
  }

  notePath(m) {
    const { folder, format } = this.dailyConfig();
    return normalizePath(`${folder ? `${folder}/` : ""}${m.format(format)}.md`);
  }

  dailyNote(m) {
    const file = this.app.vault.getAbstractFileByPath(this.notePath(m));
    return file instanceof TFile ? file : null;
  }

  noteDate(file, { folder, format } = this.dailyConfig()) {
    const prefix = folder ? `${folder}/` : "";
    if (file.extension !== "md" || !file.path.startsWith(prefix)) return null;
    const d = moment(file.path.slice(prefix.length, -3), format, true);
    return d.isValid() ? d : null;
  }

  // Keeps the daily-note index up to date from vault events and builds it once the layout is ready.
  registerDailyIndex() {
    this.dailyIndex = new DailyIndex();
    const index = this.dailyIndex;
    const dateOf = (config) => (file) => this.noteDate(file, config);
    const { vault } = this.app;
    this.registerEvent(vault.on("create", (file) => {
      if (index.key !== null && file instanceof TFile) index.add(file, dateOf(this.dailyConfig()));
    }));
    this.registerEvent(vault.on("delete", (file) => {
      if (file instanceof TFile) index.remove(file.path); else index.invalidate();
    }));
    this.registerEvent(vault.on("rename", (file, oldPath) => {
      this.noteRenamed?.(file, oldPath); // SEC-08: Excluded folders apply where a note is now
      if (!(file instanceof TFile)) return index.invalidate();
      index.remove(oldPath);
      if (index.key !== null) index.add(file, dateOf(this.dailyConfig()));
    }));
    this.app.workspace.onLayoutReady(() => {
      this.dailyIndexReady = true;
      this.dailyNoteIndex();
    });
  }

  // The index for the current daily-notes settings, rebuilt when they (or the day) changed; null before the layout
  // is ready, when the vault may still be loading.
  dailyNoteIndex() {
    const index = this.dailyIndex;
    if (!index || !this.dailyIndexReady) return null;
    const config = this.dailyConfig();
    const key = [config.folder, config.format, isoOf(), moment.locale()].join("\n"); // a date without a year depends on today
    if (index.key !== key) index.build(this.app.vault.getMarkdownFiles(), key, (file) => this.noteDate(file, config));
    return index;
  }

  // Every daily note with its date, in the vault's order.
  dailyNotes() {
    const index = this.dailyNoteIndex();
    if (index) return [...index.days.values()];
    const config = this.dailyConfig();
    return this.app.vault.getMarkdownFiles().map((file) => ({ file, d: this.noteDate(file, config) })).filter((x) => x.d);
  }

  // The daily notes and the Markdown files at `paths`, in the vault's order.
  dailyNotesWith(paths) {
    const index = this.dailyNoteIndex();
    if (!index) {
      const config = this.dailyConfig();
      return this.app.vault.getMarkdownFiles().filter((f) => paths.includes(f.path) || this.noteDate(f, config));
    }
    const files = [...index.days.values()].map((x) => x.file);
    for (const path of new Set(paths)) {
      const file = this.app.vault.getAbstractFileByPath(path);
      if (file instanceof TFile && index.place(path) !== undefined && !index.days.has(path)) files.push(file);
    }
    return files.sort((a, b) => index.place(a.path) - index.place(b.path));
  }

  // The n most recent daily notes before day m, newest first (gaps allowed).
  notesBefore(m, n) {
    return this.dailyNotes()
      .filter((x) => x.d.isBefore(m, "day"))
      .sort((a, b) => b.d - a.d)
      .slice(0, n)
      .map((x) => x.file);
  }

  async ensureDailyNote(m) {
    const existing = this.dailyNote(m);
    if (existing) return existing;
    const { template, format } = this.dailyConfig();
    const path = this.notePath(m);
    const dir = path.split("/").slice(0, -1).join("/");
    if (dir && !this.app.vault.getAbstractFileByPath(dir)) await this.app.vault.createFolder(dir);
    const tpl = template && this.app.metadataCache.getFirstLinkpathDest(template, "");
    const text = tpl instanceof TFile ? await this.app.vault.read(tpl) : "";
    return this.app.vault.create(path, text.replace(/{{\s*(date|time|title)\s*(?::(.+?))?\s*}}/gi, (_, key, fmt) =>
      fmt ? m.format(fmt.trim()) : key === "time" ? moment().format("HH:mm") : m.format(format)));
  }

  taskFilePath() {
    const p = (this.settings.taskFile || "").trim();
    return p ? normalizePath(p.endsWith(".md") ? p : `${p}.md`) : null;
  }

  // Where the queue lives: the task file (created on first use unless `create` is off), else today's daily note (may be null).
  async queueFile(create = true) {
    const p = this.taskFilePath();
    if (!p) return this.dailyNote(moment());
    const existing = this.app.vault.getAbstractFileByPath(p);
    if (existing instanceof TFile) return existing;
    if (!create) return null;
    const dir = p.split("/").slice(0, -1).join("/");
    if (dir && !this.app.vault.getAbstractFileByPath(dir)) await this.app.vault.createFolder(dir);
    return this.app.vault.create(p, "## Tasks\n");
  }

  // Blank = daily notes folder, "/" = whole vault, else a comma list of folders. The task file always counts.
  isCaptureFile(path) {
    if (!path.endsWith(".md")) return false;
    if (path === this.taskFilePath()) return true;
    const scope = this.settings.captureFolders.trim();
    if (scope === "/") return true;
    const { folder } = this.dailyConfig();
    const folders = scope ? scope.split(",").map((f) => f.trim().replace(/^\/+|\/+$/g, "")) : [folder];
    return folders.some((f) => f === "" || path.startsWith(`${f}/`)) || this.noteDate({ path, extension: "md" }) !== null;
  }
};
