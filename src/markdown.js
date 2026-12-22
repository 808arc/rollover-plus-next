// One Markdown/task parser for every path.
import { moment } from "obsidian";
import { ISO, isoOf } from "./defaults";
import { nextOccurrence } from "./dates";
import { dateWords } from "./date-words";

export function splitLines(content) {
  return { lines: content.split(/\r\n|\n|\r/), nl: content.match(/\r\n|\n|\r/)?.[0] || "\n" };
}

// false for frontmatter and fenced-code lines
export function markdownMask(lines) {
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

export function headingLevels(lines) {
  return markdownMask(lines).map((ok, i) => (ok ? lines[i].match(/^\s*(#{1,6})\s+/)?.[1].length || 0 : 0));
}

const fieldRe = (name, flags = "iu") => new RegExp(`\\s*\\[${name}::\\s*([^\\]]*?)\\s*\\]`, flags);
export const getField = (text, name) => String(text).match(fieldRe(name))?.[1].trim() || null;
export function setField(text, name, value) {
  const s = String(text).replace(fieldRe(name, "giu"), "");
  if (!value) return s.trimEnd();
  const [, head, id = ""] = s.match(/^(.*?)(\s+\^[\w-]+)?\s*$/u);
  return `${head.trimEnd()}${head.trim() ? " " : ""}[${name}:: ${value}]${id}`;
}
export const getEffect = (text) => String(text).match(/%%\s*fx:\s*([^%]+?)\s*%%/iu)?.[1] || null;

const EMOJI_REPEAT = /🔁\uFE0F?\s*every [a-z0-9, ]+/giu; // Tasks emoji format

// Only treat an ID or dependency list as metadata at a field boundary.
const EMOJI_IDS = /(?:🆔\uFE0F?\s*[\w-]+|⛔\uFE0F?\s*[\w-]+(?:\s*,\s*[\w-]+)*)(?=\s*(?:$|[🆔⛔✅➕⏳📅🛫❌🔁^]|\[|%%|<!--))/gu;

// Visible title: body without fields, comments, block id, Tasks emoji dates.
export function stripMeta(body) {
  return String(body)
    .replace(/\[[\w-]+::[^\]]*\]|%%[\s\S]*?%%|<!--[\s\S]*?-->/gu, " ")
    .replace(/(?:^|\s)\^[\w-]+\s*$/u, " ")
    .replace(EMOJI_IDS, " ")
    .replace(EMOJI_REPEAT, " ")
    .replace(/[✅➕⏳📅🛫❌🔁]\uFE0F?\s*(?:\d{4}-\d{2}-\d{2})?/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const PRIORITY_RANK = { highest: 5, high: 4, medium: 3, low: 1, lowest: 0 };
export const rank = (p) => PRIORITY_RANK[String(p || "").toLowerCase()] ?? 2;

const TASK_RE = /^([ \t]*)([*+-]) \[([^\]]*)\](?: (.*))?$/u;
export function parseLine(line, index, markers) {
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
export function parseTasks(content, markers) {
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
      if (t) parent.children.push(Object.assign(t, { parentKey: parent.key }));
      return;
    }
    parent = t;
    if (t) tasks.push(t);
  });
  return tasks;
}
// Index of `block` in `lines`, nearest to where it was: other edits shift lines. -1 if it is gone.
export function locate(lines, block, near) {
  let best = -1;
  for (let i = 0; i + block.length <= lines.length; i++) {
    if (block.every((l, k) => lines[i + k] === l) && (best < 0 || Math.abs(i - near) < Math.abs(best - near))) best = i;
  }
  return best;
}

export const flatTasks = (tasks) => tasks.flatMap((t) => [t, ...t.children]);
export const formatLine = (t, mark, body) => `${t.indent}${t.bullet} [${mark}] ${body}`.trimEnd();

// Subtasks with their depth below the task: 0, 1 …
export function nested(children) {
  const above = []; // indents of the subtasks this one is inside
  return children.map((sub) => {
    const indent = sub.indent.replace(/\t/g, "    ").length;
    while (above.length && above.at(-1) >= indent) above.pop();
    return { sub, depth: above.push(indent) - 1 };
  });
}

// New body for a parsed title, keeping effect, other fields, comments, Tasks emoji dates and block id.
export function rebuildBody(oldBody, title, { scheduled, priority, repeat, effect = getEffect(oldBody) } = {}) {
  const extras = (oldBody.match(/\[[\w-]+::[^\]]*\]/gu) || []).filter((f) => !/^\[(scheduled|priority|repeat)::/iu.test(f));
  const id = oldBody.match(/\s(\^[\w-]+)\s*$/u)?.[1];
  const metadata = /%%(?!\s*fx:)[\s\S]*?%%|<!--[\s\S]*?-->|[✅➕⏳📅🛫❌]\uFE0F?\s*\d{4}-\d{2}-\d{2}/gu;
  const hidden = oldBody.match(new RegExp(metadata.source + "|" + EMOJI_IDS.source, "gu")) || [];
  hidden.unshift(...(oldBody.match(EMOJI_REPEAT) || []).map((r) => r.trim()));
  let body = effect ? `${title} %%fx: ${effect}%%` : title;
  body = setField(body, "scheduled", scheduled || getField(oldBody, "scheduled"));
  body = setField(body, "priority", priority || getField(oldBody, "priority"));
  body = setField(body, "repeat", repeat || getField(oldBody, "repeat"));
  return [body, ...extras, ...hidden, id].filter(Boolean).join(" ");
}

// [doneLine] or [doneLine, nextOccurrence] for a [repeat::] task.
// Without `stamp` only repeating tasks get the completion date: it marks them as handled.
export function completedLines(t, today, recur, stamp = true) {
  const dated = !t.completion && (stamp || (recur && t.repeat));
  const done = formatLine(t, "x", dated ? setField(t.body, "completion", today) : t.body);
  const planned = moment(t.scheduled || "", ISO); // typed by hand, it may not be a date
  const from = planned.isValid() && isoOf(planned) > today && !/when done\s*$/iu.test(t.repeat) ? isoOf(planned) : today;
  const next = recur && t.repeat && nextOccurrence(from, t.repeat);
  if (!next) return [done];
  return [done, formatLine(t, " ", setField(setField(t.body, "completion", null), "scheduled", next))];
}

// Every language that has an "and" word in date-words.js (SUB-01, #185). A fixed list, not the user's dateLanguages
// setting, so the parser does not change with a setting. Hebrew has no "and" word here (it joins with a prefix).
const LIST_LANGUAGES = "en, ru, uk, pl, es, de, fr, it, pt, nl, cs, sv, tr";

// "Buy: eggs, milk" → ["Buy", "eggs", "milk"]; "call Anna, ask about rent" → ["call Anna", "ask about rent"].
// Never splits a comma between digits (1,200). A colon splits only before a comma list. Inside that list,
// "and" (and its equivalents in every date-words language) also separates items: "Improve home: measure the area,
// order a carpet and arrange delivery" gives four parts. Without a colon, "and" stays text. null = one task.
// A URL (up to a comma that ends a word, `https://x.com/a,b` keeps its comma) or a time is one token: its commas
// are kept, so the list does not split inside it.
const ONE_TOKEN = /(?:https?:\/\/|www\.)(?:[^\s,]|,(?!\s|$))+|\d{1,2}:\d{2}(?::\d{2})?/giu;

export function splitSubtasks(title) {
  const { andRe } = dateWords(LIST_LANGUAGES);
  const items = (s, joins = false) => s.replace(ONE_TOKEN, (m) => m.replace(/,/gu, "\uE001")).replace(/(\d),(?=\d)/gu, "$1\uE000").split(",")
    // An item that is only an "and" word ("milk, och, eggs") is kept as text, never dropped.
    .flatMap((x) => {
      if (!joins) return [x];
      const parts = x.split(andRe).map((y) => y.trim()).filter(Boolean);
      return parts.length ? parts : [x];
    })
    .map((x) => x.replace(/[\uE000\uE001]/gu, ",").trim()).filter(Boolean);
  const colon = title.match(/^([^:,]*[^\d\s:,])\s*:\s+(.+)$/u);
  if (colon && items(colon[2]).length > 1) {
    const list = items(colon[2], true);
    return list.length ? [colon[1].trim(), ...list] : null;
  }
  const parts = items(title);
  return parts.length > 1 ? parts : null;
}
