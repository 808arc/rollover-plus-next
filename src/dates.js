// Dates, priority and repeats typed in tasks. The words themselves are in date-words.js.
import { moment } from "obsidian";
import { ISO, isoOf } from "./defaults";
import { dateWords, normWord } from "./date-words";

const DAY_NAMES = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
const REPEAT_N_RE = /(?:^|\s)every\s+(\d+)\s+(days?|weeks?|months?|years?)(?=\s|$|[.,;:!?])/iu;

const addDays = (iso, n) => isoOf(moment(iso, ISO).add(n, "day"));
// Strictly after iso; `far` pushes a day within 3 days into the following week ("next friday").
function nextWeekday(iso, dow, far = false) {
  const m = moment(iso, ISO);
  let d = (dow - m.day() + 7) % 7 || 7;
  if (far && d < 4) d += 7;
  return isoOf(m.add(d, "day"));
}

export function nextOccurrence(baseIso, repeat) {
  const r = normWord(repeat).replace(/^(dai|week|month|year)ly$/u, (_, unit) => `every ${unit === "dai" ? "day" : unit}`); // "daily": data from older versions
  const old = r.match(/^weekly:([0-6])$/u);
  if (old) return nextWeekday(baseIso, Number(old[1]));
  const n = r.match(/^every (?:(\d+) )?(day|week|month|year)s?$/u);
  if (n) return isoOf(moment(baseIso, ISO).add(Number(n[1] || 1), n[2])); // moment clamps month ends
  const wd = r.match(/^every (\S+)$/u);
  const day = wd && dateWords().weekdays.get(wd[1]);
  return day === null || day === undefined ? null : nextWeekday(baseIso, day);
}

// "buy bread @tomorrow !!" → {title:"buy bread", scheduled, priority:"high", repeat, changed}
// implicit = also read date words without @ · languages = codes such as "en, de"
export function parseTokens(raw, today, { implicit = true, languages } = {}) {
  const words = dateWords(languages);
  let text = String(raw).replace(/[ʼ’]/g, "'");
  let priority = null, scheduled = null, repeat = null;
  const take = (re, fn) => {
    const m = text.match(re);
    const v = m && fn(m);
    if (v) text = `${text.slice(0, m.index)} ${text.slice(m.index + m[0].length)}`;
    return v || null;
  };
  const level = (m) => ["medium", "high", "highest"][m[1].length - 1];
  priority = take(/(?:^|\s)(!{1,3})(?=\s|$)/u, level) || take(/(!{2,3})$/u, level);

  text = text.replace(/(?:^|\s)@([^\s@]+)/gu, (whole, token) => {
    const w = token.replace(/[.,;:!?]+$/u, "").toLowerCase();
    const date = words.offsets.has(w) ? addDays(today, words.offsets.get(w))
      : words.weekdays.has(w) ? nextWeekday(today, words.weekdays.get(w))
      : /^\d{4}-\d{2}-\d{2}$/.test(w) ? w
      : /^in\d{1,4}d$/.test(w) ? addDays(today, Number(w.slice(2, -1))) : null;
    if (date) { scheduled ||= date; return " "; }
    if (words.repeats.has(w)) { repeat ||= `every ${words.repeats.get(w)}`; return " "; }
    return whole;
  });

  if (implicit) {
    const day = (m) => words.weekdays.get(normWord(m[2]));
    repeat ||= take(words.everyRe, (m) => `every ${DAY_NAMES[day(m)]}`)
      || take(words.repeatRe, (m) => `every ${words.repeats.get(normWord(m[1]))}`)
      || take(REPEAT_N_RE, (m) => `every ${m[1]} ${m[2].toLowerCase()}`);
    scheduled ||= take(words.offsetRe, (m) => addDays(today, words.offsets.get(normWord(m[1]))));
    for (const re of words.inDays) scheduled ||= take(re, (m) => addDays(today, Number(m[1])));
    scheduled ||= take(words.nextRe, (m) => nextWeekday(today, day(m), true)) || take(words.onRe, (m) => nextWeekday(today, day(m)));
  }

  const title = text.replace(/\s+/g, " ").trim() || String(raw).trim();
  return { title, priority, scheduled, repeat, changed: Boolean(priority || scheduled || repeat) };
}

// The "when" of a typed command: friday, next friday, tomorrow, in 3 days, 2026-12-20. Null if other words remain.
export function whenToIso(text, today, languages) {
  const when = normWord(text).replace(/[.,;:!?]+$/u, "");
  if (/^\d{4}-\d{2}-\d{2}$/.test(when)) return when;
  const { weekdays } = dateWords(languages);
  if (weekdays.has(when)) return nextWeekday(today, weekdays.get(when));
  const p = parseTokens(when, today, { languages });
  return p.title === when ? p.scheduled : null; // parseTokens gives the text back when nothing is left over
}
