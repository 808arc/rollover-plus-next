// Dates typed in tasks: EN RU UK PL HE. No \b (it fails next to non-Latin letters).
import { moment } from "obsidian";
import { ISO, isoOf } from "./defaults";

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

export function nextOccurrence(baseIso, repeat) {
  const r = norm(String(repeat)).trim();
  const n = r.match(/^every (?:(\d+) )?(day|week|month|year)s?$/u);
  if (n) return isoOf(moment(baseIso, ISO).add(Number(n[1] || 1), n[2])); // moment clamps month ends
  const wd = r.match(/^every (\S+)$/u);
  return wd && WEEKDAYS[wd[1]] !== undefined ? nextWeekday(baseIso, WEEKDAYS[wd[1]]) : null;
}

// "buy bread @tomorrow !!" → {title:"buy bread", scheduled, priority:"high", repeat, changed}
export function parseTokens(raw, today) {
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
