// Date words per language. Intl (built into Obsidian) gives weekday and month names, units with their plurals,
// tomorrow, next week / month / year and "in 3 weeks" for any language. EXTRA adds only what Intl lacks.
const UNITS = ["day", "week", "month", "year"];
// The only one-letter "and" words that may join list items (SUB-01): Cyrillic и and і. Other one-letter words
// (Italian e, Spanish y, a letter in a list such as "X, Y and Z") and short words common elsewhere (Dutch en:
// "en route"; French et: "et al") are left out, as is "&" ("Research & Development" is a name).
const ONE_LETTER_AND = new Set(["и", "і"]);
// Turkish ve is Czech for "in" ("ve středu"), so it is left out too.
const AND_ELSEWHERE = new Set(["en", "et", "ve"]);
const END = "(?=\\s|$|[.,;:!?])";
const START = "(?:^|\\s)";

// on: words before a weekday or date · next: the same, but for the week after · every: words before "monday", "week", "2 weeks"
// and: joins weekdays · phrases: {repeat rule: other ways to say it} · days: other forms, Sunday first
// habit: "on mondays", Sunday first · offsets: {"1 week": words} · ahead: other words that start "in 3 days"
// monthDay: regex for "every 15th", with the number as its group
const EXTRA = {
  en: {
    on: "on", next: "next", every: "every|each", and: "and|&",
    phrases: {
      "every day": "daily", "every week": "weekly", "every month": "monthly", "every year": "yearly|annually", "every 2 weeks": "biweekly|fortnightly|every other week|every second week",
      "every weekday": "every weekday|every workday|on weekdays|weekdays", "every saturday": "every weekend",
      "every 2 days": "every other day|every second day", "every 2 months": "every other month|every second month", "every 2 years": "every other year",
      "every 3 months": "quarterly|every quarter",
    },
    days: ["sun", "mon", "tue|tues", "wed", "thu|thur|thurs", "fri", "sat"],
    habit: ["on sundays", "on mondays", "on tuesdays", "on wednesdays", "on thursdays", "on fridays", "on saturdays"],
    months: ["jan", "feb", "mar", "apr", "", "jun", "jul", "aug", "sep|sept", "oct", "nov", "dec"],
    offsets: { "1 day": "tmrw", "2 day": "day after tomorrow|overmorrow", "1 week": "next-week|in a week", "1 month": "next-month|in a month", "1 year": "next-year|in a year" },
    monthDay: "every\\s+(?:month\\s+on\\s+)?(?:the\\s+)?(\\d{1,2})(?:st|nd|rd|th)(?:\\s+of\\s+(?:the|every|each)\\s+month)?|every\\s+month\\s+on\\s+(?:the\\s+)?(\\d{1,2})",
  },
  ru: {
    on: "в|во", every: "каждый|каждую|каждое|каждые|каждых", and: "и",
    phrases: {
      "every day": "ежедневно", "every week": "еженедельно|каждую неделю", "every month": "ежемесячно", "every year": "ежегодно",
      "every weekday": "по будням|каждый будний день", "every saturday": "каждые выходные|по выходным", "every 3 months": "ежеквартально|каждый квартал",
    },
    days: ["", "", "", "среду", "", "пятницу", "субботу"],
    habit: ["по воскресеньям", "по понедельникам", "по вторникам", "по средам", "по четвергам", "по пятницам", "по субботам"],
    offsets: { "1 week": "через неделю", "1 month": "через месяц", "1 year": "через год" },
    monthDay: "кажд(?:ое|ого)\\s+(\\d{1,2})(?:-?(?:е|го))?\\s+числ[оа]",
  },
  uk: {
    on: "в|у|на", every: "кожен|кожного|кожну|кожної|кожний|кожне|кожні|кожних|що", and: "і|й|та",
    phrases: {
      "every day": "щодня|кожного дня", "every week": "щотижня|кожного тижня", "every month": "щомісяця|кожного місяця", "every year": "щороку|кожного року",
      "every weekday": "по буднях|кожного буднього дня|у будні", "every saturday": "кожні вихідні|по вихідних", "every 3 months": "щокварталу",
    },
    days: ["неділю|неділі", "понеділка", "вівторка", "середу|середи", "четверга", "п'ятницю|п'ятниці", "суботу|суботи"],
    habit: ["щонеділі", "щопонеділка", "щовівторка", "щосереди", "щочетверга", "щоп'ятниці", "щосуботи"],
    offsets: { "1 week": "через тиждень|за тиждень", "1 month": "через місяць|за місяць", "1 year": "через рік|за рік" }, ahead: "за",
    monthDay: "кожн(?:е|ого)\\s+(\\d{1,2})(?:-?(?:е|го))?\\s+числ[оа]",
  },
  pl: {
    on: "w|we", every: "każdy|każdą|każde|w każdy|w każdą|w każde|co", and: "i|oraz",
    phrases: {
      "every day": "codziennie|każdego dnia", "every week": "tygodniowo|każdego tygodnia", "every month": "miesięcznie|każdego miesiąca", "every year": "rocznie|każdego roku|corocznie",
      "every weekday": "w dni robocze|w każdy dzień roboczy", "every saturday": "w każdy weekend|co weekend", "every 3 months": "kwartalnie|co kwartał",
    },
    days: ["niedzielę|niedzieli", "poniedziałku", "wtorku", "środę|środy", "czwartku", "piątku", "sobotę|soboty"],
    habit: ["w niedziele", "w poniedziałki", "we wtorki", "w środy", "w czwartki", "w piątki", "w soboty"],
    offsets: { "0 day": "dziś", "1 week": "za tydzień", "1 month": "za miesiąc", "1 year": "za rok" },
    monthDay: "każdego\\s+(\\d{1,2})(?:-?go)?(?:\\s+dnia\\s+miesiąca)?",
  },
  he: {
    on: "ביום", every: "כל|כל יום",
    phrases: { "every day": "יומי", "every week": "שבועי", "every month": "חודשי", "every year": "שנתי", "every 2 days": "כל יומיים", "every 2 weeks": "כל שבועיים", "every 2 months": "כל חודשיים", "every weekday": "כל יום חול" },
    offsets: { "1 week": "בשבוע הבא|בעוד שבוע", "2 week": "בעוד שבועיים", "1 month": "בחודש הבא|בעוד חודש", "2 month": "בעוד חודשיים", "1 year": "בשנה הבאה|בעוד שנה" },
    monthDay: "כל\\s+(\\d{1,2})\\s+(?:לחודש|בחודש)",
  },
  es: {
    on: "el", every: "cada", and: "y",
    phrases: {
      "every day": "diario|diariamente|todos los días", "every week": "semanal|todas las semanas", "every month": "mensual|todos los meses", "every year": "anual|todos los años",
      "every weekday": "cada día laborable|de lunes a viernes", "every saturday": "cada fin de semana",
    },
    days: ["", "", "", "miercoles", "", "", "sabado"],
    habit: ["los domingos", "los lunes", "los martes", "los miércoles", "los jueves", "los viernes", "los sábados"],
    offsets: { "1 day": "manana", "1 week": "próxima semana|en una semana", "1 month": "en un mes", "1 year": "en un año" }, ahead: "en",
    monthDay: "(?:cada\\s+día|el\\s+día)\\s+(\\d{1,2})\\s+de\\s+cada\\s+mes|cada\\s+día\\s+(\\d{1,2})",
  },
  de: {
    on: "am", every: "jeden|jede|jedes|alle", and: "und",
    phrases: { "every day": "täglich", "every week": "wöchentlich", "every month": "monatlich", "every year": "jährlich", "every weekday": "werktags|jeden werktag", "every saturday": "jedes wochenende", "every 3 months": "vierteljährlich|jedes quartal" },
    habit: ["sonntags", "montags", "dienstags", "mittwochs", "donnerstags", "freitags", "samstags"],
    offsets: { "1 week": "in einer woche", "1 month": "in einem monat", "1 year": "in einem jahr" },
    monthDay: "jeden\\s+(\\d{1,2})\\.(?:\\s+(?:des|im)\\s+monats?)?",
  },
  fr: {
    on: "le", every: "chaque|tous les|toutes les", and: "et",
    phrases: {
      "every day": "quotidiennement|tous les jours", "every week": "hebdomadairement|toutes les semaines", "every month": "mensuellement|tous les mois", "every year": "annuellement|chaque année|tous les ans",
      "every weekday": "chaque jour ouvré|du lundi au vendredi", "every saturday": "chaque week-end|tous les week-ends",
    },
    habit: ["tous les dimanches", "tous les lundis", "tous les mardis", "tous les mercredis", "tous les jeudis", "tous les vendredis", "tous les samedis"],
    offsets: { "1 week": "dans une semaine", "1 month": "dans un mois", "1 year": "dans un an" },
    monthDay: "(?:tous\\s+les|le)\\s+(\\d{1,2})\\s+(?:du|de\\s+chaque)\\s+mois",
  },
  it: { on: "di|il", every: "ogni", and: "e" },
  pt: { on: "na|no|em", every: "cada|todo|toda|todos os|todas as", and: "e", days: ["", "segunda", "terça", "quarta", "quinta", "sexta", ""] },
  nl: { on: "op", every: "elke|elk|iedere|ieder", and: "en" },
  cs: { on: "v|ve", every: "každý|každou|každé|každých", and: "a", days: ["neděli", "", "", "středu", "", "", "sobotu"] },
  sv: { on: "på", every: "varje|var", and: "och", phrases: { "every day": "varje dag|dagligen" } },
  tr: { every: "her", and: "ve" },
};
export const DATE_LANGUAGES = "en, ru, uk, pl, he, es, de, fr"; // on by default

export const normWord = (s) => String(s).toLowerCase().replace(/[ʼ’]/g, "'").replace(/\s+/g, " ").trim();
const split = (words) => (words ? words.split("|") : []);
const alt = (words) => [...new Set(words)].filter(Boolean).sort((a, b) => b.length - a.length)
  .map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/ /g, "\\s+")).join("|");
const find = (pattern) => new RegExp(`${START}${pattern}${END}`, "iu");
const spaced = (words) => (words.length ? `(?:${alt(words)})\\s+` : "");

const cache = new Map();

// Maps of word → value, and the regexes that find the words in a text.
export function dateWords(languages = DATE_LANGUAGES) {
  if (!cache.has(languages)) cache.set(languages, build(languages));
  return cache.get(languages);
}

function build(languages) {
  const words = { weekdays: new Map(), months: new Map(), offsets: new Map(), repeats: new Map(), ahead: [], everyN: [], monthDay: [] };
  const all = { on: [], next: [], every: [], and: [] };
  const habits = [];
  const add = (map, list, value) => list.forEach((w) => { if (w && !map.has(normWord(w))) map.set(normWord(w), value); });

  for (const lang of new Set(["en", ...languages.split(",").map((l) => l.trim().toLowerCase()).filter(Boolean)])) {
    let relative, count, weekday, month;
    try {
      relative = new Intl.RelativeTimeFormat(lang, { numeric: "auto" });
      count = new Intl.RelativeTimeFormat(lang, { numeric: "always" });
      weekday = new Intl.DateTimeFormat(lang, { weekday: "long", timeZone: "UTC" });
      month = new Intl.DateTimeFormat(lang, { day: "numeric", month: "long", timeZone: "UTC" }); // with a day: "15 марта", not "март"
    } catch { continue; } // not a language code
    const extra = EXTRA[lang] || {};
    for (const key of Object.keys(all)) all[key].push(...split(extra[key]));

    for (let d = 0; d < 7; d++) { // 2023-01-01 was a Sunday
      add(words.weekdays, [weekday.format(Date.UTC(2023, 0, 1 + d)).replace(/^יום /u, ""), ...split(extra.days?.[d])], d);
    }
    for (let m = 0; m < 12; m++) {
      add(words.months, [month.formatToParts(Date.UTC(2023, m, 15)).find((p) => p.type === "month")?.value, ...split(extra.months?.[m])], m);
    }
    for (const [n, unit] of [[0, "day"], [1, "day"], [2, "day"], [1, "week"], [1, "month"], [1, "year"]]) {
      const word = relative.format(n, unit);
      if (!/\d/.test(word)) add(words.offsets, [word], { n, unit });
    }
    for (const [key, list] of Object.entries(extra.offsets || {})) add(words.offsets, split(list), { n: parseInt(key, 10), unit: key.split(" ")[1] });

    for (const [rule, list] of Object.entries(extra.phrases || {})) add(words.repeats, split(list), rule);
    (extra.habit || []).forEach((word, d) => { habits.push(normWord(word)); add(words.repeats, [word], `every ${DAY_NAMES[d]}`); });
    const every = split(extra.every);
    for (const unit of UNITS) {
      const forms = [1, 2, 3, 5, 21].map((n) => normWord(new Intl.NumberFormat(lang, { style: "unit", unit, unitDisplay: "long" }).format(n)).match(/^(\d+) ([^\d()]+)$/u));
      if (forms[0]) add(words.repeats, every.map((e) => `${e} ${forms[0][2]}`), `every ${unit}`);
      if (every.length) words.everyN.push({ unit, re: find(`(?:${alt(every)})\\s+(\\d{1,3})\\s+(?:${alt(forms.map((f) => f?.[2]))})`) });
      // "in 3 days": the words around the number, for every plural form
      const around = [1, 2, 3, 5, 21].map((n) => normWord(count.format(n, unit)).match(/^([^\d()]*?) ?\d+ ([^\d()]+)$/u)).filter(Boolean);
      if (around.length) {
        words.ahead.push({ unit, re: find(`${spaced([...around.map((m) => m[1]).filter(Boolean), ...split(extra.ahead)])}(\\d{1,3})\\s+(?:${alt(around.map((m) => m[2]))})`) });
      }
    }
    if (extra.monthDay) words.monthDay.push(find(`(?:${extra.monthDay})`));
  }

  const days = `(?:${alt(words.weekdays.keys())})`;
  const months = `(${alt(words.months.keys())})`;
  const join = `\\s+(?:${alt(all.and)})\\s+`;
  return {
    ...words,
    dayRe: new RegExp(`(?:^|[\\s,])(${alt(words.weekdays.keys())})(?=$|[\\s,])`, "giu"),
    offsetRe: find(`(${alt(words.offsets.keys())})`),
    // Phrases ("every day") and habits ("montags"). Other single words, such as "weekly" or "diario", need an @.
    repeatRe: find(`(${alt([...words.repeats.keys()].filter((w) => w.includes(" ") || habits.includes(w)))})`),
    // "and" as a whole word, for SUB-01 (#185): joins the items of a list after a colon. One-letter words are left
    // out unless listed in ONE_LETTER_AND (a Czech "a" would split "order a carpet", a Polish "i" would split "I will").
    andRe: new RegExp(`(?:^|\\s+)(?:${alt(all.and.filter((w) => (w.length > 1 ? !AND_ELSEWHERE.has(w) : ONE_LETTER_AND.has(w))))})(?:\\s+|$)`, "iu"),
    onRe: find(`(?:${alt(all.on)})\\s+(${days})`),
    nextRe: find(`(?:${alt(all.next)})\\s+(${days})`),
    // "every monday", "every monday and friday", "every monday, wednesday and friday"
    everyRe: find(`(?:${alt(all.every)})\\s+(${days}(?:(?:\\s*,\\s*${days})*${join}${days})?)`),
    // "15 march", "on the 15th of march 2027", "15 de marzo", "15. März"
    dayMonthRe: find(`(?:(?:${alt(all.on)})\\s+)?(?:the\\s+)?(\\d{1,2})(?:st|nd|rd|th|\\.|-?го)?\\s+(?:of\\s+|de\\s+|ב)?${months}(?:\\s+(?:de\\s+)?(\\d{4}))?`),
    // "march 15" only before the end, punctuation or a year: "may 5 people come" is not a date
    monthDayRe: new RegExp(`${START}(?:on\\s+)?${months}\\s+(\\d{1,2})(?:(?:st|nd|rd|th)(?=\\s|$|[.,;:!?])|(?=\\s*$|[.,;:!?]|,?\\s+\\d{4}(?!\\d)))(?:,?\\s+(\\d{4})(?!\\d))?`, "iu"),
  };
}

export const DAY_NAMES = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
