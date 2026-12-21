/* Generated from src/ by `npm run build`. Do not edit. */
"use strict";
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// src/plugin.js
var plugin_exports = {};
__export(plugin_exports, {
  default: () => plugin_default
});
module.exports = __toCommonJS(plugin_exports);
var import_obsidian20 = require("obsidian");

// src/defaults.js
var import_obsidian = require("obsidian");

// src/date-words.js
var UNITS = ["day", "week", "month", "year"];
var ONE_LETTER_AND = /* @__PURE__ */ new Set(["и", "і"]);
var AND_ELSEWHERE = /* @__PURE__ */ new Set(["en", "et", "ve"]);
var END = "(?=\\s|$|[.,;:!?])";
var START = "(?:^|\\s)";
var EXTRA = {
  en: {
    on: "on",
    next: "next",
    every: "every|each",
    and: "and|&",
    phrases: {
      "every day": "daily",
      "every week": "weekly",
      "every month": "monthly",
      "every year": "yearly|annually",
      "every 2 weeks": "biweekly|fortnightly|every other week|every second week",
      "every weekday": "every weekday|every workday|on weekdays|weekdays",
      "every saturday": "every weekend",
      "every 2 days": "every other day|every second day",
      "every 2 months": "every other month|every second month",
      "every 2 years": "every other year",
      "every 3 months": "quarterly|every quarter"
    },
    days: ["sun", "mon", "tue|tues", "wed", "thu|thur|thurs", "fri", "sat"],
    habit: ["on sundays", "on mondays", "on tuesdays", "on wednesdays", "on thursdays", "on fridays", "on saturdays"],
    months: ["jan", "feb", "mar", "apr", "", "jun", "jul", "aug", "sep|sept", "oct", "nov", "dec"],
    offsets: { "1 day": "tmrw", "2 day": "day after tomorrow|overmorrow", "1 week": "next-week|in a week", "1 month": "next-month|in a month", "1 year": "next-year|in a year" },
    monthDay: "every\\s+(?:month\\s+on\\s+)?(?:the\\s+)?(\\d{1,2})(?:st|nd|rd|th)(?:\\s+of\\s+(?:the|every|each)\\s+month)?|every\\s+month\\s+on\\s+(?:the\\s+)?(\\d{1,2})"
  },
  ru: {
    on: "в|во",
    every: "каждый|каждую|каждое|каждые|каждых",
    and: "и",
    phrases: {
      "every day": "ежедневно",
      "every week": "еженедельно|каждую неделю",
      "every month": "ежемесячно",
      "every year": "ежегодно",
      "every weekday": "по будням|каждый будний день",
      "every saturday": "каждые выходные|по выходным",
      "every 3 months": "ежеквартально|каждый квартал"
    },
    days: ["", "", "", "среду", "", "пятницу", "субботу"],
    habit: ["по воскресеньям", "по понедельникам", "по вторникам", "по средам", "по четвергам", "по пятницам", "по субботам"],
    offsets: { "1 week": "через неделю", "1 month": "через месяц", "1 year": "через год" },
    monthDay: "кажд(?:ое|ого)\\s+(\\d{1,2})(?:-?(?:е|го))?\\s+числ[оа]"
  },
  uk: {
    on: "в|у|на",
    every: "кожен|кожного|кожну|кожної|кожний|кожне|кожні|кожних|що",
    and: "і|й|та",
    phrases: {
      "every day": "щодня|кожного дня",
      "every week": "щотижня|кожного тижня",
      "every month": "щомісяця|кожного місяця",
      "every year": "щороку|кожного року",
      "every weekday": "по буднях|кожного буднього дня|у будні",
      "every saturday": "кожні вихідні|по вихідних",
      "every 3 months": "щокварталу"
    },
    days: ["неділю|неділі", "понеділка", "вівторка", "середу|середи", "четверга", "п'ятницю|п'ятниці", "суботу|суботи"],
    habit: ["щонеділі", "щопонеділка", "щовівторка", "щосереди", "щочетверга", "щоп'ятниці", "щосуботи"],
    offsets: { "1 week": "через тиждень|за тиждень", "1 month": "через місяць|за місяць", "1 year": "через рік|за рік" },
    ahead: "за",
    monthDay: "кожн(?:е|ого)\\s+(\\d{1,2})(?:-?(?:е|го))?\\s+числ[оа]"
  },
  pl: {
    on: "w|we",
    every: "każdy|każdą|każde|w każdy|w każdą|w każde|co",
    and: "i|oraz",
    phrases: {
      "every day": "codziennie|każdego dnia",
      "every week": "tygodniowo|każdego tygodnia",
      "every month": "miesięcznie|każdego miesiąca",
      "every year": "rocznie|każdego roku|corocznie",
      "every weekday": "w dni robocze|w każdy dzień roboczy",
      "every saturday": "w każdy weekend|co weekend",
      "every 3 months": "kwartalnie|co kwartał"
    },
    days: ["niedzielę|niedzieli", "poniedziałku", "wtorku", "środę|środy", "czwartku", "piątku", "sobotę|soboty"],
    habit: ["w niedziele", "w poniedziałki", "we wtorki", "w środy", "w czwartki", "w piątki", "w soboty"],
    offsets: { "0 day": "dziś", "1 week": "za tydzień", "1 month": "za miesiąc", "1 year": "za rok" },
    monthDay: "każdego\\s+(\\d{1,2})(?:-?go)?(?:\\s+dnia\\s+miesiąca)?"
  },
  he: {
    on: "ביום",
    every: "כל|כל יום",
    phrases: { "every day": "יומי", "every week": "שבועי", "every month": "חודשי", "every year": "שנתי", "every 2 days": "כל יומיים", "every 2 weeks": "כל שבועיים", "every 2 months": "כל חודשיים", "every weekday": "כל יום חול" },
    offsets: { "1 week": "בשבוע הבא|בעוד שבוע", "2 week": "בעוד שבועיים", "1 month": "בחודש הבא|בעוד חודש", "2 month": "בעוד חודשיים", "1 year": "בשנה הבאה|בעוד שנה" },
    monthDay: "כל\\s+(\\d{1,2})\\s+(?:לחודש|בחודש)"
  },
  es: {
    on: "el",
    every: "cada",
    and: "y",
    phrases: {
      "every day": "diario|diariamente|todos los días",
      "every week": "semanal|todas las semanas",
      "every month": "mensual|todos los meses",
      "every year": "anual|todos los años",
      "every weekday": "cada día laborable|de lunes a viernes",
      "every saturday": "cada fin de semana"
    },
    days: ["", "", "", "miercoles", "", "", "sabado"],
    habit: ["los domingos", "los lunes", "los martes", "los miércoles", "los jueves", "los viernes", "los sábados"],
    offsets: { "1 day": "manana", "1 week": "próxima semana|en una semana", "1 month": "en un mes", "1 year": "en un año" },
    ahead: "en",
    monthDay: "(?:cada\\s+día|el\\s+día)\\s+(\\d{1,2})\\s+de\\s+cada\\s+mes|cada\\s+día\\s+(\\d{1,2})"
  },
  de: {
    on: "am",
    every: "jeden|jede|jedes|alle",
    and: "und",
    phrases: { "every day": "täglich", "every week": "wöchentlich", "every month": "monatlich", "every year": "jährlich", "every weekday": "werktags|jeden werktag", "every saturday": "jedes wochenende", "every 3 months": "vierteljährlich|jedes quartal" },
    habit: ["sonntags", "montags", "dienstags", "mittwochs", "donnerstags", "freitags", "samstags"],
    offsets: { "1 week": "in einer woche", "1 month": "in einem monat", "1 year": "in einem jahr" },
    monthDay: "jeden\\s+(\\d{1,2})\\.(?:\\s+(?:des|im)\\s+monats?)?"
  },
  fr: {
    on: "le",
    every: "chaque|tous les|toutes les",
    and: "et",
    phrases: {
      "every day": "quotidiennement|tous les jours",
      "every week": "hebdomadairement|toutes les semaines",
      "every month": "mensuellement|tous les mois",
      "every year": "annuellement|chaque année|tous les ans",
      "every weekday": "chaque jour ouvré|du lundi au vendredi",
      "every saturday": "chaque week-end|tous les week-ends"
    },
    habit: ["tous les dimanches", "tous les lundis", "tous les mardis", "tous les mercredis", "tous les jeudis", "tous les vendredis", "tous les samedis"],
    offsets: { "1 week": "dans une semaine", "1 month": "dans un mois", "1 year": "dans un an" },
    monthDay: "(?:tous\\s+les|le)\\s+(\\d{1,2})\\s+(?:du|de\\s+chaque)\\s+mois"
  },
  it: { on: "di|il", every: "ogni", and: "e" },
  pt: { on: "na|no|em", every: "cada|todo|toda|todos os|todas as", and: "e", days: ["", "segunda", "terça", "quarta", "quinta", "sexta", ""] },
  nl: { on: "op", every: "elke|elk|iedere|ieder", and: "en" },
  cs: { on: "v|ve", every: "každý|každou|každé|každých", and: "a", days: ["neděli", "", "", "středu", "", "", "sobotu"] },
  sv: { on: "på", every: "varje|var", and: "och", phrases: { "every day": "varje dag|dagligen" } },
  tr: { every: "her", and: "ve" }
};
var DATE_LANGUAGES = "en, ru, uk, pl, he, es, de, fr";
var normWord = (s) => String(s).toLowerCase().replace(/[ʼ’]/g, "'").replace(/\s+/g, " ").trim();
var split = (words3) => words3 ? words3.split("|") : [];
var alt = (words3) => [...new Set(words3)].filter(Boolean).sort((a, b) => b.length - a.length).map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/ /g, "\\s+")).join("|");
var find = (pattern) => new RegExp(`${START}${pattern}${END}`, "iu");
var spaced = (words3) => words3.length ? `(?:${alt(words3)})\\s+` : "";
var cache = /* @__PURE__ */ new Map();
function dateWords(languages = DATE_LANGUAGES) {
  if (!cache.has(languages)) cache.set(languages, build(languages));
  return cache.get(languages);
}
function build(languages) {
  const words3 = { weekdays: /* @__PURE__ */ new Map(), months: /* @__PURE__ */ new Map(), offsets: /* @__PURE__ */ new Map(), repeats: /* @__PURE__ */ new Map(), ahead: [], everyN: [], monthDay: [] };
  const all = { on: [], next: [], every: [], and: [] };
  const habits = [];
  const add = (map, list, value) => list.forEach((w) => {
    if (w && !map.has(normWord(w))) map.set(normWord(w), value);
  });
  for (const lang of /* @__PURE__ */ new Set(["en", ...languages.split(",").map((l) => l.trim().toLowerCase()).filter(Boolean)])) {
    let relative, count2, weekday, month;
    try {
      relative = new Intl.RelativeTimeFormat(lang, { numeric: "auto" });
      count2 = new Intl.RelativeTimeFormat(lang, { numeric: "always" });
      weekday = new Intl.DateTimeFormat(lang, { weekday: "long", timeZone: "UTC" });
      month = new Intl.DateTimeFormat(lang, { day: "numeric", month: "long", timeZone: "UTC" });
    } catch {
      continue;
    }
    const extra = EXTRA[lang] || {};
    for (const key of Object.keys(all)) all[key].push(...split(extra[key]));
    for (let d = 0; d < 7; d++) {
      add(words3.weekdays, [weekday.format(Date.UTC(2023, 0, 1 + d)).replace(/^יום /u, ""), ...split(extra.days?.[d])], d);
    }
    for (let m = 0; m < 12; m++) {
      add(words3.months, [month.formatToParts(Date.UTC(2023, m, 15)).find((p) => p.type === "month")?.value, ...split(extra.months?.[m])], m);
    }
    for (const [n, unit] of [[0, "day"], [1, "day"], [2, "day"], [1, "week"], [1, "month"], [1, "year"]]) {
      const word = relative.format(n, unit);
      if (!/\d/.test(word)) add(words3.offsets, [word], { n, unit });
    }
    for (const [key, list] of Object.entries(extra.offsets || {})) add(words3.offsets, split(list), { n: parseInt(key, 10), unit: key.split(" ")[1] });
    for (const [rule2, list] of Object.entries(extra.phrases || {})) add(words3.repeats, split(list), rule2);
    (extra.habit || []).forEach((word, d) => {
      habits.push(normWord(word));
      add(words3.repeats, [word], `every ${DAY_NAMES[d]}`);
    });
    const every = split(extra.every);
    for (const unit of UNITS) {
      const forms = [1, 2, 3, 5, 21].map((n) => normWord(new Intl.NumberFormat(lang, { style: "unit", unit, unitDisplay: "long" }).format(n)).match(/^(\d+) ([^\d()]+)$/u));
      if (forms[0]) add(words3.repeats, every.map((e) => `${e} ${forms[0][2]}`), `every ${unit}`);
      if (every.length) words3.everyN.push({ unit, re: find(`(?:${alt(every)})\\s+(\\d{1,3})\\s+(?:${alt(forms.map((f) => f?.[2]))})`) });
      const around = [1, 2, 3, 5, 21].map((n) => normWord(count2.format(n, unit)).match(/^([^\d()]*?) ?\d+ ([^\d()]+)$/u)).filter(Boolean);
      if (around.length) {
        words3.ahead.push({ unit, re: find(`${spaced([...around.map((m) => m[1]).filter(Boolean), ...split(extra.ahead)])}(\\d{1,3})\\s+(?:${alt(around.map((m) => m[2]))})`) });
      }
    }
    if (extra.monthDay) words3.monthDay.push(find(`(?:${extra.monthDay})`));
  }
  const days = `(?:${alt(words3.weekdays.keys())})`;
  const months = `(${alt(words3.months.keys())})`;
  const join = `\\s+(?:${alt(all.and)})\\s+`;
  return {
    ...words3,
    dayRe: new RegExp(`(?:^|[\\s,])(${alt(words3.weekdays.keys())})(?=$|[\\s,])`, "giu"),
    offsetRe: find(`(${alt(words3.offsets.keys())})`),
    // Phrases ("every day") and habits ("montags"). Other single words, such as "weekly" or "diario", need an @.
    repeatRe: find(`(${alt([...words3.repeats.keys()].filter((w) => w.includes(" ") || habits.includes(w)))})`),
    // "and" as a whole word, for SUB-01 (#185): joins the items of a list after a colon. One-letter words are left
    // out unless listed in ONE_LETTER_AND (a Czech "a" would split "order a carpet", a Polish "i" would split "I will").
    andRe: new RegExp(`(?:^|\\s+)(?:${alt(all.and.filter((w) => w.length > 1 ? !AND_ELSEWHERE.has(w) : ONE_LETTER_AND.has(w)))})(?:\\s+|$)`, "iu"),
    onRe: find(`(?:${alt(all.on)})\\s+(${days})`),
    nextRe: find(`(?:${alt(all.next)})\\s+(${days})`),
    // "every monday", "every monday and friday", "every monday, wednesday and friday"
    everyRe: find(`(?:${alt(all.every)})\\s+(${days}(?:(?:\\s*,\\s*${days})*${join}${days})?)`),
    // "15 march", "on the 15th of march 2027", "15 de marzo", "15. März"
    dayMonthRe: find(`(?:(?:${alt(all.on)})\\s+)?(?:the\\s+)?(\\d{1,2})(?:st|nd|rd|th|\\.|-?го)?\\s+(?:of\\s+|de\\s+|ב)?${months}(?:\\s+(?:de\\s+)?(\\d{4}))?`),
    // "march 15" only before the end, punctuation or a year: "may 5 people come" is not a date
    monthDayRe: new RegExp(`${START}(?:on\\s+)?${months}\\s+(\\d{1,2})(?:(?:st|nd|rd|th)(?=\\s|$|[.,;:!?])|(?=\\s*$|[.,;:!?]|,?\\s+\\d{4}(?!\\d)))(?:,?\\s+(\\d{4})(?!\\d))?`, "iu")
  };
}
var DAY_NAMES = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];

// src/defaults.js
var ISO = "YYYY-MM-DD";
var isoOf = (m = (0, import_obsidian.moment)()) => m.format(ISO);
var minuteOf = (ts) => (0, import_obsidian.moment)(ts).format(`${ISO} HH:mm`);
var stamp = ({ ts, day }) => minuteOf(ts).startsWith(day) ? minuteOf(ts) : day;
var LOG_CAP = 5e3;
var count = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;
var DEFAULTS = {
  dailyNoteFolder: "",
  rolloverOnFileCreate: false,
  // upstream key name, kept for saved settings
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
  tasksHandover: true,
  // finish tasks through the Tasks plugin when it is on
  splitSubtasks: true,
  eventLog: true,
  queueLimit: 4,
  queueSort: "priority",
  // or newest, oldest, custom: the button at the top of the queue
  winSort: "newest",
  // or oldest, or priority
  taskFile: "RolloverPlus/Tasks.md",
  // blank = tasks live under today's Tasks heading
  exportFolder: "RolloverPlus",
  undoToast: true,
  implicitDates: true,
  dateLanguages: DATE_LANGUAGES,
  futureCommands: true,
  // on for new installs (DAT-02b); a saved value is kept as it is
  completionStamp: true,
  smartPriority: false,
  dashboard: true,
  winsPanel: true,
  queueRotation: true,
  swipeGestures: true,
  inlineEditing: true,
  dropTasks: true,
  completeParent: true,
  winPhrases: true,
  graphTime: true,
  // Trail starts with the time nodes shown
  graphLanguage: "English",
  // any language, by name
  winSeconds: 30,
  // until the next win comes up; 0 = never
  winsPaused: false,
  // the pause button at the top of the wins
  keepWins: true,
  // the block also shows wins from earlier days
  tonePhrases: false,
  graphView: true,
  llm: false,
  // off = no network requests at all
  llmProvider: "offline",
  llmEndpoint: "",
  llmEndpointFor: "",
  // the provider llmEndpoint was set for; another provider uses its own address
  llmApiKeys: {},
  // {provider: key}, on this device only
  llmParkedKey: "",
  // a key from before SEC-02 with no provider chosen; the first one picked in settings gets it
  llmModel: "",
  winTone: "clinical",
  graphPrompt: "",
  // empty = GRAPH_PROMPT in categories.js
  customWinPrompt: "2-4 word concrete positive outcome in the same language as the task"
};

// src/markdown.js
var import_obsidian3 = require("obsidian");

// src/dates.js
var import_obsidian2 = require("obsidian");
function isIsoDate(s) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/u.exec(s);
  if (!m) return false;
  const [y, mo, d] = m.slice(1).map(Number);
  const leap = y % 4 === 0 && (y % 100 !== 0 || y % 400 === 0);
  const days = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][mo - 1];
  return y >= 1 && days !== void 0 && d >= 1 && d <= days;
}
var addTo = (iso, n, unit = "day") => isoOf((0, import_obsidian2.moment)(iso, ISO).add(n, unit));
function nextWeekday(iso, dow, far = false) {
  const m = (0, import_obsidian2.moment)(iso, ISO);
  let d = (dow - m.day() + 7) % 7 || 7;
  if (far && d < 4) d += 7;
  return isoOf(m.add(d, "day"));
}
function calendarDate(today, day, month, year) {
  const from = year ? Number(year) : Number(today.slice(0, 4));
  for (let y = from; y <= (year ? from : from + 4); y++) {
    const m = (0, import_obsidian2.moment)([y, month, Number(day)]);
    if (m.isValid() && (year || isoOf(m) >= today)) return isoOf(m);
  }
  return null;
}
function nextOccurrence(baseIso, repeat) {
  if (!(0, import_obsidian2.moment)(baseIso, ISO).isValid()) return null;
  const r = normWord(repeat).replace(/\s+when done$/u, "").replace(/^every week on /u, "every ").replace(/^(dai|week|month|year)ly$/u, (_, unit) => `every ${unit === "dai" ? "day" : unit}`);
  const old = r.match(/^weekly:([0-6])$/u);
  if (old) return nextWeekday(baseIso, Number(old[1]));
  const n = r.match(/^every (?:(\d+) )?(day|week|month|year)s?$/u);
  if (n) return Number(n[1] ?? 1) > 0 ? addTo(baseIso, Number(n[1] ?? 1), n[2]) : null;
  const on = r.match(/^every month on (?:the )?(\d{1,2})(?:st|nd|rd|th)?$/u);
  if (on) {
    if (on[1] < 1 || on[1] > 31) return null;
    for (let k = 0; ; k++) {
      const m = (0, import_obsidian2.moment)(baseIso, ISO).startOf("month").add(k, "month");
      const date = isoOf(m.date(Math.min(Number(on[1]), m.daysInMonth())));
      if (date > baseIso) return date;
    }
  }
  if (!r.startsWith("every ")) return null;
  const { weekdays } = dateWords();
  const days = r === "every weekday" ? [1, 2, 3, 4, 5] : r.slice(6).split(/\s*,\s*|\s+and\s+/u).map((w) => weekdays.get(w));
  return days.includes(void 0) ? null : days.map((d) => nextWeekday(baseIso, d)).sort()[0];
}
var ordinal = (n) => `${n}${/1\d$/.test(n) ? "th" : { 1: "st", 2: "nd", 3: "rd" }[n % 10] || "th"}`;
var GLUED_BANG = false;
var LEVELS = ["medium", "high", "highest"];
var BANG_START = /^(!{1,3})(?:\s+|$)/u;
var BANG_END = /(?:^|\s)(!{1,3})$/u;
var BANG_GLUED = GLUED_BANG ? /[\p{L}\p{N}](!{1,3})$/u : /[\p{L}\p{N}](!{2,3})$/u;
var RANK = { highest: 5, high: 4, medium: 3 };
var rank = (p) => RANK[p] || 0;
function takeBang(raw) {
  let text = String(raw).trim(), priority = null;
  const level = (m) => {
    const p = LEVELS[m[1].length - 1];
    if (rank(p) > rank(priority)) priority = p;
  };
  const end = text.match(BANG_END) || text.match(BANG_GLUED);
  if (end) {
    level(end);
    text = text.slice(0, text.length - end[1].length).trimEnd();
  }
  const start = text.match(BANG_START);
  if (start && start[0].length < text.length) {
    level(start);
    text = text.slice(start[0].length);
  }
  return { text, priority };
}
function parseTokens(raw, today, { implicit = true, languages } = {}) {
  const words3 = dateWords(languages);
  let text = String(raw).replace(/[ʼ’]/g, "'");
  let priority = null, scheduled = null, repeat = null;
  const take = (re, fn) => {
    const m = text.match(re);
    const v = m && fn(m);
    if (v) text = `${text.slice(0, m.index)} ${text.slice(m.index + m[0].length)}`;
    return v || null;
  };
  const bang = (s) => {
    const b = takeBang(s);
    if (rank(b.priority) > rank(priority)) priority = b.priority;
    return b.text;
  };
  text = bang(text);
  const offset = (word) => {
    const o = words3.offsets.get(normWord(word));
    return o && addTo(today, o.n, o.unit);
  };
  const day = (word) => words3.weekdays.get(normWord(word));
  text = text.replace(/(?:^|\s)@([^\s@]+)/gu, (whole, token) => {
    const w = token.replace(/[.,;:!?]+$/u, "").toLowerCase();
    const ahead = w.match(/^in(\d{1,3})([dwmy])$/);
    const date = offset(w) || (words3.weekdays.has(w) ? nextWeekday(today, day(w)) : isIsoDate(w) ? w : ahead ? addTo(today, Number(ahead[1]), { d: "day", w: "week", m: "month", y: "year" }[ahead[2]]) : null);
    if (date) {
      scheduled ||= date;
      return " ";
    }
    if (words3.repeats.has(w)) {
      repeat ||= words3.repeats.get(w);
      return " ";
    }
    return whole;
  });
  if (implicit) {
    for (const re of words3.monthDay) {
      repeat ||= take(re, (m) => {
        const n = Number(m[1] || m[2]);
        return n >= 1 && n <= 31 && `every month on the ${ordinal(n)}`;
      });
    }
    for (const { unit, re } of words3.everyN) repeat ||= take(re, (m) => Number(m[1]) > 0 && `every ${Number(m[1])} ${unit}${Number(m[1]) === 1 ? "" : "s"}`);
    repeat ||= take(words3.everyRe, (m) => {
      const days = [...new Set([...m[1].matchAll(words3.dayRe)].map((x) => DAY_NAMES[day(x[1])]))];
      return `every ${days.join(", ").replace(/, ([^,]*)$/, " and $1")}`;
    }) || take(words3.repeatRe, (m) => words3.repeats.get(normWord(m[1])));
    scheduled ||= take(words3.offsetRe, (m) => offset(m[1]));
    for (const { unit, re } of words3.ahead) scheduled ||= take(re, (m) => addTo(today, Number(m[1]), unit));
    scheduled ||= take(words3.nextRe, (m) => nextWeekday(today, day(m[1]), true)) || take(words3.dayMonthRe, (m) => calendarDate(today, m[1], words3.months.get(normWord(m[2])), m[3])) || take(words3.monthDayRe, (m) => calendarDate(today, m[2], words3.months.get(normWord(m[1])), m[3])) || take(words3.onRe, (m) => nextWeekday(today, day(m[1])));
  }
  text = bang(text);
  const title = text.replace(/\s+/g, " ").trim() || String(raw).trim();
  return { title, priority, scheduled, repeat, changed: Boolean(priority || scheduled || repeat) };
}
function whenToIso(text, today, languages) {
  const when = normWord(text).replace(/[.,;:!?]+$/u, "");
  if (/^\d{4}-\d{2}-\d{2}$/u.test(when)) return isIsoDate(when) ? when : null;
  const { weekdays } = dateWords(languages);
  if (weekdays.has(when)) return nextWeekday(today, weekdays.get(when));
  const p = parseTokens(when, today, { languages });
  return p.title === when ? p.scheduled : null;
}

// src/markdown.js
function splitLines(content) {
  return { lines: content.split(/\r\n|\n|\r/), nl: content.match(/\r\n|\n|\r/)?.[0] || "\n" };
}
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
    if (f && !(f[1][0] === "`" && f[2].includes("`"))) {
      fence = f[1];
      return false;
    }
    return true;
  });
}
function headingLevels(lines) {
  return markdownMask(lines).map((ok, i) => ok ? lines[i].match(/^\s*(#{1,6})\s+/)?.[1].length || 0 : 0);
}
var fieldRe = (name, flags = "iu") => new RegExp(`\\s*\\[${name}::\\s*([^\\]]*?)\\s*\\]`, flags);
var getField = (text, name) => String(text).match(fieldRe(name))?.[1].trim() || null;
function setField(text, name, value) {
  const s = String(text).replace(fieldRe(name, "giu"), "");
  if (!value) return s.trimEnd();
  const [, head, id = ""] = s.match(/^(.*?)(\s+\^[\w-]+)?\s*$/u);
  return `${head.trimEnd()}${head.trim() ? " " : ""}[${name}:: ${value}]${id}`;
}
var getEffect = (text) => String(text).match(/%%\s*fx:\s*([^%]+?)\s*%%/iu)?.[1] || null;
var EMOJI_REPEAT = /🔁\uFE0F?\s*every [a-z0-9, ]+/giu;
function stripMeta(body) {
  return String(body).replace(/\[[\w-]+::[^\]]*\]|%%[\s\S]*?%%|<!--[\s\S]*?-->/gu, " ").replace(/(?:^|\s)\^[\w-]+\s*$/u, " ").replace(EMOJI_REPEAT, " ").replace(/[✅➕⏳📅🛫❌🔁]\uFE0F?\s*(?:\d{4}-\d{2}-\d{2})?/gu, " ").replace(/\s+/g, " ").trim();
}
var PRIORITY_RANK = { highest: 5, high: 4, medium: 3, low: 1, lowest: 0 };
var rank2 = (p) => PRIORITY_RANK[String(p || "").toLowerCase()] ?? 2;
var TASK_RE = /^([ \t]*)([*+-]) \[([^\]]*)\](?: (.*))?$/u;
function parseLine(line, index, markers) {
  const m = String(line).match(TASK_RE);
  if (!m || Array.from(m[3]).length > 2) return null;
  const [, indent, bullet, rawMark, body = ""] = m;
  const mark = rawMark.trim() ? rawMark : " ";
  const title = stripMeta(body);
  return {
    raw: line,
    line: index,
    end: index,
    indent,
    bullet,
    mark,
    body,
    title,
    key: title.toLowerCase(),
    status: mark === "-" ? "cancelled" : mark !== " " && markers.includes(mark) ? "done" : "todo",
    scheduled: getField(body, "scheduled"),
    priority: getField(body, "priority"),
    repeat: getField(body, "repeat"),
    completion: getField(body, "completion"),
    effect: getEffect(body),
    children: []
  };
}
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
      if (t) parent.children.push(Object.assign(t, { parentKey: parent.key }));
      return;
    }
    parent = t;
    if (t) tasks.push(t);
  });
  return tasks;
}
function locate(lines, block, near) {
  let best = -1;
  for (let i = 0; i + block.length <= lines.length; i++) {
    if (block.every((l, k) => lines[i + k] === l) && (best < 0 || Math.abs(i - near) < Math.abs(best - near))) best = i;
  }
  return best;
}
var flatTasks = (tasks) => tasks.flatMap((t) => [t, ...t.children]);
var formatLine = (t, mark, body) => `${t.indent}${t.bullet} [${mark}] ${body}`.trimEnd();
function nested(children) {
  const above = [];
  return children.map((sub) => {
    const indent = sub.indent.replace(/\t/g, "    ").length;
    while (above.length && above.at(-1) >= indent) above.pop();
    return { sub, depth: above.push(indent) - 1 };
  });
}
function rebuildBody(oldBody, title, { scheduled, priority, repeat, effect = getEffect(oldBody) } = {}) {
  const extras = (oldBody.match(/\[[\w-]+::[^\]]*\]/gu) || []).filter((f) => !/^\[(scheduled|priority|repeat)::/iu.test(f));
  const id = oldBody.match(/\s(\^[\w-]+)\s*$/u)?.[1];
  const hidden = oldBody.match(/%%(?!\s*fx:)[\s\S]*?%%|<!--[\s\S]*?-->|[✅➕⏳📅🛫❌]\uFE0F?\s*\d{4}-\d{2}-\d{2}/gu) || [];
  hidden.unshift(...(oldBody.match(EMOJI_REPEAT) || []).map((r) => r.trim()));
  let body = effect ? `${title} %%fx: ${effect}%%` : title;
  body = setField(body, "scheduled", scheduled || getField(oldBody, "scheduled"));
  body = setField(body, "priority", priority || getField(oldBody, "priority"));
  body = setField(body, "repeat", repeat || getField(oldBody, "repeat"));
  return [body, ...extras, ...hidden, id].filter(Boolean).join(" ");
}
function completedLines(t, today, recur, stamp2 = true) {
  const dated = !t.completion && (stamp2 || recur && t.repeat);
  const done = formatLine(t, "x", dated ? setField(t.body, "completion", today) : t.body);
  const planned = (0, import_obsidian3.moment)(t.scheduled || "", ISO);
  const from = planned.isValid() && isoOf(planned) > today && !/when done\s*$/iu.test(t.repeat) ? isoOf(planned) : today;
  const next = recur && t.repeat && nextOccurrence(from, t.repeat);
  if (!next) return [done];
  return [done, formatLine(t, " ", setField(setField(t.body, "completion", null), "scheduled", next))];
}
var LIST_LANGUAGES = "en, ru, uk, pl, es, de, fr, it, pt, nl, cs, sv, tr";
var ONE_TOKEN = /(?:https?:\/\/|www\.)(?:[^\s,]|,(?!\s|$))+|\d{1,2}:\d{2}(?::\d{2})?/giu;
function splitSubtasks(title) {
  const { andRe } = dateWords(LIST_LANGUAGES);
  const items = (s, joins = false) => s.replace(ONE_TOKEN, (m) => m.replace(/,/gu, "")).replace(/(\d),(?=\d)/gu, "$1").split(",").flatMap((x) => {
    if (!joins) return [x];
    const parts2 = x.split(andRe).map((y) => y.trim()).filter(Boolean);
    return parts2.length ? parts2 : [x];
  }).map((x) => x.replace(/[\uE000\uE001]/gu, ",").trim()).filter(Boolean);
  const colon = title.match(/^([^:,]*[^\d\s:,])\s*:\s+(.+)$/u);
  if (colon && items(colon[2]).length > 1) {
    const list = items(colon[2], true);
    return list.length ? [colon[1].trim(), ...list] : null;
  }
  const parts = items(title);
  return parts.length > 1 ? parts : null;
}

// src/notes.js
var import_obsidian4 = require("obsidian");

// src/daily-index.js
var DailyIndex = class {
  constructor() {
    this.key = null;
    this.order = /* @__PURE__ */ new Map();
    this.days = /* @__PURE__ */ new Map();
    this.next = 0;
  }
  // From the vault's Markdown files; `dateOf(file)` is the note's date, or null when it is not a daily note.
  build(files, key, dateOf) {
    this.order.clear();
    this.days.clear();
    this.next = 0;
    for (const file of files) this.add(file, dateOf);
    this.key = key;
  }
  add(file, dateOf) {
    if (file.extension !== "md") return;
    this.days.delete(file.path);
    if (!this.order.has(file.path)) this.order.set(file.path, this.next++);
    const d = dateOf(file);
    if (d) this.days.set(file.path, { file, d });
  }
  remove(path) {
    this.order.delete(path);
    this.days.delete(path);
  }
  // Rebuilt from the vault at the next lookup (a whole folder moved or went away).
  invalidate() {
    this.key = null;
  }
  place(path) {
    return this.order.get(path);
  }
};

// src/notes.js
var cleanFolder = (path) => (path || "").trim().replace(/^\/+|\/+$/g, "");
var privateApi = (read) => {
  try {
    return read();
  } catch {
    return void 0;
  }
};
var withNotes = (Base) => class extends Base {
  dailyConfig() {
    const periodic = privateApi(() => this.app.plugins?.getPlugin?.("periodic-notes")?.settings?.daily);
    const core = privateApi(() => this.app.internalPlugins?.getPluginById?.("daily-notes")?.instance?.options) || {};
    const o = periodic?.enabled ? periodic : core;
    const folder = cleanFolder(this.settings.dailyNoteFolder || o.folder);
    return { folder, blankFolder: cleanFolder(o.folder), format: o.format || ISO, template: (o.template || "").trim() };
  }
  // The folder set in the settings, when the vault has no such folder, and the one a blank setting would use (null if missing too).
  // Only reported, never replaced: the folder may be set before it is created.
  missingDailyFolder() {
    const { folder, blankFolder } = this.dailyConfig();
    const exists = (path) => !path || this.app.vault.getAbstractFileByPath((0, import_obsidian4.normalizePath)(path)) instanceof import_obsidian4.TFolder;
    if (!this.settings.dailyNoteFolder || exists(folder)) return null;
    return { folder, instead: exists(blankFolder) ? blankFolder : null };
  }
  notePath(m) {
    const { folder, format } = this.dailyConfig();
    return (0, import_obsidian4.normalizePath)(`${folder ? `${folder}/` : ""}${m.format(format)}.md`);
  }
  dailyNote(m) {
    const file = this.app.vault.getAbstractFileByPath(this.notePath(m));
    return file instanceof import_obsidian4.TFile ? file : null;
  }
  noteDate(file, { folder, format } = this.dailyConfig()) {
    const prefix = folder ? `${folder}/` : "";
    if (file.extension !== "md" || !file.path.startsWith(prefix)) return null;
    const d = (0, import_obsidian4.moment)(file.path.slice(prefix.length, -3), format, true);
    return d.isValid() ? d : null;
  }
  // Keeps the daily-note index up to date from vault events and builds it once the layout is ready.
  registerDailyIndex() {
    this.dailyIndex = new DailyIndex();
    const index = this.dailyIndex;
    const dateOf = (config) => (file) => this.noteDate(file, config);
    const { vault } = this.app;
    this.registerEvent(vault.on("create", (file) => {
      if (index.key !== null && file instanceof import_obsidian4.TFile) index.add(file, dateOf(this.dailyConfig()));
    }));
    this.registerEvent(vault.on("delete", (file) => {
      if (file instanceof import_obsidian4.TFile) index.remove(file.path);
      else index.invalidate();
    }));
    this.registerEvent(vault.on("rename", (file, oldPath) => {
      if (!(file instanceof import_obsidian4.TFile)) return index.invalidate();
      index.remove(oldPath);
      if (index.key !== null) index.add(file, dateOf(this.dailyConfig()));
    }));
    this.app.workspace.onLayoutReady(() => {
      this.dailyIndexReady = true;
      this.dailyNoteIndex();
    });
  }
  // The index for the current daily-notes settings, rebuilt when they (or the day) changed; null before the layout
  // is ready, when the vault may still be loading.
  dailyNoteIndex() {
    const index = this.dailyIndex;
    if (!index || !this.dailyIndexReady) return null;
    const config = this.dailyConfig();
    const key = [config.folder, config.format, isoOf(), import_obsidian4.moment.locale()].join("\n");
    if (index.key !== key) index.build(this.app.vault.getMarkdownFiles(), key, (file) => this.noteDate(file, config));
    return index;
  }
  // Every daily note with its date, in the vault's order.
  dailyNotes() {
    const index = this.dailyNoteIndex();
    if (index) return [...index.days.values()];
    const config = this.dailyConfig();
    return this.app.vault.getMarkdownFiles().map((file) => ({ file, d: this.noteDate(file, config) })).filter((x) => x.d);
  }
  // The daily notes and the Markdown files at `paths`, in the vault's order.
  dailyNotesWith(paths) {
    const index = this.dailyNoteIndex();
    if (!index) {
      const config = this.dailyConfig();
      return this.app.vault.getMarkdownFiles().filter((f) => paths.includes(f.path) || this.noteDate(f, config));
    }
    const files = [...index.days.values()].map((x) => x.file);
    for (const path of new Set(paths)) {
      const file = this.app.vault.getAbstractFileByPath(path);
      if (file instanceof import_obsidian4.TFile && index.place(path) !== void 0 && !index.days.has(path)) files.push(file);
    }
    return files.sort((a, b) => index.place(a.path) - index.place(b.path));
  }
  // The n most recent daily notes before day m, newest first (gaps allowed).
  notesBefore(m, n) {
    return this.dailyNotes().filter((x) => x.d.isBefore(m, "day")).sort((a, b) => b.d - a.d).slice(0, n).map((x) => x.file);
  }
  async ensureDailyNote(m) {
    const existing = this.dailyNote(m);
    if (existing) return existing;
    const { template, format } = this.dailyConfig();
    const path = this.notePath(m);
    const dir = path.split("/").slice(0, -1).join("/");
    if (dir && !this.app.vault.getAbstractFileByPath(dir)) await this.app.vault.createFolder(dir);
    const tpl = template && this.app.metadataCache.getFirstLinkpathDest(template, "");
    const text = tpl instanceof import_obsidian4.TFile ? await this.app.vault.read(tpl) : "";
    return this.app.vault.create(path, text.replace(/{{\s*(date|time|title)\s*(?::(.+?))?\s*}}/gi, (_, key, fmt) => fmt ? m.format(fmt.trim()) : key === "time" ? (0, import_obsidian4.moment)().format("HH:mm") : m.format(format)));
  }
  taskFilePath() {
    const p = (this.settings.taskFile || "").trim();
    return p ? (0, import_obsidian4.normalizePath)(p.endsWith(".md") ? p : `${p}.md`) : null;
  }
  // Where the queue lives: the task file (created on first use unless `create` is off), else today's daily note (may be null).
  async queueFile(create = true) {
    const p = this.taskFilePath();
    if (!p) return this.dailyNote((0, import_obsidian4.moment)());
    const existing = this.app.vault.getAbstractFileByPath(p);
    if (existing instanceof import_obsidian4.TFile) return existing;
    if (!create) return null;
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
};

// src/rollover.js
var import_obsidian5 = require("obsidian");
var withRollover = (Base) => class extends Base {
  // Heading index by exact/normalized name; with `taskFallback`, the first heading containing "task(s)".
  findHeading(lines, wanted, taskFallback) {
    const levels = headingLevels(lines);
    const clean2 = (h) => h.trim().replace(/^#+\s+/, "").replace(/[\uFE0E\uFE0F]/g, "").replace(/[:\s]+$/, "").toLowerCase();
    const w = (wanted || "").trim();
    let i = w && w !== "none" ? lines.findIndex((l, k) => levels[k] && (l.trim() === w || clean2(l) === clean2(w))) : -1;
    if (i === -1 && taskFallback) i = lines.findIndex((l, k) => levels[k] && /(?:^|[^\p{L}])tasks?(?:[^\p{L}]|$)/iu.test(clean2(l)));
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
    while (at > floor && /^\s*(?:[-*+] \[\s*\]\s*)?$/.test(lines[at - 1])) lines.splice(--at, 1);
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
      if (drop.has(i)) {
        seam = true;
        return;
      }
      if (seam && !line.trim() && (!out.length || !out[out.length - 1].trim())) return;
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
      return { ...t, end, lines: range ? own.map((l) => l.startsWith(t.indent) ? l.slice(t.indent.length) : l) : own };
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
    if (s.prioritySort) moved.sort((a, b) => rank2(b.priority) - rank2(a.priority));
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
    await this.app.vault.process(file, (c) => c === expected ? (ok = true, next) : c);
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
  async rolloverToToday(count2 = this.settings.rolloverToTodaySource === "past-week" ? 7 : 1) {
    const dest = this.taskFilePath() ? await this.queueFile() : this.dailyNote((0, import_obsidian5.moment)());
    if (!dest) return new import_obsidian5.Notice("Rollover Plus Next: create or open today's daily note first.");
    const sources = await this.sourcesFrom(this.notesBefore((0, import_obsidian5.moment)(), count2), isoOf());
    if (!sources.length) return new import_obsidian5.Notice("Rollover Plus Next: no unfinished tasks in earlier daily notes.");
    this.report(await this.moveBlocks(sources, dest), this.taskFilePath() ? "the task file" : "today");
  }
  async autoRollover(file) {
    const s = this.settings;
    if (!s.rolloverOnFileCreate || this.busy || !(file instanceof import_obsidian5.TFile)) return;
    const todayNote = this.dailyNote((0, import_obsidian5.moment)());
    const day = isoOf();
    if (todayNote?.path !== file.path || s.lastAutomaticRollover?.day === day && s.lastAutomaticRollover.path === file.path) return;
    const notes = s.automaticRolloverSource === "past-week" ? this.notesBefore((0, import_obsidian5.moment)(), 7) : [this.dailyNote((0, import_obsidian5.moment)().subtract(1, "day"))].filter(Boolean);
    await this.run("Automatic rollover", async () => {
      const sources = await this.sourcesFrom(notes, day);
      if (!sources.length) return;
      const dest = this.taskFilePath() ? await this.queueFile() : todayNote;
      try {
        this.report(await this.moveBlocks(sources, dest), this.taskFilePath() ? "the task file" : "today");
      } finally {
        s.lastAutomaticRollover = { day, path: file.path };
        await this.save();
      }
    });
  }
  async rolloverToTomorrow() {
    const src = this.dailyNote((0, import_obsidian5.moment)());
    if (!src) return new import_obsidian5.Notice("Rollover Plus Next: no daily note for today.");
    const tomorrow = (0, import_obsidian5.moment)().add(1, "day");
    const sources = await this.sourcesFrom([src], isoOf(tomorrow));
    if (!sources.length) return new import_obsidian5.Notice("Rollover Plus Next: no unfinished tasks in today's note.");
    const dest = await this.ensureDailyNote(tomorrow);
    this.report(await this.moveBlocks(sources, dest, { stripTomorrow: true }), "tomorrow");
  }
  selectedBlocks(editor) {
    const from = editor.getCursor("from");
    const to = editor.getCursor("to");
    const last2 = to.line > from.line && to.ch === 0 ? to.line - 1 : to.line;
    return this.collect(editor.getValue(), null, { from: from.line, to: last2 });
  }
  async sendSelection(editor, file) {
    const content = editor.getValue();
    const blocks = this.selectedBlocks(editor);
    if (!blocks.length) return new import_obsidian5.Notice("Rollover Plus Next: put the cursor on an unfinished task, or select some.");
    const tomorrow = (0, import_obsidian5.moment)().add(1, "day");
    const dest = await this.ensureDailyNote(tomorrow);
    if (dest.path === file.path) return new import_obsidian5.Notice("Rollover Plus Next: these tasks are already in tomorrow's note.");
    const write = async (next) => {
      if (editor.getValue() !== content) return false;
      this.editorReplace(editor, content, next);
      return true;
    };
    this.report(await this.moveBlocks([{ file, content, blocks, write }], dest, { forceDelete: true, stripTomorrow: true }), "tomorrow");
  }
};

// src/history.js
var import_obsidian8 = require("obsidian");

// src/categories.js
var START2 = "(?:^|[^\\p{L}])";
var END2 = "(?=[^\\p{L}]|$)";
var rule = (stems, whole = "") => new RegExp(`${START2}(?:${stems}${whole && `|(?:${whole})${END2}`})`, "iu");
var AREA_RULES = [
  ["Shelter", rule("mortgage|apartment|landlord|аренд|оренд|квартплат|czynsz|alquiler|miete", "rent|lease|flat")],
  ["Utilities", rule("utilit|electric|water bill|gas bill|internet|wifi|phone bill|электрич|интернет|коммунал|prąd")],
  ["Food", rule("grocer|supermarket|breakfast|lunch|dinner|cook|jedzenie|zakupy|продукт|обед|ужин|завтрак", "food|milk|bread|еда|еду|market")],
  ["Commute", rule("subway|transit|taxi|parking|commute|проезд|метро|бензин|такси", "metro|uber|fuel|train|bus|gas")],
  ["Treats", rule("coffee|matcha|dessert|concert|кофе|десерт|подарок|кино", "kawa|treat|cake|movie|game|gift")],
  ["Finances", rule("budget|invest|savings|налог|бюджет|вклад", "bank|tax|taxes|банк")],
  ["Work", rule("architecture|client|career|portfolio|review|deploy|oauth|slide|invoice|report|inbox|клиент|отчёт|отчет", "deck|code|pr|api")],
  ["Home", rule("plant|monstera|clean|laundry|полить|монстер|уборк|убрать", "dishes")],
  ["Health", rule("stretch|hydration|dentist|doctor|workout|siłown|лікар|врач|зуб|трениров", "gym|run|walk|water|sleep|спать|уснуть")],
  ["Learning", rule("learn|study|course|учить|выучить|курс|лекци", "book|read")],
  ["Personal", rule("family|friend|hiking|passport|маме|позвон|друз", "call|mom|dad")]
];
var AREAS = AREA_RULES.map(([name]) => name);
var AREA_BUFFS = {
  Shelter: "Home secured",
  Utilities: "Bills under control",
  Food: "Food sorted",
  Commute: "Travel sorted",
  Treats: "Joy added",
  Finances: "Finances in order",
  Work: "Work moved forward",
  Home: "Home improved",
  Health: "Health improved",
  Learning: "Knowledge gained",
  Personal: "Life in order"
};
var SPENDS = new RegExp(`${START2}(?:(?:pay|buy|purchase|renew|subscribe)${END2}(?! attention)|grocer|supermarket|оплат|заплат|купи|покуп|сплат|придбат|zapłac|kupić|zakupy|comprar|pagar|kaufen|bezahl|acheter|payer${END2})`, "iu");
function classify(text) {
  const src = String(text || "");
  return { area: AREA_RULES.find(([, re]) => re.test(src))?.[0] || null, spends: SPENDS.test(src) };
}
var GRAPH_PROMPT = `Task graph. Wiki-style.
area: 1, from list. Unsure = none.
spends: true only if doing task = paying or buying. pay rent, buy milk, renew domain = true. clean apartment, cook dinner, plan budget, send invoice = false.
subjects: 1-2 per task. Thing, person, place. English, lowercase, singular noun or name. No actions, no areas, nothing not in task. pay phone bill = phone. cancel netflix = netflix. Tool or way of doing = no subject: call mom = mom, not phone. Reuse known.
parent: broader subject. Always look for one. mom < family, netflix < subscription, laptop < device. Truly none = null.
action: the verb. call, buy, pay, book, send, clean, cook, fix, plan, read, write. Other only if none fits. buy and purchase = buy. No verb (gym, dentist) = null.
short: graph label. 1-3 words, no articles, not just the subject. cook the dinner before friday = cook dinner.
related: real link only. Same project, person, goal, or one leads to other. None = [].`;
var graphRules = (prompt, list = "subjects") => `${prompt?.trim() || GRAPH_PROMPT}
Areas, no others: ${AREAS.join(", ")}, none.
Top-level "${list}": each subject once, with parent and area.
"short": max 3 words. "action": one verb, base form, or null.
short, action, subjects and parents are ALWAYS English, whatever language the task is in. позвонить маме = same answer as call mom: action call, subject mom, short call mom. Names in Latin letters: Львів = lviv.
`;
var ENGLISH = /^(?:[^\p{L}]|\p{Script=Latin})*$/u;
var english = (value) => typeof value === "string" && ENGLISH.test(value) ? value : null;
var checkShort = english;
function checkAction(value, subjects = []) {
  const verb = english(value)?.trim().toLowerCase();
  return verb && /^\p{L}{2,16}$/u.test(verb) && verb !== "none" && verb !== "null" && !subjects.includes(verb) ? verb : null;
}
function graphFaults(answer) {
  const items = answer?.tasks || answer?.wins || [answer];
  const topics = [answer?.topics, answer?.subjects].flatMap((list) => Array.isArray(list) ? list.filter((t) => t && typeof t === "object") : []);
  const faults = /* @__PURE__ */ new Set();
  const foreign = (where, values) => values.forEach((v) => {
    if (typeof v === "string" && english(v) === null) faults.add(`${where}"${v}" is not English`);
  });
  for (const item of Array.isArray(items) ? items : []) {
    const where = item?.n ? `n ${item.n}: ` : "";
    foreign(where, [item?.short, item?.action, ...Array.isArray(item?.subjects) ? item.subjects : []]);
    if (typeof item?.action === "string" && /\S\s+\S/.test(item.action)) faults.add(`${where}action "${item.action}" is not one verb`);
  }
  for (const { name, parent } of topics) foreign("", [name, parent]);
  return [...faults].slice(0, 30);
}
var checkArea = (answer) => ({
  area: AREAS.find((a) => a.toLowerCase() === String(answer?.area ?? "").trim().toLowerCase()) || null,
  spends: answer?.spends === true
});
var RESERVED = new Set([...AREAS, "Expenses", "General", "None", "Task", "Thing", "Other"].map((a) => a.toLowerCase()));
function subjectId(name) {
  const id = String(name ?? "").normalize("NFC").toLowerCase().replace(/^\s*(?:#|the |an? )/u, "").replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-+|-+$/g, "");
  return /\p{L}/u.test(id) && id.length <= 24 && id.split("-").length <= 3 && !RESERVED.has(id) ? id : null;
}
var checkSubjects = (names) => [...new Set((Array.isArray(names) ? names : []).map((name) => subjectId(english(name))).filter(Boolean))].slice(0, 2);
function checkTopics(list) {
  const topics = {};
  for (const t of Array.isArray(list) ? list : []) {
    const id = subjectId(english(t?.name)), parent = subjectId(english(t?.parent)), { area } = checkArea(t);
    if (!id || !area) continue;
    topics[id] ||= { parent: parent === id ? null : parent, area };
    if (parent && parent !== id) topics[parent] ||= { parent: null, area };
  }
  return topics;
}
var entryOf = (map, key) => map && Object.hasOwn(map, key) ? { ...map[key], ...map[key].fixed } : null;
function resolveTopic(id, topics) {
  const seen = /* @__PURE__ */ new Set();
  for (let next; !seen.has(id) && (next = entryOf(topics, id)?.alias); id = next) seen.add(id);
  return id;
}
function topicPath(id, topics = {}) {
  const chain = [];
  let at = resolveTopic(id, topics), fixed = at !== id, area = null;
  for (let t; at && (t = entryOf(topics, at)) && !chain.includes(at) && chain.length < 5; at = t.parent && resolveTopic(t.parent, topics)) {
    chain.unshift(at);
    area = t.area;
    fixed ||= Boolean(t.fixed);
  }
  return chain.length ? { area, chain, ...fixed && { fixed } } : null;
}
var ownTag = (title) => String(title).match(/(?:^|\s)#([^\s#]*\p{L}[^\s#]*)/u)?.[1].replace(/^\/+|[/.,;:!?]+$/gu, "").split(/\/+/u) || null;
var linkOf = (links, key) => {
  const l = entryOf(links, key);
  return l?.area !== void 0 ? l : null;
};
function namedSubjects(title, topics) {
  const words3 = String(title).toLowerCase().replace(/(?:^|\s)#\S+/gu, " ").match(/[\p{L}\p{N}]+/gu) || [];
  const found = [];
  for (let i = 0; i < words3.length; i++) {
    for (let n = 3; n > 0; n--) {
      const id = words3.slice(i, i + n).join("-");
      const name = [id, id.replace(/s$/, "")].find((x) => Object.hasOwn(topics, x));
      if (!name) continue;
      found.push(name);
      i += n - 1;
      break;
    }
  }
  return found;
}
function subjectsOf(title, key, links, topics = {}) {
  const link = linkOf(links, key);
  const all = [...link?.subjects || [], ...link?.fixed?.subjects ? [] : namedSubjects(title, topics)];
  return [...new Set(all.map((id) => resolveTopic(id, topics)))].filter((id) => Object.hasOwn(topics, id));
}
function categorize(title, key, links, topics) {
  const own = ownTag(title);
  if (own) return { path: own, area: own.at(-1), spends: own.some((p) => /^expenses?$/iu.test(p)), own: true };
  const { area: guess, spends, fixed } = linkOf(links, key) || classify(title);
  const about = subjectsOf(title, key, links, topics).map((id) => topicPath(id, topics)).filter(Boolean);
  const area = fixed?.area !== void 0 ? guess : about.find((t) => t.fixed)?.area || guess || about[0]?.area || null;
  const subject = about.find((t) => t.area === area)?.chain || about[0]?.chain.slice(-1) || [];
  const money = spends ? ["Finances", "Expenses"] : [];
  return { path: [...money, ...area && !(spends && area === "Finances") ? [area] : [], ...subject], area, spends, own: false };
}

// src/diff.ts
var MAX_CELLS = 4e6;
function diff(a, b) {
  let start = 0;
  let m = a.length;
  let n = b.length;
  while (start < m && start < n && a[start] === b[start]) start++;
  while (m > start && n > start && a[m - 1] === b[n - 1]) {
    m--;
    n--;
  }
  const rows = m - start;
  const cols = n - start;
  if (!rows && !cols) return [];
  if (rows * cols > MAX_CELLS) {
    const sliced = b.slice(start, n);
    return [{ from: start, to: m, lines: sliced }];
  }
  const w = cols + 1;
  const common = new Uint32Array((rows + 1) * w);
  for (let i = rows - 1; i >= 0; i--) {
    for (let j = cols - 1; j >= 0; j--) {
      const aVal = a[start + i];
      const bVal = b[start + j];
      const nextDiag = common[(i + 1) * w + j + 1] ?? 0;
      const nextDown = common[(i + 1) * w + j] ?? 0;
      const nextRight = common[i * w + j + 1] ?? 0;
      const val = aVal === bVal ? nextDiag + 1 : Math.max(nextDown, nextRight);
      const cell = common[i * w + j];
      if (cell !== void 0) {
        common[i * w + j] = val;
      }
    }
  }
  const hunks = [];
  let open = null;
  for (let i = 0, j = 0; i < rows || j < cols; ) {
    const aVal = a[start + i];
    const bVal = b[start + j];
    if (i < rows && j < cols && aVal !== void 0 && bVal !== void 0 && aVal === bVal) {
      open = null;
      i++;
      j++;
      continue;
    }
    if (!open) {
      open = { from: start + i, to: start + i, lines: [] };
      hunks.push(open);
    }
    const downVal = common[(i + 1) * w + j] ?? 0;
    const rightVal = common[i * w + j + 1] ?? 0;
    if (j >= cols || i < rows && downVal >= rightVal) {
      i++;
      open.to++;
    } else {
      const line = b[start + j++];
      if (line !== void 0) {
        open.lines.push(line);
      }
    }
  }
  return hunks;
}
var splitLinesTyped = (content) => splitLines(content);
function takeBack(before, after, now) {
  if (now === after) return before;
  const nowSplit = splitLinesTyped(now);
  const lines = nowSplit.lines;
  const nl = nowSplit.nl;
  const afterSplit = splitLinesTyped(after);
  const base = afterSplit.lines;
  const since = diff(base, lines);
  const same3 = (x, y) => x.from === y.from && x.to === y.to && x.lines.join("\n") === y.lines.join("\n");
  const beforeSplit = splitLinesTyped(before);
  const beforeLines = beforeSplit.lines;
  const undo = diff(base, beforeLines).filter((u) => !since.some((s) => same3(s, u)));
  if (undo.some((u) => since.some((s) => u.from < s.to && s.from < u.to))) return null;
  const out = [...base];
  const combined = [...undo, ...since].sort((x, y) => x.from - y.from || x.to - y.to).reverse();
  for (const h of combined) {
    out.splice(h.from, h.to - h.from, ...h.lines);
  }
  return out.join(nl);
}

// src/llm.js
var import_obsidian7 = require("obsidian");

// src/device.js
var import_obsidian6 = require("obsidian");

// src/endpoint.js
var loopback = (hostname) => hostname === "localhost" || hostname === "localhost." || hostname === "[::1]" || /^127\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(hostname) || /^\[::ffff:7f[0-9a-f]{2}:[0-9a-f]{1,4}\]$/.test(hostname);
function checkEndpoint(address) {
  let url;
  try {
    url = new URL(String(address ?? "").trim());
  } catch {
    return { ok: false, host: "", reason: "it is not a full web address (https://…)" };
  }
  const host = url.host;
  if (url.protocol !== "https:" && url.protocol !== "http:") return { ok: false, host, reason: `${url.protocol} addresses are not allowed; use https://` };
  if (url.username || url.password) return { ok: false, host, reason: "it has a user name before @" };
  if (url.protocol === "http:" && !loopback(url.hostname)) return { ok: false, host, reason: "http:// is unencrypted; use https:// (http:// is allowed for this computer only)" };
  return { ok: true, host, href: url.href };
}
var RefusedAddress = class extends Error {
  constructor({ host, reason }) {
    super(`not sent to ${host || "this address"}: ${reason}`);
    this.host = host;
  }
};

// src/device.js
var DEVICE_ONLY = ["llmEndpoint", "llmEndpointFor", "llmApiKeys", "llmApiKey", "llmParkedKey"];
var TEXT_ONLY = ["llmEndpoint", "llmParkedKey"];
var RETIRED = ["llmBridgeMode", "llmCliCommand"];
var RETIRED_DEVICE = ["llmCliCommand", "approved"];
var DEVICE_KEY = "rollover-plus-next-device";
var ID = /^[a-z0-9]+(-[a-z0-9]+)*$/;
var secretId = (tag, name) => ID.test(`${tag}-${name}`) ? `rollover-plus-next-${tag}-${name}` : "";
var newTag = () => Math.random().toString(36).slice(2, 10) || "vault";
var SLOTS = { keys: (p) => `key-${p}`, found: (p) => `found-${p}`, parked: () => "parked-key" };
var listOf = (v) => Array.isArray(v) ? v.filter((x) => typeof x === "string") : [];
var slotsOf = (d) => ({ keys: keysOf(d.llmApiKeys), found: keysOf(d.llmFoundKeys), parked: keysOf({ parked: d.llmParkedKey }) });
var ASK_PAUSE = 5 * 60 * 1e3;
var without = (o, keys) => Object.fromEntries(Object.entries(o).filter(([k]) => !keys.includes(k)));
var STRIP = [...DEVICE_ONLY, "llmFoundKeys", "declinedKeys"];
var withoutDevice = (settings) => {
  const out = without(settings, STRIP);
  if (out.settings && typeof out.settings === "object") out.settings = without(out.settings, [...DEVICE_ONLY, ...RETIRED]);
  return out;
};
var AskModal = class extends import_obsidian6.Modal {
  constructor(app, { title, before, code, after, yes, no = "Cancel", calm = false, plain: plain2 = false, closed = false }, done) {
    super(app);
    Object.assign(this, { title, before, code, after, yes, no, calm, plain: plain2, closed, done });
  }
  onOpen() {
    this.titleEl?.setText(this.title);
    const el = this.contentEl;
    el.createEl("p", { text: this.before });
    if (this.code) el.createEl("pre").createEl("code", { text: this.code });
    if (this.after) el.createEl("p", { text: this.after });
    const row = el.createDiv({ cls: "modal-button-container" });
    row.createEl("button", { text: this.no }).addEventListener("click", () => this.answer(false));
    const cls = this.plain ? "" : this.calm ? "mod-cta" : "mod-warning";
    row.createEl("button", { text: this.yes, cls }).addEventListener("click", () => this.answer(true));
  }
  answer(yes) {
    const done = this.done;
    this.done = null;
    done?.(yes);
    this.close();
  }
  onClose() {
    this.contentEl.empty();
    this.answer(this.closed);
  }
};
var ask = (app, question) => new Promise((resolve) => new AskModal(app, question, resolve).open());
var keysOf = (keys) => Object.fromEntries(Object.entries(keys && typeof keys === "object" ? keys : {}).filter(([, v]) => typeof v === "string" && v));
var keyFor = (keys, provider) => keys && Object.hasOwn(keys, provider) && typeof keys[provider] === "string" ? keys[provider] : "";
var hostOf = (url) => {
  try {
    return new URL(url).host;
  } catch {
    return String(url);
  }
};
var withKey = (keys, provider, key) => keysOf(Object.fromEntries([...Object.entries(keysOf(keys)), [provider, key]]));
var same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
var fingerprint = async (salt, key) => {
  try {
    const hash = new Uint8Array(await window.crypto.subtle.digest("SHA-256", new TextEncoder().encode(`${salt || ""}
${key}`)));
    return [...hash.slice(0, 8)].map((b) => b.toString(16).padStart(2, "0")).join("");
  } catch {
    return "";
  }
};
var withDevice = (Base) => class extends Base {
  deviceStore() {
    const app = this.app;
    if (app.loadLocalStorage && app.saveLocalStorage) return { load: (k) => app.loadLocalStorage(k), save: (k, v) => app.saveLocalStorage(k, v) };
    return null;
  }
  // Obsidian's secret storage (1.11.4+), or null.
  secretStore() {
    const secrets = this.app.secretStorage;
    return secrets && typeof secrets.getSecret === "function" && typeof secrets.setSecret === "function" ? secrets : null;
  }
  // Where API keys are kept: "secret" (Obsidian's secret storage), "device" (this device, unencrypted: no secret storage,
  // or it would not keep them), "synced" (data.json).
  keyHome() {
    if (!this.deviceStore()) return "synced";
    return this.secretStore() && !this.secretsFailed ? "secret" : "device";
  }
  // A secret by name; "" when there is none or it cannot be read. An unreadable one stays listed in the record (sealed).
  readSecret(tag, name) {
    const id = typeof tag === "string" && secretId(tag, name);
    try {
      const v = id && this.secretStore()?.getSecret(id);
      return typeof v === "string" ? v : "";
    } catch {
      return "";
    }
  }
  // Writes a secret; true only if it reads back the same.
  writeSecret(tag, name, value) {
    const id = secretId(tag, name), secrets = this.secretStore();
    if (!id || !secrets) return false;
    try {
      secrets.setSecret(id, value);
      return (secrets.getSecret(id) || "") === value;
    } catch (error) {
      console.warn("Rollover Plus Next: secret not saved", error);
      return false;
    }
  }
  // The device record as stored. secrets: per kind, what is in the secret storage; cleared: per kind, what the person removed
  // and is still to be emptied there. A key leaves the record in plain text only once a later load read the same value back
  // from the secret storage (`verified`), so a secret storage that forgets on restart loses nothing.
  // A listed secret that is not in memory may just not have been readable this session: it stays, untouched.
  sealed(device) {
    const record = { ...device };
    if (!this.secretStore()) return record;
    const tag = typeof device.secretTag === "string" && ID.test(device.secretTag) ? device.secretTag : newTag();
    const now = slotsOf(device), secrets = {}, cleared = {}, plain2 = {};
    this.keptAsSecrets = { tag, keys: {}, found: {}, parked: {} };
    let failed = false;
    for (const [kind, nameOf] of Object.entries(SLOTS)) {
      const verified = this.verified?.[kind] || {}, gone = listOf(device.cleared?.[kind]);
      secrets[kind] = [];
      cleared[kind] = [];
      plain2[kind] = {};
      for (const [name, key] of Object.entries(now[kind])) {
        const kept = this.writeSecret(tag, nameOf(name), key);
        if (kept) {
          secrets[kind].push(name);
          this.keptAsSecrets[kind][name] = key;
        } else failed = true;
        if (!kept || verified[name] !== key) plain2[kind][name] = key;
      }
      for (const name of listOf(device.secrets?.[kind])) {
        if (Object.hasOwn(now[kind], name)) continue;
        if (!gone.includes(name)) secrets[kind].push(name);
        else if (!this.writeSecret(tag, nameOf(name), "")) {
          secrets[kind].push(name);
          cleared[kind].push(name);
        }
      }
    }
    this.secretsFailed = failed;
    return { ...record, secretTag: tag, secrets, cleared, llmApiKeys: plain2.keys, llmFoundKeys: plain2.found, llmParkedKey: plain2.parked.parked || "" };
  }
  // The device record with the keys from the secret storage put back. A key also in the record is newer (typed on an older Obsidian).
  // A key the person cleared is not read back, even if its secret could not be emptied yet.
  unsealed(record) {
    const tag = record.secretTag, plain2 = slotsOf(record), out = {};
    this.verified = {};
    for (const [kind, nameOf] of Object.entries(SLOTS)) {
      const gone = listOf(record.cleared?.[kind]);
      out[kind] = { ...plain2[kind] };
      this.verified[kind] = {};
      for (const name of listOf(record.secrets?.[kind])) {
        if (gone.includes(name)) continue;
        const key = this.readSecret(tag, nameOf(name));
        if (!key) continue;
        out[kind][name] ||= key;
        if (out[kind][name] === key) this.verified[kind][name] = key;
      }
    }
    return { ...record, llmApiKeys: out.keys, llmFoundKeys: out.found, llmParkedKey: out.parked.parked || "" };
  }
  // Marks a key the person removed, so its secret is emptied with the next save, also if it was not readable now.
  forget(kind, name) {
    if (!this.device) return;
    const cleared = { ...this.device.cleared };
    cleared[kind] = [.../* @__PURE__ */ new Set([...listOf(cleared[kind]), name])];
    this.device.cleared = cleared;
  }
  unforget(kind, name) {
    if (this.device?.cleared?.[kind]) this.device.cleared = { ...this.device.cleared, [kind]: listOf(this.device.cleared[kind]).filter((n) => n !== name) };
  }
  // Takes this device's values. The first time, the ones data.json had (they leave it with the next save);
  // an address that is not a provider's own waits until the person confirms it (`pendingEndpoint`), for the provider chosen then (`pendingFor`).
  // `preset`: the chosen provider's own address; none for offline.
  loadDevice(saved = {}, preset = "") {
    const fromData = keysOf(this.settings.llmApiKeys);
    const sharedFromData = [saved.llmApiKey, saved.settings?.llmApiKey].find((v) => typeof v === "string" && v) || "";
    const store = this.deviceStore();
    const raw = store?.load(DEVICE_KEY);
    const first = !raw || typeof raw !== "object";
    let local = first ? null : this.unsealed(raw);
    if (first) {
      local = Object.fromEntries(DEVICE_ONLY.map((k) => [k, this.settings[k]]));
      const legacy = saved.settings?.llmApiKey;
      if (!(typeof local.llmApiKey === "string" && local.llmApiKey) && typeof legacy === "string") local.llmApiKey = legacy;
      const endpoint = local.llmEndpoint;
      if (typeof endpoint === "string" && endpoint && endpoint !== preset) Object.assign(local, { llmEndpoint: "", pendingEndpoint: endpoint, pendingFor: this.settings.llmProvider });
      delete local.llmEndpointFor;
    }
    const retired = RETIRED_DEVICE.some((k) => k in local);
    this.device = Object.fromEntries(Object.entries(local).filter(([k]) => !RETIRED_DEVICE.includes(k)));
    for (const k of TEXT_ONLY) this.settings[k] = typeof local[k] === "string" ? local[k] : DEFAULTS[k];
    const provider = this.settings.llmProvider;
    if (typeof this.device.pendingEndpoint !== "string") delete this.device.pendingEndpoint;
    else if (typeof this.device.pendingFor !== "string") this.device.pendingFor = provider;
    const shared = typeof local.llmApiKey === "string" ? local.llmApiKey : "";
    const keys = keysOf(local.llmApiKeys);
    if (shared && !preset) this.settings.llmParkedKey ||= shared;
    this.settings.llmApiKeys = shared && preset && !Object.hasOwn(keys, provider) ? keysOf(Object.fromEntries([...Object.entries(keys), [provider, shared]])) : keys;
    this.settings.llmEndpointFor = typeof local.llmEndpointFor === "string" ? local.llmEndpointFor : provider;
    delete this.settings.llmApiKey;
    delete this.settings.llmFoundKeys;
    if (first && store) {
      this.device.unconfirmedKeys = Object.keys(this.settings.llmApiKeys);
      this.device.parkedUnconfirmed = Boolean(this.settings.llmParkedKey);
    }
    this.heldKeys = first ? null : { keys: { ...this.settings.llmApiKeys }, parked: this.settings.llmParkedKey };
    let found = false;
    if (!first && store) {
      const seen = { ...fromData, ...sharedFromData && preset && !Object.hasOwn(fromData, provider) && { [provider]: sharedFromData } };
      for (const [p, key] of Object.entries(keysOf(seen))) {
        if (key === keyFor(this.settings.llmApiKeys, p) || key === keyFor(this.device.llmFoundKeys, p)) continue;
        this.device.llmFoundKeys = withKey(this.device.llmFoundKeys, p, key);
        this.unforget("found", p);
        found = true;
      }
    }
    const plain2 = !first && this.secretStore() && (Object.values(slotsOf(raw)).some((m) => Object.keys(m).length) || Object.values(raw.cleared || {}).some((l) => listOf(l).length));
    if (retired || first || found || plain2 || "llmApiKey" in local || typeof local.llmEndpointFor !== "string" || local.pendingFor !== this.device.pendingFor) this.keepDevice();
    if (this.deviceStore() && DEVICE_ONLY.some((k) => k in saved)) this.saveSoon();
  }
  // What data.json holds while this device cannot keep its own values: the settings as they were, a waiting address included.
  // A key the record on disk already holds (in plain text or as a secret) is not written there.
  // Nor is a key the secret storage holds that the record on disk reads back on the next load (secretOnly).
  deviceFallback() {
    const s = this.settings, held = this.heldKeys || { keys: {}, parked: "" }, only = this.secretOnly || {};
    const elsewhere = (p, key) => keyFor(held.keys, p) === key || keyFor(only.keys, p) === key;
    return {
      ...without(s, ["llmFoundKeys"]),
      llmApiKeys: Object.fromEntries(Object.entries(keysOf(s.llmApiKeys)).filter(([p, key]) => !elsewhere(p, key))),
      llmParkedKey: s.llmParkedKey && s.llmParkedKey === held.parked ? "" : s.llmParkedKey,
      ...this.device?.pendingEndpoint && !s.llmEndpoint && { llmEndpoint: this.device.pendingEndpoint }
    };
  }
  // Saves this device's values. True only if they can be read back, so data.json keeps them otherwise.
  keepDevice() {
    if (!this.device) return false;
    if (this.settings.llmEndpoint) {
      delete this.device.pendingEndpoint;
      delete this.device.pendingFor;
    }
    for (const k of DEVICE_ONLY) this.device[k] = this.settings[k];
    const store = this.deviceStore();
    this.secretOnly = null;
    this.keptAsSecrets = null;
    if (!store) {
      this.warnPlainKeys();
      return false;
    }
    try {
      const record = this.sealed(this.device);
      this.warnPlainKeys();
      if (this.device.plainKeysWarned) record.plainKeysWarned = true;
      store.save(DEVICE_KEY, record);
      if (!same(store.load(DEVICE_KEY), record)) return this.notKept(store);
      if ("secretTag" in record) Object.assign(this.device, { secretTag: record.secretTag, secrets: record.secrets, cleared: record.cleared });
      this.heldKeys = { keys: keysOf(this.device.llmApiKeys), parked: this.device.llmParkedKey || "" };
      return true;
    } catch (error) {
      console.warn("Rollover Plus Next: device settings not saved", error);
      return this.notKept(store);
    }
  }
  // The record was not saved. The keys the secret storage kept that the record on disk will read back on the next load
  // (same tag, listed there, no plain copy there that would win) need no copy in data.json (secretOnly, see deviceFallback).
  // Without secret storage, or for a key the record on disk does not list, data.json keeps it as before.
  notKept(store) {
    const kept = this.keptAsSecrets;
    try {
      const disk = store.load(DEVICE_KEY);
      if (kept && disk && typeof disk === "object" && disk.secretTag === kept.tag) {
        const plain2 = slotsOf(disk).keys, listed = listOf(disk.secrets?.keys), cleared = listOf(disk.cleared?.keys);
        this.secretOnly = { keys: Object.fromEntries(Object.entries(kept.keys).filter(([name]) => listed.includes(name) && !Object.hasOwn(plain2, name) && !cleared.includes(name))) };
      }
    } catch {
    }
    return false;
  }
  // Once per device (per session before 1.8.7): keys are kept unencrypted when Obsidian has no secret storage.
  warnPlainKeys() {
    const home = this.keyHome();
    if (home === "secret" || this.device.plainKeysWarned || home === "synced" && !this.settings.llm) return;
    if (!Object.keys(keysOf(this.settings.llmApiKeys)).length && !this.settings.llmParkedKey) return;
    this.device.plainKeysWarned = true;
    new import_obsidian6.Notice(home === "synced" ? "Rollover Plus Next: Your LLM API key is saved unencrypted in the plugin's data.json, which syncs with the vault. Update Obsidian to keep it on this device only." : this.secretStore() ? "Rollover Plus Next: Your LLM API key is saved unencrypted on this device, because Obsidian's secret storage did not keep it." : "Rollover Plus Next: Your LLM API key is saved unencrypted on this device. Update Obsidian to 1.11.4 or later to keep it in its secret storage.");
  }
  // This provider's key needs no question (any more).
  trustKey(provider) {
    if (this.device?.unconfirmedKeys) this.device.unconfirmedKeys = this.device.unconfirmedKeys.filter((p) => p !== provider);
  }
  // The person removed this provider's key: its secret is emptied with the next save, also if it was not readable now.
  clearKey(provider) {
    this.settings.llmApiKeys = keysOf(without(keysOf(this.settings.llmApiKeys), [provider]));
    this.trustKey(provider);
    this.forget("keys", provider);
  }
  // What the API key field does with each change. A key from synced data.json stays unconfirmed while the person only edits it
  // (it still starts or ends as it did); a key typed into an emptied field, or a different one pasted over it, is theirs.
  // The key from synced data is remembered for the session, also after the field is emptied: put back (Ctrl+Z, a paste) or
  // only edited, it is asked about again.
  keyTyped(provider, value) {
    const s = this.settings, d = this.device;
    this.plantedKeys ||= {};
    if (d?.unconfirmedKeys?.includes(provider)) this.plantedKeys[provider] ||= keyFor(s.llmApiKeys, provider);
    if (!value) return this.clearKey(provider);
    this.unforget("keys", provider);
    const was = this.plantedKeys[provider];
    if (was && d) {
      const edited = value.startsWith(was.slice(0, -4)) || value.endsWith(was.slice(-4));
      if (!edited) this.trustKey(provider);
      else if (!d.unconfirmedKeys?.includes(provider)) d.unconfirmedKeys = [...d.unconfirmedKeys || [], provider];
    }
    s.llmApiKeys = withKey(s.llmApiKeys, provider, value);
  }
  // The key from before SEC-02 goes to the first provider the person picks that has none. One from synced data.json still waits for a yes.
  giveParkedKey(provider) {
    const s = this.settings;
    if (!s.llmParkedKey || keyFor(s.llmApiKeys, provider)) return;
    s.llmApiKeys = withKey(s.llmApiKeys, provider, s.llmParkedKey);
    s.llmParkedKey = "";
    this.forget("parked", "parked");
    if (this.device?.parkedUnconfirmed) this.device.unconfirmedKeys = [...this.device.unconfirmedKeys || [], provider];
    if (this.device) this.device.parkedUnconfirmed = false;
  }
  // A key that came from synced data.json is used only once the person agrees; Remove takes it off this device.
  // A found key (see loadDevice) is asked about the same way; until then this device's own key stays in use.
  // Closing the window decides nothing: requests go without the unconfirmed key, and the question comes back after a pause,
  // so a burst of background requests does not reopen it at once.
  async confirmKey(labelOf2 = (id) => id) {
    const id = this.settings.llmProvider, d = this.device;
    if (!d) return;
    const found = keyFor(d.llmFoundKeys, id);
    const unconfirmed = d.unconfirmedKeys?.includes(id);
    if (!found && !unconfirmed) return;
    const own = keyFor(this.settings.llmApiKeys, id), key = found || own;
    if (!key) return this.trustKey(id);
    const declined = keysOf(d.declinedKeys)[id];
    if (found && declined && !this.askingKey && declined === await fingerprint(d.secretTag, found)) {
      if (keyFor(d.llmFoundKeys, id) === found) {
        this.dropFound(id);
        this.keepDevice();
      }
      return this.confirmKey(labelOf2);
    }
    if (Date.now() < (this.keyAskPausedUntil || 0)) return;
    const replacing = found && own && !d.unconfirmedKeys?.includes(id);
    this.askingKey ||= ask(this.app, replacing ? {
      title: "Replace this device's API key?",
      yes: "Replace",
      no: "Keep this device's key",
      plain: true,
      closed: null,
      before: `Your synced settings hold a different API key for ${labelOf2(id)}, ending in ••••${found.slice(-4)}. This device uses the key ending in ••••${own.slice(-4)}. Replace it only if you entered this key yourself, for example in an older version of the plugin or on another device.`
    } : {
      title: "Use this API key?",
      yes: "Use it",
      no: "Remove",
      calm: true,
      closed: null,
      before: `This device found an API key for ${labelOf2(id)} ending in ••••${key.slice(-4)} in the plugin's synced settings. If you added it, use it. If you don't recognise it, remove it.`
    }).then(async (yes) => {
      if (yes === null) this.keyAskPausedUntil = Date.now() + ASK_PAUSE;
      else if (found) {
        if (keyFor(d.llmFoundKeys, id) === found) {
          this.dropFound(id);
          if (yes) {
            this.settings.llmApiKeys = withKey(this.settings.llmApiKeys, id, found);
            this.trustKey(id);
            this.unforget("keys", id);
          } else {
            const print = await fingerprint(d.secretTag, found);
            if (print) d.declinedKeys = withKey(d.declinedKeys, id, print);
          }
        }
      } else if (yes) this.trustKey(id);
      else if (keyFor(this.settings.llmApiKeys, id) === key) this.clearKey(id);
      this.askingKey = null;
      this.keepDevice();
    });
    await this.askingKey;
  }
  dropFound(id) {
    this.device.llmFoundKeys = keysOf(without(keysOf(this.device.llmFoundKeys), [id]));
    this.forget("found", id);
  }
  // An address taken over from data.json is used only once the person agrees; until then nothing is sent.
  // It is for the provider chosen when it came; another provider never uses it, so it is not asked about then.
  // labelOf: provider id → name shown in the question.
  // The key is confirmed after it, the same way (confirmKey).
  // Returns what one request uses, read at one moment: provider, its address set here (or "" for its own), model and key.
  // A key still unconfirmed then, for whichever provider is chosen by then, is left out.
  async confirmEndpoint(labelOf2 = (id) => id) {
    await this.confirmAddress(labelOf2);
    await this.confirmKey(labelOf2);
    const s = this.settings, provider = s.llmProvider;
    return {
      provider,
      model: s.llmModel,
      endpoint: s.llmEndpointFor === provider ? s.llmEndpoint : "",
      key: this.device?.unconfirmedKeys?.includes(provider) ? "" : keyFor(s.llmApiKeys, provider)
    };
  }
  async confirmAddress(labelOf2) {
    const url = this.device?.pendingEndpoint;
    const id = this.device?.pendingFor;
    if (!url || id !== this.settings.llmProvider) return;
    const refused = checkEndpoint(url);
    this.askingEndpoint ||= ask(this.app, {
      title: `Use this address for ${labelOf2(id)}?`,
      yes: "Use it",
      code: `${hostOf(url)}
${url}`,
      before: `The ${labelOf2(id)} address below came from the synced plugin data, not from this device. Task text and your ${labelOf2(id)} API key are sent to it.`,
      after: `${refused.ok ? "" : `It will not be used even if you agree: ${refused.reason}. `}Use it only if you set it up yourself. Cancel goes back to the provider's own address.`
    }).then((yes) => {
      if (yes) Object.assign(this.settings, { llmEndpoint: url, llmEndpointFor: id });
      delete this.device.pendingEndpoint;
      delete this.device.pendingFor;
      this.askingEndpoint = null;
      this.keepDevice();
    });
    await this.askingEndpoint;
  }
  // SEC-07: the command-line bridge is gone. Its settings leave data.json. Once per device (a synced data.json from an
  // older version may still say "cli"): a provider that used it goes on through its local HTTP bridge, and the person is told.
  // This device's address is changed only if it has none or had one for this same bridge provider.
  // provider: the chosen provider's {label, endpoint, bridge}.
  retireCliBridge(saved, provider) {
    for (const k of RETIRED) delete this.settings[k];
    if (this.device && !this.device.cliBridgeRetired) {
      const s = this.settings;
      if (saved.llmBridgeMode === "cli" && provider?.bridge) {
        if (!s.llmEndpoint || s.llmEndpointFor === s.llmProvider) Object.assign(s, { llmEndpoint: provider.endpoint, llmEndpointFor: s.llmProvider });
        const name = provider.label.replace(/\s*\(.*\)$/, "");
        if (s.llm) {
          new import_obsidian6.Notice(`Rollover Plus Next: The command-line bridge was removed for safety. ${name} now uses its local HTTP bridge at ${hostOf(provider.endpoint)}; or choose Anthropic / an OpenAI-compatible provider in Settings → LLM.`, 0);
        }
      }
      this.device.cliBridgeRetired = true;
      this.keepDevice();
    }
    if (RETIRED.some((k) => k in saved)) this.saveSoon();
  }
};

// src/llm.js
var PROVIDERS = {
  offline: { label: "Offline (no LLM)" },
  anthropic: { label: "Anthropic Claude API", endpoint: "https://api.anthropic.com/v1/messages", model: "claude-haiku-5-5" },
  gemini: { label: "Google Gemini API", endpoint: "https://generativelanguage.googleapis.com/v1beta/models", model: "gemini-3.8-flash" },
  openai: { label: "OpenAI API", endpoint: "https://api.openai.com/v1/chat/completions", model: "gpt-4o-mini" },
  openrouter: { label: "OpenRouter", endpoint: "https://openrouter.ai/api/v1/chat/completions", model: "anthropic/claude-haiku-5.5" },
  ollama: { label: "Local Ollama / llama.cpp", endpoint: "http://127.0.0.1:11434/v1/chat/completions", model: "gemma3:4b" },
  "claude-code": { label: "Claude Code (local bridge)", endpoint: "http://127.0.0.1:8787/v1/chat/completions", model: "claude-sonnet-5-5", bridge: true },
  "google-antigravity": { label: "Google Antigravity (local bridge)", endpoint: "http://127.0.0.1:8899/v1/chat/completions", model: "gemini-3.8-flash", bridge: true },
  "custom-openai": { label: "Custom OpenAI-compatible", endpoint: "http://127.0.0.1:8080/v1/chat/completions", model: "local-model" }
};
var WIN_TONES = { clinical: "Plain", rpg: "RPG / gamified", warm: "Warm / encouraging", custom: "Custom prompt" };
var TONE_STYLE = {
  clinical: "plain and calm",
  rpg: "RPG, gamified; game words are fine here (e.g. '+20 XP · Rent quest cleared')",
  warm: "kind and encouraging (e.g. 'Rent's paid, you can relax now')"
};
var PRIORITIES = ["highest", "high", "medium", "low", "lowest"];
var BUSY = [429, 503, 529];
var MAX_RETRIES = 3;
var MAX_PAUSE = 6e4;
var MAX_TOKENS = 8192;
function tonePhrase(title, tone) {
  const ru = /[а-яё]/iu.test(title);
  if (tone === "rpg") return ru ? "+20 XP · Квест закрыт" : "+20 XP · Quest Cleared";
  if (tone === "warm") return ru ? "Отличный шаг вперёд" : "Steady progress made";
  return ru ? "Задача закрыта" : "Open loop closed";
}
function parseJSON(text) {
  try {
    return JSON.parse(String(text || "").match(/\{[\s\S]*\}/)?.[0] || "null");
  } catch {
    return null;
  }
}
var clean = (value, max = 40) => String(value ?? "").replace(/[%[\]]/g, "").replace(/\s+/g, " ").trim().slice(0, max).trim() || null;
var words = (s) => s.match(/\S*[\p{L}\p{N}]\S*/gu) || [];
function short(value, maxWords, maxChars, cutting = true) {
  const text = clean(value, 400)?.replace(/[\s.;,]+$/u, "");
  const fits = (s) => words(s).length <= maxWords && s.length <= maxChars;
  if (!text || fits(text)) return text || null;
  const clause = text.split(/[,;:.!?—–]\s/u)[0].trim();
  if (words(clause).length > 1 && fits(clause)) return clause;
  if (!cutting) return null;
  let cut = "";
  for (const part of text.split(" ")) {
    const next = cut ? `${cut} ${part}` : part;
    if (!fits(next)) break;
    cut = next;
  }
  cut = cut.replace(/(?:\s+(?:\p{L}{1,2}|the|and|for|with|для|или|без|при))+$/iu, "").replace(/[^\p{L}\p{N})]+$/u, "");
  return cut || text.slice(0, maxChars).trim();
}
var phrase = (value) => short(value, 6, 40, false);
var plain = (s) => String(s ?? "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
var buffOf = (value, title) => plain(value) === plain(title) ? null : phrase(value);
var VOICE = `A buff: what got better in the person's life, 2-4 words and at most 32 characters. NOT the task in other words. Plain words a person would say, no metaphors, no full stop. Only what truly follows: a big claim needs a big task. ("gym" -> "Health improved"; "pay off the car loan" -> "Secured big financial goal"; "pay rent" -> "Home secured for a month"; "позвонить маме" -> "Ближе к маме"; "send invoice" -> "Money on its way"). `;
var knownTopics = (topics = {}) => {
  const list = Object.keys(topics).filter((id) => resolveTopic(id, topics) === id).slice(-200).map((id) => {
    const { parent } = entryOf(topics, id);
    return parent ? `${id} (${resolveTopic(parent, topics)})` : id;
  });
  return list.length ? `Known subjects: ${list.join(", ")}. ` : "";
};
var checkTask = (t) => {
  const subjects = checkSubjects(t?.subjects);
  return { ...checkArea(t), subjects, action: checkAction(t?.action, subjects), short: short(checkShort(t?.short), 3, 24) || "" };
};
var numbered = (titles) => titles.map((t, i) => `${i + 1}. ${t}`).join("\n");
function within(ms, promise) {
  let timer;
  const late = new Promise((_, reject) => {
    timer = window.setTimeout(() => reject(new Error(`no answer after ${ms / 1e3} s`)), ms);
  });
  return Promise.race([promise, late]).finally(() => window.clearTimeout(timer));
}
var LLM = class {
  constructor(settings, device = {}) {
    this.settings = settings;
    this.confirmEndpoint = device.confirmEndpoint || (async () => {
    });
    this.warnedAt = 0;
    this.refusedHosts = /* @__PURE__ */ new Set();
    this.timeout = 12e4;
    this.pausedUntil = 0;
  }
  sleep(ms) {
    return new Promise((resolve) => window.setTimeout(resolve, ms));
  }
  get enabled() {
    const s = this.settings();
    return Boolean(s.llm && s.llmProvider !== "offline" && PROVIDERS[s.llmProvider]);
  }
  async callJSON(system, user) {
    if (!this.enabled) return null;
    const sent = await this.confirmEndpoint();
    const s = this.settings();
    const provider = sent?.provider ?? s.llmProvider;
    const preset = PROVIDERS[provider];
    if (!preset?.endpoint) return null;
    const endpoint = (sent ? sent.endpoint : s.llmEndpointFor === provider && s.llmEndpoint) || preset.endpoint;
    const key = sent ? sent.key : keyFor(s.llmApiKeys, provider);
    const model = (sent ? sent.model : s.llmModel) || preset.model;
    try {
      if (provider === "anthropic") {
        const json2 = await this.post(
          endpoint,
          { "x-api-key": key, "anthropic-version": "2023-06-01" },
          { model, max_tokens: MAX_TOKENS, system, messages: [{ role: "user", content: user }] }
        );
        return parseJSON(json2.content?.find((b) => b.type === "text")?.text);
      }
      if (provider === "gemini") {
        const json2 = await this.post(`${endpoint.replace(/\/$/, "")}/${model}:generateContent`, { "x-goog-api-key": key }, {
          contents: [{ parts: [{ text: `${system}

${user}` }] }],
          generationConfig: { responseMimeType: "application/json", maxOutputTokens: MAX_TOKENS }
        });
        return parseJSON(json2.candidates?.[0]?.content?.parts?.map((p) => p.text || "").join(""));
      }
      const body = { model, messages: [{ role: "system", content: system }, { role: "user", content: user }] };
      if (provider === "openai" || provider === "openrouter") body.response_format = { type: "json_object" };
      if (provider === "ollama") body.think = false;
      const json = await this.post(endpoint, key ? { Authorization: `Bearer ${key}` } : {}, body);
      return parseJSON(json.choices?.[0]?.message?.content);
    } catch (error) {
      if (error instanceof RefusedAddress && !this.refusedHosts.has(error.host)) {
        this.refusedHosts.add(error.host);
        new import_obsidian7.Notice(`Rollover Plus Next: LLM request ${error.message}. Nothing was sent; the offline result is used.`, 1e4);
      }
      if (Date.now() - this.warnedAt > 6e4) {
        this.warnedAt = Date.now();
        console.warn(`Rollover Plus Next: LLM unavailable, using the offline result. ${error?.message || error}`);
      }
      return null;
    }
  }
  // For answers that build the graph: one that breaks the rules goes back once, with a list of what is wrong.
  async graphJSON(system, user) {
    const first = await this.callJSON(system, user);
    const faults = first ? graphFaults(first) : [];
    if (!faults.length) return first;
    const second = await this.callJSON(system, `${user}

Your last answer broke the rules:
- ${faults.join("\n- ")}
Return the whole answer again, corrected.`);
    return second && graphFaults(second).length < faults.length ? second : first;
  }
  // The one place requests are sent. The address is checked first, so a refused one never gets the key or the task text.
  // requestUrl follows redirects itself and does not report where it ended up; only a 3xx it hands back can be checked here.
  async post(address, headers, body) {
    const target = checkEndpoint(address);
    if (!target.ok) throw new RefusedAddress(target);
    for (let tries = 0; ; tries++) {
      for (let left; (left = this.pausedUntil - Date.now()) > 0; ) await this.sleep(left + Math.random() * 1e3);
      const res = await within(this.timeout, (0, import_obsidian7.requestUrl)({
        url: target.href,
        method: "POST",
        throw: false,
        headers: { "Content-Type": "application/json", ...headers },
        body: JSON.stringify(body)
      }));
      if (res.status >= 300 && res.status < 400) {
        const location = Object.entries(res.headers || {}).find(([k]) => k.toLowerCase() === "location")?.[1];
        let next = null;
        try {
          next = location && checkEndpoint(new URL(location, target.href).href);
        } catch {
        }
        if (next && !next.ok) throw new RefusedAddress(next);
        throw new Error(`HTTP ${res.status} redirect not followed`);
      }
      if (res.status < 400) return res.json || {};
      const asked = Number(Object.entries(res.headers || {}).find(([k]) => k.toLowerCase() === "retry-after")?.[1]) * 1e3 || 0;
      if (!BUSY.includes(res.status) || tries >= MAX_RETRIES || asked > MAX_PAUSE) throw new Error(`HTTP ${res.status}`);
      this.pausedUntil = Math.max(this.pausedUntil, Date.now() + (asked || 2e3 * 2 ** tries));
    }
  }
  // {priority, effect, area, spends, subjects, topics} for a new task, or null
  async label(title, today, topics) {
    const j = await this.graphJSON(
      `Return ONLY JSON {"priority":"highest"|"high"|"medium"|"low"|"lowest"|null,"effect":string|null,"short":string,"action":string|null,"area":string,"spends":boolean,"subjects":[string]} plus "topics":[{"name":string,"parent":string|null,"area":string}]. effect = what can be said once the task is done, in the SAME language as the task. ${VOICE}` + graphRules(this.settings().graphPrompt, "topics") + knownTopics(topics) + `Today: ${today}.`,
      `Task: ${title}`
    );
    const priority = PRIORITIES.includes(j?.priority) ? j.priority : null;
    const effect = buffOf(j?.effect, title);
    return j ? { priority, effect, ...checkTask(j), topics: checkTopics(j.topics) } : null;
  }
  // tasks: [{title, path, times, steps}] → {wins: [{outcome, buff, area, spends, subjects}] in the same order, topics}, or null.
  // path = known tags, general to specific
  async describeWins(tasks, topics) {
    const s = this.settings();
    const style = (s.winTone === "custom" ? s.customWinPrompt : TONE_STYLE[s.winTone]) || TONE_STYLE.clinical;
    const j = await this.graphJSON(
      'The user finished these tasks. Return ONLY JSON {"wins":[{"n":number,"short":string,"action":string|null,"area":string,"spends":boolean,"subjects":[string],"outcome":string,"buff":string}],"subjects":[{"name":string,"parent":string|null,"area":string}]}, one wins entry per task. ' + graphRules(s.graphPrompt) + knownTopics(topics) + `outcome = ${VOICE}Brackets hold what the graph knows: tags from general to specific, how often it was done, the steps it had. A vague task is explained by its steps (buy; steps: milk, eggs = groceries). Base the buff on them: what is done often builds up, many steps make a bigger win. Tasks with the same tags still get different buffs. buff = one more plain sentence, at most 8 words and 60 characters: why it was worth doing, what the person can now enjoy, feel or stop worrying about. Warm, not a report ("pay rent" -> "Nothing to worry about until next month"). Only what clearly follows from the task. Write outcome and buff in the EXACT SAME LANGUAGE as each task. Style: ${style}`,
      numbered(tasks.map((t) => {
        const facts = [t.path?.join(" > "), t.times > 1 && `done ${t.times} times`, t.steps?.length && `steps: ${t.steps.slice(0, 8).join(", ")}`].filter(Boolean).join("; ");
        return facts ? `${t.title} [${facts}]` : t.title;
      }))
    );
    if (!Array.isArray(j?.wins)) return null;
    const byNumber = new Map(j.wins.map((w) => [Number(w?.n), w]));
    const wins = tasks.map((t, i) => ({ ...checkTask(byNumber.get(i + 1)), outcome: buffOf(byNumber.get(i + 1)?.outcome, t.title), buff: short(byNumber.get(i + 1)?.buff, 8, 60) }));
    return { wins, topics: checkTopics(j.subjects) };
  }
  // Pairs of lines that mean the same, as [[index, index]], or null
  async duplicates(lines) {
    const j = await this.callJSON(
      'These are tags and tasks of one person. Find duplicates: two lines of the same kind that mean exactly the same in other words or another language. Return ONLY JSON {"same":[[number,number]]}, [] if there are none. luggage = baggage, renew passport = extend passport. NOT duplicates: broader and narrower (doctor, dentist), related (rent, garage rent), another occasion or object (January budget, December budget). Unsure = leave out.',
      numbered(lines)
    );
    if (!Array.isArray(j?.same)) return null;
    return j.same.filter((p) => Array.isArray(p) && p.length === 2).map((p) => p.map((n) => Number(n) - 1)).filter(([x, y]) => x !== y && x in lines && y in lines).slice(0, 30);
  }
  // Names for graph nodes, in the same order; null where there is no usable answer. What is missing is asked for once more.
  async translate(words3, language) {
    const names = words3.map(() => null);
    for (let tries = 0; tries < 2 && names.includes(null); tries++) {
      const j = await this.callJSON(
        `Translate these labels of a task graph into ${JSON.stringify(language)}. Return ONLY JSON {"names":[{"n":number,"name":string}]}, one entry per line, same numbers. name = the everyday word, at most 4 words, no articles, no notes in brackets. (verb) = an action: use the form a to-do list uses. Names of people, places and companies: as usually written in that language.`,
        words3.map((word, i) => names[i] ? null : `${i + 1}. ${word}`).filter(Boolean).join("\n")
      );
      for (const { n, name } of Array.isArray(j?.names) ? j.names.filter(Boolean) : []) if (words3[n - 1]) names[n - 1] ||= short(String(name ?? "").replace(/\(.*?\)/g, ""), 4, 32);
    }
    return names;
  }
  // For titles[from … from + size - 1]: {tasks: [{area, spends, subjects, related: [index]} | null], topics}, or null
  async connect(titles, from, size, topics) {
    const j = await this.graphJSON(
      `Return ONLY JSON {"tasks":[{"n":number,"short":string,"action":string|null,"area":string,"spends":boolean,"subjects":[string],"related":[number]}],"subjects":[{"name":string,"parent":string|null,"area":string}]} for tasks ${from + 1} to ${from + size} only. ` + graphRules(this.settings().graphPrompt) + knownTopics(topics) + '"related": up to 3 numbers from the whole list.',
      numbered(titles)
    );
    if (!Array.isArray(j?.tasks)) return null;
    const byNumber = new Map(j.tasks.map((t) => [Number(t?.n), t]));
    const tasks = Array.from({ length: size }, (_, i) => {
      const t = byNumber.get(from + i + 1);
      if (!t) return null;
      const related = [...new Set((Array.isArray(t.related) ? t.related.slice(0, 3) : []).map((n) => Number(n) - 1))].filter((n) => n in titles && n !== from + i);
      return { ...checkTask(t), related };
    });
    return { tasks, topics: checkTopics(j.subjects) };
  }
};

// src/sync.js
var LOCAL_KEY = "rollover-plus-next-log";
var LOCAL_EVENTS = 1e3;
var GONE_CAP = 500;
var LINKS_CAP = 1e3;
var winKey = (w) => `${w.day}|${w.key}|${w.path}`;
var eventKey = (e) => [e.ts, e.type, e.key, e.title, e.path].join("|");
var byTime = (a, b) => (a.ts || 0) - (b.ts || 0);
var sorted = (entries) => Object.fromEntries(entries.sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0));
function mergeCounts(a = {}, b = {}) {
  const day = [...Object.keys(a), ...Object.keys(b)].sort().pop();
  if (!day) return {};
  const x = a[day] || {}, y = b[day] || {};
  return { [day]: sorted(Object.keys({ ...x, ...y }).map((k) => [k, Math.max(x[k] || 0, y[k] || 0)])) };
}
function mergeNewest(a = {}, b = {}, cleared) {
  const newer = (x, y) => !x || y.at > x.at || y.at === x.at && JSON.stringify(y) > JSON.stringify(x);
  const kept = /* @__PURE__ */ new Map(), byHand = /* @__PURE__ */ new Map();
  for (const [k, { fixed, ...v }] of [...Object.entries(a), ...Object.entries(b)]) {
    if (!(v.at > cleared)) continue;
    if (newer(kept.get(k), v)) kept.set(k, v);
    if (fixed && newer(byHand.get(k), fixed)) byHand.set(k, fixed);
  }
  for (const [k, fixed] of byHand) kept.set(k, { ...kept.get(k), fixed });
  return sorted([...kept].sort((x, y) => x[1].at - y[1].at).slice(-LINKS_CAP));
}
function described(first, w) {
  const age = (x) => [x.describedAt || 0, x.phrased ? 1 : 0, x.buff || "", x.outcome || ""];
  const a = age(first), b = age(w);
  const i = a.findIndex((v, k) => v !== b[k]);
  if (i < 0 || a[i] > b[i]) return first;
  const { outcome = first.outcome, buff, describedAt } = w;
  return { ...first, outcome, ...buff && { buff }, ...describedAt && { describedAt }, ...w.phrased && { phrased: true } };
}
function mergeState(a = {}, b = {}) {
  const cleared = Math.max(a.cleared || 0, b.cleared || 0);
  const graphReset = Math.max(a.graphReset || 0, b.graphReset || 0);
  const since = Math.max(cleared, graphReset);
  const gone = /* @__PURE__ */ new Map();
  for (const [k, ts] of [...Object.entries(a.gone || {}), ...Object.entries(b.gone || {})]) {
    if (ts > cleared) gone.set(k, Math.max(ts, gone.get(k) || 0));
  }
  const kept = (x) => !cleared || (x.ts || 0) > cleared;
  const wins = /* @__PURE__ */ new Map();
  const all = [...a.wins || [], ...b.wins || []].sort((x, y) => byTime(x, y) || String(x.id).localeCompare(String(y.id)));
  for (const w of all) {
    const k = winKey(w);
    if (!kept(w) || gone.has(k) && (w.ts || 0) <= gone.get(k)) continue;
    const first = wins.get(k);
    wins.set(k, first ? described(first, w) : w);
  }
  const events = /* @__PURE__ */ new Map();
  for (const e of [...a.events || [], ...b.events || []]) if (kept(e) && !events.has(eventKey(e))) events.set(eventKey(e), e);
  return {
    links: mergeNewest(a.links, b.links, since),
    topics: mergeNewest(a.topics, b.topics, since),
    names: mergeNewest(a.names, b.names, since),
    pairs: mergeNewest(a.pairs, b.pairs, since),
    graphReset,
    checkedAt: Math.max(a.checkedAt || 0, b.checkedAt || 0),
    skips: mergeCounts(a.skips, b.skips),
    order: [a.order, b.order].filter((x) => x?.at > cleared).sort((x, y) => y.at - x.at || (JSON.stringify(x) < JSON.stringify(y) ? 1 : -1))[0] || null,
    // the one made last
    wins: [...wins.values()].slice(-LOG_CAP),
    events: [...events.entries()].sort(([x, p], [y, q]) => byTime(p, q) || (x < y ? -1 : 1)).map(([, e]) => e).slice(-LOG_CAP),
    gone: sorted([...gone].sort((x, y) => x[1] - y[1]).slice(-GONE_CAP)),
    cleared
  };
}
var same2 = (a, b) => JSON.stringify(a) === JSON.stringify(b);
var EMPTY = mergeState();
var shape = (s) => JSON.stringify(Object.fromEntries(Object.keys(EMPTY).map((k) => [k, s?.[k] ?? EMPTY[k]])));
var withSync = (Base) => class extends Base {
  // Adds what is on disk to what is in memory. Returns true when the disk lacks something.
  absorb(data) {
    const { _state, features, ...saved } = data || {};
    for (const [k, v] of Object.entries(saved)) if (!DEVICE_ONLY.includes(k) && !RETIRED.includes(k) && same2(this.settings[k], this.savedSettings[k])) this.settings[k] = v;
    this.savedSettings = structuredClone(this.settings);
    const merged = mergeState(_state, this.state);
    Object.assign(this.state, merged);
    return shape(_state) !== JSON.stringify(merged);
  }
  // Brings wins back if a sync replaced data.json while Obsidian was closed.
  restoreLocal() {
    const local = this.app.loadLocalStorage?.(LOCAL_KEY);
    if (!local) return;
    const before = shape(this.state);
    const merged = mergeState(this.state, local);
    Object.assign(this.state, merged);
    if (before !== JSON.stringify(merged)) this.saveSoon();
  }
  keepLocal() {
    try {
      this.app.saveLocalStorage?.(LOCAL_KEY, { ...this.state, events: this.state.events.slice(-LOCAL_EVENTS) });
    } catch (error) {
      console.warn("Rollover Plus Next: no local copy of the log", error);
    }
  }
  save() {
    window.clearTimeout(this.saveTimer);
    this.saveTimer = null;
    this.keepLocal();
    const local = this.keepDevice();
    const write = async () => {
      this.absorb(await this.readData());
      await this.saveData({ ...local ? withoutDevice(this.settings) : this.deviceFallback(), _state: this.state });
      this.keepLocal();
    };
    const run = (this.saving || Promise.resolve()).then(write);
    this.saving = run.catch(() => {
    });
    return run;
  }
  async readData() {
    try {
      return await this.loadData();
    } catch (error) {
      console.warn("Rollover Plus Next: data.json could not be read", error);
      return null;
    }
  }
  saveSoon() {
    window.clearTimeout(this.saveTimer);
    this.saveTimer = window.setTimeout(() => void this.save(), 1e3);
  }
  stateChanged() {
    this.saveSoon();
    this.refresh();
  }
  // Obsidian calls this when a sync changed data.json.
  async onExternalSettingsChange() {
    const data = await this.readData();
    if (!data) return;
    if (this.absorb(data)) this.saveSoon();
    this.keepLocal();
    this.refresh();
  }
};

// src/history.js
var readable = ({ ts, describedAt, phrased, ...entry }) => ({ time: minuteOf(ts), ...entry });
var winId = () => `w-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
var withHistory = (Base) => class extends Base {
  notify(message, changes = []) {
    if (!changes.length || !this.settings.undoToast) return new import_obsidian8.Notice(message, 5e3);
    const frag = document.createDocumentFragment();
    frag.createSpan({ text: `${message} ` });
    let notice = null;
    frag.createEl("a", { text: "Undo", href: "#" }).addEventListener("click", (event) => {
      event.preventDefault();
      notice?.hide();
      void this.run("Undo", () => this.undo(changes));
    });
    return notice = new import_obsidian8.Notice(frag, 8e3);
  }
  // changes: [{file, content: before, after}]. Only these changes are taken back; later edits stay.
  async undo(changes) {
    const texts = /* @__PURE__ */ new Map();
    for (const { file, content, after } of [...changes].reverse()) {
      const { now, next } = texts.get(file) || {};
      const text = next ?? await this.app.vault.read(file);
      const back = takeBack(content, after ?? text, text);
      if (back === null) return new import_obsidian8.Notice("Rollover Plus Next: those lines were edited since. Nothing was undone.");
      texts.set(file, { now: now ?? text, next: back });
    }
    const day = isoOf();
    const done = (text, key) => flatTasks(parseTasks(text, this.settings.doneStatusMarkers)).filter((t) => t.status === "done" && t.key === key).length;
    for (const [file, { now, next }] of texts) {
      if (!await this.writeIfUnchanged(file, now, next)) return new import_obsidian8.Notice(`Rollover Plus Next: ${file.path} changed meanwhile and was left as it is.`);
      this.restored.set(file.path, next);
      for (const w of this.state.wins.filter((x) => x.day === day && x.path === file.path && done(next, x.key) < done(now, x.key))) this.dropWin(file, w);
    }
    await this.save();
    this.refresh();
    new import_obsidian8.Notice("Undone.");
  }
  // ------------------------------------------------------------------- log & wins
  log(type, task, file, extra = {}) {
    if (!this.settings.eventLog) return;
    this.state.events.push({ ts: Date.now(), day: isoOf(), type, key: task.key, title: task.title, path: file?.path || null, ...extra });
    if (this.state.events.length > LOG_CAP) this.state.events.splice(0, this.state.events.length - LOG_CAP);
    this.saveSoon();
  }
  // What a win shows: the task's %%fx%% effect, a fixed phrase for the chosen tone, or the task text.
  winText(task) {
    const s = this.settings;
    if (!s.winPhrases) return task.title;
    return task.effect || (s.tonePhrases ? tonePhrase(task.title, s.winTone) : task.title);
  }
  // The text of a win in the list. One that still has only its task's text shows what its area in the graph gained.
  winLabel(w) {
    const s = this.settings;
    if (!s.winPhrases || w.outcome !== w.title || !/^[^\p{L}]*\p{Script=Latin}/u.test(w.title)) return w.outcome;
    return AREA_BUFFS[categorize(w.title, w.key, this.state.links, this.state.topics).area] || w.outcome;
  }
  // A true, encouraging fact about a win, for when there is no sentence about it: how it adds up.
  winProgress(w) {
    const { links, topics } = this.state;
    const until = this.state.wins.filter((x) => !x.parent && x.ts <= w.ts);
    const week = until.filter((x) => x.ts > w.ts - 7 * 864e5);
    const again = week.filter((x) => x.key === w.key).length;
    if (again > 1) return `${ordinal(again)} time in a week`;
    const { area } = categorize(w.title, w.key, links, topics);
    const alike = area ? week.filter((x) => categorize(x.title, x.key, links, topics).area === area).length : 0;
    if (alike > 1) return `${ordinal(alike)} ${area} win in a week`;
    const day = Math.max(1, until.filter((x) => x.day === w.day).length);
    return day > 1 ? `${ordinal(day)} win of the day` : "First win of the day";
  }
  addWin(file, task) {
    const day = isoOf();
    if (this.state.wins.some((w) => w.day === day && w.key === task.key && w.path === file.path)) return;
    const steps = nested((task.children || []).filter((c) => c.status === "done")).map(({ sub, depth }) => ({ title: sub.title, depth }));
    const before = this.settings.winPhrases && this.state.wins.filter((w) => w.key === task.key && w.buff).pop();
    const win = { id: winId(), day, key: task.key, title: task.title, outcome: task.effect || !before ? this.winText(task) : before.outcome, path: file.path, ts: Date.now(), ...task.priority && { priority: task.priority }, ...task.parentKey && { parent: task.parentKey }, ...steps.length && { steps }, ...before ? { buff: before.buff, phrased: !task.effect && Boolean(before.phrased), describedAt: Date.now() } : {} };
    this.state.wins.push(win);
    this.winTurn = 0;
    this.focusedWin = null;
    this.winsTurnedAt = Date.now();
    if (this.state.wins.length > LOG_CAP) this.state.wins.splice(0, this.state.wins.length - LOG_CAP);
    this.log("completed", task, file, task.parentKey ? { parent: task.parentKey } : {});
    this.stateChanged();
    if (!before && this.settings.winPhrases && this.llm.enabled) void this.describeWins([win]);
  }
  // The task is open again: takes back `win`.
  dropWin(file, win) {
    if (!win) return;
    (this.state.gone ||= {})[winKey(win)] = Date.now();
    this.state.wins = this.state.wins.filter((w) => w !== win);
    this.log("reopened", win, file);
    this.saveSoon();
  }
  async clearLog() {
    Object.assign(this.state, { events: [], wins: [], links: {}, topics: {}, names: {}, pairs: {}, checkedAt: 0, gone: {}, order: null, cleared: Date.now() });
    await this.clearVersions();
    await this.save();
    this.refresh();
  }
  exportLog() {
    return this.writeExport(`rollover-plus-log-${isoOf()}.json`, { exportedAt: (/* @__PURE__ */ new Date()).toISOString(), events: this.state.events.map(readable), wins: this.state.wins.map(readable) });
  }
  async writeExport(name, data) {
    const dir = (0, import_obsidian8.normalizePath)(this.settings.exportFolder || "RolloverPlus");
    if (!this.app.vault.getAbstractFileByPath(dir)) await this.app.vault.createFolder(dir);
    const path = (0, import_obsidian8.normalizePath)(`${dir}/${name}`);
    const json = JSON.stringify(data, null, 2);
    const existing = this.app.vault.getAbstractFileByPath(path);
    if (existing instanceof import_obsidian8.TFile) await this.app.vault.modify(existing, json);
    else await this.app.vault.create(path, json);
    new import_obsidian8.Notice(`Exported ${path}`);
  }
};

// src/block-guard.js
var import_state = require("@codemirror/state");
var import_obsidian9 = require("obsidian");
var OPEN = /^( {0,3}(?:~~~+|```+))[ \t]*rollover-plus(?![\w/+#-])[^`]*$/;
var INSIDE = /^\s*(limit:.*)?$/i;
var CLOSE = /^( {0,3}(?:~~~+|```+)) *$/;
var REACH = 20;
function blockAt(doc, pos) {
  const at = doc.lineAt(pos).number;
  let top = at, fence;
  for (; !(fence = OPEN.exec(doc.line(top).text)?.[1]); top--) {
    const { text } = doc.line(top);
    if (top === 1 || at - top > REACH || !(INSIDE.test(text) || top === at && CLOSE.test(text))) return null;
  }
  for (let n = top + 1; n <= doc.lines && n - top <= REACH; n++) {
    const { text, to } = doc.line(n);
    if (CLOSE.exec(text)?.[1].startsWith(fence)) return n >= at ? { from: doc.line(top).from, to } : null;
    if (!INSIDE.test(text)) return null;
  }
  return null;
}
function damages(tr) {
  const { doc } = tr.startState;
  let bad = false;
  tr.changes.iterChanges((from, to, _a, _b, inserted) => {
    for (const b of [blockAt(doc, from), blockAt(doc, to)]) {
      if (!b || from <= b.from && to >= b.to && from < to) continue;
      const text = inserted.toString();
      if (from === to && (to === b.from && text.endsWith("\n") || from === b.to && text.startsWith("\n"))) continue;
      bad = true;
    }
  });
  return bad;
}
function outside(doc, block, was) {
  const above = block.from > 0 ? block.from - 1 : null;
  const below = block.to < doc.length ? block.to + 1 : null;
  return was > block.to ? above ?? below : below ?? above;
}
var blockGuard = (livePreview = (state) => state.field(import_obsidian9.editorLivePreviewField, false)) => import_state.EditorState.transactionFilter.of((tr) => {
  if (!livePreview(tr.startState)) return tr;
  if (tr.docChanged && ["input", "delete", "move"].some((e) => tr.isUserEvent(e)) && damages(tr)) return [];
  if (!tr.selection) return tr;
  const doc = tr.newDoc;
  const was = tr.docChanged ? tr.changes.mapPos(tr.startState.selection.main.head) : tr.startState.selection.main.head;
  let moved = false, append = false;
  const ranges = tr.newSelection.ranges.map((r) => {
    const block = blockAt(doc, r.head);
    if (!block || r.anchor < block.from || r.anchor > block.to) return r;
    const to = outside(doc, block, was);
    if (block.to === doc.length && was <= block.to && tr.isUserEvent("select")) append = true;
    else if (to === null) return r;
    moved = true;
    return import_state.EditorSelection.cursor(append ? doc.length + 1 : to);
  });
  if (!moved) return tr;
  const changes = append ? { from: doc.length, insert: "\n" } : void 0;
  return [tr, { changes, selection: import_state.EditorSelection.create(ranges, tr.newSelection.mainIndex), sequential: true }];
});
function leaveBlock(cm, livePreview = (state) => state.field(import_obsidian9.editorLivePreviewField, false)) {
  const inside = () => blockAt(cm.state.doc, cm.state.selection.main.head);
  if (!cm || !livePreview(cm.state) || !inside()) return;
  cm.dispatch({ selection: cm.state.selection });
  if (inside()) cm.contentDOM.blur();
}

// src/queue.js
var import_obsidian10 = require("obsidian");

// src/tasks-plugin.js
var DATES = ["scheduled", "due", "start"];
function finishWithTasks(app, file, task, markers) {
  let text;
  try {
    const api = app.plugins?.plugins?.["obsidian-tasks-plugin"]?.apiV1;
    if (!api?.executeToggleTaskDoneCommand) return null;
    text = api.executeToggleTaskDoneCommand(task.raw, file.path);
  } catch (error) {
    console.warn("Rollover Plus Next: the Tasks plugin could not finish the task", error);
    return null;
  }
  if (typeof text !== "string") return null;
  const lines = text ? text.split("\n") : [];
  const parsed = lines.map((l, i) => parseLine(l, i, markers));
  const done = parsed.find((t) => t?.status === "done");
  const next = parsed.find((t) => t?.status === "todo");
  const deletes = /\[onCompletion::\s*delete|🏁\s*delete/iu.test(task.body);
  if (!done && !deletes) return null;
  if (task.repeat && !(next && DATES.some((d) => getField(next.body, d)))) return null;
  if (done && !next && !done.completion && !done.body.includes("✅")) return null;
  return lines;
}

// src/drag.js
var HOLD = 400;
var EDGE = 18;
var scrollerOf = (el) => {
  for (let e = el; e; e = e.parentElement) if (e.scrollHeight > e.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(e).overflowY)) return e;
  return null;
};
function attachDrag(item, ignore, onDrop, onCancel) {
  let start = null, dragging = false, y = 0, hold = null, timer = null, before = null;
  const place = () => {
    const middle = (el) => {
      const r = el.getBoundingClientRect();
      return r.top + r.height / 2;
    };
    while (item.nextElementSibling && middle(item.nextElementSibling) < y) item.before(item.nextElementSibling);
    while (item.previousElementSibling && middle(item.previousElementSibling) > y) item.after(item.previousElementSibling);
  };
  const begin = () => {
    dragging = true;
    before = [...item.parentElement.children];
    item.addClass("is-dragging");
    const typing = item.ownerDocument.activeElement;
    if (typing !== item && item.contains(typing)) typing.blur();
    window.getSelection?.()?.removeAllRanges();
    try {
      item.setPointerCapture?.(start.id);
    } catch {
    }
    const scroller = scrollerOf(item.parentElement);
    timer = scroller && window.setInterval(() => {
      const r = scroller.getBoundingClientRect();
      const by = y < r.top + EDGE ? -3 : y > r.bottom - EDGE ? 3 : 0;
      if (by) {
        scroller.scrollTop += by;
        place();
      }
    }, 16);
  };
  const end = (dropped) => {
    window.clearTimeout(hold);
    window.clearInterval(timer);
    start = null;
    if (!dragging) return;
    dragging = false;
    item.removeClass("is-dragging");
    const stop = (e) => {
      e.stopPropagation();
      e.preventDefault();
    };
    item.addEventListener("click", stop, true);
    window.setTimeout(() => item.removeEventListener("click", stop, true), 0);
    if (dropped && [...item.parentElement.children].some((el, i) => el !== before[i])) onDrop();
    else onCancel();
  };
  item.addEventListener("pointerdown", (e) => {
    if (e.button > 0 || e.target.closest(ignore)) return;
    start = { x: e.clientX, y: e.clientY, id: e.pointerId };
    y = e.clientY;
    if (e.pointerType === "touch") hold = window.setTimeout(() => start && begin(), HOLD);
  });
  item.addEventListener("pointermove", (e) => {
    if (!start) return;
    const dx = Math.abs(e.clientX - start.x), dy = Math.abs(e.clientY - start.y);
    if (!dragging) {
      if (e.pointerType === "touch") {
        if (dx > 8 || dy > 8) {
          window.clearTimeout(hold);
          start = null;
        }
        return;
      }
      if (dy < 6 || dy < dx) return;
      begin();
    }
    e.stopImmediatePropagation();
    y = e.clientY;
    place();
  });
  item.addEventListener("pointerup", () => end(true));
  item.addEventListener("pointercancel", () => end(false));
  item.addEventListener("lostpointercapture", () => end(true));
  item.addEventListener("touchmove", (e) => {
    if (dragging) e.preventDefault();
  }, { passive: false });
  item.addEventListener("contextmenu", (e) => {
    if (dragging) e.preventDefault();
  });
}

// src/sand-timer.js
var NS = "http://www.w3.org/2000/svg";
var ROWS = [7, 7, 6, 5, 3, 2];
var STEP = 1.45;
var GLASS = "M3 1h14M3 23h14M4 1c0 6 5 8 5 11s-5 5-5 11M16 1c0 6-5 8-5 11s5 5 5 11";
var SPOTS = ROWS.flatMap((n, row) => Array.from({ length: n }, (_, i) => [10 + (i - (n - 1) / 2) * STEP, 2.9 + row * 1.4]).sort(([a], [b]) => Math.abs(a - 10) - Math.abs(b - 10)));
var GRAINS = SPOTS.length;
var still = () => Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches);
function sandTimer(parent) {
  const add = (to, tag, attrs) => {
    const el = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
    to.append(el);
    return el;
  };
  const svg = add(parent, "svg", { class: "rp-glass", viewBox: "0 0 20 24" });
  add(svg, "path", { d: GLASS });
  const above = SPOTS.map(([cx, cy]) => add(svg, "circle", { cx, cy, r: 0.6 }));
  const below = SPOTS.map(([cx, cy]) => add(svg, "circle", { cx, cy: 24 - cy, r: 0.6 }));
  let shown = null;
  return (fallen, turned = false) => {
    if (fallen === shown && !turned) return;
    above.forEach((grain, i) => grain.classList.toggle("is-off", i < fallen));
    below.forEach((grain, i) => grain.classList.toggle("is-off", i >= fallen));
    if (!still()) {
      if (turned) svg.animate?.({ transform: ["rotate(-180deg)", "none"] }, { duration: 700, easing: "ease-in-out" });
      else if (shown !== null && fallen === shown + 1) {
        const [x, y] = SPOTS[fallen - 1];
        below[fallen - 1].animate?.({ transform: [`translate(${10 - x}px, ${y - 12}px)`, `translate(${10 - x}px, 0)`, "none"] }, { duration: 650, easing: "ease-in" });
      }
    }
    shown = fallen;
  };
}

// src/queue.js
var EMPTY2 = "The Inbox is clear for today.";
var MIN_WINS = 4;
var SORTS = { queueSort: ["priority", "newest", "oldest", "custom"], winSort: ["newest", "oldest", "priority"] };
var ICONS = { newest: "arrow-down", oldest: "arrow-up", custom: "grip-vertical" };
var TITLES = { Queue: "Inbox" };
var ORDERS = { priority: "by priority", newest: "newest first", oldest: "oldest first", custom: "your order" };
var ORDER_CAP = 500;
var IN_BLOCK = 50;
var SAID = 2500;
var CREATED = /(?:\[created::\s*|➕\uFE0F?\s*)(\d{4}-\d{2}-\d{2})/;
var EDITING = ".rp-text.is-editing";
var NO_GRAB = `input, button, ${EDITING}`;
var CANCELS = /* @__PURE__ */ new WeakMap();
var cancelEdit = (text) => CANCELS.get(text)?.();
var BUSY2 = `${EDITING}, .is-dragging, .rp-swipe-on`;
var DECIDE = 12;
var SIDEWAYS = 1.5;
var COMMIT = 48;
var SWIPE_MS = 600;
var SWIPE_MAX = 96;
var SCREEN_EDGE = 28;
var TABBABLE = "button:not([tabindex='-1']), input, [tabindex='0']";
function pressable(el, kind) {
  el.dataset.control = kind;
  el.addEventListener("keydown", (e) => {
    if (e.target !== el || e.isComposing || e.ctrlKey || e.metaKey || e.altKey || e.key !== "Enter" && e.key !== " ") return;
    e.preventDefault();
    e.stopPropagation();
    el.click();
  });
  return el;
}
function noClickFocus(el) {
  let before = null;
  const back = () => {
    const doc = el.ownerDocument;
    if (!before || doc.activeElement !== el) return;
    const outside2 = before.isConnected && before !== doc.body && !el.closest(".rp-dash")?.contains(before);
    if (outside2) before.focus({ preventScroll: true });
    else el.blur();
    before = null;
  };
  el.addEventListener("pointerdown", () => {
    before = el.ownerDocument.activeElement;
    el.ownerDocument.addEventListener("pointerup", back, { once: true });
  });
  el.addEventListener("click", (e) => {
    if (e.detail) back();
  });
  return el;
}
function focusIn(el) {
  const now = el.ownerDocument.activeElement;
  if (!now || now === el || !el.contains(now) || now.matches(EDITING) || !now.matches(":focus-visible")) return null;
  const box = now.closest(".rp-item, .rp-head");
  if (!box) return null;
  const rows = box.matches(".rp-item") ? [...box.parentElement.children] : [];
  return {
    panel: [...el.querySelectorAll(".rp-panel")].indexOf(now.closest(".rp-panel")),
    at: rows.indexOf(box),
    control: [...box.querySelectorAll(TABBABLE)].indexOf(now),
    kind: now.dataset.control
  };
}
function giveFocusBack(el, was) {
  if (!was) return;
  const panel = el.querySelectorAll(".rp-panel")[was.panel];
  if (!panel) return;
  const rows = [...panel.querySelectorAll(".rp-list > .rp-item")];
  const box = was.at < 0 ? panel.querySelector(".rp-head") : rows[Math.min(was.at, rows.length - 1)];
  const controls = box ? [...box.querySelectorAll(TABBABLE)] : [];
  const same3 = controls[was.control]?.dataset.control === was.kind ? controls[was.control] : controls.find((c) => c.dataset.control === was.kind);
  (same3 || controls[0] || panel.querySelector(TABBABLE))?.focus();
}
function winSlots(wins, turn, rows) {
  const n = wins.length;
  if (!turn || n <= rows) return wins;
  const last2 = rows - 1 + turn;
  const slots = Array.from({ length: rows }, (_, s) => wins[(last2 - (last2 - s) % rows) % n]);
  return [...slots, ...Array.from({ length: n - rows }, (_, i) => wins[(last2 + 1 + i) % n])];
}
var withQueue = (Base) => class extends Base {
  refresh() {
    for (const r of [...this.renderers]) {
      if (!r.el.isConnected) this.renderers.delete(r);
      else if (!r.el.querySelector(BUSY2)) void r.fn();
    }
    this.refreshGraph();
  }
  async renderQueue(el, limit, create = false) {
    const s = this.settings;
    if (!s.dashboard) return el.empty();
    const file = await this.queueFile(create);
    const queue = await this.queueTasks(file);
    if (el.querySelector(BUSY2)) return;
    const places = this.places.get(el) || {};
    this.places.set(el, places);
    for (const list of el.querySelectorAll(".rp-list")) places[list.dataset.view] = list.scrollTop;
    const focus = focusIn(el);
    el.empty();
    this.drawQueue(el, file, queue, limit, places);
    giveFocusBack(el, focus);
  }
  drawQueue(el, file, queue, limit, places) {
    const s = this.settings;
    if (!file && !this.taskFilePath()) return void el.createDiv({ cls: "rp-empty", text: "No daily note for today." });
    const wins = this.latestWins();
    const grid = el.createDiv({ cls: s.winsPanel ? "rp-dash rp-block" : "rp-dash rp-block rp-single" });
    const hidden = queue.length - limit;
    const focus = this.focusedTask(queue);
    const qList = this.panel(grid, "Queue", {
      hidden: focus ? queue.length - 1 : hidden,
      sort: queue.length > 1 && "queueSort",
      onReroll: s.queueRotation && hidden > 0 && (() => this.laterAll(file, queue, limit))
    });
    if (!queue.length) qList.createDiv({ cls: "rp-empty", text: "Clear for today." });
    const look = (key) => {
      this.focused = key;
      this.refresh();
    };
    const view = { sorts: s, sortedAt: this.sortedAt };
    this.shownTasks(queue).forEach((task, i) => {
      const item = this.taskRow(qList, file, task, task === focus, () => look(focus ? null : task.key), !focus && view);
      item.toggleClass("is-more", i >= limit);
    });
    const rows = Math.min(limit, IN_BLOCK, Math.max(queue.length, MIN_WINS));
    this.keepHeight(qList, rows, places, `queue ${focus?.key || ""}`, focus);
    if (!s.winsPanel) return;
    const turns = wins.length > rows;
    const win = wins.find((w) => w.key === this.focusedWin);
    const wList = this.panel(grid, "Wins", {
      hidden: wins.length - (win ? 1 : rows),
      sort: wins.length > 1 && "winSort",
      timer: s.winSeconds > 0 && turns
    });
    if (!wins.length) wList.createDiv({ cls: "rp-empty", text: "Nothing yet." });
    const lookAt = (key) => {
      this.focusedWin = key;
      this.refresh();
    };
    const draw = () => {
      if (win) return this.winRow(wList, win, true, () => lookAt(null));
      for (const [i, w] of winSlots(wins, turns ? this.winTurn : 0, rows).slice(0, IN_BLOCK).entries()) {
        this.winRow(wList, w, false, () => lookAt(w.key)).toggleClass("is-more", i >= rows);
      }
    };
    draw();
    this.keepHeight(wList, rows, places, `wins ${win?.key || ""}`, win);
    const glass = wList.parentElement.querySelector(".rp-sand");
    this.winLists.set(wList, { draw, rows, turns, timer: glass && sandTimer(glass) });
    this.drawTimers();
  }
  // The task the block shows alone, with its subtasks, or undefined.
  focusedTask(queue) {
    return queue.find((t) => t.key === this.focused && t.children.length);
  }
  // The rows a block shows, top first.
  shownTasks(queue) {
    const focus = this.focusedTask(queue);
    return focus ? [focus] : queue.slice(0, IN_BLOCK);
  }
  // Commands for the keyboard (A11Y-02). No default hotkeys: users assign them.
  registerInboxCommands() {
    this.addCommand({ id: "complete-top-inbox-task", name: "Complete top Inbox task", callback: () => this.onTopTask((file, task) => this.complete(file, task)) });
    this.addCommand({
      id: "later-top-inbox-task",
      name: "Later top Inbox task",
      checkCallback: (checking) => {
        if (!this.settings.queueRotation) return false;
        if (!checking) void this.onTopTask((file, task) => this.later(file, task));
        return true;
      }
    });
    this.addCommand({ id: "open-inbox-task-file", name: "Open Inbox task file", callback: () => this.openInboxFile() });
  }
  // Runs `fn` on the first row the Inbox shows, as its own button would; an empty Inbox says so.
  async onTopTask(fn) {
    const file = await this.queueFile(false);
    const [task] = this.shownTasks(await this.queueTasks(file));
    if (!task) return void new import_obsidian10.Notice(EMPTY2);
    await fn(file, task);
  }
  async openInboxFile() {
    const file = await this.queueFile();
    if (!file) return void new import_obsidian10.Notice("No daily note for today.");
    await this.app.workspace.getLeaf(false).openFile(file);
    if (!(await this.queueTasks(file)).length) new import_obsidian10.Notice(EMPTY2);
  }
  // Both lists are `rows` high, whatever they hold. The rest can be scrolled to.
  keepHeight(list, rows, places, view, focus) {
    list.toggleClass("is-focus", Boolean(focus));
    list.style.setProperty("--rp-rows", String(rows));
    list.dataset.view = view;
    list.scrollTop = places[view] || 0;
    const overflows = () => list.toggleClass("is-overflowing", list.scrollHeight > list.clientHeight + 1);
    overflows();
    window.requestAnimationFrame(overflows);
  }
  // Open tasks that are not held, in the order of the queue.
  async queueTasks(file, order) {
    const s = this.settings, today = isoOf();
    const content = file ? await this.app.vault.cachedRead(file) : "";
    return parseTasks(content, s.doneStatusMarkers).filter((t) => t.status === "todo" && t.title && !(s.holdScheduled && t.scheduled > today)).sort(this.queueOrder(s.queueRotation && this.state.skips[today] || {}, order));
  }
  // One entry per task: its latest win and how often it was won. Subtasks are behind the count of their task.
  latestWins(order = this.settings.winSort) {
    const stacks = /* @__PURE__ */ new Map();
    for (const w of this.state.wins) {
      if (w.day !== isoOf() && !this.settings.keepWins) continue;
      if (w.parent && this.state.wins.some((p) => p.key === w.parent && p.path === w.path && p.steps && p.ts >= w.ts)) continue;
      const old = stacks.get(w.key);
      stacks.set(w.key, { ...old?.ts > w.ts ? old : w, count: (old?.count || 0) + 1 });
    }
    const way = order === "oldest" ? -1 : 1;
    const first = order === "priority" ? (a, b) => rank2(b.priority) - rank2(a.priority) : () => 0;
    return [...stacks.values()].sort((a, b) => first(a, b) || way * (b.ts - a.ts));
  }
  // Tasks put off today come last in every order.
  queueOrder(skips, queueSort = this.settings.queueSort) {
    const put = (t) => skips[t.key] || 0;
    if (queueSort === "custom" && this.state.order) {
      const { keys, day, back } = this.state.order;
      const placed = new Map(keys.map((key, i) => [key, i]));
      const at = (t) => placed.get(t.key) ?? (t.priority === "highest" ? -1 : keys.length);
      const later = (t) => day === isoOf() && put(t) <= back[t.key] ? 0 : put(t);
      return (a, b) => later(a) - later(b) || at(a) - at(b) || a.line - b.line;
    }
    if (queueSort !== "newest" && queueSort !== "oldest") {
      return (a, b) => put(a) - put(b) || rank2(b.priority) - rank2(a.priority) || (a.scheduled || "9").localeCompare(b.scheduled || "9") || a.line - b.line;
    }
    const typed = /* @__PURE__ */ new Map();
    for (const e of this.state.events) {
      if (e.type === "created") typed.set(e.key, e.ts);
      else if (e.type === "edited" && typed.has(e.was)) typed.set(e.key, typed.get(e.was));
    }
    const since = (t) => typed.get(t.key) || (CREATED.test(t.raw) ? (0, import_obsidian10.moment)(t.raw.match(CREATED)[1]).valueOf() : 0);
    const way = queueSort === "newest" ? -1 : 1;
    return (a, b) => put(a) - put(b) || way * (since(a) - since(b) || a.line - b.line);
  }
  // view = {sorts, sortedAt}: the blocks share one, in the settings; a window has its own.
  async nextSort(setting, view) {
    const orders = SORTS[setting].filter((x) => x !== "custom" || this.state.order);
    await this.useSort(setting, orders[(orders.indexOf(view.sorts[setting]) + 1) % orders.length], view);
  }
  async useSort(setting, order, view) {
    view.sorts[setting] = order;
    view.sortedAt[setting] = Date.now();
    if (view.sorts === this.settings) {
      this.places = /* @__PURE__ */ new WeakMap();
      if (setting === "winSort") {
        this.winTurn = 0;
        this.focusedWin = null;
      } else this.focused = null;
      await this.save();
    }
    this.refresh();
  }
  // The user's own order, as `keys` are shown now that `key` was moved. It stays until it is changed.
  async reorder(keys, key, view) {
    const day = isoOf(), skips = this.state.skips[day] || {}, old = this.state.order;
    const was = view.sorts.queueSort === "custom" && old?.keys || [];
    const kept = new Set(was);
    const next = keys.filter((k) => k === key || !skips[k] || !kept.has(k));
    was.forEach((k, i) => {
      if (!next.includes(k)) next.splice(i ? next.indexOf(was[i - 1]) + 1 : 0, 0, k);
    });
    const back = { ...old?.day === day && old.back, ...skips[key] && { [key]: skips[key] } };
    this.state.order = { keys: next.slice(0, ORDER_CAP), at: Date.now(), day, back };
    if (view.sorts.queueSort !== "custom") view.sortedAt.queueSort = Date.now();
    view.sorts.queueSort = "custom";
    await this.save();
    this.refresh();
  }
  // Wins that do not fit take turns, one slot at a time (UX-17): the win in that slot fades out and the next one fades in.
  // Only their list is redrawn, so a task being edited or swiped is left alone.
  turnWins(turn = this.winTurn + 1) {
    this.winTurn = turn;
    this.winsTurnedAt = Date.now();
    for (const [list, { draw, rows, turns }] of this.shownWinLists()) {
      if (!turns) continue;
      const slot = (turn - 1) % rows;
      const redraw = () => {
        list.empty();
        draw();
      };
      const old = list.children[slot];
      if (!old?.animate) {
        redraw();
        continue;
      }
      const out = old.animate({ opacity: [1, 0] }, { duration: 350, easing: "ease-in", fill: "forwards" });
      out.onfinish = () => {
        redraw();
        list.children[slot]?.animate({ opacity: [0, 1] }, { duration: 550, easing: "ease-out" });
        out.cancel();
      };
    }
    this.drawTimers(true);
  }
  // The grains fall until the next win comes up.
  drawTimers(turned = false) {
    const every = this.settings.winSeconds * 1e3;
    const fallen = Math.min(GRAINS, Math.floor((Date.now() - this.winsTurnedAt) / every * GRAINS));
    for (const { timer } of this.shownWinLists().values()) timer?.(fallen, turned);
  }
  async pauseWins() {
    this.settings.winsPaused = !this.settings.winsPaused;
    this.winsTurnedAt = Date.now();
    await this.save();
    this.refresh();
  }
  shownWinLists() {
    for (const list of this.winLists.keys()) if (!list.isConnected) this.winLists.delete(list);
    return this.winLists;
  }
  // Runs every second. Time stands still while a win is open, the list is scrolled or the window is hidden. The pointer does not
  // count: a phone has none, and it may just have been left there.
  autoTurnWins() {
    const now = Date.now(), passed = now - (this.winsTickedAt || now);
    this.winsTickedAt = now;
    const lists = [...this.shownWinLists().keys()];
    const every = this.settings.winSeconds * 1e3;
    if (!every || !lists.length || this.settings.winsPaused) return;
    const held = (list) => list.matches(".is-focus") || list.scrollTop > 0 || list.contains(list.ownerDocument.activeElement);
    if (document.hidden || lists.some(held)) {
      this.winsTurnedAt = Math.min(now, this.winsTurnedAt + passed);
    } else if (now - this.winsTurnedAt >= every) this.turnWins();
    else this.drawTimers();
  }
  // One line, like a task. A click on it (onFold) shows or hides what it was about and its subtasks.
  // The row is the button; its count does the same, so Tab stops once.
  winRow(list, w, open, onFold) {
    const text = this.winLabel(w);
    const date = w.day !== isoOf() && (0, import_obsidian10.moment)(w.day).format("D MMM"), time = stamp(w).slice(11);
    const item = list.createDiv({ cls: "rp-item" });
    const row = noClickFocus(pressable(item.createDiv({
      cls: "rp-win",
      attr: { title: w.title, role: "button", tabindex: "0", "aria-expanded": String(Boolean(open)) }
    }), "win"));
    (0, import_obsidian10.setIcon)(row.createSpan({ cls: "rp-check" }), "check");
    row.createSpan({ cls: "rp-text", text });
    if (w.count > 1) row.createSpan({ cls: "rp-note", text: `×${w.count}` });
    if (w.steps) this.foldButton(row, w.steps.length, open, onFold, { tabindex: "-1", "aria-hidden": "true" });
    if (date || time) row.createSpan({ cls: "rp-note rp-when", text: date || time });
    row.onclick = onFold;
    if (!open) return item;
    const about = item.createDiv({ cls: "rp-details" });
    const gain = w.buff || this.winProgress(w), first = about.createDiv({ cls: "rp-gain" });
    first.createSpan({ text: gain });
    if (date && time) first.createSpan({ cls: "rp-note rp-when", text: time });
    const { path, area } = categorize(w.title, w.key, this.state.links, this.state.topics);
    const what = [text !== w.title && w.title, !gain.includes(` ${area} `) && area].filter(Boolean).join(" · ");
    if (what) about.createDiv({ cls: "rp-what", text: what, attr: { title: path.join(" › ") } });
    for (const { title, depth } of w.steps || []) {
      const step = item.createDiv({ cls: "rp-sub" });
      step.style.setProperty("--rp-depth", String(depth));
      (0, import_obsidian10.setIcon)(step.createSpan({ cls: "rp-check" }), "check");
      step.createSpan({ text: title });
    }
    return item;
  }
  panel(grid, label, { hidden = 0, sort, timer, onReroll, view = { sorts: this.settings, sortedAt: this.sortedAt } } = {}) {
    const panel = grid.createDiv({ cls: "rp-panel" });
    const order = sort && view.sorts[sort];
    const head = panel.createDiv({ cls: "rp-head", text: TITLES[label] || label });
    const ago = Date.now() - (view.sortedAt[sort] || 0);
    if (ago < SAID) {
      const said = head.createSpan({ cls: "rp-said", text: ` · ${ORDERS[order] || ORDERS.priority}` });
      said.style.animationDelay = `${-ago}ms`;
    }
    if (sort) {
      const b = pressable(head.createEl("button", { cls: "clickable-icon rp-sort", attr: { "aria-label": `Sorted ${ORDERS[order] || ORDERS.priority}. Click to change` } }), "sort");
      if (ICONS[order]) (0, import_obsidian10.setIcon)(b, ICONS[order]);
      else b.setText("!");
      b.onclick = () => this.nextSort(sort, view);
      if (order !== this.settings[sort]) {
        const pin = pressable(head.createEl("button", { cls: "clickable-icon rp-pin", attr: { "aria-label": "Use this order in the dashboard too" } }), "pin");
        (0, import_obsidian10.setIcon)(pin, "pin");
        pin.onclick = () => this.useSort(sort, order, { sorts: this.settings, sortedAt: this.sortedAt });
      }
    }
    if (timer) {
      const { winsPaused, winSeconds } = this.settings;
      const b = pressable(head.createEl("button", {
        cls: "clickable-icon rp-timer",
        attr: { "aria-label": winsPaused ? "Show other wins again" : `The next win comes up every ${count(winSeconds, "second")}. Click to pause` }
      }), "timer");
      if (winsPaused) (0, import_obsidian10.setIcon)(b, "play");
      else b.addClass("rp-sand");
      b.onclick = () => this.pauseWins();
    }
    const reroll = () => {
      const b = pressable(head.createEl("button", { cls: "clickable-icon rp-reroll", attr: { "aria-label": "Put off all shown until tomorrow" } }), "reroll");
      (0, import_obsidian10.setIcon)(b, "rotate-cw");
      b.onclick = onReroll;
    };
    const countFirst = onReroll && !this.settings.dropTasks;
    if (onReroll && !countFirst) reroll();
    if (hidden > 0) {
      const more = `Show ${count(hidden, label === "Wins" ? "more win" : "more task")} in the full list`;
      pressable(head.createEl("button", { cls: "clickable-icon rp-more", text: `+${hidden}`, attr: { "aria-label": more } }), "more").onclick = () => this.openFullList(label);
    }
    if (countFirst) reroll();
    return panel.createDiv({ cls: "rp-list" });
  }
  // `open` = its subtasks are shown, onFold = its count was clicked.
  // view = where it can be dragged to another place.
  taskRow(list, file, task, open, onFold, view) {
    const s = this.settings;
    const item = list.createDiv({ cls: "rp-item" });
    item.dataset.key = task.key;
    if (view) {
      attachDrag(
        item,
        NO_GRAB,
        () => void this.reorder([...list.children].map((x) => x.dataset.key), task.key, view),
        () => this.refresh()
      );
    }
    if (s.queueRotation && s.swipeGestures) this.attachSwipe(item, () => this.later(file, task), () => this.complete(file, task));
    const row = item.createDiv({ cls: "rp-row" });
    const box = pressable(row.createEl("input", { type: "checkbox", cls: "task-list-item-checkbox", attr: { "aria-label": task.title } }), "tick");
    box.onchange = () => this.complete(file, task);
    const text = row.createSpan({ cls: rank2(task.priority) >= 4 ? "rp-text rp-high" : "rp-text", text: task.title, attr: { title: task.title } });
    item.toggleClass("is-folded", !open);
    if (task.children.length) {
      const done = task.children.filter((c) => c.status !== "todo").length;
      this.foldButton(row, `${done}/${task.children.length}`, open, onFold);
    }
    if (s.inlineEditing) this.attachEdit(text, file, task);
    const actions = row.createDiv({ cls: "rp-actions" });
    const buttons = [
      s.queueRotation && ["rotate-cw", "Later", () => this.later(file, task), "Put off until tomorrow"],
      s.dropTasks && ["x", "Drop", () => this.drop(file, task)]
    ].filter(Boolean);
    for (const [icon, label, fn, tip] of buttons) {
      const b = pressable(actions.createEl("button", { cls: icon === "x" ? "clickable-icon rp-drop" : "clickable-icon", attr: { "aria-label": label, ...tip && { title: tip } } }), label.toLowerCase());
      (0, import_obsidian10.setIcon)(b, icon);
      b.onclick = (e) => {
        e.stopPropagation();
        fn();
      };
    }
    for (const { sub, depth } of nested(task.children)) {
      const subRow = item.createDiv({ cls: sub.status === "done" ? "rp-sub is-done" : "rp-sub" });
      subRow.style.setProperty("--rp-depth", String(depth));
      const cb = pressable(subRow.createEl("input", { type: "checkbox", cls: "task-list-item-checkbox", attr: { "aria-label": sub.title } }), "sub");
      cb.checked = sub.status === "done";
      cb.onchange = () => this.toggleSub(file, task, sub, cb.checked);
      subRow.createSpan({ text: sub.title });
    }
    return item;
  }
  // The count of finished subtasks, such as 1/6, or 6 for a win. A click shows or hides them.
  foldButton(row, text, open, onFold, attr = {}) {
    const b = pressable(row.createEl("button", {
      cls: open ? "rp-fold is-open" : "rp-fold",
      text: String(text),
      attr: { "aria-label": open ? "Hide subtasks" : "Show subtasks", "aria-expanded": String(Boolean(open)), ...attr }
    }), "fold");
    b.onclick = (e) => {
      e.stopPropagation();
      onFold();
    };
  }
  // The task's text is editable where it stands (UX-15): a click or a tap places the caret, Tab reaches it.
  // Enter or leaving the field saves, Escape restores; empty text is never saved. While it has the focus the block
  // is not redrawn. After Enter from a keyboard or a mouse the focus comes back into the task's text; after a tap it
  // does not, so a phone's keyboard goes away.
  attachEdit(text, file, task) {
    text.setAttribute("contenteditable", "true");
    text.setAttribute("role", "textbox");
    text.setAttribute("aria-label", `Edit ${task.title}`);
    text.spellcheck = false;
    let touch = false, stay = false;
    text.addEventListener("pointerdown", (e) => {
      touch = e.pointerType === "touch";
    });
    text.addEventListener("focus", () => text.addClass("is-editing"));
    const finish = (save) => {
      if (!text.matches(EDITING)) return;
      const value = text.textContent.replace(/\s+/g, " ").trim();
      text.removeClass("is-editing");
      if (!save || !value) text.textContent = task.title;
      const changed = save && value && value !== task.title;
      this.refocus = stay ? { key: task.key, at: Date.now() } : null;
      stay = false;
      if (text.ownerDocument.activeElement === text) text.blur();
      if (changed) void this.editTitle(file, task, value);
      else this.refresh();
    };
    text.addEventListener("keydown", (e) => {
      if (e.isComposing || !text.matches(EDITING) || e.key !== "Enter" && e.key !== "Escape") return;
      e.preventDefault();
      e.stopPropagation();
      stay = !touch;
      finish(e.key === "Enter");
    });
    text.addEventListener("blur", () => {
      touch = false;
      finish(true);
    });
    CANCELS.set(text, () => finish(false));
    if (this.refocus?.key === task.key && Date.now() - this.refocus.at < SAID) {
      this.refocus = null;
      text.focus();
    }
  }
  // Typed @dates and ! work here too. A `!` marker sets the priority, up or down (UX-19); without one it stays.
  async editTitle(file, task, raw) {
    const today = isoOf();
    const p = this.parseTyped(raw, today);
    const [title, ...split2] = this.settings.splitSubtasks && !task.indent && splitSubtasks(p.title) || [p.title];
    const subs = split2.filter((x) => !task.children.some((c) => c.title.toLowerCase() === x.toLowerCase()));
    const under = task.children[0] || { indent: `${task.indent}    `, bullet: task.bullet };
    const change = await this.editLine(
      file,
      task,
      [formatLine(task, task.mark, rebuildBody(task.body, title, p))],
      subs.map((x) => `${under.indent}${under.bullet} [ ] ${x}`)
    );
    if (!change) return;
    p.title = title;
    const key = p.title.toLowerCase();
    const skips = this.state.skips[today];
    if (skips?.[task.key]) skips[key] = skips[task.key];
    if (this.unfolded.delete(task.key)) this.unfolded.add(key);
    if (this.focused === task.key) this.focused = key;
    if (this.refocus?.key === task.key) this.refocus.key = key;
    const { order } = this.state;
    if (order?.keys.includes(task.key)) this.state.order = { ...order, keys: order.keys.map((k) => k === task.key ? key : k), at: Date.now() };
    this.renameLinks(task.key, key);
    this.log("edited", { key, title: p.title }, file, { was: task.key, ...p.priority && { priority: p.priority } });
    for (const sub of subs) this.log("created", { key: sub.toLowerCase(), title: sub }, file, { parent: key });
    if (p.scheduled > today) this.notify(`Held until ${p.scheduled}: ${p.title}`, [change]);
    this.refresh();
  }
  parseTyped(raw, today) {
    const s = this.settings;
    return s.typeToSchedule ? parseTokens(raw, today, { implicit: s.implicitDates, languages: s.dateLanguages }) : { title: raw, changed: false };
  }
  // On a touch screen, a swipe left runs Later and a swipe right runs Done, the same as their buttons (and Undo).
  // The side is decided after DECIDE px, only for a clearly sideways move; a vertical one is left to scroll the note.
  // It acts when the finger lifts at least COMMIT px aside within SWIPE_MS of touching; otherwise the row snaps back.
  // A hold (HOLD ms, src/drag.js) drags or edits instead: both give up after 8 px, before a swipe is decided.
  attachSwipe(item, onLeft, onRight) {
    let start = null, side = 0, icon = null;
    const show = (dx) => {
      const now = dx < 0 ? -1 : 1;
      if (now !== side || !icon) {
        side = now;
        icon?.remove();
        icon = item.createDiv({ cls: side < 0 ? "rp-swipe-icon is-later" : "rp-swipe-icon is-done", attr: { "aria-hidden": "true" } });
        (0, import_obsidian10.setIcon)(icon, side < 0 ? "rotate-cw" : "check");
        item.addClass("rp-swipe");
      }
      icon.toggleClass("is-ready", Math.abs(dx) >= COMMIT);
      if (still()) return;
      item.addClass("rp-swipe-on");
      item.style.setProperty("--rp-swipe-x", `${Math.max(-SWIPE_MAX, Math.min(SWIPE_MAX, dx))}px`);
    };
    const reset = () => {
      icon?.remove();
      icon = null;
      side = 0;
      item.removeClass("rp-swipe", "rp-swipe-on");
      item.style.removeProperty("--rp-swipe-x");
    };
    item.addEventListener("pointerdown", (e) => {
      if (start && e.pointerId !== start.id) return;
      start = null;
      reset();
      if (e.pointerType !== "touch" || e.button > 0 || e.target.closest(NO_GRAB)) return;
      if (e.clientX < SCREEN_EDGE || e.clientX > window.innerWidth - SCREEN_EDGE) return;
      start = { x: e.clientX, y: e.clientY, id: e.pointerId, at: Date.now(), sideways: false };
    });
    item.addEventListener("pointermove", (e) => {
      if (!start || e.pointerId !== start.id || item.classList.contains("is-dragging")) return;
      const dx = e.clientX - start.x, dy = e.clientY - start.y;
      if (!start.sideways) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) < DECIDE) return;
        if (Math.abs(dx) < SIDEWAYS * Math.abs(dy)) {
          start = null;
          reset();
          return;
        }
        start.sideways = true;
      }
      show(dx);
    });
    item.addEventListener("touchmove", (e) => {
      if (!start?.sideways) return;
      e.preventDefault();
      e.stopPropagation();
    }, { passive: false });
    const end = (e, cancelled) => {
      if (!start || e.pointerId !== start.id) return;
      const { x, at, sideways } = start, dx = e.clientX - x;
      start = null;
      reset();
      if (!sideways) return;
      const stop = (c) => {
        c.stopPropagation();
        c.preventDefault();
      };
      item.addEventListener("click", stop, true);
      window.setTimeout(() => item.removeEventListener("click", stop, true), 0);
      if (cancelled || Math.abs(dx) < COMMIT || Date.now() - at > SWIPE_MS) return;
      if (dx < 0) onLeft();
      else onRight();
    };
    item.addEventListener("pointerup", (e) => end(e, false));
    item.addEventListener("pointercancel", (e) => end(e, true));
  }
  // Replaces the task's line with `lines`, wherever it is now. Returns an undo change, or null if the line is gone.
  // `subs` go after the task's own indented lines.
  async replaceLine(file, task, lines, subs = []) {
    let change = null;
    await this.app.vault.process(file, (c) => {
      const { lines: all, nl } = splitLines(c);
      const at = locate(all, [task.raw], task.line);
      if (at < 0) return c;
      let end = at + 1;
      while (subs.length && end < all.length && all[end].search(/\S/) > task.indent.length) end++;
      all.splice(end, 0, ...subs);
      all.splice(at, 1, ...lines);
      change = { file, content: c, after: all.join(nl) };
      return change.after;
    });
    return change;
  }
  // The same for an edit the user asked for: says so when the line is gone.
  async editLine(file, task, lines, subs) {
    const change = await this.replaceLine(file, task, lines, subs);
    if (!change) {
      new import_obsidian10.Notice("Rollover Plus Next: that task changed meanwhile. Nothing was edited.");
      this.refresh();
    }
    return change;
  }
  // A subtask never repeats on its own (recur = false).
  finishedLines(file, task, recur) {
    const s = this.settings;
    const viaTasks = s.tasksHandover && (recur || !task.repeat) && finishWithTasks(this.app, file, task, s.doneStatusMarkers);
    return viaTasks || completedLines(task, isoOf(), recur && s.recurringTasks, s.completionStamp);
  }
  // `earlier` = changes that led to this one; Undo takes them back too.
  async complete(file, task, earlier = []) {
    const change = await this.editLine(file, task, this.finishedLines(file, task, true));
    if (!change) return;
    this.addWin(file, task);
    this.notify(`✓ ${this.winText(task)}`, [...earlier, change]);
  }
  async toggleSub(file, parent, sub, checked) {
    const s = this.settings;
    if (!checked) {
      const change2 = await this.editLine(file, sub, [formatLine(sub, " ", setField(sub.body, "completion", null))]);
      if (change2) this.dropWin(file, this.state.wins.filter((w) => w.key === sub.key && w.path === file.path).pop());
      return this.refresh();
    }
    const change = await this.editLine(file, sub, this.finishedLines(file, sub, false));
    if (!change) return;
    this.addWin(file, sub);
    this.refresh();
    const now = s.completeParent && parseTasks(await this.app.vault.read(file), s.doneStatusMarkers).filter((t) => t.raw === parent.raw).sort((a, b) => Math.abs(a.line - parent.line) - Math.abs(b.line - parent.line))[0];
    if (!now || now.status !== "todo" || now.children.some((c) => c.status === "todo")) return;
    await this.complete(file, now, [change]);
  }
  async drop(file, task) {
    const change = await this.editLine(file, task, [formatLine(task, "-", setField(task.body, "cancelled", isoOf()))]);
    if (!change) return;
    this.log("dropped", task, file);
    this.notify(`Dropped "${task.title}"`, [change]);
  }
  // Later for every task shown, so the hidden ones take their place.
  async laterAll(file, queue, limit) {
    const counts = this.skipsToday();
    const last2 = Math.max(...queue.map((t) => counts[t.key] || 0)) + 1;
    for (const task of queue.slice(0, limit)) {
      this.log("skipped", task, file);
      counts[task.key] = last2;
    }
    this.focused = null;
    this.places = /* @__PURE__ */ new WeakMap();
    await this.save();
    this.refresh();
  }
  // How often each task was put off today; earlier days are dropped.
  skipsToday() {
    const day = isoOf();
    return (this.state.skips = { [day]: this.state.skips[day] || {} })[day];
  }
  // Behind every task put off today, however often those were (UX-21): one more than its own count could tie with
  // another task's and leave it where it was, above that task by priority, date, place or line.
  async later(file, task) {
    this.log("skipped", task, file);
    const counts = this.skipsToday();
    counts[task.key] = Math.max(0, ...Object.values(counts)) + 1;
    this.focused = null;
    await this.save();
    this.refresh();
  }
};

// src/full-list.js
var import_obsidian11 = require("obsidian");
var matchingTitles = (tasks, query) => {
  const q = (query || "").trim().toLowerCase();
  return q ? tasks.filter((t) => t.title.toLowerCase().includes(q)) : tasks;
};
var searchField = (el, view, redraw) => {
  const label = el.createEl("label", { cls: "rp-search", text: "Search by title" });
  const input = label.createEl("input", { type: "search", attr: { "aria-label": "Search by title", autocomplete: "off", spellcheck: "false" } });
  input.value = view.query || "";
  input.addEventListener("input", () => {
    view.query = input.value;
    void redraw();
  });
  input.addEventListener("keydown", (e) => {
    if (e.key !== "Escape" || e.isComposing || !input.value) return;
    e.preventDefault();
    e.stopPropagation();
    input.value = "";
    view.query = "";
    void redraw();
  });
};
var ListModal = class extends import_obsidian11.Modal {
  constructor(app, plugin, label) {
    super(app);
    Object.assign(this, { plugin, label });
  }
  onOpen() {
    this.titleEl?.setText(TITLES[this.label] || this.label);
    const { queueSort, winSort } = this.plugin.settings;
    const view = { sorts: { queueSort, winSort }, sortedAt: {}, query: "" };
    this.entry = { el: this.contentEl, fn: () => this.plugin.renderFullList(this.contentEl, this.label, view) };
    this.plugin.renderers.add(this.entry);
    void this.entry.fn();
  }
  // Escape in a task's text restores it and ends the edit, not the window.
  close() {
    const text = this.contentEl.querySelector(EDITING);
    if (!text) return super.close();
    cancelEdit(text);
  }
  onClose() {
    this.plugin.renderers.delete(this.entry);
    this.contentEl.empty();
  }
};
var withFullList = (Base) => class extends Base {
  openFullList(label) {
    new ListModal(this.app, this, label).open();
  }
  async renderFullList(el, label, view) {
    const file = await this.queueFile();
    const queue = label === "Queue" ? await this.queueTasks(file, view.sorts.queueSort) : [];
    if (el.querySelector(BUSY2)) return;
    const focus = focusIn(el);
    if (label === "Queue" && el.querySelector(".rp-search")) el.querySelector(".rp-dash")?.remove();
    else {
      el.empty();
      if (label === "Queue") searchField(el, view, () => this.renderFullList(el, label, view));
    }
    const fold = (key) => () => {
      if (!this.unfolded.delete(key)) this.unfolded.add(key);
      this.refresh();
    };
    const grid = el.createDiv({ cls: "rp-dash rp-single" });
    if (label === "Queue") {
      const shown = matchingTitles(queue, view.query);
      const head = view.query ? `${shown.length} of ${count(queue.length, "task")}` : count(queue.length, "task");
      const list2 = this.panel(grid, head, { sort: shown.length > 1 && "queueSort", view });
      const reorder = view.query ? null : view;
      for (const task of shown) this.taskRow(list2, file, task, this.unfolded.has(task.key), fold(task.key), reorder);
      return giveFocusBack(el, focus);
    }
    const wins = this.latestWins(view.sorts.winSort);
    const list = this.panel(grid, count(wins.length, "win"), { sort: wins.length > 1 && "winSort", view });
    for (const w of wins) this.winRow(list, w, this.unfolded.has(`win:${w.key}`), fold(`win:${w.key}`));
    giveFocusBack(el, focus);
  }
};

// src/capture.js
var import_obsidian13 = require("obsidian");

// src/commands.js
var CANCEL_RE = /^(?:cancel|drop|delete|remove|отменить|отмени|удали|удалить|скасувати|скасуй|видали|anuluj|usuń|בטל|cancelar|cancela|absagen|annuler|annule)\s+(.+)$/iu;
var MOVE_RES = [
  /^(?:move|reschedule|postpone|shift)\s+(.+)\s+(?:to|for|until)\s+(.+)$/iu,
  /^(?:перенести|перенеси|отложить|отложи|відклади)\s+(.+)\s+(?:на|до)\s+(.+)$/iu,
  /^(?:przenieś|przesuń)\s+(.+)\s+na\s+(.+)$/iu,
  /^(?:mover|mueve|posponer)\s+(.+)\s+(?:al|a|para)\s+(.+)$/iu,
  /^(?:verschiebe|verschieben)\s+(.+)\s+auf\s+(.+)$/iu,
  /^(?:déplacer|déplace|reporter|reporte)\s+(.+)\s+(?:au|à)\s+(.+)$/iu,
  /^העבר\s+(.+)\s+ל(.+)$/u
];
function detectCommand(raw, today, languages) {
  const { text, priority } = takeBang(String(raw).normalize("NFC"));
  const cancel = text.match(CANCEL_RE);
  if (cancel) return { mode: "cancel", query: cancel[1].trim() };
  for (const re of MOVE_RES) {
    const m = text.match(re);
    const date = m && whenToIso(m[2], today, languages);
    if (date) return { mode: "move", query: m[1].trim(), date, ...priority && { priority } };
  }
  return null;
}
var words2 = (s) => String(s).normalize("NFC").toLowerCase().split(/[^\p{L}\p{M}\p{N}]+/u).filter((w) => w.length >= 2);
var sameStem = (a, b) => {
  const [s, l] = a.length <= b.length ? [a, b] : [b, a];
  let p = 0;
  while (p < s.length && s[p] === l[p]) p++;
  return p >= Math.max(4, s.length - 1) && l.length - p <= 2;
};
function fitTasks(query, items) {
  const q = words2(query);
  const share = (title, same3) => q.filter((a) => title.some((b) => same3(a, b))).length / (q.length || 1);
  return items.map((item) => {
    const title = words2(item.title);
    return { item, score: share(title, (a, b) => a === b || sameStem(a, b)), exact: q.length > 0 && share(title, (a, b) => a === b) === 1 };
  }).filter((x) => x.score > 0.5).sort((a, b) => b.score - a.score || b.exact - a.exact).map(({ item, exact }) => ({ item, exact }));
}
var matchTasks = (query, items) => fitTasks(query, items).map((x) => x.item);
function matchTask(query, items) {
  const found = fitTasks(query, items);
  return found.length === 1 && found[0].exact ? found[0].item : null;
}

// src/pick.js
var import_obsidian12 = require("obsidian");
function pick(app, items, placeholder, create = () => null) {
  return new Promise((resolve) => {
    class Picker extends import_obsidian12.SuggestModal {
      // defined here: the base class exists only inside Obsidian
      getSuggestions(query) {
        const q = query.trim().toLowerCase();
        return [...items.filter((i) => i.text.toLowerCase().includes(q)), create(q)].filter(Boolean);
      }
      renderSuggestion(item, el) {
        el.setText(item.text);
      }
      onChooseSuggestion(item) {
        resolve(item);
      }
      onClose() {
        window.setTimeout(() => resolve(null), 0);
      }
      // Obsidian closes before it reports the choice
    }
    const modal = new Picker(app);
    modal.setPlaceholder(placeholder);
    modal.open();
  });
}

// src/capture.js
var IMPORTANT_RE = /(?:^|[^\p{L}])(?:urgent|asap|rent|passport|tax(?:es)?|deadline|срочно|аренд|оплат|налог|паспорт|терміново|оренд|pilne|czynsz|podat)/iu;
var withCapture = (Base) => class extends Base {
  registerCapture() {
    this.captures = Promise.resolve();
    this.fresh = null;
    this.lastLine = null;
    this.restored = /* @__PURE__ */ new Map();
    const { workspace } = this.app;
    this.registerDailyIndex();
    this.registerEvent(workspace.on("editor-change", (editor, info) => this.onEditorChange(editor, info)));
    this.registerEvent(workspace.on("editor-selection-change", (editor) => this.onCursorMove(editor)));
    this.registerDomEvent(document, "focusout", (e) => {
      if (e.target?.closest?.(".cm-content") && document.hasFocus()) {
        this.finishFresh();
        this.finishEdited({ left: true });
      }
    });
    this.registerDomEvent(document, "keydown", (e) => {
      if (e.key !== "Enter" || this.enterUp) return;
      this.enterUp = new Promise((resolve) => {
        this.releaseEnter = () => {
          this.enterUp = this.releaseEnter = null;
          resolve();
        };
      });
      window.setTimeout(this.releaseEnter, 400);
    }, { capture: true });
    this.registerDomEvent(document, "keyup", (e) => {
      if (e.key === "Enter" && this.releaseEnter) window.setTimeout(this.releaseEnter, 0);
    });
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
  taskAt(editor, n) {
    return parseLine(editor.getLine(n), n, this.settings.doneStatusMarkers);
  }
  // Notices checkboxes as they come into being: an empty box, or a line that was plain text a moment ago.
  trackFresh(editor, info, line, added) {
    const last2 = this.lastLine;
    const task = this.taskAt(editor, line);
    if (this.fresh && this.fresh.editor !== editor) this.fresh = null;
    if (!task || task.status !== "todo") {
      if (this.fresh?.line === line) this.fresh = null;
    } else if (!task.title) this.fresh = { editor, info, line };
    else if (added === 0 && last2?.editor === editor && last2.line === line && !parseLine(last2.text, line, "")) this.fresh = { editor, info, line };
    else if (added === 1 && this.fresh?.line === line - 1 && this.taskAt(editor, line - 1)?.title === "") this.fresh.line = line;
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
      const here = info.file?.path === file.path;
      const lines = here ? editor.getValue().split("\n") : splitLines(await this.app.vault.read(file)).lines;
      const at = locate(lines, [raw], line);
      if (at < 0 || !markdownMask(lines)[at] || here && !left && editor.getCursor().line === at) return;
      const task = parseLine(lines[at], at, markers);
      if (!task || task.status !== "todo") return;
      const { text, priority } = takeBang(task.title);
      if (!priority || !text) return;
      const next = formatLine(task, task.mark, rebuildBody(task.body, text, { priority }));
      if (here) this.editorWrite(editor, () => editor.replaceRange(next, { line: at, ch: 0 }, { line: at, ch: raw.length }));
      else if (!await this.replaceLine(file, task, [next])) return;
      this.log("edited", { key: text.toLowerCase(), title: text }, file, { was: task.key, priority });
    }).catch((error) => console.error("Rollover Plus Next: priority failed", error));
  }
  async snapshotDone(file) {
    if (!(file instanceof import_obsidian13.TFile) || !this.isCaptureFile(file.path)) return;
    this.doneSeen.set(file.path, this.doneCounts(await this.app.vault.cachedRead(file)));
  }
  // key → number of finished tasks (counts, so a repeated task finished again still registers); "\n" + key → open ones
  doneCounts(content) {
    const counts = /* @__PURE__ */ new Map();
    for (const t of flatTasks(parseTasks(content, this.settings.doneStatusMarkers))) {
      const k = t.status === "todo" ? `
${t.key}` : t.key;
      counts.set(k, (counts.get(k) || 0) + 1);
    }
    return counts;
  }
  // Runs an editor write without re-triggering capture.
  editorWrite(editor, fn) {
    this.writing = true;
    try {
      fn();
    } finally {
      this.writing = false;
      this.lineCounts.set(editor, editor.lineCount());
    }
  }
  editorReplace(editor, before, after) {
    let a = 0;
    while (a < before.length && a < after.length && before[a] === after[a]) a++;
    let b = before.length, c = after.length;
    while (b > a && c > a && before[b - 1] === after[c - 1]) {
      b--;
      c--;
    }
    editor.replaceRange(after.slice(a, c), editor.offsetToPos(a), editor.offsetToPos(b));
  }
  onEditorChange(editor, info) {
    const file = info?.file;
    if (this.writing || !(file instanceof import_obsidian13.TFile) || !this.isCaptureFile(file.path)) return;
    const count2 = editor.lineCount();
    const prev = this.lineCounts.get(editor);
    this.lineCounts.set(editor, count2);
    const cursor = editor.getCursor();
    const added = prev === void 0 ? 0 : count2 - prev;
    const reloaded = this.restored.has(file.path) && this.restored.get(file.path) === editor.getValue();
    if (reloaded) this.restored.delete(file.path);
    if (added === 1 && !reloaded && cursor.line > 0 && this.taskAt(editor, cursor.line - 1)?.title) {
      this.fresh = null;
      this.queueCapture(editor, file, cursor.line - 1, info);
    }
    const last2 = this.lastLine;
    if (last2?.editor === editor && last2.line === cursor.line && last2.text !== editor.getLine(cursor.line)) {
      this.edited = { editor, info, line: cursor.line, file, raw: editor.getLine(cursor.line) };
    }
    this.trackFresh(editor, info, cursor.line, added);
    window.clearTimeout(this.scanTimer);
    this.scanTimer = window.setTimeout(() => {
      if (info.file?.path === file.path) void this.scanCompletions(editor, file);
    }, 500);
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
      if (n < 0) return;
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
      if (typed.held) new import_obsidian13.Notice(`Held until ${typed.scheduled}: ${typed.title}`);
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
    const rewrite = p.changed || parts || task.raw.includes("[]");
    const block = rewrite ? [formatLine(task, task.mark, rebuildBody(task.body, title, p)), ...subs.map((x) => `${task.indent}    ${task.bullet} [ ] ${x}`)] : [task.raw];
    const fields = p.changed ? { scheduled: p.scheduled, priority: p.priority, repeat: p.repeat } : {};
    return { key: title.toLowerCase(), title, subs, block, fields, scheduled: p.scheduled, held: p.scheduled > today };
  }
  logCreated(typed, file, heading) {
    this.log("created", typed, file, { heading, ...typed.fields });
    for (const sub of typed.subs) this.log("created", { key: sub.toLowerCase(), title: sub }, file, { parent: typed.key });
  }
  headingAbove(editor, n) {
    const lines = editor.getValue().split("\n").slice(0, n);
    const at = headingLevels(lines).reduce((last2, level, i) => level ? i : last2, -1);
    return at === -1 ? null : lines[at].replace(/^\s*#+\s+/, "").trim();
  }
  // Adds the LLM's priority and effect once they arrive. The task is already saved, so a slow or failed call costs nothing.
  async labelTask(editor, info, file, raw) {
    const task = parseLine(raw, 0, this.settings.doneStatusMarkers);
    if (task.priority && task.effect) return;
    const mark = this.graphMark();
    const label = await this.llm.label(task.title, isoOf(), this.state.topics);
    if (!label) return;
    if (this.graphMark() === mark) {
      this.learn(task.key, label, label.topics);
      void this.renameGraph();
      void this.checkDuplicates();
      this.saveSoon();
    }
    if (!label.priority && !label.effect) return;
    const body = rebuildBody(task.body, task.title, { priority: task.priority || label.priority, effect: task.effect || label.effect });
    const next = formatLine(task, task.mark, body);
    if (info.file?.path === file.path) {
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
    this.log(cancel ? "cancelled" : "scheduled", target, target.file, cancel ? {} : { scheduled: date, ...priority && this.settings.typeToSchedule && { priority } });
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
    const changed = () => {
      new import_obsidian13.Notice("Nothing was edited: the note changed meanwhile.");
      return true;
    };
    if (info.file?.path !== file.path) return changed();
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
      if (!change) return true;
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
      if (!section || n > section.start && n < section.end) {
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
        return file;
      }
      lines.splice(n, block.length);
      const { after } = this.insertTasks(lines.join("\n"), block);
      this.editorWrite(editor, () => this.editorReplace(editor, before, after));
      return file;
    }
    const dest = target || await this.ensureDailyNote((0, import_obsidian13.moment)());
    const added = await this.addTasks(dest, block, { mergeParent: typed.subs.length > 0 }), removed = { file, content: before };
    const without2 = (text) => {
      const { lines: now, nl } = splitLines(text);
      const at = locate(now, block, n);
      if (at >= 0) now.splice(at, block.length);
      return removed.after = now.join(nl);
    };
    if (info.file?.path === file.path) this.editorWrite(editor, () => this.editorReplace(editor, editor.getValue(), without2(editor.getValue())));
    else await this.app.vault.process(file, without2);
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
    const fresh = flatTasks(parseTasks(editor.getValue(), markers)).filter((t) => t.status !== "todo").sort((a, b) => b.line - a.line).filter((t) => delta.get(t.key) > 0 && delta.set(t.key, delta.get(t.key) - 1));
    const today = isoOf();
    for (const w of this.state.wins.filter((x) => x.day === today && x.path === file.path)) {
      const fell = (prev.get(w.key) || 0) - (counts.get(w.key) || 0);
      const rose = (counts.get(`
${w.key}`) || 0) - (prev.get(`
${w.key}`) || 0);
      if (fell <= 0 || rose !== fell) continue;
      this.dropWin(file, w);
      this.refresh();
    }
    for (const t of fresh) {
      if (editor.getLine(t.line) !== t.raw) continue;
      const replace = (lines) => this.editorWrite(editor, () => editor.replaceRange(lines.join("\n"), { line: t.line, ch: 0 }, { line: t.line, ch: t.raw.length }));
      if (t.status === "done") {
        if (!t.completion) replace(completedLines(t, today, this.settings.recurringTasks && !t.indent && !this.hasNextOccurrence(editor, t), this.settings.completionStamp));
        this.addWin(file, t);
      } else if (!getField(t.body, "cancelled")) {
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

// src/quick-capture.js
var import_obsidian14 = require("obsidian");
var CaptureModal = class extends import_obsidian14.Modal {
  constructor(app, onSubmit, value = "") {
    super(app);
    this.onSubmit = onSubmit;
    this.value = value;
  }
  onOpen() {
    this.titleEl?.setText("Quick capture task");
    const input = this.contentEl.createEl("input", { type: "text", cls: "rp-capture", attr: { placeholder: "Call Anna tomorrow !!", "aria-label": "Task", enterkeyhint: "done" } });
    input.value = this.value;
    input.addEventListener("keydown", (e) => {
      if (e.key !== "Enter" || e.isComposing) return;
      e.preventDefault();
      this.close();
      this.onSubmit(input.value);
    });
    input.focus();
  }
  onClose() {
    this.contentEl.empty();
  }
};
var withQuickCapture = (Base) => class extends Base {
  registerQuickCapture() {
    this.addCommand({
      id: "quick-capture",
      name: "Quick capture task",
      callback: () => this.openQuickCapture()
    });
  }
  openQuickCapture(value = "") {
    new CaptureModal(this.app, (text) => void this.run("Quick capture", () => this.quickCapture(text)), value).open();
  }
  // Reads the same dates, priorities, commas and commands as a checkbox typed in a note.
  async quickCapture(raw) {
    const s = this.settings, today = isoOf();
    const text = raw.replace(/^\s*(?:[-*+]\s+)?(?:\[.?\]\s+)?/u, "").trim();
    if (!text) return;
    const command = s.futureCommands && detectCommand(text, today, s.dateLanguages);
    const { target, asked } = command ? await this.commandTarget(command, await this.heldTasks()) : {};
    if (asked && !target) return this.openQuickCapture(raw);
    if (target) {
      const change2 = await this.editLine(target.file, target, [this.commandLine(target, command)]);
      if (change2) this.commandDone(target, command, [change2]);
      return this.refresh();
    }
    const typed = this.typedBlock(parseLine(`- [ ] ${text}`, 0, s.doneStatusMarkers), today);
    const file = await this.queueFile() || await this.ensureDailyNote((0, import_obsidian14.moment)());
    const change = await this.addTasks(file, typed.block, { mergeParent: typed.subs.length > 0 });
    if (change.merged) {
      for (const sub of typed.subs) this.log("created", { key: sub.toLowerCase(), title: sub }, file, { parent: typed.key });
      this.notify(`Added ${count(typed.subs.length, "subtask")} to ${typed.title}`, [change]);
      this.refresh();
      return;
    }
    this.logCreated(typed, file, null);
    this.notify(typed.held ? `Held until ${typed.scheduled}: ${typed.title}` : `Added: ${typed.title}`, [change]);
    this.refresh();
    if (this.llm.enabled) void this.labelTask(null, {}, file, typed.block[0]).catch((error) => console.error("Rollover Plus Next: label failed", error));
  }
};

// src/graph-view.js
var import_obsidian15 = require("obsidian");

// src/graph-data.js
var WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
var JOINTS = ["", "-", "-", " ", ":"];
var NO_AREA = "No area";
var areaNamed = (name) => [...AREAS, "Expenses"].find((a) => a.toLowerCase() === String(name ?? "").toLowerCase()) || null;
function taskRecords(events) {
  const tasks = /* @__PURE__ */ new Map();
  const names = /* @__PURE__ */ new Map();
  for (const ev of events) {
    if (ev.type === "edited" && ev.was && ev.was !== ev.key && tasks.has(ev.was) && !tasks.has(ev.key)) {
      const renamed = tasks.get(ev.was);
      tasks.delete(ev.was);
      renamed.key = ev.key;
      names.set(ev.was, ev.key);
      tasks.set(ev.key, renamed);
    }
    if (!tasks.has(ev.key)) {
      tasks.set(ev.key, {
        key: ev.key,
        title: ev.title,
        status: "open",
        firstSeen: ev.day,
        created: null,
        since: null,
        completed: null,
        rolled: 0,
        skipped: 0,
        path: null,
        source: ev.from || ev.path || null,
        heading: null,
        parent: null
      });
    }
    const r = tasks.get(ev.key);
    if (ev.title) r.title = ev.title;
    if (ev.path) r.path = ev.path;
    if (ev.heading) r.heading ||= ev.heading;
    if (ev.parent) r.parent = ev.parent;
    if (ev.type === "created") {
      r.created ||= ev.day;
      r.since ||= stamp(ev);
      r.status = "open";
    } else if (ev.type === "rolled" || ev.type === "skipped") r[ev.type]++;
    else if (ev.type === "completed") {
      r.status = "completed";
      r.completed = ev.day;
    } else if (ev.type === "reopened") {
      r.status = "open";
      r.completed = null;
    } else if (ev.type === "dropped" || ev.type === "cancelled") r.status = ev.type;
  }
  return { tasks, names };
}
var last = { revision: null, graph: null };
function buildGraph({ events = [], wins = [], links = {}, topics = {} } = {}) {
  const revision = JSON.stringify([events, wins, links, topics]);
  if (revision !== last.revision) last = { revision, graph: graphOf(events, wins, links, topics) };
  return { ...last.graph, exportedAt: (/* @__PURE__ */ new Date()).toISOString() };
}
function graphOf(events, wins, links, topics) {
  const byTime2 = (list) => [...list].sort((a, b) => a.ts - b.ts);
  const nodes = /* @__PURE__ */ new Map();
  const edges = /* @__PURE__ */ new Map();
  const addNode = (id, type, label, meta = {}) => {
    if (!nodes.has(id)) nodes.set(id, { id, type, label, meta });
    return id;
  };
  const addEdge = (source, target, type, extra = {}) => {
    const id = `${source}|${target}|${type}`;
    if (!edges.has(id)) edges.set(id, { source, target, type, ...extra });
    return edges.get(id);
  };
  const timeId = (time) => {
    let full = "", id = null;
    time.split(/[- :]/).forEach((part, i) => {
      full += JOINTS[i] + part;
      const node = addNode(`time:${full}`, "Time", part, { full, ...i > 1 && { date: full.slice(0, 10) } });
      if (id) addEdge(node, id, "WITHIN");
      id = node;
    });
    return id;
  };
  const areaId = (name) => addNode(`cat:${name}`, "Category", name, { group: "Area" });
  const expenses = () => {
    addEdge(areaId("Expenses"), areaId("Finances"), "SUBCATEGORY_OF");
    return "cat:Expenses";
  };
  const topId = (name) => areaNamed(name) === "Expenses" ? expenses() : areaId(areaNamed(name) || NO_AREA);
  const { tasks, names } = taskRecords(byTime2(events.filter((e) => e?.key && e.day)));
  const keyOf = (w) => {
    let key = w.key;
    while (!tasks.has(key) && names.has(key)) key = names.get(key);
    return key;
  };
  for (const w of byTime2(wins)) {
    if (!tasks.has(keyOf(w))) tasks.set(w.key, { key: w.key, title: w.title, status: "completed", firstSeen: w.day, created: null, since: null, completed: w.day, rolled: 0, skipped: 0, path: w.path, source: null, heading: null, parent: null });
  }
  for (const r of tasks.values()) {
    const { path: categories, area, spends, own } = categorize(r.title, r.key, links, topics);
    const about = subjectsOf(r.title, r.key, links, topics).map((s) => topicPath(s, topics)).filter(Boolean);
    const since = r.since || r.source?.match(/\d{4}-\d{2}-\d{2}/)?.[0] || r.firstSeen;
    Object.assign(r, { area, spends });
    const id = addNode(`task:${r.key}`, "Task", r.title, {
      status: r.status,
      firstSeen: r.firstSeen,
      created: r.created,
      completed: r.completed,
      rolled: r.rolled,
      skipped: r.skipped,
      path: r.path,
      source: r.source,
      heading: r.heading,
      categories,
      since,
      short: linkOf(links, r.key)?.short || null,
      same: linkOf(links, r.key)?.same || null
    });
    const mine = [];
    const tag = (target, type) => {
      mine.push(target);
      addEdge(id, target, type);
    };
    if (own) {
      const ids = categories.map((name, i) => addNode(`tag:${categories.slice(0, i + 1).join("/").toLowerCase()}`, "Category", name, { group: i || categories.length === 1 ? "Subject" : "Area" }));
      ids.slice(1).forEach((child, i) => addEdge(child, ids[i], "SUBCATEGORY_OF"));
      addEdge(ids[0], topId(categories[0]), "SUBCATEGORY_OF");
      tag(ids.at(-1), "BELONGS_TO");
    } else {
      if (!about.length ? area || !spends : area && !about.some((t) => t.area === area)) tag(areaId(area || "General"), "BELONGS_TO");
      if (spends) tag(expenses(), "BELONGS_TO");
    }
    for (const { area: root, chain } of about) {
      let broader = topId(root);
      for (const subject of chain) {
        const node = addNode(`topic:${subject}`, "Category", subject, { group: "Subject" });
        addEdge(node, broader, "SUBCATEGORY_OF");
        broader = node;
      }
      tag(broader, "ABOUT");
    }
    const action = linkOf(links, r.key)?.action;
    if (action) addEdge(id, addNode(`action:${action}`, "Action", action), "DOES");
    addEdge(id, timeId(since), "CREATED_AT");
    mine.sort().forEach((a, i) => mine.slice(i + 1).forEach((b) => addEdge(a, b, "SAME_TASK")));
  }
  if (nodes.has("cat:General")) addEdge("cat:General", areaId(NO_AREA), "SUBCATEGORY_OF");
  for (const r of tasks.values()) if (tasks.has(r.parent) && r.parent !== r.key) addEdge(`task:${r.key}`, `task:${r.parent}`, "SUBTASK_OF");
  for (const [key, { related }] of Object.entries(links)) {
    if (!tasks.has(key)) continue;
    for (const other of related || []) if (tasks.has(other)) addEdge(...[`task:${key}`, `task:${other}`].sort(), "RELATED_TO");
  }
  const lastWin = /* @__PURE__ */ new Map();
  byTime2(wins).forEach((w, i) => {
    const id = addNode(`win:${w.id || `${w.ts}-${i}`}`, "Win", w.outcome || w.title, { from: w.title, key: w.key, day: w.day, done: stamp(w), short: linkOf(links, keyOf(w))?.short || null, outcome: w.outcome, ...w.buff ? { buff: w.buff } : {} });
    addEdge(`task:${keyOf(w)}`, id, "YIELDED");
    if (lastWin.has(w.day)) addEdge(lastWin.get(w.day), id, "PRECEDED", { day: w.day });
    lastWin.set(w.day, id);
  });
  return { nodes: [...nodes.values()], edges: [...edges.values()], insights: insights([...tasks.values()]) };
}
function tidyGraph({ nodes, edges, insights: insights2 }) {
  const byId = new Map(nodes.map((n) => [n.id, { ...n, meta: { ...n.meta } }]));
  const taskOf = new Map(edges.filter((e) => e.type === "YIELDED").map((e) => [e.target, byId.get(e.source)]));
  for (const [id, { meta }] of taskOf) {
    (meta.wins ||= []).push(byId.get(id).meta);
    byId.delete(id);
  }
  const tags = new Set(nodes.filter((n) => n.type === "Category").map((n) => n.label.toLowerCase()));
  for (const { type, label, meta } of byId.values()) {
    const name = meta.short?.toLowerCase();
    if (type === "Task" && tags.has(name) && label.toLowerCase() !== name) meta.short = null;
  }
  const isAbout = /* @__PURE__ */ new Set(["ABOUT", "BELONGS_TO", "DOES"]);
  const about = /* @__PURE__ */ new Map();
  for (const e of edges) if (isAbout.has(e.type)) about.set(e.source, [...about.get(e.source) || [], e.target]);
  const first = /* @__PURE__ */ new Map(), sameAs = /* @__PURE__ */ new Map();
  const mergedInto = (node) => {
    const seen = /* @__PURE__ */ new Set();
    for (let next; !seen.has(node.id) && (next = byId.get(`task:${node.meta.same}`)); node = next) seen.add(node.id);
    return node;
  };
  const saysOf = /* @__PURE__ */ new Map();
  for (const node of [...byId.values()].filter((n) => n.type === "Task")) {
    const one = mergedInto(node);
    saysOf.set(node.id, [one.meta.short ? [one.meta.short.toLowerCase(), ...(about.get(one.id) || []).sort()].join("|") : one.id, node.meta.status].join("|"));
  }
  for (const node of [...byId.values()].filter((n) => n.type === "Task")) {
    const { meta } = node;
    meta.tasks = [{ key: node.id.slice("task:".length), title: node.label }];
    const says = saysOf.get(node.id);
    const one = first.get(says);
    if (!one) {
      first.set(says, node);
      continue;
    }
    one.meta.tasks.push(...meta.tasks);
    if (meta.wins) one.meta.wins = [...one.meta.wins || [], ...meta.wins].sort((a, b) => a.done.localeCompare(b.done));
    sameAs.set(node.id, one.id);
    byId.delete(node.id);
  }
  const steps = /* @__PURE__ */ new Map(), upOf = /* @__PURE__ */ new Map(), used = /* @__PURE__ */ new Set();
  for (const { source, target, type } of edges) {
    if (type === "WITHIN") {
      steps.set(target, [...steps.get(target) || [], source]);
      upOf.set(source, target);
    }
    if (type === "CREATED_AT") used.add(target);
  }
  for (const node of [...byId.values()].filter((n) => n.type === "Time").sort((a, b) => a.id.length - b.id.length)) {
    const next = steps.get(node.id) || [];
    if (next.length !== 1 || used.has(node.id)) continue;
    const child = byId.get(next[0]);
    child.label = `${node.label}${child.meta.full[node.meta.full.length]}${child.label}`;
    upOf.set(child.id, upOf.get(node.id));
    byId.delete(node.id);
  }
  const drawn = /* @__PURE__ */ new Map();
  for (const e of edges) {
    const source = sameAs.get(e.source) || e.source, target = e.type === "WITHIN" ? upOf.get(e.source) : sameAs.get(e.target) || e.target;
    if (source !== target && byId.has(source) && byId.has(target)) drawn.set(`${source}|${target}|${e.type}`, { ...e, source, target });
  }
  return { nodes: [...byId.values()], edges: [...drawn.values()], insights: insights2 };
}
function insights(tasks) {
  const count2 = (status) => tasks.filter((t) => t.status === status).length;
  const expensesBySub = {};
  const doneByCategory = {};
  const weekdayDone = Object.fromEntries(WEEKDAYS.map((d) => [d, 0]));
  for (const t of tasks) {
    const area = t.area || "General";
    if (t.spends) expensesBySub[area] = (expensesBySub[area] || 0) + 1;
    if (t.status !== "completed") continue;
    doneByCategory[area] = (doneByCategory[area] || 0) + 1;
    weekdayDone[WEEKDAYS[((/* @__PURE__ */ new Date(`${t.completed}T00:00:00`)).getDay() + 6) % 7]]++;
  }
  const delays = (t) => t.rolled + t.skipped;
  const hotspots = tasks.filter((t) => t.status === "open" && delays(t) >= 3).sort((a, b) => delays(b) - delays(a)).slice(0, 10).map(({ title, key, rolled, skipped }) => ({ title, key, rolled, skipped }));
  return {
    expensesBySub,
    doneByCategory,
    hotspots,
    weekdayDone,
    totals: { tasks: tasks.length, done: count2("completed"), dropped: count2("dropped") + count2("cancelled"), open: count2("open") }
  };
}

// src/duplicates.js
var NEW_ENOUGH = 5;
var MAX_TASKS = 300;
var FILLER = new Set("a an the for to of with my some in on at".split(" "));
var pairId = (a, b) => [a, b].sort().join(" = ");
var singular = (word) => word.replace(/ies$/, "y").replace(/(s|x|ch|sh)es$/, "$1").replace(/([^s])s$/, "$1");
var sameTag = (a, b) => {
  const [x, y] = [a, b].map((id) => singular(id.replace(/-/g, "")));
  return x === y || Math.min(x.length, y.length) >= 6 && x[0] === y[0] && oneTypo(x, y);
};
function oneTypo(x, y) {
  if (Math.abs(x.length - y.length) > 1) return false;
  let i = 0;
  while (i < x.length && x[i] === y[i]) i++;
  return [[1, 1], [1, 0], [0, 1]].some(([p, q]) => x.slice(i + p) === y.slice(i + q));
}
var wordsOf = (title) => new Set((title.toLowerCase().match(/[\p{L}\p{N}]+/gu) || []).filter((w) => !FILLER.has(w)).map(singular));
function sameTask(a, b) {
  if (!a.size || !b.size) return false;
  const common = [...a].filter((w) => b.has(w)).length;
  const numbers = (set) => [...set].filter((w) => /\d/.test(w)).sort().join();
  return common / (a.size + b.size - common) >= 0.75 && numbers(a) === numbers(b);
}
function comparable(state) {
  const { nodes, edges } = tidyGraph(buildGraph(state));
  const links = /* @__PURE__ */ new Map();
  for (const e of edges) for (const id of [e.source, e.target]) links.set(id, (links.get(id) || 0) + 1);
  const item = (kind) => (n) => ({ id: n.id, kind, name: n.label, links: links.get(n.id) || 0, status: n.meta.status, keys: n.meta.tasks?.map((t) => t.key) });
  return [...nodes.filter((n) => n.id.startsWith("topic:")).map(item("tag")), ...nodes.filter((n) => n.type === "Task").slice(-MAX_TASKS).map(item("task"))];
}
function findDuplicates(state) {
  const items = comparable(state), { topics, pairs } = state;
  const byId = new Map(items.flatMap((i) => [[i.id, i], ...(i.keys || []).map((key) => [`task:${key}`, i])]));
  const found = /* @__PURE__ */ new Map();
  const add = (a, b) => {
    const id = a && b && pairId(a.id, b.id);
    if (!id || a === b || a.kind !== b.kind || a.status !== b.status || found.has(id) || pairs[id]?.no) return;
    if (a.kind === "tag") {
      const [x, y] = [a, b].map((t) => t.id.slice("topic:".length));
      if (resolveTopic(x, topics) === resolveTopic(y, topics) || topicPath(x, topics)?.chain.includes(y) || topicPath(y, topics)?.chain.includes(x)) return;
    }
    const [from, into] = [a, b].sort((x, y) => x.links - y.links || y.name.length - x.name.length || (x.id < y.id ? 1 : -1));
    found.set(id, { id, from, into });
  };
  const tags = items.filter((i) => i.kind === "tag"), tasks = items.filter((i) => i.kind === "task").map((i) => ({ i, words: wordsOf(i.name) }));
  tags.forEach((a, n) => tags.slice(n + 1).forEach((b) => sameTag(a.name, b.name) && add(a, b)));
  tasks.forEach((a, n) => {
    for (let m = n + 1; m < tasks.length; m++) if (sameTask(a.words, tasks[m].words)) add(a.i, tasks[m].i);
  });
  for (const { a, b, no } of Object.values(pairs)) if (!no) add(byId.get(a), byId.get(b));
  return [...found.values()];
}
var withDuplicates = (Base) => class extends Base {
  // Asks the LLM about words that only mean the same ("luggage", "baggage"), once enough is new.
  async checkDuplicates(force = false) {
    const { state } = this;
    if (!this.llm.enabled || this.checking) return false;
    const fresh = [state.links, state.topics].flatMap((map) => Object.values(map)).filter((x) => x.at > (state.checkedAt || 0)).length;
    if (!force && fresh < NEW_ENOUGH) return false;
    this.checking = true;
    try {
      const startedAt = Date.now(), { cleared, graphReset } = state, items = comparable(state);
      const answer = items.length > 1 && await this.llm.duplicates(items.map((i) => `${i.kind}: ${i.name}`));
      if (!answer || state.cleared !== cleared || state.graphReset !== graphReset) return false;
      for (const [x, y] of answer) {
        const a = items[x], b = items[y];
        if (a && b && a !== b && a.kind === b.kind) state.pairs[pairId(a.id, b.id)] ||= { a: a.id, b: b.id, at: Date.now() };
      }
      state.checkedAt = startedAt;
      this.stateChanged();
      return true;
    } finally {
      this.checking = false;
    }
  }
  mergePair({ from, into }) {
    void this.commitGraph(`before merging ${from.name} into ${into.name}`);
    if (from.kind === "tag") return this.mergeTopic(from.id.slice("topic:".length), into.id.slice("topic:".length));
    const key = into.keys[0];
    for (const k of from.keys) this.fixTask(k, k, { same: key });
  }
  keepBoth(a, b) {
    this.state.pairs[pairId(a, b)] = { a, b, no: true, at: Date.now() };
    this.stateChanged();
  }
  // A task that was merged by hand gets its own node again.
  splitTask(key) {
    const into = this.state.links[key]?.fixed?.same;
    if (!into) return;
    this.keepBoth(`task:${key}`, `task:${into}`);
    this.fixTask(key, key, { same: null });
  }
};

// src/graph-view.js
var VIEW_TYPE_GRAPH = "rollover-plus-graph";
var DUPLICATES_SHOWN = 5;
var nextListId = 0;
var typeName = (type) => type === "Category" ? "Tag" : type;
var kindOf = (n) => n.type === "Task" && n.meta?.status === "completed" ? "Win" : n.type;
var LINK_TITLES = {
  SUBCATEGORY_OF: ["Part of", "Includes"],
  ABOUT: ["About", "Tasks"],
  BELONGS_TO: ["About", "Tasks"],
  RELATED_TO: ["Related", "Related"],
  SAME_TASK: ["Seen with", "Seen with"],
  DOES: ["Action", "Tasks"],
  SUBTASK_OF: ["Part of", "Subtasks"],
  CREATED_AT: ["Added", "Tasks"],
  WITHIN: ["Part of", "Includes"]
};
var TREE = /* @__PURE__ */ new Set(["SUBCATEGORY_OF", "WITHIN"]);
function labelOf({ type, label, name, meta = {} }) {
  if (name) return capital(name);
  if (type !== "Task") return capital(label);
  const text = bare(meta.short || label), few = short(text, 3, 24);
  return capital(few === text ? few : `${few}…`);
}
var bare = (text) => text.replace(/(^|\s)#[^\s#]*\p{L}[^\s#]*/gu, "$1").replace(/(^|\s)(?:the|an?)(?=\s+\S)/giu, "$1").replace(/\s+/g, " ").trim() || text;
var capital = (text) => text.replace(/^\p{L}/u, (letter) => letter.toLocaleUpperCase());
var fullName = (node) => node.meta?.full || (node.type === "Task" ? node.label : capital(node.name || node.label));
var SelfStudyGraphView = class extends import_obsidian15.ItemView {
  constructor(leaf, plugin) {
    super(leaf);
    this.plugin = plugin;
    this.filters = { Task: true, Category: true, Action: true, Win: true, Time: plugin.settings.graphTime };
    this.showsTime = plugin.settings.graphTime;
    this.graph = { nodes: [], edges: [], insights: null };
    this.pos = /* @__PURE__ */ new Map();
    this.selectedId = null;
    this.dragNode = null;
    this.raf = null;
    this.heat = 0;
    this.view = { x: 0, y: 0, k: 1 };
    this.moved = false;
    this.pointers = /* @__PURE__ */ new Map();
  }
  getViewType() {
    return VIEW_TYPE_GRAPH;
  }
  getDisplayText() {
    return "Trail";
  }
  getIcon() {
    return "git-fork";
  }
  async onOpen() {
    this.buildDOM();
    this.refresh();
  }
  async onClose() {
    if (this.raf) cancelAnimationFrame(this.raf);
    this.raf = null;
  }
  buildDOM() {
    const root = this.containerEl.children[1];
    root.empty();
    root.addClass("rp-graph");
    const bar = root.createDiv({ cls: "rp-toolbar" });
    this.chips = {};
    for (const type of Object.keys(this.filters)) {
      const chip = bar.createEl("button", { cls: this.filters[type] ? "rp-chip is-active" : "rp-chip", attr: { "aria-pressed": String(this.filters[type]) } });
      this.chips[type] = chip;
      chip.createSpan({ cls: `rp-dot rp-dot-${type.toLowerCase()}` });
      chip.createSpan({ text: typeName(type) });
      chip.addEventListener("click", () => {
        this.filters[type] = !this.filters[type];
        chip.toggleClass("is-active", this.filters[type]);
        chip.setAttribute("aria-pressed", String(this.filters[type]));
        this.renderList();
        this.kick(0.6);
      });
    }
    bar.createEl("button", { text: "Reset layout" }).addEventListener("click", () => {
      this.pos.clear();
      this.shape = null;
      this.moved = false;
      this.refresh();
    });
    this.regenEl = bar.createEl("button", { text: "Regenerate…", attr: { "aria-label": "Let the LLM sort and link tasks, and describe wins" } });
    this.regenEl.addEventListener("click", () => this.regenMenu());
    bar.createEl("button", { text: "History…", attr: { "aria-label": "Go back to an earlier version" } }).addEventListener("click", () => void this.plugin.chooseVersion());
    bar.createEl("button", { text: "Export JSON", cls: "mod-cta" }).addEventListener("click", () => this.plugin.exportGraph());
    const body = root.createDiv({ cls: "rp-graph-body" });
    this.canvas = body.createEl("canvas", { cls: "rp-canvas", attr: { role: "img", "aria-label": "Trail graph. The list after it says the same in words." } });
    this.listEl = body.createEl("ul", { cls: "rp-sr-only", attr: {
      id: `rp-trail-${++nextListId}`,
      "aria-label": "Trail. Use the up and down arrows to browse. Enter opens details."
    } });
    this.listEl.addEventListener("focus", () => {
      this.selectNode(this.nodeOptions.get(this.selectedId)?.node || this.nodeOptions.values().next().value?.node);
    });
    this.listEl.addEventListener("keydown", (e) => this.browseNodes(e));
    this.listEl.addEventListener("click", (e) => {
      const item = e.target.closest('[role="option"]');
      if (item) this.selectNode(this.nodeOptions.get(item.dataset.node)?.node);
    });
    const side = body.createDiv({ cls: "rp-graph-side" });
    this.inspectorEl = side.createDiv({ cls: "rp-side-box" });
    this.duplicatesEl = side.createDiv({ cls: "rp-side-box" });
    this.insightsEl = side.createDiv({ cls: "rp-side-box" });
    const toCanvas = (e) => {
      const r = this.canvas.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    };
    const nodeAt = ({ x, y }) => [...this.visibleNodes()].reverse().find((n) => {
      const p = this.onScreen(n.id);
      return p && Math.hypot(p.x - x, p.y - y) <= 16;
    });
    this.canvas.addEventListener("pointerdown", (e) => {
      this.pointers.set(e.pointerId, toCanvas(e));
      this.dragNode = null;
      const hit = this.pointers.size === 1 && nodeAt(toCanvas(e));
      if (!hit) return;
      this.dragNode = hit;
      this.moved = true;
      this.selectNode(hit);
    });
    this.registerDomEvent(window, "pointermove", (e) => {
      const from = this.pointers.get(e.pointerId);
      if (!from) return;
      const to = toCanvas(e);
      this.pointers.set(e.pointerId, to);
      const { view } = this;
      this.moved = true;
      if (this.dragNode) {
        const p = this.pos.get(this.dragNode.id);
        if (p) Object.assign(p, { x: (to.x - view.x) / view.k, y: (to.y - view.y) / view.k });
        return this.kick(0.5);
      }
      const other = [...this.pointers].find(([id]) => id !== e.pointerId)?.[1];
      if (other) this.zoom(other, Math.hypot(to.x - other.x, to.y - other.y) / (Math.hypot(from.x - other.x, from.y - other.y) || 1));
      else {
        view.x += to.x - from.x;
        view.y += to.y - from.y;
      }
      this.kick(0);
    });
    for (const type of ["pointerup", "pointercancel"]) this.registerDomEvent(window, type, (e) => {
      this.pointers.delete(e.pointerId);
      this.dragNode = null;
    });
    this.canvas.addEventListener("wheel", (e) => {
      e.preventDefault();
      this.moved = true;
      this.zoom(toCanvas(e), Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 2e-3)));
      this.kick(0);
    }, { passive: false });
    this.canvas.addEventListener("dblclick", (e) => this.openNote(nodeAt(toCanvas(e))));
  }
  // Zooms around a point of the canvas. Nodes and labels keep their size, so zooming in spreads them out.
  zoom({ x, y }, factor) {
    const { view } = this;
    const k = Math.max(0.05, Math.min(8, view.k * factor));
    view.x = x - (x - view.x) * k / view.k;
    view.y = y - (y - view.y) * k / view.k;
    view.k = k;
  }
  onScreen(id) {
    const p = this.pos.get(id), { x, y, k } = this.view;
    return p && { x: p.x * k + x, y: p.y * k + y };
  }
  // Zooms so that all nodes are on the canvas, with room for the labels on their right.
  fit(nodes, width, height) {
    if (!nodes.length) return;
    const xs = nodes.map((n) => this.pos.get(n.id).x), ys = nodes.map((n) => this.pos.get(n.id).y);
    const left = Math.min(...xs), top = Math.min(...ys), w = Math.max(...xs) - left, h = Math.max(...ys) - top;
    const room = Math.min(110, width * 0.3), edge = 20;
    const k = Math.min(1.5, (width - edge - room) / (w || 1), (height - edge * 2) / (h || 1));
    this.view = { k, x: edge + (width - edge - room - w * k) / 2 - left * k, y: (height - h * k) / 2 - top * k };
  }
  // The note of a task, or the daily note of a day.
  notePath({ meta = {} } = {}) {
    return meta.path || meta.date && this.plugin.dailyNote((0, import_obsidian15.moment)(meta.date))?.path || null;
  }
  openNote(node) {
    const path = this.notePath(node);
    if (path) return this.plugin.app.workspace.openLinkText(path, "", "tab");
  }
  regenMenu() {
    if (!this.plugin.llm.enabled) return new import_obsidian15.Notice("Turn on an LLM in the Rollover Plus Next settings to regenerate.");
    const menu = new import_obsidian15.Menu();
    for (const [title, icon, options] of [
      ["Fill in what's missing", "sparkles", { tags: true, wins: true }],
      ["Redo tags and links", "tags", { tags: true, all: true }],
      ["Redo win phrases", "trophy", { wins: true, all: true }],
      ["Redo everything", "refresh-cw", { tags: true, wins: true, all: true }]
    ]) {
      const { tags, wins } = this.plugin.regenPlan(options);
      const size = [tags && count(tags, "task"), wins.length && count(wins.length, "win")].filter(Boolean).join(", ");
      menu.addItem((item) => item.setTitle(`${title} (${size || "nothing"})`).setIcon(icon).setDisabled(!size).onClick(() => this.regenerate(options)));
    }
    const { left, bottom } = this.regenEl.getBoundingClientRect();
    menu.showAtPosition({ x: left, y: bottom }, this.regenEl.ownerDocument);
  }
  async regenerate(options) {
    if (this.plugin.regenerating) return new import_obsidian15.Notice("Already regenerating.");
    this.regenEl.disabled = true;
    try {
      await this.plugin.regenerate(options, (done, all) => this.regenEl.setText(`Regenerating ${done}/${all}`));
    } finally {
      this.regenEl.disabled = false;
      this.regenEl.setText("Regenerate…");
    }
  }
  visibleNodes() {
    return (this.graph.nodes || []).filter((n) => this.filters[kindOf(n)]);
  }
  refresh() {
    const { graphTime } = this.plugin.settings;
    if (graphTime !== this.showsTime) {
      this.showsTime = this.filters.Time = graphTime;
      this.chips.Time.toggleClass("is-active", graphTime);
      this.chips.Time.setAttribute("aria-pressed", String(graphTime));
      this.shape = null;
    }
    this.graph = tidyGraph(buildGraph(this.plugin.state));
    for (const n of this.graph.nodes) n.name = this.plugin.nameOf(n);
    const w = this.canvas.clientWidth || 640, h = this.canvas.clientHeight || 420;
    const spread = 25 * Math.sqrt(this.graph.nodes.length);
    for (const n of this.graph.nodes) {
      if (this.pos.has(n.id)) continue;
      const a = Math.random() * Math.PI * 2, r = 40 + Math.random() * spread;
      this.pos.set(n.id, { x: w / 2 + Math.cos(a) * r, y: h / 2 + Math.sin(a) * r, vx: 0, vy: 0 });
    }
    this.renderInsights();
    this.renderDuplicates();
    this.renderList();
    const shape2 = [...this.graph.nodes.map((n) => n.id), ...this.graph.edges.map((e) => `${e.source}|${e.target}`)].join("\n");
    this.kick(shape2 === this.shape && w === this.canvasWidth ? 0 : 1);
    this.shape = shape2;
    this.canvasWidth = w;
  }
  // A small wiki page: what the node is, and everything linked to it. Links open the page of the other node.
  renderInspector(node) {
    const el = this.inspectorEl;
    el.empty();
    el.createEl("h4", { text: node ? fullName(node) : "Details", attr: { tabindex: "-1" } });
    if (!node) {
      el.createDiv({ cls: "rp-muted", text: "Select a point or use the up and down arrows to see its links." });
      return;
    }
    const m = node.meta || {};
    const facts = [m.status, m.since && `added ${m.since}`, m.rolled + m.skipped > 0 && `put off ${m.rolled + m.skipped} times`].filter(Boolean);
    el.createDiv({ cls: "rp-muted", text: [typeName(kindOf(node)), ...facts].join(" · ") });
    if (m.tasks?.length > 1) el.createDiv({ text: `Also: ${m.tasks.slice(1).map((t) => t.title).join(", ")}` });
    for (const w of [...m.wins || []].reverse()) el.createDiv({ text: [`✓ ${w.done}`, w.outcome !== node.label && w.outcome, w.buff].filter(Boolean).join(" · ") });
    const byId = new Map(this.graph.nodes.map((n) => [n.id, n]));
    for (const [title, ids] of this.linkMap().get(node.id) || []) {
      const line = el.createDiv({ cls: "rp-links" });
      line.createSpan({ cls: "rp-muted", text: `${title}: ` });
      [...ids].forEach((id, i) => {
        if (i) line.createSpan({ text: ", " });
        const link = line.createEl("a", { text: fullName(byId.get(id)), href: "#" });
        link.addEventListener("click", (e) => {
          e.preventDefault();
          const focused = link.ownerDocument.activeElement === link;
          this.selectNode(byId.get(id));
          if (focused) this.inspectorEl.querySelector("h4").focus();
        });
      });
    }
    const buttons = [...this.notePath(node) ? [["Open note", () => this.openNote(node)]] : [], ...this.actions(node)];
    if (!buttons.length) return;
    const row = el.createDiv({ cls: "rp-page-actions" });
    for (const [text, run] of buttons) row.createEl("button", { text }).addEventListener("click", () => void run());
  }
  // What each node is linked to, by how the link reads from it: id → (title → ids). One pass over the edges.
  linkMap() {
    const map = /* @__PURE__ */ new Map();
    const add = (from, title, to) => {
      if (!title) return;
      if (!map.has(from)) map.set(from, /* @__PURE__ */ new Map());
      const groups = map.get(from);
      if (!groups.has(title)) groups.set(title, /* @__PURE__ */ new Set());
      groups.get(title).add(to);
    };
    for (const e of this.graph.edges) {
      add(e.source, LINK_TITLES[e.type]?.[0], e.target);
      add(e.target, LINK_TITLES[e.type]?.[1], e.source);
    }
    return map;
  }
  // Keep focus on the list as its options change. The canvas and inspector share its selection.
  selectNode(node) {
    const el = this.listEl;
    this.nodeOptions.get(this.selectedId)?.item.setAttribute("aria-selected", "false");
    this.selectedId = node?.id ?? null;
    const item = this.nodeOptions.get(this.selectedId)?.item;
    if (item) {
      item.setAttribute("aria-selected", "true");
      el.setAttribute("aria-activedescendant", item.id);
      if (this.moved && el.ownerDocument.activeElement === el && !this.pointers.size) {
        const p = this.onScreen(node.id);
        const w = this.canvas.clientWidth || 640, h = this.canvas.clientHeight || 420;
        if (p && (p.x < 16 || p.x > w - 16 || p.y < 16 || p.y > h - 16)) {
          this.view.x += w / 2 - p.x;
          this.view.y += h / 2 - p.y;
        }
      }
    } else el.removeAttribute("aria-activedescendant");
    this.renderInspector(node);
    this.kick(0);
  }
  browseNodes(e) {
    if (e.isComposing || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || !this.nodeOptions.size) return;
    const current = this.nodeOptions.get(this.selectedId)?.item;
    let item;
    switch (e.key) {
      case "ArrowDown":
        item = current?.nextElementSibling || current || this.listEl.firstElementChild;
        break;
      case "ArrowUp":
        item = current?.previousElementSibling || current || this.listEl.lastElementChild;
        break;
      case "Home":
        item = this.listEl.firstElementChild;
        break;
      case "End":
        item = this.listEl.lastElementChild;
        break;
      case "Enter":
        this.inspectorEl.querySelector("h4").focus();
        break;
      default:
        return;
    }
    e.preventDefault();
    e.stopPropagation();
    if (item && item !== current) this.selectNode(this.nodeOptions.get(item.dataset.node).node);
  }
  // The graph in words for a screen reader: one line per node that is shown, with what it is linked to.
  renderList() {
    const el = this.listEl;
    if (!el) return;
    el.empty();
    this.nodeOptions = /* @__PURE__ */ new Map();
    const shown = this.visibleNodes(), byId = new Map(shown.map((n) => [n.id, n])), linked = this.linkMap();
    el.tabIndex = shown.length ? 0 : -1;
    el.setAttribute("role", shown.length ? "listbox" : "list");
    if (!shown.length) el.createEl("li", { text: "Nothing to show yet." });
    const order = Object.keys(this.filters);
    for (const n of [...shown].sort((a, b) => order.indexOf(kindOf(a)) - order.indexOf(kindOf(b)) || fullName(a).localeCompare(fullName(b)))) {
      const links = [...linked.get(n.id) || []].map(([title, ids]) => [title, [...ids].filter((id) => byId.has(id)).map((id) => fullName(byId.get(id)))]).filter(([, names]) => names.length).map(([title, names]) => `${title}: ${names.join(", ")}`);
      const item = el.createEl("li", {
        text: [`${typeName(kindOf(n))}: ${fullName(n)}`, ...links].join(". "),
        attr: { role: "option", id: `${el.id}-${this.nodeOptions.size}`, "aria-selected": "false", "data-node": n.id }
      });
      this.nodeOptions.set(n.id, { node: n, item });
    }
    const focused = el.ownerDocument.activeElement === el;
    this.selectNode(byId.get(this.selectedId) || (focused ? this.nodeOptions.values().next().value?.node : null));
    if (focused && !shown.length) this.chips.Task.focus();
  }
  // What can be changed on the page of a tag or task: [button text, action].
  actions(node) {
    const { plugin, app } = this;
    const { links, topics } = plugin.state;
    const key = node.id.slice(node.id.indexOf(":") + 1);
    const redo = (text, options) => plugin.llm.enabled ? [[text, () => this.regenerate({ ...options, all: true })]] : [];
    const tagName = (id) => capital(plugin.nameOf({ id: `topic:${id}`, type: "Category", label: id }) || id);
    const areas = AREAS.map((area) => ({ text: tagName(area), area }));
    const others = (skip) => Object.keys(topics).filter((id) => id !== skip && resolveTopic(id, topics) === id && topicPath(id, topics)).sort();
    if (node.id.startsWith("topic:")) {
      const tasks = this.graph.nodes.filter((n) => n.type === "Task").flatMap((n) => n.meta.tasks).filter((t) => subjectsOf(t.title, t.key, links, topics).some((s) => topicPath(s, topics)?.chain.includes(key))).map((t) => t.key);
      return [
        ["Move to…", async () => {
          const under = others(key).filter((id) => !topicPath(id, topics).chain.includes(key)).map((id) => ({ text: tagName(id), parent: id }));
          const place = await pick(app, [...areas, ...under], `Put ${tagName(key)} under…`);
          if (place) plugin.moveTopic(key, place);
        }],
        ["Merge into…", async () => {
          const into = await pick(app, others(key).map((id) => ({ text: tagName(id), id })), `${tagName(key)} is the same as…`);
          if (!into) return;
          this.selectedId = `topic:${into.id}`;
          plugin.mergeTopic(key, into.id);
        }],
        ...Object.keys(topics).filter((id) => topics[id].fixed?.alias && resolveTopic(id, topics) === key).map((id) => [`Separate ${tagName(id)}`, () => plugin.splitTopic(id)]),
        ...redo("Redo its tasks", { tags: true, wins: true, keys: tasks })
      ];
    }
    if (node.type === "Task") {
      const same3 = node.meta.tasks;
      const again = redo("Redo with LLM", { tags: true, wins: true, keys: same3.map((t) => t.key) });
      if (node.meta.wins && plugin.settings.winPhrases) again.push(...redo("New phrase", { wins: true, keys: [...new Set(node.meta.wins.map((w) => w.key))] }));
      again.push(...same3.filter((t) => links[t.key]?.fixed?.same).map((t) => [`Separate ${t.title}`, () => plugin.splitTask(t.key)]));
      if (ownTag(node.label)) return again;
      const { area, spends } = categorize(node.label, key, links, topics);
      const mine = subjectsOf(node.label, key, links, topics);
      return [
        ["Area…", async () => {
          const to = await pick(app, [...areas, { text: "None", area: null }], "This task is about…");
          if (to) for (const t of same3) plugin.fixTask(t.key, t.title, { area: to.area });
        }],
        ["Tags…", async () => {
          const known = others().map((id) => ({ text: `${mine.includes(id) ? "Remove" : "Add"} ${tagName(id)}`, id })).sort((a, b) => mine.includes(b.id) - mine.includes(a.id));
          const tag = await pick(app, known, "Add or remove a tag, or type a new one", (text) => {
            const id = subjectId(text);
            return id && !Object.hasOwn(topics, id) ? { text: `New tag ${id}`, id, isNew: true } : null;
          });
          if (!tag) return;
          const under = tag.isNew && !area ? (await pick(app, areas, `${tag.id} belongs to…`))?.area : area;
          if (!tag.isNew || under) for (const t of same3) plugin.toggleSubject(t.key, t.title, tag.id, under);
        }],
        [spends ? "Not an expense" : "Mark as expense", () => same3.forEach((t) => plugin.fixTask(t.key, t.title, { spends: !spends }))],
        ...again
      ];
    }
    return [];
  }
  // What may be the same thing twice. Nothing is merged until the user says so.
  renderDuplicates() {
    const { plugin, duplicatesEl: el } = this;
    const pairs = findDuplicates(plugin.state);
    const nameOf = ({ id, name }) => {
      const node = this.graph.nodes.find((n) => n.id === id);
      return node?.type === "Task" ? name : capital(node?.name || name);
    };
    el.empty();
    el.createEl("h4", { text: pairs.length ? `Same thing? (${pairs.length})` : "Same thing?" });
    if (!pairs.length) el.createDiv({ cls: "rp-muted", text: "No duplicates found." });
    for (const pair of pairs.slice(0, DUPLICATES_SHOWN)) {
      const row = el.createDiv({ cls: "rp-pair" });
      row.createDiv({ text: `${pair.from.kind === "tag" ? "Tag" : "Task"}: ${nameOf(pair.from)} → ${nameOf(pair.into)}` });
      const buttons = row.createDiv({ cls: "rp-page-actions" });
      buttons.createEl("button", { text: "Merge" }).addEventListener("click", () => plugin.mergePair(pair));
      buttons.createEl("button", { text: "Keep both" }).addEventListener("click", () => plugin.keepBoth(pair.from.id, pair.into.id));
    }
    if (!plugin.llm.enabled) return;
    const check = el.createDiv({ cls: "rp-page-actions" }).createEl("button", { text: "Check now" });
    check.addEventListener("click", async () => {
      check.disabled = true;
      check.setText("Checking…");
      if (!await plugin.checkDuplicates(true)) {
        new import_obsidian15.Notice("Could not check for duplicates now.");
        this.renderDuplicates();
      }
    });
  }
  renderInsights() {
    const el = this.insightsEl;
    el.empty();
    el.createEl("h4", { text: "Insights" });
    const i = this.graph.insights;
    const kv = (o) => Object.entries(o).map(([k, v]) => `${k}: ${v}`).join(" · ") || "none";
    const hot = i.hotspots.map((h) => `${h.title} (${h.rolled + h.skipped})`).join("; ") || "none";
    [
      `Expenses: ${kv(i.expensesBySub)}`,
      `Done by category: ${kv(i.doneByCategory)}`,
      `Done by weekday: ${kv(i.weekdayDone)}`,
      `Hotspots: ${hot}`,
      `Tasks ${i.totals.tasks} · done ${i.totals.done} · dropped ${i.totals.dropped} · open ${i.totals.open}`
    ].forEach((text) => el.createDiv({ cls: "rp-ins", text }));
  }
  // Redraws, and warms the layout up to `heat` first (0 = draw once). The loop stops by itself when it has cooled down.
  kick(heat) {
    this.heat = Math.max(this.heat, heat);
    if (!this.raf) this.raf = window.requestAnimationFrame(() => this.tick());
  }
  tick() {
    this.raf = null;
    if (!this.canvas?.isConnected) return;
    const ctx = this.canvas.getContext("2d");
    const dpr = window.devicePixelRatio || 1;
    const cw = this.canvas.clientWidth || 640, ch = this.canvas.clientHeight || 420;
    if (this.canvas.width !== Math.floor(cw * dpr) || this.canvas.height !== Math.floor(ch * dpr)) {
      this.canvas.width = Math.floor(cw * dpr);
      this.canvas.height = Math.floor(ch * dpr);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const css = getComputedStyle(document.body);
    const v = (name) => css.getPropertyValue(name).trim();
    const typeColor = { Task: v("--interactive-accent"), Category: v("--color-orange"), Action: v("--color-yellow"), Win: v("--color-green"), Time: v("--color-blue") };
    const deadColor = v("--color-red"), edgeColor = v("--background-modifier-border"), treeColor = v("--text-faint"), labelColor = v("--text-muted");
    ctx.font = `12px ${v("--font-interface") || "sans-serif"}`;
    const vis = this.visibleNodes();
    const ids = new Set(vis.map((n) => n.id));
    const edges = (this.graph.edges || []).filter((e) => ids.has(e.source) && ids.has(e.target));
    const P = (id) => this.pos.get(id);
    const pull = (a, b, f) => {
      a.vx += f.x;
      a.vy += f.y;
      b.vx -= f.x;
      b.vy -= f.y;
    };
    this.heat *= 0.985;
    const moving = this.heat > 0.01;
    if (!moving) this.heat = 0;
    for (let i = 0; moving && i < vis.length; i++) {
      for (let j = i + 1; j < vis.length; j++) {
        const a = P(vis[i].id), b = P(vis[j].id);
        const dx = a.x - b.x || Math.random() - 0.5, dy = a.y - b.y || Math.random() - 0.5;
        const d2 = dx * dx + dy * dy, d = Math.sqrt(d2), f = 1500 / Math.max(d2, 400);
        pull(a, b, { x: dx / d * f, y: dy / d * f });
      }
    }
    for (const e of moving ? edges : []) {
      const a = P(e.source), b = P(e.target);
      const dx = b.x - a.x, dy = b.y - a.y, d = Math.sqrt(dx * dx + dy * dy) || 1;
      const f = (d - (TREE.has(e.type) ? 45 : 92)) * 0.015;
      pull(a, b, { x: dx / d * f, y: dy / d * f });
    }
    for (const n of moving ? vis : []) {
      const p = P(n.id);
      if (this.dragNode?.id === n.id) {
        p.vx = 0;
        p.vy = 0;
        continue;
      }
      p.vx = (p.vx + (cw / 2 - p.x) * 25e-4) * 0.84;
      p.vy = (p.vy + (ch / 2 - p.y) * 25e-4) * 0.84;
      p.x += p.vx * this.heat;
      p.y += p.vy * this.heat;
    }
    if (!this.moved) this.fit(vis, cw, ch);
    ctx.clearRect(0, 0, cw, ch);
    const near = /* @__PURE__ */ new Set([this.selectedId]);
    for (const e of edges) {
      const a = this.onScreen(e.source), b = this.onScreen(e.target);
      const mine = e.source === this.selectedId || e.target === this.selectedId;
      if (mine) near.add(e.source).add(e.target);
      ctx.strokeStyle = mine ? labelColor : e.type === "RELATED_TO" ? typeColor.Task : TREE.has(e.type) ? treeColor : edgeColor;
      ctx.lineWidth = mine ? 2 : e.type === "RELATED_TO" || TREE.has(e.type) ? 1.5 : 1;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }
    const size = Math.max(0.55, Math.min(1, Math.sqrt(this.view.k) * 1.1));
    const radius = (n) => size * (n.meta?.group === "Area" ? 11 : n.type === "Category" || n.type === "Action" ? 8.5 : n.type === "Time" ? 5 : 7);
    for (const n of vis) {
      const p = this.onScreen(n.id);
      const r = radius(n);
      const dead = n.meta?.status === "dropped" || n.meta?.status === "cancelled";
      ctx.beginPath();
      ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
      ctx.fillStyle = dead ? deadColor : typeColor[kindOf(n)] || labelColor;
      ctx.fill();
      if (this.selectedId === n.id) {
        ctx.lineWidth = 2;
        ctx.strokeStyle = labelColor;
        ctx.stroke();
      }
    }
    const weight = (n) => n.id === this.selectedId ? -1 : near.has(n.id) ? 0 : n.meta?.group === "Area" ? 1 : n.type === "Category" || n.type === "Action" ? 2 : kindOf(n) === "Task" ? 3 : n.type === "Task" ? 4 : 5;
    const taken = [];
    ctx.fillStyle = labelColor;
    for (const n of [...vis].sort((a, b) => weight(a) - weight(b))) {
      const p = this.onScreen(n.id), text = labelOf(n);
      const box = { x: p.x + radius(n) + 5, y: p.y - 8, w: ctx.measureText(text)?.width || 0, h: 16 };
      if (taken.some((t) => box.x < t.x + t.w && t.x < box.x + box.w && box.y < t.y + t.h && t.y < box.y + box.h)) continue;
      taken.push(box);
      ctx.fillText(text, box.x, p.y + 3);
    }
    if (moving) this.raf = window.requestAnimationFrame(() => this.tick());
  }
};

// src/graph.js
var withGraph = (Base) => class extends Base {
  registerGraph() {
    this.registerView(VIEW_TYPE_GRAPH, (leaf) => new SelfStudyGraphView(leaf, this));
    this.syncRibbon();
    const command = (id, name, fn, icon) => this.addCommand({
      id,
      name,
      ...icon && { icon },
      checkCallback: (checking) => {
        if (!this.settings.graphView) return false;
        if (!checking) void fn();
        return true;
      }
    });
    command("open-self-study-graph", "Open Trail", () => this.openGraph(), "git-fork");
    command("trail-history", "Go back to an earlier Trail", () => this.chooseVersion());
    command("export-self-study-graph", "Export Trail (JSON)", () => this.exportGraph());
  }
  syncRibbon() {
    if (this.settings.graphView) this.ribbonEl ||= this.addRibbonIcon("git-fork", "Open Trail", () => void this.openGraph());
    else {
      this.ribbonEl?.remove();
      this.ribbonEl = null;
    }
  }
  async openGraph() {
    const { workspace } = this.app;
    let [leaf] = workspace.getLeavesOfType(VIEW_TYPE_GRAPH);
    if (!leaf) {
      leaf = workspace.getLeaf("tab");
      await leaf.setViewState({ type: VIEW_TYPE_GRAPH, active: true });
    }
    workspace.revealLeaf(leaf);
  }
  refreshGraph() {
    for (const leaf of this.app.workspace.getLeavesOfType(VIEW_TYPE_GRAPH)) leaf.view?.refresh?.();
  }
  exportGraph() {
    return this.writeExport(`trail-${isoOf()}.json`, buildGraph(this.state));
  }
};

// src/trail-history.js
var import_obsidian16 = require("obsidian");
var PARTS = ["links", "topics", "names", "pairs"];
var FILE = /(\d{4}-\d\d-\d\d) \d{6}-\d+\.json$/;
var KEEP = 30;
var KEEP_DAYS = 60;
var SAME_ACTION = 5e3;
var partsOf = (from) => Object.fromEntries(PARTS.map((part) => [part, from?.[part] || {}]));
var bare2 = (value) => JSON.stringify(value, (key, v) => key === "at" && typeof v === "number" ? void 0 : v);
function differences(a, b) {
  let n = 0;
  for (const part of ["links", "topics"]) for (const key of /* @__PURE__ */ new Set([...Object.keys(a[part]), ...Object.keys(b[part])])) if (bare2(a[part][key]) !== bare2(b[part][key])) n++;
  return n;
}
var withTrailHistory = (Base) => class extends Base {
  historyFolder() {
    return (0, import_obsidian16.normalizePath)(`${this.settings.exportFolder || "RolloverPlus"}/Trail history`);
  }
  versionFiles() {
    const folder = this.app.vault.getAbstractFileByPath(this.historyFolder());
    return folder instanceof import_obsidian16.TFolder ? folder.children.filter((f) => FILE.test(f.path)).sort((a, b) => a.path < b.path ? 1 : -1) : [];
  }
  // Saves the graph as it is at this moment; `message` says what comes next. Resolves when the file is written.
  commitGraph(message) {
    const now = Date.now(), parts = partsOf(this.state), text = bare2(parts);
    if (!Object.keys(parts.links).length && !Object.keys(parts.topics).length) return this.committing;
    if (message === this.lastCommit?.message && now - this.lastCommit.at < SAME_ACTION) return this.committing;
    this.lastCommit = { message, at: now };
    const json = JSON.stringify({ at: now, message, ...parts });
    this.committing = (this.committing || Promise.resolve()).then(async () => {
      const { vault } = this.app, dir = this.historyFolder();
      const [newest] = this.versionFiles();
      if (newest && bare2(partsOf(await this.readVersion(newest))) === text) return;
      for (const path of [dir.split("/").slice(0, -1).join("/"), dir]) if (path && !vault.getAbstractFileByPath(path)) await vault.createFolder(path);
      const name = (0, import_obsidian16.moment)(now).format("YYYY-MM-DD HHmmss"), ms = String(now % 1e3).padStart(3, "0");
      await vault.create(`${dir}/${name}-${ms}.json`, json);
      await this.pruneVersions();
    }).catch((error) => {
      console.error("Rollover Plus Next: the graph was not backed up", error);
      new import_obsidian16.Notice("Rollover Plus Next: could not save a version of Trail.");
    });
    return this.committing;
  }
  async pruneVersions() {
    const days = /* @__PURE__ */ new Set();
    for (const file of this.versionFiles().slice(KEEP)) {
      const day = file.path.match(FILE)[1];
      if (days.has(day) || days.size >= KEEP_DAYS) await this.app.vault.delete(file);
      days.add(day);
    }
  }
  async readVersion(file) {
    try {
      const version = JSON.parse(await this.app.vault.read(file));
      return version?.at && version.links && version.topics ? version : null;
    } catch {
      return null;
    }
  }
  // Once a day, so that slow changes are kept too.
  dailyVersion() {
    if (this.versionFiles()[0]?.path.match(FILE)[1] !== isoOf()) void this.commitGraph("first of the day");
  }
  async chooseVersion() {
    await this.committing;
    const now = partsOf(this.state);
    const versions = (await Promise.all(this.versionFiles().map((f) => this.readVersion(f)))).filter(Boolean);
    if (!versions.length) return new import_obsidian16.Notice("No versions of Trail yet. One is saved before every larger change.");
    const chosen = await pick(this.app, versions.map((version) => {
      const n = differences(partsOf(version), now);
      return { version, text: `${(0, import_obsidian16.moment)(version.at).format("D MMM HH:mm")} · ${version.message} · ${count(Object.keys(version.topics).length, "tag")} · ${n ? `${count(n, "difference")} from now` : "same as now"}` };
    }), "Go back to…");
    if (chosen) await this.restoreGraph(chosen.version);
  }
  // Going back is saved as well, so it can be undone the same way.
  async restoreGraph(version) {
    const when = (0, import_obsidian16.moment)(version.at).format("D MMM HH:mm");
    await this.commitGraph(`before going back to ${when}`);
    const at = Date.now();
    this.state.graphReset = at;
    const parts = partsOf(version);
    for (const part of PARTS) {
      this.state[part] = Object.fromEntries(Object.entries(parts[part]).map(([key, entry]) => [key, { ...entry, at: at + 1, ...entry.fixed && { fixed: { ...entry.fixed, at: at + 1 } } }]));
    }
    this.stateChanged();
    new import_obsidian16.Notice(`Trail is back to ${when}.`);
  }
  async clearVersions() {
    await this.committing;
    for (const file of this.versionFiles()) await this.app.vault.delete(file);
    this.lastCommit = null;
  }
};

// src/graph-names.js
var import_obsidian18 = require("obsidian");

// src/regenerate.js
var import_obsidian17 = require("obsidian");
var AT_ONCE = 5;
var WINS_PER_REQUEST = 10;
var TASKS_PER_REQUEST = 20;
var MAX_TASKS2 = 300;
var chunks = (list, size) => Array.from({ length: Math.ceil(list.length / size) }, (_, i) => list.slice(i * size, (i + 1) * size));
async function runParallel(jobs, limit, onDone = () => {
}) {
  const results = new Array(jobs.length).fill(false);
  let next = 0, done = 0;
  const worker = async () => {
    while (next < jobs.length) {
      const i = next++;
      try {
        results[i] = await jobs[i]();
      } catch (error) {
        console.error("Rollover Plus Next: regeneration step failed", error);
      }
      onDone(++done, jobs.length);
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, jobs.length) }, worker));
  return results;
}
var withRegenerate = (Base) => class extends Base {
  // Keeps what the LLM found about a task. A subject keeps its place unless everything is redone (`since`);
  // what the user corrected (`fixed`) always stays. So does the place of every subject a hand-placed one sits under
  // or was merged into: moving that would move the user's subject too.
  learn(key, { area, spends, subjects, action = null, short: short2 = "" }, topics, related = [], since = 0) {
    const at = Date.now();
    const { links, topics: known } = this.state;
    const pinned = new Set(Object.keys(known).filter((id) => known[id].fixed).flatMap((id) => topicPath(id, known)?.chain || []));
    for (const [id, t] of Object.entries(topics)) {
      const old = Object.hasOwn(known, id) ? known[id] : null;
      const orphan = old && !old.parent && t.parent;
      if (old && (old.at >= since && !orphan || pinned.has(id))) continue;
      const loop = t.parent && topicPath(t.parent, known)?.chain.includes(id);
      known[id] = { ...t, ...loop && { parent: null }, at, ...old?.fixed && { fixed: old.fixed } };
    }
    const fixed = Object.hasOwn(links, key) && links[key].fixed;
    links[key] = { area, spends, subjects: subjects.filter((id) => Object.hasOwn(known, id)), action, short: short2, related, at, ...fixed && { fixed } };
  }
  // Changes when the log is cleared or an earlier graph is brought back: an answer asked for before is then dropped.
  graphMark() {
    return `${this.state.cleared || 0}|${this.state.graphReset || 0}`;
  }
  // Writes the phrase and the buff. A task's own outcome (%%fx%%) stays. `wins` have different keys.
  async describeWins(wins, cleared = this.graphMark()) {
    const { links, topics } = this.state;
    const known = wins.map((w) => Boolean(ownTag(w.title) || linkOf(links, w.key)));
    const answers = await this.llm.describeWins(wins.map((w, i) => ({ title: w.title, times: this.state.wins.filter((x) => x.key === w.key).length, steps: w.steps?.map((x) => x.title), path: known[i] ? categorize(w.title, w.key, links, topics).path : [] })), topics);
    if (!answers || this.graphMark() !== cleared) return false;
    wins.forEach(({ key }, i) => {
      const { outcome, buff } = answers.wins[i];
      if (!outcome && !buff) return;
      if (!known[i] && !linkOf(this.state.links, key)) this.learn(key, answers.wins[i], answers.topics);
      for (const w of this.state.wins) {
        if (w.key !== key) continue;
        if (outcome && (w.phrased || [w.title, tonePhrase(w.title, this.settings.winTone)].includes(w.outcome))) Object.assign(w, { outcome, phrased: true });
        if (buff) w.buff = buff;
        w.describedAt = Date.now();
      }
    });
    this.stateChanged();
    return true;
  }
  async connectTasks(tasks, from, size, cleared, since) {
    const answers = await this.llm.connect(tasks.map((t) => t.title), from, size, this.state.topics);
    if (!answers || this.graphMark() !== cleared) return false;
    answers.tasks.forEach((a, i) => {
      if (!a) return;
      const { key } = tasks[from + i];
      this.learn(key, a, answers.topics, a.related.map((n) => tasks[n].key).filter((k) => k !== key), since);
    });
    this.stateChanged();
    return true;
  }
  // What a run would cover. all = redo instead of only filling gaps; keys = only these tasks.
  regenPlan({ tags = false, wins = false, all = false, keys = null } = {}) {
    const { links } = this.state;
    const wanted = (key) => !keys || keys.includes(key);
    const tasks = buildGraph(this.state).nodes.filter((n) => n.type === "Task").map((n) => ({ key: n.id.slice("task:".length), title: n.label }));
    const targets = tags ? tasks.filter(({ key }) => wanted(key) && (all || !linkOf(links, key)?.subjects || links[key].short === void 0 || links[key].action === void 0)).slice(-MAX_TASKS2) : [];
    const rest = tasks.filter((t) => !targets.includes(t)).slice(-MAX_TASKS2);
    const latest = [...new Map(this.state.wins.map((w) => [w.key, w])).values()];
    const phrases = wins && this.settings.winPhrases ? latest.filter((w) => wanted(w.key) && (all || !(w.buff || w.describedAt))).slice(-MAX_TASKS2) : [];
    return { list: [...targets, ...rest].slice(0, MAX_TASKS2), tags: targets.length, wins: phrases };
  }
  async regenerate(options = { tags: true, wins: true }, onProgress) {
    if (!this.llm.enabled) return new import_obsidian17.Notice("Turn on an LLM in the Rollover Plus Next settings to regenerate.");
    if (this.regenerating) return new import_obsidian17.Notice("Already regenerating.");
    this.regenerating = true;
    try {
      await this.commitGraph("before regenerating");
      const { list, tags, wins } = this.regenPlan(options);
      const since = options.all && !options.keys ? Date.now() : 0;
      const cleared = this.graphMark();
      const connect = chunks(list.slice(0, tags), TASKS_PER_REQUEST).map((c, i) => () => this.connectTasks(list, i * TASKS_PER_REQUEST, c.length, cleared, since));
      const describe = chunks(wins, WINS_PER_REQUEST).map((c) => () => this.graphMark() === cleared && this.describeWins(c, cleared));
      const all = connect.length + describe.length;
      if (!all) return new import_obsidian17.Notice("Nothing to regenerate.");
      onProgress?.(0, all);
      const results = await runParallel(connect, AT_ONCE, (n) => onProgress?.(n, all));
      results.push(...await runParallel(describe, AT_ONCE, (n) => onProgress?.(connect.length + n, all)));
      await this.renameGraph();
      await this.checkDuplicates();
      const failed = results.filter((ok) => !ok).length;
      const what = [tags && `tags of ${count(tags, "task")}`, wins.length && count(wins.length, "win phrase")].filter(Boolean).join(" and ");
      new import_obsidian17.Notice(failed ? `Regenerated, but ${failed} of ${all} requests failed. What they cover was left as it was.` : `Regenerated ${what}.`);
    } finally {
      this.regenerating = false;
    }
  }
};

// src/graph-names.js
var WORDS_PER_REQUEST = 60;
function wordOf({ id, type, label, meta = {} }) {
  if (type === "Action") return [id, label];
  const word = type === "Task" ? meta.short : /^(?:cat|topic):/.test(id) ? label : null;
  return word ? [`word:${word.toLowerCase()}`, word] : null;
}
var withGraphNames = (Base) => class extends Base {
  graphLanguage() {
    const language = this.settings.graphLanguage.trim();
    return /^(?:english|en)?$/i.test(language) ? null : language;
  }
  // The translated name of a node, or null.
  nameOf(node) {
    const word = wordOf(node), language = this.graphLanguage()?.toLowerCase();
    const key = word && language && `${language}|${word[0]}`;
    return key && Object.hasOwn(this.state.names, key) ? this.state.names[key].name : null;
  }
  // all = again for every name; otherwise only new ones.
  async renameGraph({ all = false } = {}) {
    const language = this.graphLanguage();
    if (!language) return this.refreshGraph();
    if (!this.llm.enabled) return all && new import_obsidian18.Notice("Turn on an LLM in the Rollover Plus Next settings to rename the graph.");
    if (this.renaming) return all && new import_obsidian18.Notice("Already renaming.");
    const words3 = /* @__PURE__ */ new Map();
    for (const node of buildGraph(this.state).nodes) if (wordOf(node) && (all || !this.nameOf(node))) words3.set(...wordOf(node));
    if (!words3.size) return all && new import_obsidian18.Notice("Nothing to rename.");
    this.renaming = true;
    if (all) void this.commitGraph("before renaming everything");
    try {
      const mark = this.graphMark(), list = [...words3];
      let renamed = 0;
      const jobs = Array.from({ length: Math.ceil(list.length / WORDS_PER_REQUEST) }, (_, i) => async () => {
        const part = list.slice(i * WORDS_PER_REQUEST, (i + 1) * WORDS_PER_REQUEST);
        const names = await this.llm.translate(part.map(([id, word]) => id.startsWith("action:") ? `${word} (verb)` : word), language);
        if (this.graphMark() !== mark) return;
        names.forEach((name, n) => {
          if (!name) return;
          this.state.names[`${language.toLowerCase()}|${part[n][0]}`] = { name, at: Date.now() };
          renamed++;
        });
      });
      await runParallel(jobs, 3);
      if (renamed) this.stateChanged();
      if (all) new import_obsidian18.Notice(renamed < list.length ? `Renamed ${renamed} of ${count(list.length, "name")}. The others stay in English.` : `Renamed ${count(renamed, "name")}.`);
    } finally {
      this.renaming = false;
    }
  }
};

// src/tag-edits.js
var withTagEdits = (Base) => class extends Base {
  // An edited task keeps its tags, and tasks related to it stay related.
  renameLinks(from, to) {
    const { links } = this.state;
    if (from === to) return;
    const at = Date.now();
    if (Object.hasOwn(links, from) && !Object.hasOwn(links, to)) links[to] = { ...links[from], short: void 0, action: void 0, at };
    for (const link of Object.values(links)) if (link.fixed?.same === from) link.fixed = { ...link.fixed, same: to, at };
    for (const [key, link] of Object.entries(links)) {
      if (key === to || !link.related?.includes(from)) continue;
      links[key] = { ...link, at, related: [...new Set(link.related.map((k) => k === from ? to : k))].filter((k) => k !== key) };
    }
  }
  // values: any of {area, spends, subjects, same}
  fixTask(key, title, values) {
    void this.commitGraph("before correcting a task");
    const { links } = this.state;
    const link = Object.hasOwn(links, key) ? links[key] : { ...classify(title), related: [], at: Date.now() };
    const { fixed, ...said } = link;
    links[key] = { ...said, fixed: { ...fixed, ...values, at: Date.now() } };
    this.stateChanged();
  }
  // Up to two subjects: adding a third replaces the oldest.
  toggleSubject(key, title, id, area) {
    const { links, topics } = this.state;
    const now = subjectsOf(title, key, links, topics);
    if (!Object.hasOwn(topics, id)) topics[id] = { parent: null, area, at: Date.now(), fixed: { parent: null, area, at: Date.now() } };
    this.fixTask(key, title, { subjects: now.includes(id) ? now.filter((s) => s !== id) : [...now, id].slice(-2) });
  }
  // Into a broader subject (`parent`), or right under an area.
  moveTopic(id, { parent = null, area = topicPath(parent, this.state.topics)?.area }) {
    if (!area || topicPath(parent, this.state.topics)?.chain.includes(id)) return;
    this.fixTopic(id, { parent, area });
  }
  // `id` becomes another name for `into`; tasks and narrower subjects follow.
  mergeTopic(id, into) {
    const { topics } = this.state;
    const place = topicPath(into, topics);
    if (!place || resolveTopic(into, topics) === id) return;
    const { parent } = entryOf(topics, into);
    if (parent && resolveTopic(parent, topics) === id) {
      const old = entryOf(topics, id);
      this.moveTopic(into, old.parent ? { parent: old.parent } : { area: old.area });
    }
    this.fixTopic(id, { alias: into, parent: null, area: place.area });
  }
  splitTopic(id) {
    this.keepBoth(`topic:${id}`, `topic:${resolveTopic(id, this.state.topics)}`);
    this.fixTopic(id, { parent: null, area: topicPath(id, this.state.topics).area });
  }
  fixTopic(id, values) {
    void this.commitGraph("before correcting a tag");
    const { fixed, ...said } = this.state.topics[id];
    this.state.topics[id] = { ...said, fixed: { ...values, at: Date.now() } };
    this.stateChanged();
  }
};

// src/settings.js
var import_obsidian19 = require("obsidian");
var RolloverSettingTab = class extends import_obsidian19.PluginSettingTab {
  constructor(app, plugin) {
    super(app, plugin);
    this.plugin = plugin;
    this.typed = {};
  }
  // Saved once typing pauses, not per letter: half a path must not be used as a path.
  saveLater(key, value) {
    this.typed[key] = value;
    window.clearTimeout(this.typedTimer);
    this.typedTimer = window.setTimeout(() => void this.saveTyped(), 800);
  }
  async saveTyped() {
    window.clearTimeout(this.typedTimer);
    if (!Object.keys(this.typed).length) return;
    Object.assign(this.plugin.settings, this.typed);
    this.typed = {};
    await this.plugin.save();
    this.plugin.refresh();
    this.warnAboutFolder();
  }
  // Without its folder no daily note is found, and the plugin looks broken.
  warnAboutFolder() {
    const missing = this.plugin.missingDailyFolder();
    const advice = missing?.instead == null ? "" : ` Leave this blank to use ${missing.instead ? `"${missing.instead}"` : "the main folder of the vault"}.`;
    this.folderWarning?.setText(missing ? `There is no folder "${missing.folder}", so no daily notes are found.${advice}` : "");
  }
  hide() {
    void this.saveTyped();
    super.hide?.();
  }
  async templateHeadings() {
    const { template } = this.plugin.dailyConfig();
    if (!template) return [];
    const file = this.app.metadataCache.getFirstLinkpathDest(template, "") || this.app.vault.getAbstractFileByPath((0, import_obsidian19.normalizePath)(template.endsWith(".md") ? template : `${template}.md`));
    if (!(file instanceof import_obsidian19.TFile)) return [];
    const { lines } = splitLines(await this.app.vault.read(file));
    const levels = headingLevels(lines);
    return [...new Set(lines.filter((_, i) => levels[i]).map((l) => l.trim()))];
  }
  async display() {
    await this.saveTyped();
    const headings = await this.templateHeadings();
    const s = this.plugin.settings;
    const el = this.containerEl;
    el.empty();
    const save = async (key, value) => {
      s[key] = value;
      await this.plugin.save();
      this.plugin.syncRibbon();
      this.plugin.refresh();
    };
    const toggle = (key, name, desc, then) => new import_obsidian19.Setting(el).setName(name).setDesc(desc).addToggle((t) => t.setValue(Boolean(s[key])).onChange(async (v) => {
      await save(key, v);
      then?.(v);
    }));
    const text = (key, name, desc, parse = (v) => v.trim(), placeholder = "") => new import_obsidian19.Setting(el).setName(name).setDesc(desc).addText((t) => {
      t.setPlaceholder(placeholder).setValue(String(s[key] ?? "")).onChange((v) => this.saveLater(key, parse(v)));
      t.inputEl.addEventListener("change", () => void this.saveTyped());
    });
    const dropdown = (key, name, desc, options, then) => new import_obsidian19.Setting(el).setName(name).setDesc(desc).addDropdown((d) => d.addOptions(options).setValue(s[key]).onChange(async (v) => {
      await save(key, v);
      await then?.(v);
    }));
    const headingOptions = (selected, empty) => {
      const options = { none: empty, ...Object.fromEntries(headings.map((h) => [h, h])) };
      if (selected && !(selected in options)) options[selected] = `${selected} (saved setting)`;
      return options;
    };
    const heading = (name) => new import_obsidian19.Setting(el).setHeading().setName(name);
    const llmOnly = [];
    const forLlm = (setting) => {
      llmOnly.push(setting.settingEl);
      setting.settingEl.toggle(Boolean(s.llm));
      return setting;
    };
    heading("Daily notes");
    toggle(
      "rolloverOnFileCreate",
      "Automatic rollover on daily note open",
      "When you open today's daily note, roll over unfinished tasks from the source below. Runs once per day."
    );
    dropdown(
      "automaticRolloverSource",
      "Automatic rollover source",
      "Yesterday checks only yesterday's note. Past week uses the seven most recent earlier notes, even with gaps.",
      { yesterday: "Yesterday", "past-week": "Past week" }
    );
    this.folderWarning = text("dailyNoteFolder", "Daily note folder", "Leave blank to use the Daily Notes / Periodic Notes folder.", void 0, "Use Daily Notes setting").descEl.createDiv({ cls: "rp-warning" });
    this.warnAboutFolder();
    dropdown(
      "rolloverToTodaySource",
      "Rollover to today source",
      "Last daily note uses the most recent earlier daily note, even with gaps. Past week uses the seven most recent earlier notes.",
      { "previous-note": "Last daily note", "past-week": "Past week" }
    );
    dropdown(
      "sourceHeading",
      "Roll over from heading",
      "Only collect unfinished tasks inside this heading.",
      headingOptions(s.sourceHeading, "All headings")
    );
    dropdown(
      "templateHeading",
      "Roll over to heading",
      "Rolled and typed tasks go under this heading. Auto-detect uses the first heading containing 'task'; else the end of the note.",
      headingOptions(s.templateHeading, "Auto-detect Tasks heading")
    );
    toggle("deleteOnComplete", "Delete tasks from source note", "Move instead of copy. Send selection always moves.");
    toggle("removeEmptyTodos", "Remove empty tasks in rollover", "Skip empty task boxes (and clean them from the source when moving).");
    toggle("rolloverChildren", "Roll over task children", "Move indented lines beneath a task together with it.");
    text("doneStatusMarkers", "Done status markers", "Checkbox characters that mean done. [-] always means dropped.", (v) => v || "xX-");
    toggle("undoToast", "Undo link in notices", "Rollover, move and Inbox notices include a one-click undo.");
    toggle("holdScheduled", "Hold scheduled tasks", "A task with a [scheduled:: date] after the day it would move to stays where it is, and out of the Inbox, until that day.");
    toggle("prioritySort", "Most important first", "Rolled tasks are ordered by [priority::]; equal ones keep their order.");
    toggle(
      "typeToSchedule",
      "Dates and priority in typed tasks",
      "After Enter: @tomorrow, @friday, @2026-12-20, @in3d, @daily and ! / !! / !!! become task fields."
    );
    toggle(
      "implicitDates",
      "Date words without @",
      "Also read tomorrow, next friday, in 3 days, every monday, завтра, jutro, mañana, morgen, demain, מחר."
    );
    text(
      "dateLanguages",
      "Languages for date words",
      "Comma list of language codes; add any, such as it or cs. English is always on. Fewer languages means fewer false matches.",
      (v) => v.trim() || DATE_LANGUAGES,
      DATE_LANGUAGES
    );
    toggle(
      "futureCommands",
      "Typed commands for held tasks",
      "A new checkbox `cancel dentist` or `move dentist to friday` changes the matching held task instead of adding one."
    );
    toggle("smartPriority", "Guess high priority from words", "Typed tasks that mention rent, tax, passport, urgent and similar get high priority unless you set one.");
    toggle(
      "moveToQueue",
      "Move new checkboxes to the Inbox",
      "A checkbox typed in a note moves to the task file, or under the Tasks heading of today's note when the task file is blank. Indented subtasks stay."
    );
    text("captureFolders", "Capture from folders", "Blank = daily notes folder; / = whole vault; or a comma list, e.g. Journal, Inbox.", void 0, "Daily notes folder");
    toggle(
      "splitSubtasks",
      "Commas make subtasks",
      "call Anna, ask about rent → task + subtask. Buy: eggs, milk, bread → Buy + 3 subtasks. 1,200 never splits."
    );
    toggle("recurringTasks", "Repeating tasks", "Ticking a task with [repeat:: every monday] adds its next occurrence below. Skipped when the Tasks plugin has already added it.");
    toggle(
      "tasksHandover",
      "Finish tasks with the Tasks plugin",
      "When Tasks is on, ticking in the Inbox lets it write the dates and the next occurrence, by its own settings. Off uses the two options around this one."
    );
    toggle("completionStamp", "Completion date", "Finishing a task adds [completion:: date]. Repeating tasks always get it.");
    heading("Inbox");
    text(
      "taskFile",
      "Task file",
      "Typed checkboxes and tasks rolled over to today move here, and the Inbox reads from here, so daily notes keep only text. Blank = tasks stay under today's Tasks heading.",
      void 0,
      "Today's daily note"
    );
    text(
      "queueLimit",
      "Visible tasks",
      "How many tasks the Inbox shows, from 1 to 99. `limit: 2` inside a rollover-plus code block overrides it for that block.",
      (v) => Math.max(1, Math.min(99, parseInt(v, 10) || 4))
    );
    toggle("dashboard", "Show the block", "Off leaves rollover-plus code blocks empty.");
    toggle("winsPanel", "Wins panel", "Show finished tasks beside the Inbox.");
    toggle("keepWins", "Keep earlier wins", "Wins from earlier days stay in the panel under today's, with their date. A task finished several times shows once, as ×3.");
    text("winSeconds", "Rotate wins", "Seconds until the next win comes up, when not all fit. 0 = never.", (v) => {
      const n = parseInt(v, 10) || 0;
      return n > 0 ? Math.max(5, n) : 0;
    });
    toggle("inlineEditing", "Edit in the Inbox", "Click a task's text to change it. Enter saves, Escape cancels; @dates and ! work.");
    toggle("queueRotation", "Later button", "Move a task down today's Inbox without changing the note.");
    toggle("swipeGestures", "Swipe for later", "Swipe a task sideways to move it down. Needs the later button.");
    toggle("dropTasks", "Drop button", "Mark a task [-] so it stops rolling over.");
    toggle("completeParent", "Finish the parent with its last subtask", "Ticking the last open subtask in the Inbox also finishes the task above it.");
    toggle("winPhrases", "Win phrases", "Show a win's %%fx: outcome%% (or the LLM's phrase) instead of the task text.");
    toggle("tonePhrases", "Stock phrase for other wins", "Wins without an outcome show a fixed phrase in the win tone, such as Open loop closed.");
    dropdown("winTone", "Win tone", "Used by stock phrases and by the LLM.", WIN_TONES, () => this.display());
    if (s.winTone === "custom") forLlm(text("customWinPrompt", "Custom win prompt", "Describes the style to the LLM."));
    heading("History");
    toggle("eventLog", "Record events", "Tasks added, edited, rolled over, moved, put off, finished, dropped or reopened, kept in plugin data.");
    text("exportFolder", "Export folder", "Where the export commands write their JSON, and where earlier versions of Trail are kept.", (v) => v.trim() || "RolloverPlus");
    toggle("graphView", "Trail", "A tab that draws your tasks, tags, wins and when tasks were added, from the event log, with a ribbon icon and commands.");
    toggle("graphTime", "Time in Trail", "Show when tasks were added: year, month, day, hour and minute. The Time button in Trail still switches it for the moment.");
    const named = text(
      "graphLanguage",
      "Trail language",
      "Language of the names in Trail, such as Українська or Spanish. Names already translated show without the LLM. Rename everything asks the LLM to translate all tags, actions and task labels; new ones follow by themselves. English needs no LLM.",
      (v) => v.trim() || "English",
      "English"
    );
    named.addButton((b) => b.setButtonText("Rename everything").onClick(async () => {
      await this.saveTyped();
      b.setDisabled(true);
      try {
        await this.plugin.renameGraph({ all: true });
      } finally {
        b.setDisabled(false);
      }
    }));
    this.clearLogButton(el);
    heading("AI");
    toggle(
      "llm",
      "Use an LLM",
      "Suggests priority and outcome for typed tasks, describes wins, and sorts and links tasks in Trail. The text of those tasks is sent to the provider below. Off = nothing is sent.",
      (on) => {
        for (const row of llmOnly) row.toggle(on);
      }
    );
    forLlm(dropdown(
      "llmProvider",
      "Provider",
      "Choosing one fills in its address and model.",
      Object.fromEntries(Object.entries(PROVIDERS).map(([id2, p]) => [id2, p.label])),
      async (id2) => {
        const p = PROVIDERS[id2];
        Object.assign(s, { llmEndpoint: p.endpoint || "", llmEndpointFor: id2, llmModel: p.model || "" });
        if (p.endpoint) this.plugin.giveParkedKey(id2);
        await this.plugin.save();
        await this.display();
      }
    ));
    const rules = forLlm(new import_obsidian19.Setting(el)).setName("Graph prompt").setDesc("How the LLM sorts tasks into areas, expenses and subjects. The list of areas and the answer format are always added. Press Regenerate… in Trail to apply it to older tasks.").addTextArea((t) => {
      t.inputEl.rows = 10;
      t.setValue(s.graphPrompt || GRAPH_PROMPT).onChange((v) => this.saveLater("graphPrompt", v.trim() === GRAPH_PROMPT ? "" : v.trim()));
      t.inputEl.addEventListener("change", () => void this.saveTyped());
    }).addExtraButton((b) => b.setIcon("rotate-ccw").setTooltip("Back to the default").onClick(async () => {
      await this.saveTyped();
      await save("graphPrompt", "");
      await this.display();
    }));
    rules.settingEl.addClass("rp-prompt");
    const provider = PROVIDERS[s.llmProvider];
    if (!provider?.endpoint) return;
    const address = forLlm(new import_obsidian19.Setting(el)).setName("Address").setDesc("Used with this provider only. Requests are encrypted unless the model runs on this computer.");
    const where = address.descEl.createDiv({ cls: "rp-endpoint" });
    const show = (v) => {
      const r = checkEndpoint(v || provider.endpoint);
      where.textContent = r.ok ? `Sends to ${r.host}` : `Not sent${r.host ? ` to ${r.host}` : ""}: ${r.reason}.`;
      where.toggleClass("is-refused", !r.ok);
    };
    address.addText((t) => {
      const value = s.llmEndpointFor === s.llmProvider ? s.llmEndpoint : "";
      t.setPlaceholder(provider.endpoint).setValue(value).onChange((v) => {
        this.saveLater("llmEndpoint", v.trim());
        this.saveLater("llmEndpointFor", s.llmProvider);
        show(v.trim());
      });
      t.inputEl.addEventListener("change", () => void this.saveTyped());
      show(value);
    });
    forLlm(text("llmModel", "Model", "", void 0, provider.model));
    const id = s.llmProvider;
    const kept = {
      secret: "Kept in Obsidian's secret storage on this device, not in the synced data.json.",
      device: this.plugin.secretStore() ? "Stored as plain text on this device only, not in the synced data.json: Obsidian's secret storage did not keep it." : "Stored as plain text on this device only, not in the synced data.json. Obsidian 1.11.4 or later keeps it encrypted.",
      synced: "Stored as plain text in the synced data.json: this version of Obsidian cannot keep it on this device only."
    }[this.plugin.keyHome()];
    forLlm(new import_obsidian19.Setting(el)).setName("API key").setDesc(`For ${provider.label} only; each provider has its own. ${kept} Leave blank for local models.`).addText((t) => {
      t.inputEl.type = "password";
      t.setValue(keyFor(s.llmApiKeys, id)).onChange((v) => {
        this.plugin.keyTyped(id, v.trim());
        return save("llmApiKeys", s.llmApiKeys);
      });
    });
  }
  // First click arms the button for three seconds, the second clears.
  clearLogButton(el) {
    let armed = null;
    new import_obsidian19.Setting(el).setName("Clear event log").setDesc("Removes all recorded events, wins, Trail tags, links and names, the saved versions of Trail, and the task order you set by hand. Your tasks stay in your notes. This cannot be undone.").addButton((b) => b.setButtonText("Clear").onClick(async () => {
      const reset = () => {
        armed = null;
        b.setButtonText("Clear");
      };
      if (!armed) {
        armed = window.setTimeout(reset, 3e3);
        return b.setButtonText("Click again to clear");
      }
      window.clearTimeout(armed);
      reset();
      await this.plugin.clearLog();
    }));
  }
};

// src/plugin.js
var RolloverPlusNextPlugin = class extends withQuickCapture(withDuplicates(withTrailHistory(withGraphNames(withRegenerate(withTagEdits(withGraph(withCapture(withFullList(withQueue(withHistory(withSync(withDevice(withRollover(withNotes(import_obsidian20.Plugin))))))))))))))) {
  async onload() {
    const data = await this.loadData();
    const { _state, features, ...saved } = data || {};
    const { rotateWins } = saved;
    delete saved.rotateWins;
    this.settings = { ...DEFAULTS, ...rotateWins === 0 && { winSeconds: 0 }, ...saved };
    for (const [k, v] of Object.entries({ ...saved.settings, ...features })) if (k in DEFAULTS && !(k in saved)) this.settings[k] = v;
    if (data && !("futureCommands" in saved) && !("futureCommands" in { ...saved.settings, ...features })) {
      this.settings.futureCommands = true;
      await this.saveData({ ...data, futureCommands: true }).catch((error) => console.warn("Rollover Plus Next: could not save settings", error));
    }
    this.state = { skips: {}, wins: [], events: [], links: {}, topics: {}, names: {}, pairs: {}, ..._state };
    for (const w of this.state.wins) w.id ||= winId();
    this.loadDevice(saved, PROVIDERS[this.settings.llmProvider]?.endpoint);
    this.retireCliBridge(saved, PROVIDERS[this.settings.llmProvider]);
    this.savedSettings = structuredClone(this.settings);
    this.restoreLocal();
    this.llm = new LLM(() => this.settings, { confirmEndpoint: () => this.confirmEndpoint((id) => PROVIDERS[id]?.label || id) });
    this.renderers = /* @__PURE__ */ new Set();
    this.winLists = /* @__PURE__ */ new Map();
    this.winTurn = 0;
    this.unfolded = /* @__PURE__ */ new Set();
    this.places = /* @__PURE__ */ new WeakMap();
    this.sortedAt = {};
    this.focused = this.focusedWin = null;
    this.winsTurnedAt = Date.now();
    this.registerInterval?.(window.setInterval(() => this.autoTurnWins(), 1e3));
    this.lineCounts = /* @__PURE__ */ new WeakMap();
    this.doneSeen = /* @__PURE__ */ new Map();
    this.busy = false;
    this.addSettingTab(new RolloverSettingTab(this.app, this));
    this.registerMarkdownCodeBlockProcessor("rollover-plus", async (src, el) => {
      const limit = Math.min(99, Math.max(1, Number(src.match(/limit:\s*(\d+)/i)?.[1] || this.settings.queueLimit)));
      for (const type of ["mousedown", "click"]) el.addEventListener(type, (e) => e.stopPropagation());
      const entry = { el, fn: () => this.renderQueue(el, limit) };
      this.renderers.add(entry);
      await this.renderQueue(el, limit, true);
    });
    const opened = (file) => {
      void this.autoRollover(file);
      void this.snapshotDone(file);
    };
    this.registerEvent(this.app.workspace.on("file-open", opened));
    this.app.workspace.onLayoutReady(() => {
      opened(this.app.workspace.getActiveFile());
      this.dailyVersion();
    });
    this.registerCapture();
    this.registerEditorExtension?.(blockGuard());
    for (const event of ["file-open", "layout-change"]) {
      this.registerEvent(this.app.workspace.on(event, () => window.setTimeout(() => {
        try {
          leaveBlock(this.app.workspace.activeEditor?.editor?.cm);
        } catch {
        }
      }, 0)));
    }
    this.registerEvent(this.app.vault.on("modify", (file) => {
      if (!this.renderers.size || file.path !== this.dailyNote((0, import_obsidian20.moment)())?.path && file.path !== this.taskFilePath()) return;
      window.clearTimeout(this.refreshTimer);
      this.refreshTimer = window.setTimeout(() => this.refresh(), 300);
    }));
    this.registerEvent(this.app.workspace.on("editor-menu", (menu, editor, info) => {
      if (!info?.file || !this.selectedBlocks(editor).length) return;
      menu.addItem((item) => item.setTitle("Send selection to tomorrow").setIcon("calendar-plus").onClick(() => this.run("Send selection", () => this.sendSelection(editor, info.file))));
    }));
    this.addCommand({ id: "rollover-tomorrow", name: "Rollover to tomorrow", callback: () => this.run("Rollover to tomorrow", () => this.rolloverToTomorrow()) });
    this.addCommand({ id: "rollover-today", name: "Rollover to today", callback: () => this.run("Rollover to today", () => this.rolloverToToday()) });
    this.addCommand({
      id: "rollover-past-week",
      name: "Rollover to-dos from the past week",
      checkCallback: (checking) => {
        if (this.settings.rolloverToTodaySource === "past-week") return false;
        if (!checking) this.run("Rollover past week", () => this.rolloverToToday(7));
        return true;
      }
    });
    this.addCommand({
      id: "send-selection-to-tomorrow",
      name: "Send selection to tomorrow",
      editorCheckCallback: (checking, editor, ctx) => {
        if (!ctx.file) return false;
        if (!checking) this.run("Send selection", () => this.sendSelection(editor, ctx.file));
        return true;
      }
    });
    this.addCommand({ id: "export-event-log", name: "Export event log (JSON)", callback: () => this.exportLog() });
    this.registerInboxCommands();
    this.registerQuickCapture();
    this.registerGraph();
  }
  onunload() {
    window.clearTimeout(this.refreshTimer);
    if (this.saveTimer) void this.save();
  }
  // One rollover-type operation at a time; failures end in a notice.
  async run(name, fn) {
    if (this.busy) return new import_obsidian20.Notice("Rollover Plus Next is already moving tasks.");
    this.busy = true;
    try {
      return await fn();
    } catch (error) {
      console.error(`Rollover Plus Next: ${name} failed`, error);
      new import_obsidian20.Notice(`Rollover Plus Next: ${name} failed. Source tasks were kept unless the destination was already saved.`, 8e3);
    } finally {
      this.busy = false;
    }
  }
};
RolloverPlusNextPlugin.helpers = {
  splitSubtasks,
  parseTasks,
  parseLine,
  parseTokens,
  nextOccurrence,
  rebuildBody,
  completedLines,
  detectCommand,
  matchTask,
  matchTasks,
  buildGraph,
  tidyGraph,
  findDuplicates,
  classify,
  categorize,
  subjectId,
  topicPath,
  GRAPH_PROMPT,
  PROVIDERS,
  mergeState,
  short,
  blockGuard,
  takeBack,
  labelOf,
  checkEndpoint
};
var plugin_default = RolloverPlusNextPlugin;
module.exports = module.exports.default;
