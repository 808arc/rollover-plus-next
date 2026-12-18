// Dates, priority and repeats typed in tasks. The words themselves are in date-words.js.
import { moment } from "obsidian";
import { ISO, isoOf } from "./defaults";
import { dateWords, normWord, DAY_NAMES } from "./date-words";

// A real calendar date written YYYY-MM-DD: 2026-02-30 and 2025-02-29 are not. Plain arithmetic, so no Date
// rollover and no time zone.
export function isIsoDate(s) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/u.exec(s);
  if (!m) return false;
  const [y, mo, d] = m.slice(1).map(Number);
  const leap = y % 4 === 0 && (y % 100 !== 0 || y % 400 === 0);
  const days = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][mo - 1];
  return y >= 1 && days !== undefined && d >= 1 && d <= days;
}

const addTo = (iso, n, unit = "day") => isoOf(moment(iso, ISO).add(n, unit)); // moment clamps month ends
// Strictly after iso; `far` pushes a day within 3 days into the following week ("next friday").
function nextWeekday(iso, dow, far = false) {
  const m = moment(iso, ISO);
  let d = (dow - m.day() + 7) % 7 || 7;
  if (far && d < 4) d += 7;
  return isoOf(m.add(d, "day"));
}

// The next 15 march that is not before today, or in the given year. Null for 31 february.
function calendarDate(today, day, month, year) {
  const from = year ? Number(year) : Number(today.slice(0, 4));
  for (let y = from; y <= (year ? from : from + 4); y++) { // + 4: 29 february
    const m = moment([y, month, Number(day)]);
    if (m.isValid() && (year || isoOf(m) >= today)) return isoOf(m);
  }
  return null;
}

// Next date after baseIso for: every day / 2 weeks / month / year, every monday, every monday and friday,
// every weekday, every month on the 15th. Null for anything else.
export function nextOccurrence(baseIso, repeat) {
  if (!moment(baseIso, ISO).isValid()) return null; // the month loop below would never end
  const r = normWord(repeat).replace(/\s+when done$/u, "").replace(/^every week on /u, "every ") /* as Tasks writes it */.replace(/^(dai|week|month|year)ly$/u, (_, unit) => `every ${unit === "dai" ? "day" : unit}`); // "daily": data from older versions
  const old = r.match(/^weekly:([0-6])$/u);
  if (old) return nextWeekday(baseIso, Number(old[1]));
  const n = r.match(/^every (?:(\d+) )?(day|week|month|year)s?$/u);
  if (n) return Number(n[1] ?? 1) > 0 ? addTo(baseIso, Number(n[1] ?? 1), n[2]) : null;
  const on = r.match(/^every month on (?:the )?(\d{1,2})(?:st|nd|rd|th)?$/u);
  if (on) {
    if (on[1] < 1 || on[1] > 31) return null;
    for (let k = 0; ; k++) { // the 31st means the last day in shorter months
      const m = moment(baseIso, ISO).startOf("month").add(k, "month");
      const date = isoOf(m.date(Math.min(Number(on[1]), m.daysInMonth())));
      if (date > baseIso) return date;
    }
  }
  if (!r.startsWith("every ")) return null;
  const { weekdays } = dateWords();
  const days = r === "every weekday" ? [1, 2, 3, 4, 5] : r.slice(6).split(/\s*,\s*|\s+and\s+/u).map((w) => weekdays.get(w));
  return days.includes(undefined) ? null : days.map((d) => nextWeekday(baseIso, d)).sort()[0];
}

export const ordinal = (n) => `${n}${/1\d$/.test(n) ? "th" : { 1: "st", 2: "nd", 3: "rd" }[n % 10] || "th"}`;

// UX-19 (#175): `!`, `!!`, `!!!` at the start or the end of a task mean medium, high, highest; nowhere else, so
// "a != b", URLs, code and "Buy ! milk" stay text. Spaces around the text do not count. A marker needs a space
// before it ("Call mom !"), except `!!`/`!!!` right after a letter or digit ("Call mom!!"), so "Done!" is
// punctuation. GLUED_BANG = true would read a single glued "!" too ("Done!" → medium).
export const GLUED_BANG = false;
const LEVELS = ["medium", "high", "highest"];
const BANG_START = /^(!{1,3})(?:\s+|$)/u;
const BANG_END = /(?:^|\s)(!{1,3})$/u;
const BANG_GLUED = GLUED_BANG ? /[\p{L}\p{N}](!{1,3})$/u : /[\p{L}\p{N}](!{2,3})$/u;
const RANK = { highest: 5, high: 4, medium: 3 };
const rank = (p) => RANK[p] || 0;

// "  ! Buy milk !! " → {text: "Buy milk", priority: "high"} (the stronger of two markers); no marker → priority null.
export function takeBang(raw) {
  let text = String(raw).trim(), priority = null;
  const level = (m) => { const p = LEVELS[m[1].length - 1]; if (rank(p) > rank(priority)) priority = p; };
  const end = text.match(BANG_END) || text.match(BANG_GLUED);
  if (end) { level(end); text = text.slice(0, text.length - end[1].length).trimEnd(); }
  const start = text.match(BANG_START);
  if (start && start[0].length < text.length) { level(start); text = text.slice(start[0].length); }
  return { text, priority };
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
  const bang = (s) => { const b = takeBang(s); if (rank(b.priority) > rank(priority)) priority = b.priority; return b.text; };
  text = bang(text); // before the dates: "call @monday!!"
  const offset = (word) => { const o = words.offsets.get(normWord(word)); return o && addTo(today, o.n, o.unit); };
  const day = (word) => words.weekdays.get(normWord(word));

  text = text.replace(/(?:^|\s)@([^\s@]+)/gu, (whole, token) => {
    const w = token.replace(/[.,;:!?]+$/u, "").toLowerCase();
    const ahead = w.match(/^in(\d{1,3})([dwmy])$/);
    const date = offset(w)
      || (words.weekdays.has(w) ? nextWeekday(today, day(w))
        : isIsoDate(w) ? w
        : ahead ? addTo(today, Number(ahead[1]), { d: "day", w: "week", m: "month", y: "year" }[ahead[2]]) : null);
    if (date) { scheduled ||= date; return " "; }
    if (words.repeats.has(w)) { repeat ||= words.repeats.get(w); return " "; }
    return whole;
  });

  if (implicit) {
    for (const re of words.monthDay) {
      repeat ||= take(re, (m) => { const n = Number(m[1] || m[2]); return n >= 1 && n <= 31 && `every month on the ${ordinal(n)}`; });
    }
    for (const { unit, re } of words.everyN) repeat ||= take(re, (m) => Number(m[1]) > 0 && `every ${Number(m[1])} ${unit}${Number(m[1]) === 1 ? "" : "s"}`);
    repeat ||= take(words.everyRe, (m) => {
      const days = [...new Set([...m[1].matchAll(words.dayRe)].map((x) => DAY_NAMES[day(x[1])]))];
      return `every ${days.join(", ").replace(/, ([^,]*)$/, " and $1")}`;
    }) || take(words.repeatRe, (m) => words.repeats.get(normWord(m[1])));

    scheduled ||= take(words.offsetRe, (m) => offset(m[1]));
    for (const { unit, re } of words.ahead) scheduled ||= take(re, (m) => addTo(today, Number(m[1]), unit));
    scheduled ||= take(words.nextRe, (m) => nextWeekday(today, day(m[1]), true))
      || take(words.dayMonthRe, (m) => calendarDate(today, m[1], words.months.get(normWord(m[2])), m[3]))
      || take(words.monthDayRe, (m) => calendarDate(today, m[2], words.months.get(normWord(m[1])), m[3]))
      || take(words.onRe, (m) => nextWeekday(today, day(m[1])));
  }

  text = bang(text); // after them: "oat milk !!! @tomorrow"
  const title = text.replace(/\s+/g, " ").trim() || String(raw).trim();
  return { title, priority, scheduled, repeat, changed: Boolean(priority || scheduled || repeat) };
}

// The "when" of a typed command: friday, next friday, tomorrow, in 3 days, 2026-12-20. Null if other words remain.
export function whenToIso(text, today, languages) {
  const when = normWord(text).replace(/[.,;:!?]+$/u, "");
  if (/^\d{4}-\d{2}-\d{2}$/u.test(when)) return isIsoDate(when) ? when : null;
  const { weekdays } = dateWords(languages);
  if (weekdays.has(when)) return nextWeekday(today, weekdays.get(when));
  const p = parseTokens(when, today, { languages });
  return p.title === when ? p.scheduled : null; // parseTokens gives the text back when nothing is left over
}
