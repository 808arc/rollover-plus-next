"use strict";
/*
 * Rollover Plus 5.0.0
 * Rolls unfinished tasks between daily notes (held while scheduled later, most important first),
 * renders a ```rollover-plus``` Queue/Wins block, turns typed @dates and ! into Dataview fields,
 * moves typed checkboxes under today's Tasks heading, repeats [repeat::] tasks, logs events.
 * Task line: - [ ] text %%fx: effect%% [scheduled:: 2026-12-20] [priority:: high] [repeat:: every monday]
 */
const { Plugin, PluginSettingTab, Setting, Notice, TFile, moment, normalizePath, setIcon } = require("obsidian");

const ISO = "YYYY-MM-DD";
const isoOf = (m = moment()) => m.format(ISO);
const LOG_CAP = 5000;

const DEFAULTS = {
  dailyNoteFolder: "",
  rolloverOnFileCreate: false, // upstream key name, kept for saved settings
  automaticRolloverSource: "yesterday",
  rolloverToTodaySource: "previous-note",
  lastAutomaticRollover: null,
  sourceHeading: "none",
  templateHeading: "### ⭐ Tasks:",
  deleteOnComplete: true,
  removeEmptyTodos: true,
  rolloverChildren: true,
  doneStatusMarkers: "xX-",
  holdScheduled: true,
  prioritySort: true,
  typeToSchedule: true,
  moveToQueue: true,
  captureFolders: "",
  recurringTasks: true,
  splitSubtasks: true,
  eventLog: true,
  queueLimit: 4,
  taskFile: "RolloverPlus/Tasks.md", // blank = tasks live under today's Tasks heading
  exportFolder: "RolloverPlus",
};

// ============================================================================
// Markdown: one parser for every path
// ============================================================================
function splitLines(content) {
  return { lines: content.split(/\r\n|\n|\r/), nl: content.match(/\r\n|\n|\r/)?.[0] || "\n" };
}

// false for frontmatter and fenced-code lines
function markdownMask(lines) {
  let fence = null;
  let front = lines[0]?.replace(/^\uFEFF/, "") === "---";
  return lines.map((line, i) => {
    if (front) {
      if (i > 0 && /^(---|\.\.\.)\s*$/.test(line)) front = false;
      return false;
    }
    const f = line.match(/^\s*(`{3,}|~{3,})(.*)$/);
    if (fence) {
      if (f && f[1][0] === fence[0] && f[1].length >= fence.length && !f[2].trim()) fence = null;
      return false;
    }
    if (f && !(f[1][0] === "`" && f[2].includes("`"))) { fence = f[1]; return false; }
    return true;
  });
}

function headingLevels(lines) {
  return markdownMask(lines).map((ok, i) => (ok ? lines[i].match(/^\s*(#{1,6})\s+/)?.[1].length || 0 : 0));
}

const fieldRe = (name, flags = "iu") => new RegExp(`\\s*\\[${name}::\\s*([^\\]]*?)\\s*\\]`, flags);
const getField = (text, name) => String(text).match(fieldRe(name))?.[1].trim() || null;
function setField(text, name, value) {
  const s = String(text).replace(fieldRe(name, "giu"), "");
  if (!value) return s.trimEnd();
  const [, head, id = ""] = s.match(/^(.*?)(\s+\^[\w-]+)?\s*$/u);
  return `${head.trimEnd()}${head.trim() ? " " : ""}[${name}:: ${value}]${id}`;
}
const getEffect = (text) => String(text).match(/%%\s*fx:\s*([^%]+?)\s*%%/iu)?.[1] || null;

// Visible title: body without fields, comments, block id, Tasks emoji dates.
function stripMeta(body) {
  return String(body)
    .replace(/\[[\w-]+::[^\]]*\]|%%[\s\S]*?%%|<!--[\s\S]*?-->/gu, " ")
    .replace(/(?:^|\s)\^[\w-]+\s*$/u, " ")
    .replace(/[✅➕⏳📅🛫❌🔁]\uFE0F?\s*(?:\d{4}-\d{2}-\d{2})?/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const PRIORITY_RANK = { highest: 5, high: 4, medium: 3, low: 1, lowest: 0 };
const rank = (p) => PRIORITY_RANK[String(p || "").toLowerCase()] ?? 2;

const TASK_RE = /^([ \t]*)([*+-]) \[([^\]]*)\](?: (.*))?$/u;
function parseLine(line, index, markers) {
  const m = String(line).match(TASK_RE);
  if (!m || Array.from(m[3]).length > 2) return null;
  const [, indent, bullet, rawMark, body = ""] = m;
  const mark = rawMark.trim() ? rawMark : " ";
  const title = stripMeta(body);
  return {
    raw: line, line: index, end: index, indent, bullet, mark, body, title,
    key: title.toLowerCase(),
    status: mark === "-" ? "cancelled" : mark !== " " && markers.includes(mark) ? "done" : "todo",
    scheduled: getField(body, "scheduled"), priority: getField(body, "priority"),
    repeat: getField(body, "repeat"), completion: getField(body, "completion"),
    effect: getEffect(body), children: [],
  };
}

// Tasks with their block (end = last indented line beneath); nested tasks go into .children.
function parseTasks(content, markers) {
  const { lines } = splitLines(content);
  const mask = markdownMask(lines);
  const tasks = [];
  let parent = null;
  lines.forEach((line, i) => {
    if (!mask[i]) return;
    const width = line.search(/\S/);
    const t = parseLine(line, i, markers);
    if (parent && width > parent.indent.length) {
      parent.end = i;
      if (t) parent.children.push(t);
      return;
    }
    parent = t;
    if (t) tasks.push(t);
  });
  return tasks;
}
const flatTasks = (tasks) => tasks.flatMap((t) => [t, ...t.children]);
const formatLine = (t, mark, body) => `${t.indent}${t.bullet} [${mark}] ${body}`.trimEnd();

// New body for a parsed title, keeping effect, other fields and block id.
function rebuildBody(oldBody, title, { scheduled, priority, repeat } = {}) {
  const extras = (oldBody.match(/\[[\w-]+::[^\]]*\]/gu) || []).filter((f) => !/^\[(scheduled|priority|repeat)::/iu.test(f));
  const id = oldBody.match(/\s(\^[\w-]+)\s*$/u)?.[1];
  const effect = getEffect(oldBody);
  let body = effect ? `${title} %%fx: ${effect}%%` : title;
  body = setField(body, "scheduled", scheduled || getField(oldBody, "scheduled"));
  body = setField(body, "priority", priority || getField(oldBody, "priority"));
  body = setField(body, "repeat", repeat || getField(oldBody, "repeat"));
  return [body, ...extras, id].filter(Boolean).join(" ");
}

// [doneLine] or [doneLine, nextOccurrence] for a [repeat::] task.
function completedLines(t, today, recur) {
  const done = formatLine(t, "x", t.completion ? t.body : setField(t.body, "completion", today));
  const next = recur && t.repeat && nextOccurrence(t.scheduled > today ? t.scheduled : today, t.repeat);
  if (!next) return [done];
  return [done, formatLine(t, " ", setField(setField(t.body, "completion", null), "scheduled", next))];
}

// "Buy: eggs, milk" → ["Buy", "eggs", "milk"]; "call Anna, ask about rent" → ["call Anna", "ask about rent"].
// Never splits a comma between digits (1,200). A colon splits only before a comma list. null = one task.
function splitSubtasks(title) {
  const items = (s) => s.split(/,(?!\d)|(?<!\d),/u).map((x) => x.trim()).filter(Boolean);
  const colon = title.match(/^([^:,]*[^\d\s:,])\s*:\s+(.+)$/u);
  if (colon && items(colon[2]).length > 1) return [colon[1].trim(), ...items(colon[2])];
  const parts = items(title);
  return parts.length > 1 ? parts : null;
}

// ============================================================================
// Dates typed in tasks: EN RU UK PL HE. No \b (it fails next to non-Latin letters).
// ============================================================================
const dict = (pairs) => Object.fromEntries(pairs.flatMap(([v, words]) => words.map((w) => [w, v])));
const alt = (words) => [...words].sort((a, b) => b.length - a.length)
  .map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/ /g, "\\s+")).join("|");
const END = "(?=\\s|$|[.,;:!?])";
const norm = (s) => s.toLowerCase().replace(/\s+/g, " ");

const WEEKDAYS = dict([
  [0, ["sunday", "sun", "воскресенье", "неділя", "неділю", "неділі", "niedziela", "niedzielę", "ראשון"]],
  [1, ["monday", "mon", "понедельник", "понеділок", "понеділка", "poniedziałek", "שני"]],
  [2, ["tuesday", "tue", "вторник", "вівторок", "вівторка", "wtorek", "שלישי"]],
  [3, ["wednesday", "wed", "среда", "среду", "середа", "середу", "середи", "środa", "środę", "רביעי"]],
  [4, ["thursday", "thu", "четверг", "четвер", "четверга", "czwartek", "חמישי"]],
  [5, ["friday", "fri", "пятница", "пятницу", "п'ятниця", "п'ятницю", "п'ятниці", "piątek", "שישי"]],
  [6, ["saturday", "sat", "суббота", "субботу", "субота", "суботу", "суботи", "sobota", "sobotę", "שבת"]],
]);
const OFFSETS = dict([
  [0, ["today", "сегодня", "сьогодні", "dziś", "dzisiaj", "היום"]],
  [1, ["tomorrow", "tmrw", "завтра", "jutro", "מחר"]],
  [2, ["day after tomorrow", "послезавтра", "післязавтра", "pojutrze", "מחרתיים"]],
  [7, ["next week", "next-week", "на следующей неделе", "наступного тижня", "w przyszłym tygodniu", "בשבוע הבא"]],
]);
const AT_REPEAT = dict([
  ["day", ["daily", "ежедневно", "щодня", "codziennie"]],
  ["week", ["weekly", "еженедельно", "щотижня"]],
  ["month", ["monthly", "ежемесячно", "щомісяця"]],
  ["year", ["yearly", "ежегодно", "щороку"]],
]);
const REPEAT_PHRASES = dict([
  ["day", ["every day", "каждый день", "кожного дня", "każdego dnia", "כל יום"]],
  ["week", ["every week", "каждую неделю", "кожного тижня", "co tydzień"]],
  ["month", ["every month", "каждый месяц", "кожного місяця", "co miesiąc"]],
  ["year", ["every year", "каждый год", "кожного року", "co rok"]],
]);
const DAY_NAMES = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
const WD = alt(Object.keys(WEEKDAYS));
const RE = {
  repeatWeekday: new RegExp(`(?:^|\\s)(?:every|каждый|каждую|каждое|кожного|кожну|кожен|w każdy|w każdą|każdy|każdą|כל)\\s+(?:יום\\s+)?(${WD})${END}`, "iu"),
  repeatPhrase: new RegExp(`(?:^|\\s)(${alt(Object.keys(REPEAT_PHRASES))})${END}`, "iu"),
  repeatN: new RegExp(`(?:^|\\s)every\\s+(\\d+)\\s+(days?|weeks?|months?|years?)${END}`, "iu"),
  offset: new RegExp(`(?:^|\\s)(${alt(Object.keys(OFFSETS))})${END}`, "iu"),
  inDays: new RegExp(`(?:^|\\s)(?:in|через|za|בעוד)\\s+(\\d+)\\s+(?:days?|дн(?:ей|я|ь|і|ів)|dni|ימים)${END}`, "iu"),
  weekday: new RegExp(`(?:^|\\s)(next|on|в|во|на|у|w|we|ביום)\\s+(${WD})${END}`, "iu"),
};

const addDays = (iso, n) => isoOf(moment(iso, ISO).add(n, "day"));
// Strictly after iso; `far` pushes a day within 3 days into the following week ("next friday").
function nextWeekday(iso, dow, far = false) {
  const m = moment(iso, ISO);
  let d = (dow - m.day() + 7) % 7 || 7;
  if (far && d < 4) d += 7;
  return isoOf(m.add(d, "day"));
}

function nextOccurrence(baseIso, repeat) {
  const r = norm(String(repeat)).trim();
  const n = r.match(/^every (?:(\d+) )?(day|week|month|year)s?$/u);
  if (n) return isoOf(moment(baseIso, ISO).add(Number(n[1] || 1), n[2])); // moment clamps month ends
  const wd = r.match(/^every (\S+)$/u);
  return wd && WEEKDAYS[wd[1]] !== undefined ? nextWeekday(baseIso, WEEKDAYS[wd[1]]) : null;
}

// "buy bread @tomorrow !!" → {title:"buy bread", scheduled, priority:"high", repeat, changed}
function parseTokens(raw, today) {
  let text = String(raw).replace(/[ʼ’]/g, "'");
  let priority = null, scheduled = null, repeat = null;
  const take = (re, fn) => {
    const m = text.match(re);
    const v = m && fn(m);
    if (v) text = `${text.slice(0, m.index)} ${text.slice(m.index + m[0].length)}`;
    return v || null;
  };
  const level = (m) => ["medium", "high", "highest"][m[1].length - 1];
  priority = take(/(?:^|\s)(!{1,3})(?=\s|$)/u, level) || take(/(?<=\S)(!{2,3})$/u, level);

  text = text.replace(/(?:^|\s)@([^\s@]+)/gu, (whole, token) => {
    const w = token.replace(/[.,;:!?]+$/u, "").toLowerCase();
    const date = OFFSETS[w] !== undefined ? addDays(today, OFFSETS[w])
      : WEEKDAYS[w] !== undefined ? nextWeekday(today, WEEKDAYS[w])
      : /^\d{4}-\d{2}-\d{2}$/.test(w) ? w : null;
    if (date) { scheduled ||= date; return " "; }
    if (AT_REPEAT[w]) { repeat ||= `every ${AT_REPEAT[w]}`; return " "; }
    return whole;
  });

  repeat ||= take(RE.repeatWeekday, (m) => `every ${DAY_NAMES[WEEKDAYS[norm(m[1])]]}`)
    || take(RE.repeatPhrase, (m) => `every ${REPEAT_PHRASES[norm(m[1])]}`)
    || take(RE.repeatN, (m) => `every ${m[1]} ${m[2].toLowerCase()}`);
  scheduled ||= take(RE.offset, (m) => addDays(today, OFFSETS[norm(m[1])]))
    || take(RE.inDays, (m) => addDays(today, Number(m[1])))
    || take(RE.weekday, (m) => nextWeekday(today, WEEKDAYS[norm(m[2])], norm(m[1]) === "next"));

  const title = text.replace(/\s+/g, " ").trim() || String(raw).trim();
  return { title, priority, scheduled, repeat, changed: Boolean(priority || scheduled || repeat) };
}

// ============================================================================
// Plugin
// ============================================================================
class RolloverPlusPlugin extends Plugin {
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

  saveSettings() { return this.save(); } // alias for the 3.1 settings tab, dropped in step 11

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

  // ---------------------------------------------------------------- daily notes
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

  // Where the queue lives: the task file (created on first use), else today's daily note (may be null).
  async queueFile() {
    const p = this.taskFilePath();
    if (!p) return this.dailyNote(moment());
    const existing = this.app.vault.getAbstractFileByPath(p);
    if (existing instanceof TFile) return existing;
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

  // ------------------------------------------------------- headings & pipeline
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

  insertTasks(content, newLines) {
    const { lines, nl } = splitLines(content);
    const section = this.taskSection(lines);
    let at = section ? section.end : lines.length;
    const floor = section ? section.start + 1 : 0;
    while (at > floor && /^\s*(?:[-*+] \[\s*\]\s*)?$/.test(lines[at - 1])) lines.splice(--at, 1); // blanks + bare template boxes
    lines.splice(at, 0, ...newLines);
    if (section && at + newLines.length < lines.length) lines.splice(at + newLines.length, 0, "");
    return { content: lines.join(nl), found: Boolean(section) };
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
    let tasks = parseTasks(content, s.doneStatusMarkers).filter((t) => t.status === "todo");
    if (range) {
      tasks = tasks.filter((t) => t.line >= range.from && t.line <= range.to);
    } else if (s.sourceHeading && s.sourceHeading !== "none") {
      const h = this.findHeading(lines, s.sourceHeading, false);
      if (!h) return [];
      const next = h.levels.findIndex((lv, k) => k > h.index && lv > 0 && lv <= h.levels[h.index]);
      tasks = tasks.filter((t) => t.line > h.index && (next === -1 || t.end < next));
    }
    if (destIso && s.holdScheduled) tasks = tasks.filter((t) => !t.scheduled || t.scheduled <= destIso);
    return tasks.map((t) => {
      const end = s.rolloverChildren || range ? t.end : t.line;
      return { ...t, end, lines: lines.slice(t.line, end + 1) };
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
        let old = null;
        await this.app.vault.process(dest, (c) => {
          old = c;
          const r = this.insertTasks(c, moved.flatMap((b) => b.lines));
          result.found = r.found;
          return r.content;
        });
        result.changes.push({ file: dest, content: old });
      }
      for (const src of remove ? sources : []) {
        const next = this.removeBlocks(src.content, src.blocks);
        const ok = src.write ? await src.write(next) : await this.writeIfUnchanged(src.file, src.content, next);
        if (ok) result.changes.push({ file: src.file, content: src.content });
        else result.kept = true;
      }
    } catch (error) {
      if (result.changes.length) this.notify("Rollover Plus: rollover stopped halfway.", result.changes);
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
    const plural = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`;
    const parts = [];
    if (r.moved && !r.found) parts.push(`No task heading in ${label}'s note: added at the end.`);
    if (r.moved) parts.push(`${plural(r.moved, "task")} rolled over to ${label}.`);
    if (r.empty) parts.push(`${plural(r.empty, "empty task")} ${r.removed ? "removed" : "skipped"}.`);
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
    if (!dest) return new Notice("Rollover Plus: create or open today's daily note first.");
    const sources = await this.sourcesFrom(this.notesBefore(moment(), count), isoOf());
    if (!sources.length) return new Notice("Rollover Plus: no unfinished tasks in earlier daily notes.");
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
    if (!src) return new Notice("Rollover Plus: no daily note for today.");
    const tomorrow = moment().add(1, "day");
    const content = await this.app.vault.read(src);
    const blocks = this.collect(content, isoOf(tomorrow));
    if (!blocks.length) return new Notice("Rollover Plus: no unfinished tasks in today's note.");
    const dest = await this.ensureDailyNote(tomorrow);
    this.report(await this.moveBlocks([{ file: src, content, blocks }], dest, { stripTomorrow: true }), "tomorrow");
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
    if (!blocks.length) return new Notice("Rollover Plus: put the cursor on an unfinished task, or select some.");
    const tomorrow = moment().add(1, "day");
    const dest = await this.ensureDailyNote(tomorrow);
    if (dest.path === file.path) return new Notice("Rollover Plus: these tasks are already in tomorrow's note.");
    const write = async (next) => {
      if (editor.getValue() !== content) return false;
      this.editorReplace(editor, content, next);
      return true;
    };
    this.report(await this.moveBlocks([{ file, content, blocks, write }], dest, { forceDelete: true, stripTomorrow: true }), "tomorrow");
  }

  // ------------------------------------------------------------------- notices & undo
  notify(message, changes = []) {
    if (!changes.length) return new Notice(message, 5000);
    const frag = document.createDocumentFragment();
    frag.createSpan({ text: `${message} ` });
    let notice = null;
    frag.createEl("a", { text: "Undo", href: "#" }).addEventListener("click", (event) => {
      event.preventDefault();
      notice?.hide();
      void this.run("Undo", () => this.undo(changes));
    });
    return (notice = new Notice(frag, 8000));
  }

  async undo(changes) {
    for (const { file, content } of [...changes].reverse()) await this.app.vault.modify(file, content);
    // Drop today's wins whose task is no longer done after the restore.
    const day = isoOf();
    for (const { file, content } of changes) {
      const done = new Set(flatTasks(parseTasks(content, this.settings.doneStatusMarkers)).filter((t) => t.status === "done").map((t) => t.key));
      this.state.wins = this.state.wins.filter((w) => w.day !== day || w.path !== file.path || done.has(w.key));
    }
    await this.save();
    this.refresh();
    new Notice("Undone.");
  }

  // ------------------------------------------------------------------- log & wins
  log(type, task, file, extra = {}) {
    if (!this.settings.eventLog) return;
    this.state.events.push({ ts: Date.now(), day: isoOf(), type, key: task.key, title: task.title, path: file?.path || null, ...extra });
    if (this.state.events.length > LOG_CAP) this.state.events.splice(0, this.state.events.length - LOG_CAP);
    this.saveSoon();
  }

  addWin(file, task) {
    const day = isoOf();
    if (this.state.wins.some((w) => w.day === day && w.key === task.key && w.path === file.path)) return;
    this.state.wins.push({ day, key: task.key, title: task.title, outcome: task.effect || task.title, path: file.path, ts: Date.now() });
    if (this.state.wins.length > LOG_CAP) this.state.wins.splice(0, this.state.wins.length - LOG_CAP);
    this.log("completed", task, file);
    this.saveSoon();
    this.refresh();
  }

  async exportLog() {
    const dir = normalizePath(this.settings.exportFolder || "RolloverPlus");
    if (!this.app.vault.getAbstractFileByPath(dir)) await this.app.vault.createFolder(dir);
    const path = `${dir}/rollover-plus-log-${isoOf()}.json`;
    const json = JSON.stringify({ exportedAt: new Date().toISOString(), events: this.state.events, wins: this.state.wins }, null, 2);
    const existing = this.app.vault.getAbstractFileByPath(path);
    if (existing instanceof TFile) await this.app.vault.modify(existing, json);
    else await this.app.vault.create(path, json);
    new Notice(`Exported ${path}`);
  }

  // ------------------------------------------------------------------- queue block
  refresh() {
    for (const r of [...this.renderers]) {
      if (r.el.isConnected) void r.fn();
      else this.renderers.delete(r);
    }
  }

  async renderQueue(el, limit) {
    const file = await this.queueFile();
    const today = isoOf();
    const content = file ? await this.app.vault.cachedRead(file) : "";
    el.empty(); // after the await, so overlapping renders cannot stack
    if (!file) return el.createDiv({ cls: "rp-empty", text: "No daily note for today." });
    const skips = this.state.skips[today] || {};
    const queue = parseTasks(content, this.settings.doneStatusMarkers)
      .filter((t) => t.status === "todo" && t.title && !(this.settings.holdScheduled && t.scheduled > today))
      .sort((a, b) => (skips[a.key] || 0) - (skips[b.key] || 0) || rank(b.priority) - rank(a.priority)
        || (a.scheduled || "9").localeCompare(b.scheduled || "9") || a.line - b.line);
    const wins = this.state.wins.filter((w) => w.day === today).sort((a, b) => b.ts - a.ts);

    const grid = el.createDiv({ cls: "rp-dash" });
    const qList = this.panel(grid, "Queue", queue.length - limit, () => this.later(file, queue[0]));
    if (!queue.length) qList.createDiv({ cls: "rp-empty", text: "Clear for today." });
    for (const task of queue.slice(0, limit)) this.taskRow(qList, file, task);

    const wList = this.panel(grid, "Wins", wins.length - limit);
    if (!wins.length) wList.createDiv({ cls: "rp-empty", text: "Nothing yet." });
    for (const w of wins.slice(0, limit)) {
      const row = wList.createDiv({ cls: "rp-item rp-win", attr: { title: w.title } });
      setIcon(row.createSpan({ cls: "rp-check" }), "check");
      row.createSpan({ cls: "rp-text", text: w.outcome });
    }
  }

  panel(grid, label, hidden, onMore) {
    const panel = grid.createDiv({ cls: "rp-panel" });
    const head = panel.createDiv({ cls: "rp-head", text: label });
    if (hidden > 0) {
      const more = head.createEl(onMore ? "button" : "span", { cls: "rp-more", text: `+${hidden}` });
      if (onMore) more.onclick = onMore;
    }
    return panel.createDiv({ cls: "rp-list" });
  }

  taskRow(list, file, task) {
    const item = list.createDiv({ cls: "rp-item" });
    this.attachSwipe(item, () => this.later(file, task));
    const row = item.createDiv({ cls: "rp-row" });
    row.createEl("input", { type: "checkbox", cls: "task-list-item-checkbox" }).onchange = () => this.complete(file, task);
    row.createSpan({ cls: rank(task.priority) >= 4 ? "rp-text rp-high" : "rp-text", text: task.title });
    const actions = row.createDiv({ cls: "rp-actions" });
    for (const [icon, label, fn] of [["rotate-cw", "Later", () => this.later(file, task)], ["x", "Drop", () => this.drop(file, task)]]) {
      const b = actions.createEl("button", { cls: "clickable-icon", attr: { "aria-label": label } });
      setIcon(b, icon);
      b.onclick = (e) => { e.stopPropagation(); fn(); };
    }
    for (const sub of task.children) {
      const subRow = item.createDiv({ cls: sub.status === "done" ? "rp-sub is-done" : "rp-sub" });
      const cb = subRow.createEl("input", { type: "checkbox", cls: "task-list-item-checkbox" });
      cb.checked = sub.status === "done";
      cb.onchange = () => this.toggleSub(file, sub, cb.checked);
      subRow.createSpan({ text: sub.title });
    }
  }

  // Horizontal swipe = Later. Ignores 28px screen edges (system gestures) and vertical scrolls.
  attachSwipe(el, onSwipe) {
    let sx = 0, sy = 0, dx = 0, active = false, horizontal = false;
    el.addEventListener("pointerdown", (e) => {
      if (e.target.closest("input, button") || e.clientX < 28 || e.clientX > window.innerWidth - 28) return;
      sx = e.clientX; sy = e.clientY; dx = 0; active = true; horizontal = false;
    });
    el.addEventListener("pointermove", (e) => {
      if (!active) return;
      const x = e.clientX - sx, y = e.clientY - sy;
      if (!horizontal && Math.abs(y) > 12 && Math.abs(y) > Math.abs(x)) { active = false; return; }
      if (!horizontal && Math.abs(x) > 14 && Math.abs(x) > Math.abs(y) * 1.3) horizontal = true;
      if (!horizontal) return;
      dx = Math.max(-100, Math.min(100, x));
      el.style.transform = `translateX(${dx}px)`;
      el.style.opacity = String(1 - Math.abs(dx) / 160);
    });
    const end = () => {
      if (!active) return;
      active = false;
      if (horizontal && Math.abs(dx) > 55) onSwipe();
      else { el.style.transform = ""; el.style.opacity = ""; }
    };
    el.addEventListener("pointerup", end);
    el.addEventListener("pointercancel", end);
  }

  // Replaces line task.line with `lines` if it is still task.raw. Returns an undo change or null.
  async editLine(file, task, lines) {
    let old = null;
    await this.app.vault.process(file, (c) => {
      const { lines: all, nl } = splitLines(c);
      if (all[task.line] !== task.raw) return c;
      old = c;
      all.splice(task.line, 1, ...lines);
      return all.join(nl);
    });
    if (old === null) {
      new Notice("Rollover Plus: that task changed meanwhile. Nothing was edited.");
      this.refresh();
      return null;
    }
    return { file, content: old };
  }

  async complete(file, task) {
    const change = await this.editLine(file, task, completedLines(task, isoOf(), this.settings.recurringTasks));
    if (!change) return;
    this.addWin(file, task);
    this.notify(`✓ ${task.effect || task.title}`, [change]);
  }

  async toggleSub(file, sub, checked) {
    const lines = checked ? completedLines(sub, isoOf(), false) : [formatLine(sub, " ", setField(sub.body, "completion", null))];
    if ((await this.editLine(file, sub, lines)) && checked) this.addWin(file, sub);
  }

  async drop(file, task) {
    const change = await this.editLine(file, task, [formatLine(task, "-", setField(task.body, "cancelled", isoOf()))]);
    if (!change) return;
    this.log("dropped", task, file);
    this.notify(`Dropped "${task.title}"`, [change]);
  }

  async later(file, task) {
    const day = isoOf();
    const skips = (this.state.skips = { [day]: this.state.skips[day] || {} })[day]; // keep today only
    skips[task.key] = (skips[task.key] || 0) + 1;
    this.log("skipped", task, file);
    await this.save();
    this.refresh();
  }

  // ------------------------------------------------------------------- typing in notes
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
}

// ============================================================================
// Settings
// ============================================================================
class RolloverSettingTab extends PluginSettingTab {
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

  getHeadingOptions(templateHeadings, selectedHeading, emptyLabel) {
    const options = { none: emptyLabel };
    templateHeadings.forEach((heading) => {
      options[heading] = heading;
    });

    if (
      selectedHeading &&
      selectedHeading !== "none" &&
      !Object.prototype.hasOwnProperty.call(options, selectedHeading)
    ) {
      options[selectedHeading] = `${selectedHeading} (saved setting)`;
    }

    return options;
  }

  async display() {
    const templateHeadings = await this.templateHeadings();

    this.containerEl.empty();
    new Setting(this.containerEl)
      .setName("Automatic rollover on daily note open")
      .setDesc(
        "When you open today's daily note, roll over unfinished tasks from the automatic rollover source below. Runs once per day after finding tasks. Uses your heading and move/copy settings."
      )
      .addToggle((toggle) =>
        toggle
          .setValue(this.plugin.settings.rolloverOnFileCreate)
          .onChange(async (value) => {
            this.plugin.settings.rolloverOnFileCreate = value;
            await this.plugin.saveSettings();
          })
      );

    new Setting(this.containerEl)
      .setName("Automatic rollover source")
      .setDesc(
        "Yesterday checks only yesterday's note. Past week uses the seven most recent earlier notes, even with gaps. If tasks are copied instead of moved, past week copies them again each day."
      )
      .addDropdown((dropdown) =>
        dropdown
          .addOptions({ yesterday: "Yesterday", "past-week": "Past week" })
          .setValue(this.plugin.settings.automaticRolloverSource)
          .onChange(async (value) => {
            this.plugin.settings.automaticRolloverSource = value;
            await this.plugin.saveSettings();
          })
      );

    new Setting(this.containerEl)
      .setName("Daily note folder")
      .setDesc(
        "Optional folder override for rollover source and destination notes. Leave blank to use the folder from Daily Notes or Periodic Notes."
      )
      .addText((text) =>
        text
          .setPlaceholder("Use Daily Notes setting")
          .setValue(this.plugin.settings.dailyNoteFolder || "")
          .onChange(async (value) => {
            this.plugin.settings.dailyNoteFolder = value.trim();
            await this.plugin.saveSettings();
          })
      );

    new Setting(this.containerEl)
      .setName("Rollover to today source")
      .setDesc(
        "Yesterday uses the most recent earlier daily note. Past week uses the seven most recent earlier notes, even with gaps, and hides the separate past-week command."
      )
      .addDropdown((dropdown) =>
        dropdown
          .addOptions({ "previous-note": "Yesterday", "past-week": "Past week" })
          .setValue(this.plugin.settings.rolloverToTodaySource)
          .onChange(async (value) => {
            this.plugin.settings.rolloverToTodaySource = value;
            await this.plugin.saveSettings();
          })
      );

    new Setting(this.containerEl)
      .setName("Roll over from heading")
      .setDesc(
        "For bulk rollover, only collect unfinished tasks inside this heading. Choose all headings to collect them from the whole source note."
      )
      .addDropdown((dropdown) =>
        dropdown
          .addOptions(
            this.getHeadingOptions(
              templateHeadings,
              this.plugin.settings.sourceHeading,
              "All headings"
            )
          )
          .setValue(this.plugin.settings.sourceHeading || "none")
          .onChange((value) => {
            this.plugin.settings.sourceHeading = value;
            this.plugin.saveSettings();
          })
      );

    new Setting(this.containerEl)
      .setName("Roll over to heading")
      .setDesc(
        "Place rolled tasks under this heading. Auto-detect uses the first heading containing the word task or tasks, then falls back to the end of the note."
      )
      .addDropdown((dropdown) =>
        dropdown
          .addOptions(
            this.getHeadingOptions(
              templateHeadings,
              this.plugin.settings.templateHeading,
              "Auto-detect Tasks heading"
            )
          )
          .setValue(this.plugin.settings.templateHeading || "none")
          .onChange((value) => {
            this.plugin.settings.templateHeading = value;
            this.plugin.saveSettings();
          })
      );

    new Setting(this.containerEl)
      .setName("Delete tasks from source note")
      .setDesc(
        `After tasks are safely added to the destination, remove their exact source blocks. When disabled, bulk rollover commands copy tasks instead. The current-selection command always moves its selected task.`
      )
      .addToggle((toggle) =>
        toggle
          .setValue(this.plugin.settings.deleteOnComplete || false)
          .onChange((value) => {
            this.plugin.settings.deleteOnComplete = value;
            this.plugin.saveSettings();
          })
      );

    new Setting(this.containerEl)
      .setName("Remove empty tasks in rollover")
      .setDesc(
        `Skip empty task boxes. If source deletion is enabled, empty boxes are cleaned from the source.`
      )
      .addToggle((toggle) =>
        toggle
          .setValue(this.plugin.settings.removeEmptyTodos || false)
          .onChange((value) => {
            this.plugin.settings.removeEmptyTodos = value;
            this.plugin.saveSettings();
          })
      );

    new Setting(this.containerEl)
      .setName("Roll over task children")
      .setDesc(
        `Move or copy indented Markdown lines beneath each task together with the parent task.`
      )
      .addToggle((toggle) =>
        toggle
          .setValue(this.plugin.settings.rolloverChildren || false)
          .onChange((value) => {
            this.plugin.settings.rolloverChildren = value;
            this.plugin.saveSettings();
          })
      );

    new Setting(this.containerEl)
      .setName("Done status markers")
      .setDesc(
        `Characters that represent done status in checkboxes. Default is "xX-". Add any characters that should be considered as marking a task complete.`
      )
      .addText((text) =>
        text
          .setValue(this.plugin.settings.doneStatusMarkers || "xX-")
          .onChange((value) => {
            this.plugin.settings.doneStatusMarkers = value;
            this.plugin.saveSettings();
          })
      );
  }
}

RolloverPlusPlugin.helpers = { splitSubtasks, parseTasks, parseLine, parseTokens, nextOccurrence, rebuildBody, completedLines };
module.exports = RolloverPlusPlugin;
