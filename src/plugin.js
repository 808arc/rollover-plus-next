/*
 * Rollover Plus Next
 * Rolls unfinished tasks between daily notes (held while scheduled later, most important first),
 * renders a ```rollover-plus``` Queue/Wins block, turns typed @dates and ! into Dataview fields,
 * moves typed checkboxes to the queue, repeats [repeat::] tasks, logs events, draws a map of them (Trail)
 * and can ask an LLM for priorities and win phrases (off by default).
 * Task line: - [ ] text %%fx: effect%% [scheduled:: 2026-12-20] [priority:: high] [repeat:: every monday]
 */
import { Plugin, Notice, moment } from "obsidian";
import { DEFAULTS } from "./defaults";
import { parseLine, parseTasks, rebuildBody, completedLines, splitSubtasks } from "./markdown";
import { nextOccurrence, parseTokens } from "./dates";
import { withNotes } from "./notes";
import { withRollover } from "./rollover";
import { withHistory, winId } from "./history";
import { withSync, mergeState } from "./sync";
import { withDevice } from "./device";
import { blockGuard, leaveBlock } from "./block-guard";
import { withQueue } from "./queue";
import { withFullList } from "./full-list";
import { withCapture } from "./capture";
import { withQuickCapture } from "./quick-capture";
import { withGraph } from "./graph";
import { findDuplicates, withDuplicates } from "./duplicates";
import { withTrailHistory } from "./trail-history";
import { withGraphNames } from "./graph-names";
import { withRegenerate } from "./regenerate";
import { labelOf } from "./graph-view";
import { buildGraph, tidyGraph } from "./graph-data";
import { GRAPH_PROMPT, categorize, classify, subjectId, topicPath } from "./categories";
import { checkEndpoint } from "./endpoint";
import { withTagEdits } from "./tag-edits";
import { takeBack } from "./diff";
import { detectCommand, matchTask, matchTasks } from "./commands";
import { LLM, PROVIDERS, short } from "./llm";
import { RolloverSettingTab } from "./settings";

class RolloverPlusNextPlugin extends withQuickCapture(withDuplicates(withTrailHistory(withGraphNames(withRegenerate(withTagEdits(withGraph(withCapture(withFullList(withQueue(withHistory(withSync(withDevice(withRollover(withNotes(Plugin))))))))))))))) {
  async onload() {
    const data = await this.loadData(); // null: a new install, no data.json yet
    const { _state, features, ...saved } = data || {};
    const { rotateWins } = saved; // 5.5.0: minutes
    delete saved.rotateWins;
    this.settings = { ...DEFAULTS, ...(rotateWins === 0 && { winSeconds: 0 }), ...saved };
    // 4.0 kept its toggles in `features`; 1.0 kept its options in `settings`. Newer flat keys win.
    for (const [k, v] of Object.entries({ ...saved.settings, ...features })) if (k in DEFAULTS && !(k in saved)) this.settings[k] = v;
    // An install that saved data without the key had typed commands on: write that down, so a later default can't change it.
    if (data && !("futureCommands" in saved) && !("futureCommands" in { ...saved.settings, ...features })) {
      this.settings.futureCommands = true;
      await this.saveData({ ...data, futureCommands: true }).catch((error) => console.warn("Rollover Plus Next: could not save settings", error)); // kept next time anyway
    }
    this.state = { skips: {}, wins: [], events: [], links: {}, topics: {}, names: {}, pairs: {}, ..._state };
    for (const w of this.state.wins) w.id ||= winId(); // 5.x wins had no id
    this.loadDevice(saved, PROVIDERS[this.settings.llmProvider]?.endpoint); // the LLM address and key: this device's own; only the chosen provider's address is trusted unasked
    this.retireCliBridge(saved, PROVIDERS[this.settings.llmProvider]);
    this.savedSettings = structuredClone(this.settings);
    this.restoreLocal();
    this.llm = new LLM(() => this.settings, { confirmEndpoint: () => this.confirmEndpoint((id) => PROVIDERS[id]?.label || id) });
    this.renderers = new Set();
    this.winLists = new Map(); // list element → how to draw it
    this.winTurn = 0;
    this.unfolded = new Set(); // tasks whose subtasks are shown in the full list
    this.places = new WeakMap(); // block → how far its lists are scrolled
    this.sortedAt = {}; // when the order of a list was changed
    this.focused = this.focusedWin = null; // the only task or win a block shows, with its subtasks
    this.winsTurnedAt = Date.now();
    this.registerInterval?.(window.setInterval(() => this.autoTurnWins(), 1000));
    this.lineCounts = new WeakMap();
    this.doneSeen = new Map();
    this.busy = false;

    this.addSettingTab(new RolloverSettingTab(this.app, this));
    const renderBlock = async (src, el) => {
      const limit = Math.min(99, Math.max(1, Number(src.match(/limit:\s*(\d+)/i)?.[1] || this.settings.queueLimit)));
      // A press on the block works the Inbox; the editor must not put its cursor here.
      for (const type of ["mousedown", "click"]) el.addEventListener(type, (e) => e.stopPropagation());
      const entry = { el, fn: () => this.renderQueue(el, limit) };
      this.renderers.add(entry);
      await this.renderQueue(el, limit, true);
    };
    for (const lang of ["rollover-plus", "rollover-plus-next"]) this.registerMarkdownCodeBlockProcessor(lang, renderBlock);

    const opened = (file) => {
      void this.autoRollover(file);
      void this.snapshotDone(file);
    };
    this.registerEvent(this.app.workspace.on("file-open", opened));
    this.app.workspace.onLayoutReady(() => { opened(this.app.workspace.getActiveFile()); this.dailyVersion(); });
    this.registerCapture();
    this.registerEditorExtension?.(blockGuard());
    for (const event of ["file-open", "layout-change"]) {
      // editor.cm is private: if an update removes or changes it, the cursor is simply left where it is.
      this.registerEvent(this.app.workspace.on(event, () => window.setTimeout(() => { try { leaveBlock(this.app.workspace.activeEditor?.editor?.cm); } catch { /* see above */ } }, 0)));
    }
    this.registerEvent(this.app.vault.on("modify", (file) => {
      if (!this.renderers.size || (file.path !== this.dailyNote(moment())?.path && file.path !== this.taskFilePath())) return;
      window.clearTimeout(this.refreshTimer);
      this.refreshTimer = window.setTimeout(() => this.refresh(), 300);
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
    this.registerInboxCommands();
    this.registerQuickCapture();
    this.registerGraph();
  }

  onunload() {
    window.clearTimeout(this.refreshTimer);
    if (this.saveTimer) void this.save();
  }

  // One rollover-type operation at a time; failures end in a notice.
  async run(name, fn) {
    if (this.busy) return new Notice("Rollover Plus Next is already moving tasks.");
    this.busy = true;
    try { return await fn(); }
    catch (error) {
      console.error(`Rollover Plus Next: ${name} failed`, error);
      new Notice(`Rollover Plus Next: ${name} failed. Source tasks were kept unless the destination was already saved.`, 8000);
    } finally { this.busy = false; }
  }
}

RolloverPlusNextPlugin.helpers = {
  splitSubtasks, parseTasks, parseLine, parseTokens, nextOccurrence, rebuildBody, completedLines,
  detectCommand, matchTask, matchTasks, buildGraph, tidyGraph, findDuplicates, classify, categorize, subjectId, topicPath, GRAPH_PROMPT, PROVIDERS, mergeState, short, blockGuard, takeBack, labelOf, checkEndpoint,
};
export default RolloverPlusNextPlugin;
