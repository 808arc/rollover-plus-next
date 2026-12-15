/*
 * Rollover Plus 5.0.0
 * Rolls unfinished tasks between daily notes (held while scheduled later, most important first),
 * renders a ```rollover-plus``` Queue/Wins block, turns typed @dates and ! into Dataview fields,
 * moves typed checkboxes under today's Tasks heading, repeats [repeat::] tasks, logs events.
 * Task line: - [ ] text %%fx: effect%% [scheduled:: 2026-12-20] [priority:: high] [repeat:: every monday]
 */
import { Plugin, Notice, moment } from "obsidian";
import { DEFAULTS } from "./defaults";
import { parseLine, parseTasks, rebuildBody, completedLines, splitSubtasks } from "./markdown";
import { nextOccurrence, parseTokens } from "./dates";
import { withNotes } from "./notes";
import { withRollover } from "./rollover";
import { withHistory } from "./history";
import { withQueue } from "./queue";
import { withCapture } from "./capture";
import { RolloverSettingTab } from "./settings";

class RolloverPlusPlugin extends withCapture(withQueue(withHistory(withRollover(withNotes(Plugin))))) {
  async onload() {
    const { _state, features, ...saved } = (await this.loadData()) || {};
    this.settings = { ...DEFAULTS, ...saved };
    for (const k of Object.keys(features || {})) if (k in DEFAULTS && !(k in saved)) this.settings[k] = features[k]; // 4.0 data
    this.state = { skips: {}, wins: [], events: [], ..._state };
    this.renderers = new Set();
    this.lineCounts = new WeakMap();
    this.doneSeen = new Map();
    this.busy = false;

    this.addSettingTab(new RolloverSettingTab(this.app, this));
    this.registerMarkdownCodeBlockProcessor("rollover-plus", async (src, el) => {
      const limit = Math.min(99, Math.max(1, Number(src.match(/limit:\s*(\d+)/i)?.[1] || this.settings.queueLimit)));
      const entry = { el, fn: () => this.renderQueue(el, limit) };
      this.renderers.add(entry);
      await entry.fn();
    });

    this.registerEvent(this.app.workspace.on("file-open", (file) => {
      void this.autoRollover(file);
      void this.snapshotDone(file);
    }));
    this.app.workspace.onLayoutReady(() => {
      const file = this.app.workspace.getActiveFile();
      void this.autoRollover(file);
      void this.snapshotDone(file);
    });
    this.registerEvent(this.app.workspace.on("editor-change", (editor, info) => this.onEditorChange(editor, info)));
    this.registerEvent(this.app.vault.on("modify", (file) => {
      if (!this.renderers.size || (file.path !== this.dailyNote(moment())?.path && file.path !== this.taskFilePath())) return;
      clearTimeout(this.refreshTimer);
      this.refreshTimer = setTimeout(() => this.refresh(), 300);
    }));
    this.registerEvent(this.app.workspace.on("editor-menu", (menu, editor, info) => {
      if (!info?.file || !this.selectedBlocks(editor).length) return;
      menu.addItem((item) => item.setTitle("Send selection to tomorrow").setIcon("calendar-plus")
        .onClick(() => this.run("Send selection", () => this.sendSelection(editor, info.file))));
    }));

    this.addCommand({ id: "rollover-tomorrow", name: "Rollover to tomorrow", callback: () => this.run("Rollover to tomorrow", () => this.rolloverToTomorrow()) });
    this.addCommand({ id: "rollover-today", name: "Rollover to today", callback: () => this.run("Rollover to today", () => this.rolloverToToday()) });
    this.addCommand({
      id: "rollover-past-week", name: "Rollover to-dos from the past week",
      checkCallback: (checking) => {
        if (this.settings.rolloverToTodaySource === "past-week") return false;
        if (!checking) this.run("Rollover past week", () => this.rolloverToToday(7));
        return true;
      },
    });
    this.addCommand({
      id: "send-selection-to-tomorrow", name: "Send selection to tomorrow",
      editorCheckCallback: (checking, editor, ctx) => {
        if (!ctx.file) return false;
        if (!checking) this.run("Send selection", () => this.sendSelection(editor, ctx.file));
        return true;
      },
    });
    this.addCommand({ id: "export-event-log", name: "Export event log (JSON)", callback: () => this.exportLog() });
  }

  onunload() {
    clearTimeout(this.refreshTimer);
    if (this.saveTimer) { clearTimeout(this.saveTimer); void this.save(); }
  }

  async save() {
    clearTimeout(this.saveTimer);
    this.saveTimer = null;
    await this.saveData({ ...this.settings, _state: this.state });
  }

  saveSoon() {
    clearTimeout(this.saveTimer);
    this.saveTimer = setTimeout(() => void this.save(), 1000);
  }

  // One rollover-type operation at a time; failures end in a notice.
  async run(name, fn) {
    if (this.busy) return new Notice("Rollover Plus is already moving tasks.");
    this.busy = true;
    try { return await fn(); }
    catch (error) {
      console.error(`Rollover Plus: ${name} failed`, error);
      new Notice(`Rollover Plus: ${name} failed. Source tasks were kept unless the destination was already saved.`, 8000);
    } finally { this.busy = false; }
  }
}

RolloverPlusPlugin.helpers = { splitSubtasks, parseTasks, parseLine, parseTokens, nextOccurrence, rebuildBody, completedLines };
export default RolloverPlusPlugin;
