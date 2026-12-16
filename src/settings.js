import { PluginSettingTab, Setting, TFile, normalizePath } from "obsidian";
import { splitLines, headingLevels } from "./markdown";
import { DATE_LANGUAGES } from "./date-words";
import { GRAPH_PROMPT } from "./categories";
import { PROVIDERS, WIN_TONES } from "./llm";
import { keyFor, keysOf } from "./device";
import { checkEndpoint } from "./endpoint";

export class RolloverSettingTab extends PluginSettingTab {
  constructor(app, plugin) {
    super(app, plugin);
    this.plugin = plugin;
    this.typed = {}; // text settings not saved yet
  }

  // Saved once typing pauses, not per letter: half a path must not be used as a path.
  saveLater(key, value) {
    this.typed[key] = value;
    clearTimeout(this.typedTimer);
    this.typedTimer = setTimeout(() => void this.saveTyped(), 800);
  }

  async saveTyped() {
    clearTimeout(this.typedTimer);
    if (!Object.keys(this.typed).length) return;
    Object.assign(this.plugin.settings, this.typed);
    this.typed = {};
    await this.plugin.save();
    this.plugin.refresh();
    this.warnAboutFolder();
  }

  // Without its folder no daily note is found, and the plugin looks broken.
  warnAboutFolder() {
    const missing = this.plugin.missingDailyFolder();
    const advice = missing?.instead == null ? "" : ` Leave this blank to use ${missing.instead ? `"${missing.instead}"` : "the main folder of the vault"}.`;
    this.folderWarning?.setText(missing ? `There is no folder "${missing.folder}", so no daily notes are found.${advice}` : "");
  }

  hide() {
    void this.saveTyped();
    super.hide?.();
  }

  async templateHeadings() {
    const { template } = this.plugin.dailyConfig();
    if (!template) return [];
    const file = this.app.metadataCache.getFirstLinkpathDest(template, "")
      || this.app.vault.getAbstractFileByPath(normalizePath(template.endsWith(".md") ? template : `${template}.md`));
    if (!(file instanceof TFile)) return [];
    const { lines } = splitLines(await this.app.vault.read(file));
    const levels = headingLevels(lines);
    return [...new Set(lines.filter((_, i) => levels[i]).map((l) => l.trim()))];
  }

  async display() {
    await this.saveTyped();
    const headings = await this.templateHeadings();
    const s = this.plugin.settings;
    const el = this.containerEl;
    el.empty();
    const save = async (key, value) => {
      s[key] = value;
      await this.plugin.save();
      this.plugin.syncRibbon();
      this.plugin.refresh();
    };
    const toggle = (key, name, desc) => new Setting(el).setName(name).setDesc(desc)
      .addToggle((t) => t.setValue(Boolean(s[key])).onChange((v) => save(key, v)));
    const text = (key, name, desc, parse = (v) => v.trim(), placeholder = "") => new Setting(el).setName(name).setDesc(desc)
      .addText((t) => {
        t.setPlaceholder(placeholder).setValue(String(s[key] ?? "")).onChange((v) => this.saveLater(key, parse(v)));
        t.inputEl.addEventListener("change", () => void this.saveTyped()); // Enter, or leaving the field
      });
    const dropdown = (key, name, desc, options, then) => new Setting(el).setName(name).setDesc(desc)
      .addDropdown((d) => d.addOptions(options).setValue(s[key]).onChange(async (v) => { await save(key, v); await then?.(v); }));
    const headingOptions = (selected, empty) => {
      const options = { none: empty, ...Object.fromEntries(headings.map((h) => [h, h])) };
      if (selected && !(selected in options)) options[selected] = `${selected} (saved setting)`;
      return options;
    };

    toggle("rolloverOnFileCreate", "Automatic rollover on daily note open",
      "When you open today's daily note, roll over unfinished tasks from the source below. Runs once per day.");
    dropdown("automaticRolloverSource", "Automatic rollover source",
      "Yesterday checks only yesterday's note. Past week uses the seven most recent earlier notes, even with gaps.",
      { yesterday: "Yesterday", "past-week": "Past week" });
    this.folderWarning = text("dailyNoteFolder", "Daily note folder", "Leave blank to use the Daily Notes / Periodic Notes folder.", undefined, "Use Daily Notes setting")
      .descEl.createDiv({ cls: "rp-warning" });
    this.warnAboutFolder();
    dropdown("rolloverToTodaySource", "Rollover to today source",
      "Yesterday uses the most recent earlier daily note. Past week uses the seven most recent earlier notes.",
      { "previous-note": "Yesterday", "past-week": "Past week" });
    dropdown("sourceHeading", "Roll over from heading", "Only collect unfinished tasks inside this heading.",
      headingOptions(s.sourceHeading, "All headings"));
    dropdown("templateHeading", "Roll over to heading",
      "Rolled and typed tasks go under this heading. Auto-detect uses the first heading containing 'task'; else the end of the note.",
      headingOptions(s.templateHeading, "Auto-detect Tasks heading"));
    toggle("deleteOnComplete", "Delete tasks from source note", "Move instead of copy. Send selection always moves.");
    toggle("removeEmptyTodos", "Remove empty tasks in rollover", "Skip empty task boxes (and clean them from the source when moving).");
    toggle("rolloverChildren", "Roll over task children", "Move indented lines beneath a task together with it.");
    text("doneStatusMarkers", "Done status markers", "Checkbox characters that mean done. [-] always means dropped.", (v) => v || "xX-");
    toggle("undoToast", "Undo link in notices", "Rollover, move and queue notices include a one-click undo.");
    toggle("holdScheduled", "Hold scheduled tasks", "A task with [scheduled:: date] later than the destination day stays put until due.");
    toggle("prioritySort", "Most important first", "Rolled tasks are ordered by [priority::]; equal ones keep their order.");

    new Setting(el).setHeading().setName("Typing");
    toggle("typeToSchedule", "Dates and priority in typed tasks",
      "After Enter: @tomorrow, @friday, @2026-12-20, @in3d, @daily and ! / !! / !!! become task fields.");
    toggle("implicitDates", "Date words without @",
      "Also read tomorrow, next friday, in 3 days, every monday, завтра, jutro, mañana, morgen, demain, מחר.");
    text("dateLanguages", "Languages for date words",
      "Comma list of language codes; add any, such as it or cs. English is always on. Fewer languages means fewer false matches.",
      (v) => v.trim() || DATE_LANGUAGES, DATE_LANGUAGES);
    toggle("futureCommands", "Typed commands for held tasks",
      "A new checkbox `cancel dentist` or `move dentist to friday` changes the matching held task instead of adding one.");
    toggle("smartPriority", "Guess high priority from words", "Typed tasks that mention rent, tax, passport, urgent and similar get high priority unless you set one.");
    toggle("moveToQueue", "Move new checkboxes to the queue",
      "A checkbox typed in note text moves under the Tasks heading of today's note. Indented subtasks stay.");
    text("captureFolders", "Capture from folders", "Blank = daily notes folder; / = whole vault; or a comma list, e.g. Journal, Inbox.", undefined, "Daily notes folder");
    toggle("splitSubtasks", "Commas make subtasks",
      "call Anna, ask about rent → task + subtask. Buy: eggs, milk, bread → Buy + 3 subtasks. 1,200 never splits.");
    toggle("recurringTasks", "Repeating tasks", "Ticking a task with [repeat:: every monday] adds its next occurrence below. Skipped when the Tasks plugin has already added it.");
    toggle("tasksHandover", "Finish tasks with the Tasks plugin",
      "When Tasks is on, ticking in the queue lets it write the dates and the next occurrence, by its own settings. Off uses the two options around this one.");
    toggle("completionStamp", "Completion date", "Finishing a task adds [completion:: date]. Repeating tasks always get it.");

    new Setting(el).setHeading().setName("Queue block");
    text("taskFile", "Task file",
      "Typed checkboxes move here and the queue reads from here, so daily notes keep only text. Blank = tasks stay under today's Tasks heading.",
      undefined, "Today's daily note");
    text("queueLimit", "Visible tasks", "Add a rollover-plus code block to your daily template; optional `limit: 4` inside.",
      (v) => Math.max(1, Math.min(99, parseInt(v, 10) || 4)));

    toggle("dashboard", "Show the block", "Off leaves rollover-plus code blocks empty.");
    toggle("winsPanel", "Wins panel", "Show finished tasks beside the queue.");
    toggle("keepWins", "Keep earlier wins", "Wins from earlier days stay in the panel under today's, with their date. A task finished several times shows once, as ×3.");
    text("winSeconds", "Rotate wins", "Seconds until the next win comes up, when not all fit. 0 = never.", (v) => { const n = parseInt(v, 10) || 0; return n > 0 ? Math.max(5, n) : 0; });
    toggle("inlineEditing", "Edit in the queue", "Click a task's text to change it. Enter saves, Escape cancels; @dates and ! work.");
    toggle("queueRotation", "Later button", "Move a task down today's queue without changing the note.");
    toggle("swipeGestures", "Swipe for later", "Swipe a task sideways to move it down. Needs the later button.");
    toggle("dropTasks", "Drop button", "Mark a task [-] so it stops rolling over.");
    toggle("completeParent", "Finish the parent with its last subtask", "Ticking the last open subtask in the queue also finishes the task above it.");
    toggle("winPhrases", "Win phrases", "Show a win's %%fx: outcome%% (or the LLM's phrase) instead of the task text.");
    toggle("tonePhrases", "Stock phrase for other wins", "Wins without an outcome show a fixed phrase in the win tone, such as Open loop closed.");
    dropdown("winTone", "Win tone", "Used by stock phrases and by the LLM.", WIN_TONES, () => this.display());
    if (s.winTone === "custom") text("customWinPrompt", "Custom win prompt", "Describes the style to the LLM.");

    new Setting(el).setHeading().setName("Event log");
    toggle("eventLog", "Record events", "Created, rolled, skipped, completed, dropped and moved tasks, kept in plugin data.");
    text("exportFolder", "Export folder", "Where the export commands write their JSON.", (v) => v.trim() || "RolloverPlus");
    toggle("graphView", "Trail", "A tab that draws your tasks, tags, wins and when tasks were added, from the event log, with a ribbon icon and commands.");
    toggle("graphTime", "Time in Trail", "Show when tasks were added: year, month, day, hour and minute. The Time button in Trail still switches it for the moment.");
    this.clearLogButton(el);

    new Setting(el).setHeading().setName("LLM");
    toggle("llm", "Use an LLM", "Suggests priority and outcome for typed tasks, describes wins, and sorts and links tasks in the graph. The text of those tasks is sent to the provider below. Off = nothing is sent.");
    dropdown("llmProvider", "Provider", "Choosing one fills in its address and model.",
      Object.fromEntries(Object.entries(PROVIDERS).map(([id, p]) => [id, p.label])), async (id) => {
        const p = PROVIDERS[id];
        Object.assign(s, { llmEndpoint: p.endpoint || "", llmEndpointFor: id, llmModel: p.model || "", llmCliCommand: p.cli || "" });
        if (s.llmParkedKey && p.endpoint && !keyFor(s.llmApiKeys, id)) { // the key from before SEC-02, picked by the person
          s.llmApiKeys = keysOf(Object.fromEntries([...Object.entries(keysOf(s.llmApiKeys)), [id, s.llmParkedKey]]));
          s.llmParkedKey = "";
        }
        await this.plugin.save();
        await this.display();
      });
    const named = text("graphLanguage", "Trail language", "Language of the names in Trail, such as Українська or Spanish. Rename everything asks the LLM to translate all tags, actions and task labels; new ones follow by themselves. English needs no LLM.",
      (v) => v.trim() || "English", "English");
    named.addButton((b) => b.setButtonText("Rename everything").onClick(async () => {
      await this.saveTyped();
      b.setDisabled(true);
      try { await this.plugin.renameGraph({ all: true }); } finally { b.setDisabled(false); }
    }));
    const rules = new Setting(el).setName("Graph prompt").setDesc("How the LLM sorts tasks into areas, expenses and subjects. The list of areas and the answer format are always added. Press Regenerate in the graph to apply it to older tasks.")
      .addTextArea((t) => {
        t.inputEl.rows = 10;
        t.setValue(s.graphPrompt || GRAPH_PROMPT).onChange((v) => this.saveLater("graphPrompt", v.trim() === GRAPH_PROMPT ? "" : v.trim()));
        t.inputEl.addEventListener("change", () => void this.saveTyped());
      })
      .addExtraButton((b) => b.setIcon("rotate-ccw").setTooltip("Back to the default").onClick(async () => { await this.saveTyped(); await save("graphPrompt", ""); await this.display(); }));
    rules.settingEl.addClass("rp-prompt");
    const provider = PROVIDERS[s.llmProvider];
    if (!provider?.endpoint) return;
    if (provider.cli) {
      dropdown("llmBridgeMode", "Connection", "The command line runner works on desktop only.",
        { http: "Local HTTP bridge", cli: "Command line" }, () => this.display());
    }
    if (provider.cli && s.llmBridgeMode === "cli") {
      text("llmCliCommand", "Command", "Use the full path if Obsidian cannot find the program. Kept on this device only; a new program is shown to you once before it runs.", undefined, provider.cli);
      return;
    }
    const address = new Setting(el).setName("Address").setDesc("Used with this provider only. Requests are encrypted unless the model runs on this computer.");
    const where = address.descEl.createDiv({ cls: "rp-endpoint" });
    const show = (v) => { // the host requests go to, as parsed; a refused address says why
      const r = checkEndpoint(v || provider.endpoint);
      where.textContent = r.ok ? `Sends to ${r.host}` : `Not sent${r.host ? ` to ${r.host}` : ""}: ${r.reason}.`;
      where.toggleClass("is-refused", !r.ok);
    };
    address.addText((t) => {
      const value = s.llmEndpointFor === s.llmProvider ? s.llmEndpoint : "";
      t.setPlaceholder(provider.endpoint).setValue(value)
        .onChange((v) => { this.saveLater("llmEndpoint", v.trim()); this.saveLater("llmEndpointFor", s.llmProvider); show(v.trim()); });
      t.inputEl.addEventListener("change", () => void this.saveTyped());
      show(value);
    });
    text("llmModel", "Model", "", undefined, provider.model);
    const id = s.llmProvider;
    new Setting(el).setName("API key").setDesc(`For ${provider.label} only; each provider has its own. Stored as plain text on this device only, not in the synced data.json. Leave blank for local models.`)
      .addText((t) => {
        t.inputEl.type = "password";
        t.setValue(keyFor(s.llmApiKeys, id)).onChange((v) => save("llmApiKeys", keysOf(Object.fromEntries([...Object.entries(keysOf(s.llmApiKeys)), [id, v.trim()]]))));
      });
  }

  // First click arms the button for three seconds, the second clears.
  clearLogButton(el) {
    let armed = null;
    new Setting(el).setName("Clear event log").setDesc("Removes all recorded events and wins, and the saved versions of Trail. This cannot be undone.")
      .addButton((b) => b.setButtonText("Clear").onClick(async () => {
        const reset = () => { armed = null; b.setButtonText("Clear"); };
        if (!armed) {
          armed = setTimeout(reset, 3000);
          return b.setButtonText("Click again to clear");
        }
        clearTimeout(armed);
        reset();
        await this.plugin.clearLog();
      }));
  }
}
