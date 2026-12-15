// Typing and ticking checkboxes in notes.
import { Notice, TFile, moment } from "obsidian";
import { isoOf } from "./defaults";
import { splitLines, markdownMask, headingLevels, getField, setField, parseLine, parseTasks, flatTasks, formatLine, rebuildBody, completedLines, splitSubtasks } from "./markdown";
import { detectCommand, matchTask } from "./commands";

const IMPORTANT_RE = /(?:^|[^\p{L}])(?:urgent|asap|rent|passport|tax(?:es)?|deadline|срочно|аренд|оплат|налог|паспорт|терміново|оренд|pilne|czynsz|podat)/iu;

export const withCapture = (Base) => class extends Base {
  async snapshotDone(file) {
    if (!(file instanceof TFile) || !this.isCaptureFile(file.path)) return;
    this.doneSeen.set(file.path, this.doneCounts(await this.app.vault.cachedRead(file)));
  }

  // key → number of finished tasks (counts, so a repeated task finished again still registers)
  doneCounts(content) {
    const counts = new Map();
    for (const t of flatTasks(parseTasks(content, this.settings.doneStatusMarkers))) {
      if (t.status !== "todo") counts.set(t.key, (counts.get(t.key) || 0) + 1);
    }
    return counts;
  }

  // Runs an editor write without re-triggering capture.
  editorWrite(editor, fn) {
    this.writing = true;
    try { fn(); } finally {
      this.writing = false;
      this.lineCounts.set(editor, editor.lineCount());
    }
  }

  editorReplace(editor, before, after) {
    let a = 0;
    while (a < before.length && a < after.length && before[a] === after[a]) a++;
    let b = before.length, c = after.length;
    while (b > a && c > a && before[b - 1] === after[c - 1]) { b--; c--; }
    editor.replaceRange(after.slice(a, c), editor.offsetToPos(a), editor.offsetToPos(b));
  }

  onEditorChange(editor, info) {
    const file = info?.file;
    if (this.writing || !(file instanceof TFile) || !this.isCaptureFile(file.path)) return;
    const count = editor.lineCount();
    const prev = this.lineCounts.get(editor);
    this.lineCounts.set(editor, count);
    const cursor = editor.getCursor();
    if (prev !== undefined && count === prev + 1 && cursor.line > 0) void this.capture(editor, file, cursor.line - 1, info);
    clearTimeout(this.scanTimer);
    this.scanTimer = setTimeout(() => void this.scanCompletions(editor, file), 500);
  }

  // The line just finished with Enter: parse @dates / ! in place, then move it under today's Tasks heading.
  async capture(editor, file, n, info = { file }) {
    if (!markdownMask(editor.getValue().split("\n"))[n]) return;
    const task = parseLine(editor.getLine(n), n, this.settings.doneStatusMarkers);
    if (!task || task.status !== "todo" || !task.title) return;
    const today = isoOf();
    const command = this.settings.futureCommands && detectCommand(task.title, today, this.settings.dateLanguages);
    if (command) {
      if (await this.runCommand(editor, file, n, task.raw, command)) return;
      if (editor.getLine(n) !== task.raw) return; // the note changed while held tasks were read
    }
    const p = this.parseTyped(task.title, today);
    if (this.settings.smartPriority && !p.priority && !task.priority && IMPORTANT_RE.test(p.title)) Object.assign(p, { priority: "high", changed: true });
    const parts = this.settings.splitSubtasks && !task.indent ? splitSubtasks(p.title) : null;
    const title = parts ? parts[0] : p.title;
    let block = [task.raw];
    if (p.changed || parts) {
      const subs = (parts || []).slice(1).map((x) => `${task.indent}    ${task.bullet} [ ] ${x}`);
      block = [formatLine(task, task.mark, rebuildBody(task.body, title, p)), ...subs];
      this.editorWrite(editor, () => editor.replaceRange(block.join("\n"), { line: n, ch: 0 }, { line: n, ch: task.raw.length }));
      if (p.scheduled > today) new Notice(`Held until ${p.scheduled}: ${title}`);
    }
    const typed = { key: title.toLowerCase(), title };
    this.log("created", typed, file, { heading: this.headingAbove(editor, n), ...(p.changed ? { scheduled: p.scheduled, priority: p.priority, repeat: p.repeat } : {}) });
    for (const sub of (parts || []).slice(1)) this.log("created", { key: sub.toLowerCase(), title: sub }, file, { parent: typed.key });
    let home = file;
    if (this.settings.moveToQueue && !task.indent) home = (await this.moveToQueue(editor, file, n, block, typed)) || file;
    if (this.llm.enabled) await this.labelTask(editor, info, home, block[0]);
  }

  headingAbove(editor, n) {
    const lines = editor.getValue().split("\n").slice(0, n);
    const at = headingLevels(lines).reduce((last, level, i) => (level ? i : last), -1);
    return at === -1 ? null : lines[at].replace(/^\s*#+\s+/, "").trim();
  }

  // Adds the LLM's priority and effect once they arrive. The task is already saved, so a slow or failed call costs nothing.
  async labelTask(editor, info, file, raw) {
    const task = parseLine(raw, 0, this.settings.doneStatusMarkers);
    if (task.priority && task.effect) return;
    const label = await this.llm.label(task.title, isoOf());
    if (!label) return;
    const body = rebuildBody(task.body, task.title, { priority: task.priority || label.priority, effect: task.effect || label.effect });
    const next = formatLine(task, task.mark, body);
    if (info.file?.path === file.path) { // still open in this editor, maybe with unsaved text
      const line = editor.getValue().split("\n").indexOf(raw);
      if (line >= 0) this.editorWrite(editor, () => editor.replaceRange(next, { line, ch: 0 }, { line, ch: raw.length }));
      return;
    }
    await this.app.vault.process(file, (c) => {
      const { lines, nl } = splitLines(c);
      const line = lines.indexOf(raw);
      if (line < 0) return c;
      lines[line] = next;
      return lines.join(nl);
    });
  }

  // Open tasks scheduled after today, soonest first, from the task file, daily notes and the open note.
  async heldTasks(file, text) {
    const today = isoOf();
    const held = [];
    for (const f of this.app.vault.getMarkdownFiles()) {
      if (f.path !== file.path && f.path !== this.taskFilePath() && !this.noteDate(f)) continue;
      const content = f.path === file.path ? text : await this.app.vault.cachedRead(f);
      for (const t of parseTasks(content, this.settings.doneStatusMarkers)) {
        if (t.status === "todo" && t.scheduled > today) held.push({ ...t, file: f });
      }
    }
    return held.sort((a, b) => a.scheduled.localeCompare(b.scheduled));
  }

  // "cancel <task>" or "move <task> to friday". True when a held task matched; the typed line is then removed.
  async runCommand(editor, file, n, raw, { mode, query, date }) {
    const target = matchTask(query, (await this.heldTasks(file, editor.getValue())).filter((t) => t.raw !== raw));
    const before = editor.getValue();
    const lines = before.split("\n");
    if (!target || lines[n] !== raw) return false;
    const cancel = mode === "cancel";
    const next = cancel ? formatLine(target, "-", setField(target.body, "cancelled", isoOf()))
      : formatLine(target, target.mark, setField(target.body, "scheduled", date));
    const changes = [{ file, content: before }];
    if (target.file.path === file.path) {
      if (lines[target.line] !== target.raw) return false;
      lines[target.line] = next;
    } else {
      const change = await this.editLine(target.file, target, [next]);
      if (!change) return true; // editLine has explained why; the typed line stays
      changes.push(change);
      if (editor.getValue() !== before) return true;
    }
    lines.splice(n, 1);
    this.editorWrite(editor, () => this.editorReplace(editor, before, lines.join("\n")));
    this.log(cancel ? "cancelled" : "scheduled", target, target.file, cancel ? {} : { scheduled: date });
    this.notify(cancel ? `Cancelled "${target.title}"` : `Moved "${target.title}" to ${date}`, changes);
    return true;
  }

  // Moves a typed task (block = its line plus any split subtasks) to the queue. Returns the note it ends up in.
  async moveToQueue(editor, file, n, block, info) {
    const before = editor.getValue();
    const { lines } = splitLines(before);
    if (lines.slice(n, n + block.length).join("\n") !== block.join("\n")) return file;
    const target = await this.queueFile();
    if (target?.path === file.path) {
      const section = this.taskSection(lines);
      if (!section || (n > section.start && n < section.end)) return file; // no heading, or already under it
      lines.splice(n, block.length);
      const after = this.insertTasks(lines.join("\n"), block).content;
      this.editorWrite(editor, () => this.editorReplace(editor, before, after));
      return file;
    }
    const dest = target || (await this.ensureDailyNote(moment()));
    let old = null;
    await this.app.vault.process(dest, (c) => ((old = c), this.insertTasks(c, block).content));
    const { lines: now } = splitLines(editor.getValue());
    if (now.slice(n, n + block.length).join("\n") === block.join("\n")) {
      now.splice(n, block.length);
      this.editorWrite(editor, () => this.editorReplace(editor, editor.getValue(), now.join("\n")));
    }
    this.log("moved", info, dest, { from: file.path });
    this.notify(`Moved to ${this.taskFilePath() ? "tasks" : "today"}: ${info.title}`, [{ file: dest, content: old }, { file, content: before }]);
    return dest;
  }

  // Newly ticked tasks: stamp [completion::], add the next [repeat::] occurrence, record the win.
  async scanCompletions(editor, file) {
    const markers = this.settings.doneStatusMarkers;
    const prev = this.doneSeen.get(file.path);
    const counts = this.doneCounts(editor.getValue());
    this.doneSeen.set(file.path, counts);
    if (!prev) return;
    const delta = new Map([...counts].map(([k, n]) => [k, n - (prev.get(k) || 0)]));
    const fresh = flatTasks(parseTasks(editor.getValue(), markers))
      .filter((t) => t.status !== "todo")
      .sort((a, b) => b.line - a.line) // bottom-up: earlier line numbers stay valid
      .filter((t) => delta.get(t.key) > 0 && delta.set(t.key, delta.get(t.key) - 1));
    const today = isoOf();
    for (const t of fresh) {
      if (editor.getLine(t.line) !== t.raw) continue;
      const replace = (lines) => this.editorWrite(editor, () =>
        editor.replaceRange(lines.join("\n"), { line: t.line, ch: 0 }, { line: t.line, ch: t.raw.length }));
      if (t.status === "done") {
        if (!t.completion) replace(completedLines(t, today, this.settings.recurringTasks && !t.indent && !this.hasNextOccurrence(editor, t), this.settings.completionStamp));
        this.addWin(file, t);
      } else if (!getField(t.body, "cancelled")) { // queue drops already carry the field and were logged
        replace([formatLine(t, t.mark, setField(t.body, "cancelled", today))]);
        this.log("dropped", t, file);
      }
    }
    this.doneSeen.set(file.path, this.doneCounts(editor.getValue()));
  }

  // The Tasks plugin adds the next occurrence itself, right above or below the ticked line.
  hasNextOccurrence(editor, task) {
    return [task.line - 1, task.line + 1].some((n) => {
      const t = n >= 0 && parseLine(editor.getLine(n), n, this.settings.doneStatusMarkers);
      return t && t.status === "todo" && t.repeat && t.key === task.key;
    });
  }
};
