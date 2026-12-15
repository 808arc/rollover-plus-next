// Daily notes, the task file and which notes are captured.
import { TFile, moment, normalizePath } from "obsidian";
import { ISO } from "./defaults";

export const withNotes = (Base) => class extends Base {
  dailyConfig() {
    const periodic = this.app.plugins?.getPlugin?.("periodic-notes")?.settings?.daily;
    const core = this.app.internalPlugins?.getPluginById?.("daily-notes")?.instance?.options || {};
    const o = periodic?.enabled ? periodic : core;
    const folder = (this.settings.dailyNoteFolder || o.folder || "").trim().replace(/^\/+|\/+$/g, "");
    return { folder, format: o.format || ISO, template: (o.template || "").trim() };
  }

  notePath(m) {
    const { folder, format } = this.dailyConfig();
    return normalizePath(`${folder ? `${folder}/` : ""}${m.format(format)}.md`);
  }

  dailyNote(m) {
    const file = this.app.vault.getAbstractFileByPath(this.notePath(m));
    return file instanceof TFile ? file : null;
  }

  noteDate(file) {
    const { folder, format } = this.dailyConfig();
    const prefix = folder ? `${folder}/` : "";
    if (file.extension !== "md" || !file.path.startsWith(prefix)) return null;
    const d = moment(file.path.slice(prefix.length, -3), format, true);
    return d.isValid() ? d : null;
  }

  // The n most recent daily notes before day m, newest first (gaps allowed).
  notesBefore(m, n) {
    return this.app.vault.getMarkdownFiles()
      .map((file) => ({ file, d: this.noteDate(file) }))
      .filter((x) => x.d?.isBefore(m, "day"))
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
