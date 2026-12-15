import { PluginSettingTab, Setting, TFile, normalizePath } from "obsidian";
import { splitLines, headingLevels } from "./markdown";

export class RolloverSettingTab extends PluginSettingTab {
  constructor(app, plugin) {
    super(app, plugin);
    this.plugin = plugin;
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
    const headings = await this.templateHeadings();
    const s = this.plugin.settings;
    const el = this.containerEl;
    el.empty();
    const save = async (key, value) => { s[key] = value; await this.plugin.save(); this.plugin.refresh(); };
    const toggle = (key, name, desc) => new Setting(el).setName(name).setDesc(desc)
      .addToggle((t) => t.setValue(Boolean(s[key])).onChange((v) => save(key, v)));
    const text = (key, name, desc, parse = (v) => v.trim(), placeholder = "") => new Setting(el).setName(name).setDesc(desc)
      .addText((t) => t.setPlaceholder(placeholder).setValue(String(s[key] ?? "")).onChange((v) => save(key, parse(v))));
    const dropdown = (key, name, desc, options) => new Setting(el).setName(name).setDesc(desc)
      .addDropdown((d) => d.addOptions(options).setValue(s[key]).onChange((v) => save(key, v)));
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
    text("dailyNoteFolder", "Daily note folder", "Leave blank to use the Daily Notes / Periodic Notes folder.", undefined, "Use Daily Notes setting");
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
    toggle("holdScheduled", "Hold scheduled tasks", "A task with [scheduled:: date] later than the destination day stays put until due.");
    toggle("prioritySort", "Most important first", "Rolled tasks are ordered by [priority::]; equal ones keep their order.");

    new Setting(el).setHeading().setName("Typing");
    toggle("typeToSchedule", "Dates and priority in typed tasks",
      "After Enter: @tomorrow, @friday, @2026-12-20, @daily, ! / !! / !!!, and words like завтра, jutro, מחר, next friday, in 3 days, every monday.");
    toggle("moveToQueue", "Move new checkboxes to the queue",
      "A checkbox typed in note text moves under the Tasks heading of today's note. Indented subtasks stay.");
    text("captureFolders", "Capture from folders", "Blank = daily notes folder; / = whole vault; or a comma list, e.g. Journal, Inbox.", undefined, "Daily notes folder");
    toggle("splitSubtasks", "Commas make subtasks",
      "call Anna, ask about rent → task + subtask. Buy: eggs, milk, bread → Buy + 3 subtasks. 1,200 never splits.");
    toggle("recurringTasks", "Repeating tasks", "Ticking a task with [repeat:: every monday] adds its next occurrence below.");

    new Setting(el).setHeading().setName("Queue block");
    text("taskFile", "Task file",
      "Typed checkboxes move here and the queue reads from here, so daily notes keep only text. Blank = tasks stay under today's Tasks heading.",
      undefined, "Today's daily note");
    text("queueLimit", "Visible tasks", "Add a rollover-plus code block to your daily template; optional `limit: 4` inside.",
      (v) => Math.max(1, Math.min(99, parseInt(v, 10) || 4)));

    new Setting(el).setHeading().setName("Event log");
    toggle("eventLog", "Record events", "Created, rolled, skipped, completed, dropped and moved tasks, kept in plugin data.");
    text("exportFolder", "Export folder", "Where the export command writes its JSON.", (v) => v.trim() || "RolloverPlus");
  }
}
