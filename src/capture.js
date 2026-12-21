// Typing and ticking checkboxes in notes.
import { Notice, TFile, moment } from "obsidian";
import { count, isoOf } from "./defaults";
import { splitLines, markdownMask, headingLevels, getField, setField, parseLine, parseTasks, flatTasks, formatLine, rebuildBody, completedLines, splitSubtasks, locate } from "./markdown";
import { detectCommand, fitTasks } from "./commands";
import { takeBang } from "./dates";
import { pick } from "./pick";

const IMPORTANT_RE = /(?:^|[^\p{L}])(?:urgent|asap|rent|passport|tax(?:es)?|deadline|срочно|аренд|оплат|налог|паспорт|терміново|оренд|pilne|czynsz|podat)/iu;

export const withCapture = (Base) => class extends Base {
  registerCapture() {
    this.captures = Promise.resolve(); // one at a time, so a move never works with stale line numbers
    this.fresh = null; // {editor, info, line}: a new checkbox the cursor is still on
    this.lastLine = null; // {editor, line, text} before the current edit
    this.restored = new Map(); // path → text an undo wrote into the note: an open editor that shows it again is not typing
    const { workspace } = this.app;
    this.registerDailyIndex(); // where typed commands look for held tasks
    this.registerEvent(workspace.on("editor-change", (editor, info) => this.onEditorChange(editor, info)));
    this.registerEvent(workspace.on("editor-selection-change", (editor) => this.onCursorMove(editor)));
    // Leaving the editor (another note, the keyboard closed) also finishes a checkbox. Switching apps does not.
    this.registerDomEvent(document, "focusout", (e) => {
      if (e.target?.closest?.(".cm-content") && document.hasFocus()) { this.finishFresh(); this.finishEdited({ left: true }); }
    });
    // The task is moved after the Enter key is released: plugins that react to the release still see its line.
    this.registerDomEvent(document, "keydown", (e) => {
      if (e.key !== "Enter" || this.enterUp) return;
      this.enterUp = new Promise((resolve) => {
        this.releaseEnter = () => { this.enterUp = this.releaseEnter = null; resolve(); };
      });
      window.setTimeout(this.releaseEnter, 400);
    }, { capture: true });
    this.registerDomEvent(document, "keyup", (e) => { if (e.key === "Enter" && this.releaseEnter) window.setTimeout(this.releaseEnter, 0); });
  }

  queueCapture(editor, file, n, info) {
    const raw = editor.getLine(n);
    const enterUp = this.enterUp;
    this.captures = this.captures.then(async () => {
      await enterUp;
      const at = info.file?.path === file.path ? locate(editor.getValue().split("\n"), [raw], n) : -1;
      if (at >= 0) await this.capture(editor, file, at, info);
    }).catch((error) => console.error("Rollover Plus Next: capture failed", error));
  }

  taskAt(editor, n) { return parseLine(editor.getLine(n), n, this.settings.doneStatusMarkers); }

  // Notices checkboxes as they come into being: an empty box, or a line that was plain text a moment ago.
  trackFresh(editor, info, line, added) {
    const last = this.lastLine;
    const task = this.taskAt(editor, line);
    if (this.fresh && this.fresh.editor !== editor) this.fresh = null;
    if (!task || task.status !== "todo") {
      if (this.fresh?.line === line) this.fresh = null;
    } else if (!task.title) this.fresh = { editor, info, line };
    else if (added === 0 && last?.editor === editor && last.line === line && !parseLine(last.text, line, "")) this.fresh = { editor, info, line };
    else if (added === 1 && this.fresh?.line === line - 1 && this.taskAt(editor, line - 1)?.title === "") this.fresh.line = line; // Enter before the text
    this.lastLine = { editor, line, text: editor.getLine(line) };
  }

  onCursorMove(editor) {
    if (this.writing) return;
    const { line } = editor.getCursor();
    if (this.fresh?.editor === editor && this.fresh.line !== line) this.finishFresh();
    const edited = this.edited;
    if (edited?.editor === editor && (edited.line !== line || edited.info.file?.path !== edited.file.path)) this.finishEdited();
    this.lastLine = { editor, line, text: editor.getLine(line) };
  }

  finishFresh() {
    const { editor, info, line } = this.fresh || {};
    this.fresh = null;
    if (info?.file && this.taskAt(editor, line)?.title) this.queueCapture(editor, info.file, line, info);
  }

  // UX-19: a task edited in the note gets its `!` marker read once the cursor leaves the line, or focus leaves the
  // editor (`left`), in place: the marker leaves the title and sets [priority:: …]. Runs after any capture of the same
  // line, which wins. Only a line the user typed on; while they may still type (focus in the editor, cursor on the
  // line) it is left alone. Another note opened in the editor, or the note closed: the edited note's file is changed.
  finishEdited({ left = false } = {}) {
    const { editor, info, line, file, raw } = this.edited || {};
    this.edited = null;
    const markers = this.settings.doneStatusMarkers;
    if (!file || !this.settings.typeToSchedule || !takeBang(parseLine(raw, line, markers)?.title || "").priority) return;
    this.captures = this.captures.then(async () => {
      const here = info.file?.path === file.path; // still shown in this editor, maybe with unsaved text
      const lines = here ? editor.getValue().split("\n") : splitLines(await this.app.vault.read(file)).lines;
      const at = locate(lines, [raw], line);
      if (at < 0 || !markdownMask(lines)[at] || (here && !left && editor.getCursor().line === at)) return;
      const task = parseLine(lines[at], at, markers);
      if (!task || task.status !== "todo") return;
      const { text, priority } = takeBang(task.title);
      if (!priority || !text) return;
      const next = formatLine(task, task.mark, rebuildBody(task.body, text, { priority }));
      if (here) this.editorWrite(editor, () => editor.replaceRange(next, { line: at, ch: 0 }, { line: at, ch: raw.length }));
      else if (!(await this.replaceLine(file, task, [next]))) return;
      this.log("edited", { key: text.toLowerCase(), title: text }, file, { was: task.key, priority });
    }).catch((error) => console.error("Rollover Plus Next: priority failed", error));
  }

  async snapshotDone(file) {
    if (!(file instanceof TFile) || !this.isCaptureFile(file.path)) return;
    this.doneSeen.set(file.path, this.doneCounts(await this.app.vault.cachedRead(file)));
  }

  // key → number of finished tasks (counts, so a repeated task finished again still registers); "\n" + key → open ones
  doneCounts(content) {
    const counts = new Map();
    for (const t of flatTasks(parseTasks(content, this.settings.doneStatusMarkers))) {
      const k = t.status === "todo" ? `\n${t.key}` : t.key;
      counts.set(k, (counts.get(k) || 0) + 1);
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
    const added = prev === undefined ? 0 : count - prev;
    // UNDO-01: Undo puts a typed line back in its note; the open editor reloads it, and that is not a new line to capture.
    const reloaded = this.restored.has(file.path) && this.restored.get(file.path) === editor.getValue();
    if (reloaded) this.restored.delete(file.path);
    if (added === 1 && !reloaded && cursor.line > 0 && this.taskAt(editor, cursor.line - 1)?.title) {
      this.fresh = null;
      this.queueCapture(editor, file, cursor.line - 1, info);
    }
    const last = this.lastLine; // the cursor line as it was: only a line the user typed on counts as edited
    if (last?.editor === editor && last.line === cursor.line && last.text !== editor.getLine(cursor.line)) {
      this.edited = { editor, info, line: cursor.line, file, raw: editor.getLine(cursor.line) }; // file and text kept for a note switch
    }
    this.trackFresh(editor, info, cursor.line, added);
    window.clearTimeout(this.scanTimer);
    this.scanTimer = window.setTimeout(() => { if (info.file?.path === file.path) void this.scanCompletions(editor, file); }, 500); // the pane may show another note by then
  }

  // The line just finished with Enter: parse @dates / ! in place, then move it under today's Tasks heading.
  async capture(editor, file, n, info = { file }) {
    if (!markdownMask(editor.getValue().split("\n"))[n]) return;
    const task = this.taskAt(editor, n);
    if (!task || task.status !== "todo" || !task.title) return;
    const today = isoOf();
    const command = this.settings.futureCommands && detectCommand(task.title, today, this.settings.dateLanguages);
    if (command) {
      if (await this.runCommand(editor, file, n, task.raw, command, info)) return;
      n = info.file?.path === file.path ? locate(editor.getValue().split("\n"), [task.raw], n) : -1;
      if (n < 0) return; // the note changed while held tasks were read
    }
    const typed = this.typedBlock(task, today);
    const { block } = typed;
    if (!task.indent && typed.subs.length > 0 && (!this.settings.moveToQueue || (await this.queueFile(false))?.path === file.path)) {
      const before = editor.getValue();
      const { lines, nl } = splitLines(before);
      lines.splice(n, 1);
      const withoutTyped = lines.join(nl);
      const result = this.insertTasks(withoutTyped, block, { mergeParent: true });
      if (result.merged) {
        this.editorWrite(editor, () => this.editorReplace(editor, before, result.after));
        for (const sub of typed.subs) this.log("created", { key: sub.toLowerCase(), title: sub }, file, { parent: typed.key });
        this.notify(`Added ${count(typed.subs.length, "subtask")} to ${typed.title}`, [{ file, content: before, after: result.after }]);
        return;
      }
    }
    if (block.join("\n") !== task.raw) {
      this.editorWrite(editor, () => editor.replaceRange(block.join("\n"), { line: n, ch: 0 }, { line: n, ch: task.raw.length }));
      if (typed.held) new Notice(`Held until ${typed.scheduled}: ${typed.title}`);
    }
    this.logCreated(typed, file, this.headingAbove(editor, n));
    let home = file;
    if (this.settings.moveToQueue && !task.indent) home = await this.moveToQueue(editor, file, n, block, typed, info);
    if (this.llm.enabled) void this.labelTask(editor, info, home, block[0]).catch((error) => console.error("Rollover Plus Next: label failed", error));
  }

  // What a typed task becomes: its line with dates and priority as fields, then one line per subtask.
  typedBlock(task, today) {
    const p = this.parseTyped(task.title, today);
    if (this.settings.smartPriority && !p.priority && !task.priority && IMPORTANT_RE.test(p.title)) Object.assign(p, { priority: "high", changed: true });
    const parts = this.settings.splitSubtasks && !task.indent ? splitSubtasks(p.title) : null;
    const [title, ...subs] = parts || [p.title];
    const rewrite = p.changed || parts || task.raw.includes("[]"); // "- []" becomes "- [ ]"
    const block = rewrite
      ? [formatLine(task, task.mark, rebuildBody(task.body, title, p)), ...subs.map((x) => `${task.indent}    ${task.bullet} [ ] ${x}`)]
      : [task.raw];
    const fields = p.changed ? { scheduled: p.scheduled, priority: p.priority, repeat: p.repeat } : {};
    return { key: title.toLowerCase(), title, subs, block, fields, scheduled: p.scheduled, held: p.scheduled > today };
  }

  logCreated(typed, file, heading) {
    this.log("created", typed, file, { heading, ...typed.fields });
    for (const sub of typed.subs) this.log("created", { key: sub.toLowerCase(), title: sub }, file, { parent: typed.key });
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
    const mark = this.graphMark(); // an answer asked for before Clear log or Go back is dropped
    const label = await this.llm.label(task.title, isoOf(), this.state.topics);
    if (!label) return;
    if (this.graphMark() === mark) { // the priority and effect still go into the note
      this.learn(task.key, label, label.topics);
      void this.renameGraph();
      void this.checkDuplicates();
      this.saveSoon();
    }
    if (!label.priority && !label.effect) return;
    const body = rebuildBody(task.body, task.title, { priority: task.priority || label.priority, effect: task.effect || label.effect });
    const next = formatLine(task, task.mark, body);
    if (info.file?.path === file.path) { // still open in this editor, maybe with unsaved text
      const line = editor.getValue().split("\n").indexOf(raw);
      if (line >= 0) this.editorWrite(editor, () => editor.replaceRange(next, { line, ch: 0 }, { line, ch: raw.length }));
      return;
    }
    await this.replaceLine(file, task, [next]);
  }

  // Open tasks scheduled after today, soonest first, from the task file, daily notes and the open note (`file` with its `text`).
  async heldTasks(file = null, text = "") {
    const today = isoOf();
    const held = [];
    for (const f of this.dailyNotesWith([file?.path, this.taskFilePath()].filter(Boolean))) {
      const content = f.path === file?.path ? text : await this.app.vault.cachedRead(f);
      for (const t of parseTasks(content, this.settings.doneStatusMarkers)) {
        if (t.status === "todo" && t.scheduled > today) held.push({ ...t, file: f });
      }
    }
    return held.sort((a, b) => a.scheduled.localeCompare(b.scheduled));
  }

  commandLine(target, { mode, date, priority }) {
    if (mode === "cancel") return formatLine(target, "-", setField(target.body, "cancelled", isoOf()));
    const body = setField(target.body, "scheduled", date);
    return formatLine(target, target.mark, priority && this.settings.typeToSchedule ? setField(body, "priority", priority) : body);
  }

  commandDone(target, { mode, date, priority }, changes) {
    const cancel = mode === "cancel";
    this.log(cancel ? "cancelled" : "scheduled", target, target.file, cancel ? {} : { scheduled: date, ...(priority && this.settings.typeToSchedule && { priority }) });
    this.notify(cancel ? `Cancelled "${target.title}"` : `Moved "${target.title}" to ${date}`, changes);
  }

  // The held task a command names. None fits: {target: null}. One fits by whole words: that one. Anything else
  // (several fit, or one fits only by its ending) is the person's pick; asked is then true and target is null if
  // they closed the list.
  async commandTarget(command, held) {
    const found = fitTasks(command.query, held);
    if (!found.length) return { target: null };
    if (found.length === 1 && found[0].exact) return { target: found[0].item };
    return { target: await this.pickTask(found.map((x) => x.item), command), asked: true };
  }

  // One row per task; the note's name is added when the same task text is in more than one note.
  pickRows(candidates) {
    const notes = (title) => new Set(candidates.filter((t) => t.title === title).map((t) => t.file?.path)).size;
    return candidates.map((task) => ({ text: `${task.title} (${task.scheduled}${notes(task.title) > 1 ? `, ${task.file.basename}` : ""})`, task }));
  }

  async pickTask(candidates, { mode }) {
    return (await pick(this.app, this.pickRows(candidates), mode === "cancel" ? "Which task to cancel?" : "Which task to move?"))?.task || null;
  }

  // "cancel <task>" or "move <task> to friday". False when no held task fits: the line is then an ordinary task.
  // Otherwise true: the task was changed and the typed line removed, or nothing was done and the typed line is
  // left as it is (the list was closed, or the note changed while it was open).
  async runCommand(editor, file, n, raw, command, info = { file }) {
    const { target, asked } = await this.commandTarget(command, (await this.heldTasks(file, editor.getValue())).filter((t) => t.raw !== raw));
    if (!target) return Boolean(asked);
    const changed = () => { new Notice("Nothing was edited: the note changed meanwhile."); return true; };
    if (info.file?.path !== file.path) return changed(); // the pane shows another note now
    const before = editor.getValue();
    const lines = before.split("\n");
    n = locate(lines, [raw], n);
    if (n < 0) return changed();
    const next = this.commandLine(target, command);
    const typed = { file, content: before };
    const changes = [typed];
    if (target.file.path === file.path) {
      const at = locate(lines, [target.raw], target.line);
      if (at < 0 || at === n) return changed();
      lines[at] = next;
    } else {
      const change = await this.editLine(target.file, target, [next]);
      if (!change) return true; // editLine has explained why; the typed line stays
      changes.push(change);
      if (editor.getValue() !== before) return true;
    }
    lines.splice(n, 1);
    typed.after = lines.join("\n");
    this.editorWrite(editor, () => this.editorReplace(editor, before, typed.after));
    this.commandDone(target, command, changes);
    return true;
  }

  // Moves a typed task (block = its line plus any split subtasks) to the queue. Returns the note it ends up in.
  async moveToQueue(editor, file, n, block, typed, info) {
    const before = editor.getValue();
    const { lines } = splitLines(before);
    if (lines.slice(n, n + block.length).join("\n") !== block.join("\n")) return file;
    const target = await this.queueFile();
    if (target?.path === file.path) {
      const section = this.taskSection(lines);
      if (!section || (n > section.start && n < section.end)) {
        if (typed.subs.length > 0) {
          lines.splice(n, block.length);
          const result = this.insertTasks(lines.join("\n"), block, { mergeParent: true });
          if (result.merged) {
            this.editorWrite(editor, () => this.editorReplace(editor, before, result.after));
            for (const sub of typed.subs) this.log("created", { key: sub.toLowerCase(), title: sub }, file, { parent: typed.key });
            this.notify(`Added ${count(typed.subs.length, "subtask")} to ${typed.title}`, [{ file, content: before, after: result.after }]);
            return file;
          }
          lines.splice(n, 0, ...block);
        }
        return file; // no heading, or already under it
      }
      lines.splice(n, block.length);
      const { after } = this.insertTasks(lines.join("\n"), block);
      this.editorWrite(editor, () => this.editorReplace(editor, before, after));
      return file;
    }
    const dest = target || (await this.ensureDailyNote(moment()));
    const added = await this.addTasks(dest, block, { mergeParent: typed.subs.length > 0 }), removed = { file, content: before };
    const without = (text) => {
      const { lines: now, nl } = splitLines(text);
      const at = locate(now, block, n);
      if (at >= 0) now.splice(at, block.length);
      return (removed.after = now.join(nl));
    };
    if (info.file?.path === file.path) this.editorWrite(editor, () => this.editorReplace(editor, editor.getValue(), without(editor.getValue())));
    else await this.app.vault.process(file, without); // another note was opened meanwhile
    if (added.merged) {
      for (const sub of typed.subs) this.log("created", { key: sub.toLowerCase(), title: sub }, dest, { parent: typed.key });
      this.notify(`Added ${count(typed.subs.length, "subtask")} to ${typed.title}`, [added, removed]);
    } else {
      this.log("moved", typed, dest, { from: file.path });
      this.notify(`Moved to ${this.taskFilePath() ? "tasks" : "today"}: ${typed.title}`, [added, removed]);
    }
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
    // Unticked: one less finished and one more open. A finished task that was only deleted keeps its win.
    for (const w of this.state.wins.filter((x) => x.day === today && x.path === file.path)) {
      const fell = (prev.get(w.key) || 0) - (counts.get(w.key) || 0);
      const rose = (counts.get(`\n${w.key}`) || 0) - (prev.get(`\n${w.key}`) || 0);
      if (fell <= 0 || rose !== fell) continue;
      this.dropWin(file, w);
      this.refresh();
    }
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
      const t = n >= 0 && this.taskAt(editor, n);
      return t && t.status === "todo" && t.repeat && t.key === task.key;
    });
  }
};
