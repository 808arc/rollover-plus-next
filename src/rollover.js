// Headings, the collect → insert → remove pipeline and the rollover commands.
import { Notice, TFile, moment } from "obsidian";
import { count, isoOf } from "./defaults";
import { splitLines, headingLevels, rank, parseTasks, parseLine, flatTasks } from "./markdown";

export const withRollover = (Base) => class extends Base {
  // Heading index by exact/normalized name; with `taskFallback`, the first heading containing "task(s)".
  findHeading(lines, wanted, taskFallback) {
    const levels = headingLevels(lines);
    const clean = (h) => h.trim().replace(/^#+\s+/, "").replace(/[\uFE0E\uFE0F]/g, "").replace(/[:\s]+$/, "").toLowerCase();
    const w = (wanted || "").trim();
    let i = w && w !== "none" ? lines.findIndex((l, k) => levels[k] && (l.trim() === w || clean(l) === clean(w))) : -1;
    if (i === -1 && taskFallback) i = lines.findIndex((l, k) => levels[k] && /(?:^|[^\p{L}])tasks?(?:[^\p{L}]|$)/iu.test(clean(l)));
    return i === -1 ? null : { index: i, levels };
  }

  // Where moved tasks go: the line before the next heading after the Tasks heading.
  taskSection(lines) {
    const h = this.findHeading(lines, this.settings.templateHeading, true);
    if (!h) return null;
    const next = h.levels.findIndex((lv, k) => k > h.index && lv > 0);
    return { start: h.index, end: next === -1 ? lines.length : next };
  }

  insertTasks(content, newLines, { mergeParent = false } = {}) {
    const { lines, nl } = splitLines(content);
    if (mergeParent && newLines.length > 1) {
      const parent = parseLine(newLines[0], 0, this.settings.doneStatusMarkers);
      const subs = newLines.slice(1);
      if (parent && parent.status === "todo" && parent.title && subs.every((l) => l.search(/\S/) > parent.indent.length)) {
        const allTasks = parseTasks(content, this.settings.doneStatusMarkers);
        const matches = allTasks.filter((t) => !t.indent && t.status === "todo" && t.key === parent.key);
        if (matches.length === 1) {
          const target = matches[0];
          const childIndent = target.children[0]?.indent || `${target.indent}    `;
          const baseIndentLen = Math.min(...subs.map((l) => l.search(/\S/)));
          const reindented = subs.map((l) => childIndent + l.slice(baseIndentLen));
          lines.splice(target.end + 1, 0, ...reindented);
          return { content, after: lines.join(nl), found: true, merged: true, target };
        }
      }
    }
    const section = this.taskSection(lines);
    let at = section ? section.end : lines.length;
    const floor = section ? section.start + 1 : 0;
    while (at > floor && /^\s*(?:[-*+] \[\s*\]\s*)?$/.test(lines[at - 1])) lines.splice(--at, 1); // blanks + bare template boxes
    lines.splice(at, 0, ...newLines);
    if (section && at + newLines.length < lines.length) lines.splice(at + newLines.length, 0, "");
    return { content, after: lines.join(nl), found: Boolean(section), merged: false };
  }

  // Writes tasks into a note. Returns the undo change; `found` = the note has a Tasks heading.
  async addTasks(file, newLines, opts) {
    let change = null;
    await this.app.vault.process(file, (c) => (change = { file, ...this.insertTasks(c, newLines, opts) }).after);
    return change;
  }

  removeBlocks(content, blocks) {
    const { lines, nl } = splitLines(content);
    const drop = new Set(blocks.flatMap((b) => Array.from({ length: b.end - b.line + 1 }, (_, k) => b.line + k)));
    const out = [];
    let seam = false;
    lines.forEach((line, i) => {
      if (drop.has(i)) { seam = true; return; }
      if (seam && !line.trim() && (!out.length || !out[out.length - 1].trim())) return; // no double blank at a seam
      seam = false;
      out.push(line);
    });
    return out.join(nl);
  }

  // Open tasks to roll toward `destIso` (null = no hold), as blocks with their lines.
  collect(content, destIso, range = null) {
    const s = this.settings;
    const { lines } = splitLines(content);
    const all = parseTasks(content, s.doneStatusMarkers);
    let tasks = all.filter((t) => t.status === "todo");
    if (range) {
      // A nested task selected on its own moves with its deeper lines; a selected parent covers its children.
      let covered = -1;
      tasks = flatTasks(all).filter((t) => t.status === "todo" && t.line >= range.from && t.line <= range.to).flatMap((t) => {
        if (t.line <= covered) return [];
        let end = t.end;
        while (end + 1 < lines.length && lines[end + 1].search(/\S/) > t.indent.length) end++;
        covered = end;
        return [{ ...t, end }];
      });
    } else if (s.sourceHeading && s.sourceHeading !== "none") {
      const h = this.findHeading(lines, s.sourceHeading, false);
      if (!h) return [];
      const next = h.levels.findIndex((lv, k) => k > h.index && lv > 0 && lv <= h.levels[h.index]);
      tasks = tasks.filter((t) => t.line > h.index && (next === -1 || t.end < next));
    }
    if (destIso && s.holdScheduled) tasks = tasks.filter((t) => !t.scheduled || t.scheduled <= destIso);
    return tasks.map((t) => {
      const end = s.rolloverChildren || range ? t.end : t.line;
      const own = lines.slice(t.line, end + 1);
      return { ...t, end, lines: range ? own.map((l) => (l.startsWith(t.indent) ? l.slice(t.indent.length) : l)) : own };
    });
  }

  // Destination is written first, then each source: a failure never loses a task.
  // sources: [{file, content, blocks, write?(next) → bool}]
  async moveBlocks(sources, dest, { forceDelete = false, stripTomorrow = false } = {}) {
    const s = this.settings;
    const remove = forceDelete || s.deleteOnComplete;
    const isEmpty = (b) => !b.title && b.lines.slice(1).every((l) => !l.trim());
    const moved = sources.flatMap((src) => src.blocks).filter((b) => !(s.removeEmptyTodos && isEmpty(b)));
    const result = { moved: moved.length, empty: 0, found: true, kept: false, removed: remove, changes: [] };
    result.empty = sources.reduce((n, src) => n + src.blocks.length, 0) - moved.length;
    if (s.prioritySort) moved.sort((a, b) => rank(b.priority) - rank(a.priority)); // stable
    if (stripTomorrow) for (const b of moved) b.lines[0] = b.lines[0].replace(/^(\s*[*+-] \[[^\]]*\]\s*)(?:tomorrow|tmrw)(?:\s*[:,-]\s*|\s+)/i, "$1");
    if (sources.some((src) => src.file.path === dest?.path)) throw new Error("Source and destination are the same note.");
    try {
      if (moved.length) {
        const change = await this.addTasks(dest, moved.flatMap((b) => b.lines));
        result.found = change.found;
        result.changes.push(change);
      }
      for (const src of remove ? sources : []) {
        const next = this.removeBlocks(src.content, src.blocks);
        const ok = src.write ? await src.write(next) : await this.writeIfUnchanged(src.file, src.content, next);
        if (ok) result.changes.push({ file: src.file, content: src.content, after: next });
        else result.kept = true;
      }
    } catch (error) {
      if (result.changes.length) this.notify("Rollover Plus Next: rollover stopped halfway.", result.changes);
      throw error;
    }
    for (const b of moved) this.log("rolled", b, dest, { from: sources.find((src) => src.blocks.includes(b))?.file.path });
    return result;
  }

  async writeIfUnchanged(file, expected, next) {
    let ok = false;
    await this.app.vault.process(file, (c) => (c === expected ? ((ok = true), next) : c));
    return ok;
  }

  report(r, label) {
    const parts = [];
    if (r.moved && !r.found) parts.push(`No task heading in ${label}'s note: added at the end.`);
    if (r.moved) parts.push(`${count(r.moved, "task")} rolled over to ${label}.`);
    if (r.empty) parts.push(`${count(r.empty, "empty task")} ${r.removed ? "removed" : "skipped"}.`);
    if (r.kept) parts.push("A source note changed meanwhile, so its tasks were kept there.");
    if (parts.length) this.notify(parts.join("\n"), r.changes);
  }

  // ------------------------------------------------------------ rollover paths
  async sourcesFrom(files, destIso) {
    const out = [];
    for (const file of files) {
      const content = await this.app.vault.read(file);
      const blocks = this.collect(content, destIso);
      if (blocks.length) out.push({ file, content, blocks });
    }
    return out;
  }

  async rolloverToToday(count = this.settings.rolloverToTodaySource === "past-week" ? 7 : 1) {
    const dest = this.taskFilePath() ? await this.queueFile() : this.dailyNote(moment());
    if (!dest) return new Notice("Rollover Plus Next: create or open today's daily note first.");
    const sources = await this.sourcesFrom(this.notesBefore(moment(), count), isoOf());
    if (!sources.length) return new Notice("Rollover Plus Next: no unfinished tasks in earlier daily notes.");
    this.report(await this.moveBlocks(sources, dest), this.taskFilePath() ? "the task file" : "today");
  }

  async autoRollover(file) {
    const s = this.settings;
    if (!s.rolloverOnFileCreate || this.busy || !(file instanceof TFile)) return;
    const todayNote = this.dailyNote(moment());
    const day = isoOf();
    if (todayNote?.path !== file.path || (s.lastAutomaticRollover?.day === day && s.lastAutomaticRollover.path === file.path)) return;
    const notes = s.automaticRolloverSource === "past-week"
      ? this.notesBefore(moment(), 7)
      : [this.dailyNote(moment().subtract(1, "day"))].filter(Boolean);
    await this.run("Automatic rollover", async () => {
      const sources = await this.sourcesFrom(notes, day);
      if (!sources.length) return;
      const dest = this.taskFilePath() ? await this.queueFile() : todayNote;
      try { this.report(await this.moveBlocks(sources, dest), this.taskFilePath() ? "the task file" : "today"); }
      finally {
        s.lastAutomaticRollover = { day, path: file.path }; // never twice a day, even after a partial write
        await this.save();
      }
    });
  }

  async rolloverToTomorrow() {
    const src = this.dailyNote(moment());
    if (!src) return new Notice("Rollover Plus Next: no daily note for today.");
    const tomorrow = moment().add(1, "day");
    const sources = await this.sourcesFrom([src], isoOf(tomorrow));
    if (!sources.length) return new Notice("Rollover Plus Next: no unfinished tasks in today's note.");
    const dest = await this.ensureDailyNote(tomorrow);
    this.report(await this.moveBlocks(sources, dest, { stripTomorrow: true }), "tomorrow");
  }

  selectedBlocks(editor) {
    const from = editor.getCursor("from");
    const to = editor.getCursor("to");
    const last = to.line > from.line && to.ch === 0 ? to.line - 1 : to.line;
    return this.collect(editor.getValue(), null, { from: from.line, to: last });
  }

  async sendSelection(editor, file) {
    const content = editor.getValue();
    const blocks = this.selectedBlocks(editor);
    if (!blocks.length) return new Notice("Rollover Plus Next: put the cursor on an unfinished task, or select some.");
    const tomorrow = moment().add(1, "day");
    const dest = await this.ensureDailyNote(tomorrow);
    if (dest.path === file.path) return new Notice("Rollover Plus Next: these tasks are already in tomorrow's note.");
    const write = async (next) => {
      if (editor.getValue() !== content) return false;
      this.editorReplace(editor, content, next);
      return true;
    };
    this.report(await this.moveBlocks([{ file, content, blocks, write }], dest, { forceDelete: true, stripTomorrow: true }), "tomorrow");
  }
};
