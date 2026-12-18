// Typing and ticking checkboxes in notes.
import { Notice, TFile, moment } from "obsidian";
import { isoOf } from "./defaults";
import { splitLines, markdownMask, getField, setField, parseLine, parseTasks, flatTasks, formatLine, rebuildBody, completedLines, splitSubtasks } from "./markdown";
import { parseTokens } from "./dates";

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
    if (prev !== undefined && count === prev + 1 && cursor.line > 0) void this.capture(editor, file, cursor.line - 1);
    clearTimeout(this.scanTimer);
    this.scanTimer = setTimeout(() => void this.scanCompletions(editor, file), 500);
  }

  // The line just finished with Enter: parse @dates / ! in place, then move it under today's Tasks heading.
  async capture(editor, file, n) {
    if (!markdownMask(editor.getValue().split("\n"))[n]) return;
    const task = parseLine(editor.getLine(n), n, this.settings.doneStatusMarkers);
    if (!task || task.status !== "todo" || !task.title) return;
    const today = isoOf();
    const p = this.settings.typeToSchedule ? parseTokens(task.title, today) : { title: task.title, changed: false };
    const parts = this.settings.splitSubtasks && !task.indent ? splitSubtasks(p.title) : null;
    const title = parts ? parts[0] : p.title;
    let block = [task.raw];
    if (p.changed || parts) {
      const subs = (parts || []).slice(1).map((x) => `${task.indent}    ${task.bullet} [ ] ${x}`);
      block = [formatLine(task, task.mark, rebuildBody(task.body, title, p)), ...subs];
      this.editorWrite(editor, () => editor.replaceRange(block.join("\n"), { line: n, ch: 0 }, { line: n, ch: task.raw.length }));
      if (p.scheduled > today) new Notice(`Held until ${p.scheduled}: ${title}`);
    }
    const info = { key: title.toLowerCase(), title };
    this.log("created", info, file, p.changed ? { scheduled: p.scheduled, priority: p.priority, repeat: p.repeat } : {});
    if (this.settings.moveToQueue && !task.indent) await this.moveToQueue(editor, file, n, block, info);
  }

  // Moves a typed task (block = its line plus any split subtasks) to the queue.
  async moveToQueue(editor, file, n, block, info) {
    const before = editor.getValue();
    const { lines } = splitLines(before);
    if (lines.slice(n, n + block.length).join("\n") !== block.join("\n")) return;
    const target = await this.queueFile();
    if (target?.path === file.path) {
      const section = this.taskSection(lines);
      if (!section || (n > section.start && n < section.end)) return; // no heading, or already under it
      lines.splice(n, block.length);
      const after = this.insertTasks(lines.join("\n"), block).content;
      return this.editorWrite(editor, () => this.editorReplace(editor, before, after));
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
        if (!t.completion) replace(completedLines(t, today, this.settings.recurringTasks && !t.indent));
        this.addWin(file, t);
      } else if (!getField(t.body, "cancelled")) { // queue drops already carry the field and were logged
        replace([formatLine(t, t.mark, setField(t.body, "cancelled", today))]);
        this.log("dropped", t, file);
      }
    }
    this.doneSeen.set(file.path, this.doneCounts(editor.getValue()));
  }
};
