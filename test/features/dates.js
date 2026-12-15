// Feature tests: date words in every language, repeat rules and next occurrences. Run alone with `node test/features/dates.js`.
const { run, assert, Plugin, parseTokens, nextOccurrence, rebuildBody, TODAY, R, DAYS } = require("./_helpers");

run("features/dates", async (t) => {
  for (const [input, want] of [
    ["dentist next tuesday", { title: "dentist", scheduled: "2026-12-22" }],
    ["pan mañana", { title: "pan", scheduled: "2026-12-14" }],
    ["banco el viernes", { title: "banco", scheduled: "2026-12-18" }],
    ["pagar en 3 días", { title: "pagar", scheduled: "2026-12-16" }],
    ["pagar dentro de 3 días", { title: "pagar", scheduled: "2026-12-16" }],
    ["Brot übermorgen", { title: "Brot", scheduled: "2026-12-15" }],
    ["Zahnarzt am Freitag", { title: "Zahnarzt", scheduled: "2026-12-18" }],
    ["Bericht in 3 Tagen", { title: "Bericht", scheduled: "2026-12-16" }],
    ["sport jeden Montag", { title: "sport", repeat: "every monday" }],
    ["pain demain", { title: "pain", scheduled: "2026-12-14" }],
    ["poste aujourd’hui", { title: "poste", scheduled: "2026-12-13" }],
    ["sport chaque lundi", { title: "sport", repeat: "every monday" }],
    ["в среду врач", { title: "врач", scheduled: "2026-12-16" }],
    ["звіт за 3 дні", { title: "звіт", scheduled: "2026-12-16" }],
    ["כל יום שני ספורט", { title: "ספורט", repeat: "every monday" }],
    ["tea @in3d", { title: "tea", scheduled: "2026-12-16" }],
    ["fix @constructor", { title: "fix @constructor", changed: false }],
    ["write weekly report", { title: "write weekly report", changed: false }],
  ]) {
    await t(`date words: ${input}`, () => {
      const got = parseTokens(input, R);
      for (const [k, v] of Object.entries(want)) assert.strictEqual(got[k], v, `${k}: ${JSON.stringify(got)}`);
    });
  }
  await t("every weekday name, in every language", () => {
    const rows = {
      en: ["every", "sunday monday tuesday wednesday thursday friday saturday"],
      ru: ["", "каждое_воскресенье каждый_понедельник каждый_вторник каждую_среду каждый_четверг каждую_пятницу каждую_субботу"],
      uk: ["", "кожної_неділі кожного_понеділка кожного_вівторка кожної_середи кожного_четверга кожної_п’ятниці кожної_суботи"],
      pl: ["", "w_każdą_niedzielę w_każdy_poniedziałek w_każdy_wtorek w_każdą_środę w_każdy_czwartek w_każdy_piątek w_każdą_sobotę"],
      he: ["כל יום", "ראשון שני שלישי רביעי חמישי שישי שבת"],
      es: ["cada", "domingo lunes martes miércoles jueves viernes sábado"],
      de: ["jeden", "Sonntag Montag Dienstag Mittwoch Donnerstag Freitag Samstag"],
      fr: ["chaque", "dimanche lundi mardi mercredi jeudi vendredi samedi"],
      it: ["ogni", "domenica lunedì martedì mercoledì giovedì venerdì sabato"],
      cs: ["", "každou_neděli každé_pondělí každé_úterý každou_středu každý_čtvrtek každý_pátek každou_sobotu"],
    };
    for (const [lang, [every, days]] of Object.entries(rows)) {
      days.split(" ").forEach((d, i) => {
        const got = parseTokens(`x ${every} ${d.replace(/_/g, " ")}`, R, { languages: lang });
        assert.deepStrictEqual([got.title, got.repeat], ["x", `every ${DAYS[i]}`], `${lang} ${d}`);
      });
    }
  });
  await t("every day, week, month and year, also by number", () => {
    const rows = {
      en: "every day|every week|every month|every year|every 2 weeks|every 3 months",
      ru: "каждый день|каждую неделю|каждый месяц|каждый год|каждые 2 недели|каждые 3 месяца",
      uk: "кожен день|кожного тижня|кожного місяця|кожного року|кожні 2 тижні|кожні 3 місяці",
      pl: "każdego dnia|co tydzień|co miesiąc|co rok|co 2 tygodnie|co 3 miesiące",
      he: "כל יום|כל שבוע|כל חודש|כל שנה|כל שבועיים|כל 3 חודשים",
      es: "cada día|cada semana|cada mes|cada año|cada 2 semanas|cada 3 meses",
      de: "jeden Tag|jede Woche|jeden Monat|jedes Jahr|alle 2 Wochen|alle 3 Monate",
      fr: "chaque jour|chaque semaine|chaque mois|chaque année|toutes les 2 semaines|tous les 3 mois",
      it: "ogni giorno|ogni settimana|ogni mese|ogni anno|ogni 2 settimane|ogni 3 mesi",
      pt: "cada dia|cada semana|cada mês|cada ano|cada 2 semanas|cada 3 meses",
      nl: "elke dag|elke week|elke maand|elk jaar|elke 2 weken|elke 3 maanden",
      sv: "varje dag|varje vecka|varje månad|varje år|var 2 veckor|var 3 månader",
      tr: "her gün|her hafta|her ay|her yıl|her 2 hafta|her 3 ay",
    };
    for (const [lang, list] of Object.entries(rows)) {
      const got = list.split("|").map((p) => { const r = parseTokens(`x ${p}`, R, { languages: lang }); return r.title === "x" ? r.repeat : `${p}: ${JSON.stringify(r)}`; });
      assert.deepStrictEqual(got, ["every day", "every week", "every month", "every year", "every 2 weeks", "every 3 months"], lang);
    }
  });
  await t("in N weeks, months, years and next week, month, year", () => {
    const rows = {
      en: "in 2 weeks|in 3 months|in 2 years|next week|next month|next year",
      ru: "через 2 недели|через 3 месяца|через 2 года|на следующей неделе|в следующем месяце|в следующем году",
      uk: "через 2 тижні|за 3 місяці|через 2 роки|наступного тижня|наступного місяця|наступного року",
      pl: "za 2 tygodnie|za 3 miesiące|za 2 lata|w przyszłym tygodniu|w przyszłym miesiącu|w przyszłym roku",
      he: "בעוד שבועיים|בעוד 3 חודשים|בעוד 2 שנים|בשבוע הבא|בחודש הבא|בשנה הבאה",
      es: "en 2 semanas|en 3 meses|en 2 años|la próxima semana|el próximo mes|el próximo año",
      de: "in 2 Wochen|in 3 Monaten|in 2 Jahren|nächste Woche|nächsten Monat|nächstes Jahr",
      fr: "dans 2 semaines|dans 3 mois|dans 2 ans|la semaine prochaine|le mois prochain|l’année prochaine",
      tr: "2 hafta sonra|3 ay sonra|2 yıl sonra|gelecek hafta|gelecek ay|gelecek yıl",
    };
    for (const [lang, list] of Object.entries(rows)) {
      const got = list.split("|").map((p) => { const r = parseTokens(`x ${p}`, R, { languages: lang }); return r.title === "x" ? r.scheduled : `${p}: ${JSON.stringify(r)}`; });
      assert.deepStrictEqual(got, ["2026-12-27", "2027-03-13", "2028-12-13", "2026-12-20", "2027-01-13", "2027-12-13"], lang);
    }
  });
  for (const [input, want] of [
    ["gym every monday and thursday", { title: "gym", repeat: "every monday and thursday" }],
    ["gym every monday, wednesday and friday", { title: "gym", repeat: "every monday, wednesday and friday" }],
    ["спорт каждый понедельник и среду", { title: "спорт", repeat: "every monday and wednesday" }],
    ["standup every weekday", { title: "standup", repeat: "every weekday" }],
    ["зарядка по будням", { title: "зарядка", repeat: "every weekday" }],
    ["trash on mondays", { title: "trash", repeat: "every monday" }],
    ["rent every 15th", { title: "rent", repeat: "every month on the 15th" }],
    ["rent every month on 1", { title: "rent", repeat: "every month on the 1st" }],
    ["оренда кожного 5 числа", { title: "оренда", repeat: "every month on the 5th" }],
    ["call every other week", { title: "call", repeat: "every 2 weeks" }],
    ["report @quarterly", { title: "report", repeat: "every 3 months" }],
    ["tax 15 march", { title: "tax", scheduled: "2027-03-15" }],
    ["tax on march 15th", { title: "tax", scheduled: "2027-03-15" }],
    ["tax dec 20", { title: "tax", scheduled: "2026-12-20" }],
    ["отчёт 15 марта", { title: "отчёт", scheduled: "2027-03-15" }],
    ["raport 15 marca 2028", { title: "raport", scheduled: "2028-03-15" }],
    ["Steuer am 15. März", { title: "Steuer", scheduled: "2027-03-15" }],
    ["impuesto 15 de marzo", { title: "impuesto", scheduled: "2027-03-15" }],
    ["מס 15 במרץ", { title: "מס", scheduled: "2027-03-15" }],
    ["birthday every year on march 15", { title: "birthday", repeat: "every year", scheduled: "2027-03-15" }],
    ["trip @in2w", { title: "trip", scheduled: "2026-12-27" }],
    ["trip @in3m", { title: "trip", scheduled: "2027-03-13" }],
    ["may 5 people come", { title: "may 5 people come", changed: false }],
    ["party 31 february", { title: "party 31 february", changed: false }],
    ["run every 0 days", { title: "run every 0 days", changed: false }],
    ["buy 2 months supply", { title: "buy 2 months supply", changed: false }],
  ]) {
    await t(`dates: ${input}`, () => {
      const got = parseTokens(input, R);
      for (const [k, v] of Object.entries(want)) assert.strictEqual(got[k], v, `${k}: ${JSON.stringify(got)}`);
      if (got.repeat) assert.ok(nextOccurrence(R, got.repeat) > R, "the repeat has a next date");
    });
  }
  await t("next dates for the new repeats", () => {
    const next = (r, from = R) => nextOccurrence(from, r);
    assert.deepStrictEqual([next("every monday and thursday"), next("every monday and thursday", "2026-12-14")], ["2026-12-14", "2026-12-17"]);
    assert.deepStrictEqual([next("every weekday"), next("every weekday", "2026-12-18")], ["2026-12-14", "2026-12-21"]);
    assert.deepStrictEqual([next("every month on the 15th"), next("every month on the 15th", "2026-12-15")], ["2026-12-15", "2027-01-15"]);
    assert.deepStrictEqual([next("every month on the 31st", "2027-01-31"), next("every month on the 31st", "2027-02-28")], ["2027-02-28", "2027-03-31"]);
    assert.deepStrictEqual([next("every month on the 40th"), next("every blue moon"), next("every 0 days")], [null, null, null]);
  });
  await t("date words: any Intl language can be added, unlisted ones are ignored", () => {
    assert.strictEqual(parseTokens("pane domani", R).changed, false);
    assert.strictEqual(parseTokens("pane domani", R, { languages: "it" }).scheduled, "2026-12-14");
    assert.strictEqual(parseTokens("chleba za 3 dny", R, { languages: "cs, not a code" }).scheduled, "2026-12-16");
    assert.strictEqual(parseTokens("pan mañana", R, { languages: "en" }).changed, false);
    assert.strictEqual(parseTokens("milk tomorrow", R, { languages: "it" }).scheduled, "2026-12-14");
  });
  await t("date words: implicit off keeps @ only", () => {
    assert.strictEqual(parseTokens("milk tomorrow", R, { implicit: false }).changed, false);
    assert.strictEqual(parseTokens("milk @tomorrow", R, { implicit: false }).scheduled, "2026-12-14");
  });
  await t("repeat forms from older versions", () => {
    assert.strictEqual(nextOccurrence(R, "daily"), "2026-12-14");
    assert.strictEqual(nextOccurrence(R, "weekly"), "2026-12-20");
    assert.strictEqual(nextOccurrence(R, "weekly:5"), "2026-12-18");
  });
  await t("rebuildBody keeps comments and Tasks dates", () => {
    assert.strictEqual(rebuildBody("a %%note%% 📅 2026-12-20 [id:: 1] ^x", "b", { priority: "high" }), "b [priority:: high] [id:: 1] %%note%% 📅 2026-12-20 ^x");
  });
  await t("repeat: a scheduled value that is not a date counts from today", () => {
    const { completedLines, parseLine, nextOccurrence } = Plugin.helpers;
    for (const repeat of ["every month on the 15th", "every monday"]) {
      const next = completedLines(parseLine(`- [ ] pay rent [repeat:: ${repeat}] [scheduled:: tomorrow]`, 0, "xX-"), TODAY, true)[1];
      assert.ok(next.includes(`[scheduled:: ${nextOccurrence(TODAY, repeat)}]`), next);
    }
    assert.strictEqual(nextOccurrence("tomorrow", "every month on the 15th"), null);
  });
});
