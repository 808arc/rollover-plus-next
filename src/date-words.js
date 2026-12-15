// Date words per language. Intl (built into Obsidian) gives weekday names, today / tomorrow / the day after,
// "next week" and "in 3 days" for any language. EXTRA adds only what Intl lacks; a language without an entry still works.
const UNITS = ["day", "week", "month", "year"];
const LETTER_END = "(?=\\s|$|[.,;:!?])";

// on: words before a weekday · next: the same, but for the week after · every: words before a repeating weekday
// repeat: [daily, weekly, monthly, yearly] · days: other forms, Sunday first · offsets: {days from today: words}
// inDays: other words that can start "in 3 days"
const EXTRA = {
  en: {
    on: "on", next: "next", every: "every|each", repeat: ["daily|every day", "weekly|every week", "monthly|every month", "yearly|every year"],
    days: ["sun", "mon", "tue|tues", "wed", "thu|thur|thurs", "fri", "sat"],
    offsets: { 1: "tmrw", 2: "day after tomorrow|overmorrow", 7: "next-week" },
  },
  ru: {
    on: "в|во", every: "каждый|каждую|каждое",
    repeat: ["ежедневно|каждый день", "еженедельно|каждую неделю", "ежемесячно|каждый месяц", "ежегодно|каждый год"],
    days: ["", "", "", "среду", "", "пятницу", "субботу"],
  },
  uk: {
    on: "в|у|на", every: "кожен|кожного|кожну|кожної",
    repeat: ["щодня|кожного дня", "щотижня|кожного тижня", "щомісяця|кожного місяця", "щороку|кожного року"],
    days: ["неділю|неділі", "понеділка", "вівторка", "середу|середи", "четверга", "п'ятницю|п'ятниці", "суботу|суботи"],
    inDays: "за",
  },
  pl: {
    on: "w|we", every: "każdy|każdą|każde|w każdy|w każdą",
    repeat: ["codziennie|każdego dnia", "tygodniowo|co tydzień|każdego tygodnia", "miesięcznie|co miesiąc", "rocznie|co rok"],
    days: ["niedzielę|niedzieli", "poniedziałku", "wtorku", "środę|środy", "czwartku", "piątku", "sobotę|soboty"],
    offsets: { 0: "dziś" },
  },
  he: { on: "ביום", every: "כל|כל יום", repeat: ["יומי|כל יום", "שבועי|כל שבוע", "חודשי|כל חודש", "שנתי|כל שנה"], offsets: { 7: "בשבוע הבא" } },
  es: {
    on: "el", every: "cada", repeat: ["diario|todos los días|cada día", "semanal|cada semana", "mensual|cada mes", "anual|cada año"],
    days: ["", "", "", "miercoles", "", "", "sabado"], offsets: { 1: "manana", 7: "próxima semana" }, inDays: "en",
  },
  de: {
    on: "am", every: "jeden",
    repeat: ["täglich|jeden tag", "wöchentlich|jede woche", "monatlich|jeden monat", "jährlich|jedes jahr"],
  },
  fr: {
    on: "le", every: "chaque",
    repeat: ["quotidiennement|tous les jours|chaque jour", "hebdomadairement|chaque semaine", "mensuellement|chaque mois", "annuellement|chaque année"],
  },
};
export const DATE_LANGUAGES = Object.keys(EXTRA).join(", ");

export const normWord = (s) => String(s).toLowerCase().replace(/[ʼ’]/g, "'").replace(/\s+/g, " ").trim();
const split = (words) => (words ? words.split("|") : []);
const alt = (words) => [...new Set(words)].sort((a, b) => b.length - a.length)
  .map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/ /g, "\\s+")).join("|");
const after = (prefixes, body) => (prefixes.length ? new RegExp(`(?:^|\\s)(${alt(prefixes)})\\s+(${body})${LETTER_END}`, "iu") : null);

const cache = new Map();

// {weekdays, offsets, repeats: Maps of word → value, and the regexes that find those words without @}
export function dateWords(languages = DATE_LANGUAGES) {
  if (!cache.has(languages)) cache.set(languages, build(languages));
  return cache.get(languages);
}

function build(languages) {
  const weekdays = new Map();
  const offsets = new Map();
  const repeats = new Map();
  const on = [];
  const next = [];
  const every = [];
  const inDays = [];
  const add = (map, words, value) => words.forEach((w) => { if (w && !map.has(normWord(w))) map.set(normWord(w), value); });

  for (const lang of new Set(["en", ...languages.split(",").map((l) => l.trim()).filter(Boolean)])) {
    let relative, count, weekday;
    try {
      relative = new Intl.RelativeTimeFormat(lang, { numeric: "auto" });
      count = new Intl.RelativeTimeFormat(lang, { numeric: "always" });
      weekday = new Intl.DateTimeFormat(lang, { weekday: "long", timeZone: "UTC" });
    } catch { continue; } // not a language code
    const extra = EXTRA[lang] || {};

    for (let d = 0; d < 7; d++) { // 2023-01-01 was a Sunday
      add(weekdays, [weekday.format(Date.UTC(2023, 0, 1 + d)).replace(/^יום /u, ""), ...split(extra.days?.[d])], d);
    }
    for (const [n, word] of [[0, relative.format(0, "day")], [1, relative.format(1, "day")], [2, relative.format(2, "day")], [7, relative.format(1, "week")]]) {
      add(offsets, [/\d/.test(word) ? "" : word, ...split(extra.offsets?.[n])], n);
    }
    // "in 3 days": the words around the number, for every plural form
    const around = [1, 2, 3, 5, 21].map((n) => normWord(count.format(n, "day")).match(/^([^\d()]+) \d+ ([^\d()]+)$/u)).filter(Boolean);
    if (around.length) {
      inDays.push(new RegExp(`(?:^|\\s)(?:${alt([...around.map((m) => m[1]), ...split(extra.inDays)])})\\s+(\\d{1,4})\\s+(?:${alt(around.map((m) => m[2]))})${LETTER_END}`, "iu"));
    }
    UNITS.forEach((unit, i) => add(repeats, split(extra.repeat?.[i]), unit));
    on.push(...split(extra.on));
    next.push(...split(extra.next));
    every.push(...split(extra.every));
  }

  const days = alt(weekdays.keys());
  const anywhere = (map) => new RegExp(`(?:^|\\s)(${alt(map.keys())})${LETTER_END}`, "iu");
  return {
    weekdays, offsets, repeats, inDays,
    offsetRe: anywhere(offsets),
    // Only phrases ("every day"): single words such as "weekly" or "diario" need an @.
    repeatRe: anywhere(new Map([...repeats].filter(([w]) => w.includes(" ")))),
    onRe: after(on, days), nextRe: after(next, days), everyRe: after(every, days),
  };
}
