// Tests for the features added in 5.3: languages, commands, graph, LLM, inline edit and the new switches.
const assert = require("assert");
const Module = require("module");
const path = require("path");
const { obsidian, makeApp, notices } = require("./mock-obsidian");
const load = Module._load;
Module._load = function (req, ...rest) { return req === "obsidian" ? obsidian : load.call(this, req, ...rest); };
const Plugin = require(path.join(__dirname, "..", "main.js"));
const { parseTokens, nextOccurrence, rebuildBody, detectCommand, matchTask, buildGraph, categorize: categorizeT } = Plugin.helpers;
const D = (n) => obsidian.moment().add(n, "day").format("YYYY-MM-DD");
const TODAY = D(0);
const tick = (ms = 40) => new Promise((r) => setTimeout(r, ms));
const TF = "RolloverPlus/Tasks.md";
const NOTE = `Journal/${TODAY}.md`;
console.warn = () => {};

let pass = 0, fail = 0;
async function t(name, fn) {
  try { await fn(); pass++; }
  catch (e) { fail++; console.log("FAIL", name, "\n  ", String(e?.stack).split("\n").slice(0, 9).join("\n   ")); }
}

function fakeEditor(lines) {
  const ed = {
    cursor: { line: 0, ch: 0 },
    getLine: (n) => lines[n] ?? "",
    lineCount: () => lines.length,
    getValue: () => lines.join("\n"),
    getCursor: () => ed.cursor,
    offsetToPos(off) { const b = lines.join("\n").slice(0, off).split("\n"); return { line: b.length - 1, ch: b.at(-1).length }; },
    replaceRange(text, from, to = from) {
      const src = lines.join("\n");
      const off = (p) => lines.slice(0, p.line).reduce((s, l) => s + l.length + 1, 0) + p.ch;
      lines.splice(0, lines.length, ...(src.slice(0, off(from)) + text + src.slice(off(to))).split("\n"));
    },
  };
  return ed;
}

async function setup(tasks = "## Tasks\n", data = null) {
  const app = makeApp("Journal");
  await app.vault.createFolder("Journal");
  await app.vault.createFolder("RolloverPlus");
  await app.vault.create(TF, tasks);
  await app.vault.create(NOTE, "");
  const plugin = new Plugin(app, { id: "rollover-plus-next" });
  plugin._data = data;
  await plugin.onload();
  const el = document.body.createDiv();
  await plugin.processors["rollover-plus"]("", el, {});
  const type = async (p, lines) => {
    const file = app.vault.getAbstractFileByPath(p);
    app.vault.set(p, lines.join("\n"));
    const editor = fakeEditor(lines);
    app.workspace.emit("editor-change", editor, { file });
    lines.push(""); editor.cursor = { line: lines.length - 1, ch: 0 };
    app.workspace.emit("editor-change", editor, { file });
    await tick();
    return lines;
  };
  return { app, plugin, el, type, get: (p) => app.vault.get(p), tasks: () => app.vault.get(TF) };
}
const tickBox = async (cb, on = true) => { cb.checked = on; cb.dispatchEvent(new window.Event("change")); await tick(); };
const reply = (json, status = 200) => { obsidian.requestUrl = async (req) => { reply.calls.push(req); return { status, json }; }; reply.calls = []; };

(async () => {
  const R = "2026-12-13"; // Sunday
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
  const DAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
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

  await t("commands: detect", () => {
    assert.deepStrictEqual(detectCommand("cancel dentist", R), { mode: "cancel", query: "dentist" });
    assert.deepStrictEqual(detectCommand("move notes to folder to friday", R), { mode: "move", query: "notes to folder", date: "2026-12-18" });
    assert.deepStrictEqual(detectCommand("перенеси врача на завтра", R), { mode: "move", query: "врача", date: "2026-12-14" });
    assert.deepStrictEqual(detectCommand("przenieś raport na piątek", R), { mode: "move", query: "raport", date: "2026-12-18" });
    assert.strictEqual(detectCommand("move boxes to garage", R), null);
    assert.strictEqual(detectCommand("buy milk", R), null);
  });
  await t("commands: match needs more than half the words", () => {
    const items = [{ title: "gym" }, { title: "call the dentist" }];
    assert.strictEqual(matchTask("gym membership", items), null);
    assert.strictEqual(matchTask("dentist", items), items[1]);
  });
  await t("commands: cancel and move held tasks in the task file, undo restores both notes", async () => {
    const start = `## Tasks\n- [ ] dentist [scheduled:: ${D(5)}]\n- [ ] report [scheduled:: ${D(6)}] ^r\n`;
    const { plugin, app, type, tasks, get } = await setup(start);
    let undo;
    plugin.notify = (_, changes) => { undo = changes; };
    let lines = await type(NOTE, ["x", "- [ ] cancel dentist"]);
    assert.ok(tasks().includes(`- [-] dentist [scheduled:: ${D(5)}] [cancelled:: ${TODAY}]`), tasks());
    assert.ok(!lines.join().includes("cancel"));
    await plugin.undo(undo);
    assert.strictEqual(tasks(), start);
    assert.ok(get(NOTE).includes("- [ ] cancel dentist"));
    lines = await type(NOTE, ["x", "- [ ] move report to tomorrow"]);
    assert.ok(tasks().includes(`- [ ] report [scheduled:: ${D(1)}] ^r`) && !lines.join().includes("move"), tasks());
    await type(NOTE, ["x", "- [ ] cancel subscription"]);
    assert.ok(tasks().includes("- [ ] cancel subscription"), "no match: an ordinary task");
    app.vault.set(TF, start);
    plugin.settings.futureCommands = false;
    await type(NOTE, ["x", "- [ ] cancel dentist"]);
    assert.ok(tasks().includes("- [ ] cancel dentist") && tasks().includes(`- [ ] dentist [scheduled:: ${D(5)}]`));
  });
  await t("commands: typed in the same file as the held task", async () => {
    const { type } = await setup();
    const lines = await type(TF, ["## Tasks", `- [ ] dentist [scheduled:: ${D(5)}]`, "- [ ] move dentist to tomorrow"]);
    assert.deepStrictEqual(lines, ["## Tasks", `- [ ] dentist [scheduled:: ${D(1)}]`, ""]);
  });

  await t("queue: edit a title, dates work, priority only goes up, Escape cancels", async () => {
    const { plugin, el, tasks } = await setup("## Tasks\n- [ ] milk [priority:: high] ^m\n");
    const edit = async (value, key) => {
      const text = el.querySelector(".rp-row .rp-text");
      text.click();
      assert.strictEqual(text.getAttribute("contenteditable"), "true");
      text.textContent = value;
      plugin.refresh(); await tick();
      assert.ok(text.isConnected, "a refresh does not interrupt the edit");
      text.dispatchEvent(new window.KeyboardEvent("keydown", { key }));
      await tick();
    };
    await edit("nothing", "Escape");
    assert.strictEqual(tasks(), "## Tasks\n- [ ] milk [priority:: high] ^m\n");
    assert.strictEqual(el.querySelector(".rp-row .rp-text").textContent, "milk");
    await edit("oat milk !", "Enter");
    assert.strictEqual(tasks(), "## Tasks\n- [ ] oat milk [priority:: high] ^m\n");
    await edit("oat milk !!! @tomorrow", "Enter");
    assert.strictEqual(tasks(), `## Tasks\n- [ ] oat milk [scheduled:: ${D(1)}] [priority:: highest] ^m\n`);
    assert.ok(el.textContent.includes("Clear for today."));
    assert.ok(plugin.state.events.some((e) => e.type === "edited" && e.was === "milk"));
  });
  await t("queue: last subtask finishes the parent, undo reopens both", async () => {
    const start = "## Tasks\n- [ ] trip\n    - [ ] tickets\n    - [ ] bags\n";
    const { plugin, el, tasks } = await setup(start);
    let undo;
    plugin.notify = (_, changes) => { undo = changes; };
    await tickBox(el.querySelectorAll(".rp-sub input")[0]);
    assert.ok(tasks().includes("- [ ] trip"));
    plugin.settings.completeParent = false;
    await tickBox(el.querySelectorAll(".rp-sub input")[1]);
    assert.ok(tasks().includes("- [ ] trip"), "off: parent stays open");
    await tickBox(el.querySelectorAll(".rp-sub input")[1], false);
    plugin.settings.completeParent = true;
    const before = tasks();
    plugin.state.wins = plugin.state.wins.filter((w) => w.key !== "bags");
    await tickBox(el.querySelectorAll(".rp-sub input")[1]);
    assert.ok(tasks().includes(`- [x] trip [completion:: ${TODAY}]`), tasks());
    assert.deepStrictEqual(plugin.state.wins.map((w) => w.key), ["tickets", "bags", "trip"]);
    await plugin.undo(undo);
    assert.strictEqual(tasks(), before);
    assert.deepStrictEqual(plugin.state.wins.map((w) => w.key), ["tickets"]);
  });
  await t("queue: switches hide the wins panel, buttons, or the block", async () => {
    const { plugin, el } = await setup("## Tasks\n- [ ] a\n");
    Object.assign(plugin.settings, { winsPanel: false, queueRotation: false, dropTasks: false, inlineEditing: false });
    plugin.refresh(); await tick();
    assert.ok(el.querySelector(".rp-single") && !el.textContent.includes("Wins") && !el.querySelector(".rp-actions button"));
    el.querySelector(".rp-text").click();
    assert.ok(!el.querySelector("[contenteditable]"));
    plugin.settings.dashboard = false;
    plugin.refresh(); await tick();
    assert.strictEqual(el.childElementCount, 0);
  });
  await t("the number opens all tasks or all wins in a window that stays up to date", async () => {
    const { plugin, el, tasks } = await setup("## Tasks\n- [ ] a\n- [ ] b\n- [ ] c\n");
    for (const key of ["x", "y"]) plugin.state.wins.push({ id: key, day: TODAY, key, title: key, outcome: key, path: TF, ts: Date.now() });
    const e2 = document.body.createDiv();
    await plugin.processors["rollover-plus"]("limit: 1", e2, {});
    let modal;
    const { open } = obsidian.Modal.prototype;
    obsidian.Modal.prototype.open = function () { modal = this; document.body.append(this.contentEl); this.onOpen(); };
    obsidian.Modal.prototype.close = function () { this.onClose(); };
    const press = async (n) => { e2.querySelectorAll(".rp-more")[n].click(); await tick(); };
    const rows = (cls) => [...modal.contentEl.querySelectorAll(`${cls} .rp-text`)].map((x) => x.textContent).join();
    await press(0);
    assert.strictEqual(rows(".rp-row"), "a,b,c");
    await tickBox(modal.contentEl.querySelectorAll(".rp-row input")[1]);
    await tick();
    assert.strictEqual(rows(".rp-row"), "a,c");
    assert.ok(/\[x\] b/.test(tasks()) && el.isConnected);
    modal.contentEl.querySelector(".rp-row .rp-text").click();
    modal.close();
    assert.strictEqual(modal.contentEl.querySelector("[contenteditable='true']"), null);
    assert.ok(modal.contentEl.querySelector(".rp-row") || (await tick(), modal.contentEl.querySelector(".rp-row")), "Escape ends the edit first");
    const before = plugin.renderers.size;
    modal.close();
    assert.strictEqual(plugin.renderers.size, before - 1);
    await press(1);
    assert.strictEqual(rows(".rp-win"), "b,x,y");
    modal.close();
    obsidian.Modal.prototype.open = open;
  });
  await t("wins: those that do not fit take turns; a new one or an open one stops that", async () => {
    const at = obsidian.moment(`${TODAY} 09:05`).valueOf();
    const w = (n, day = TODAY, ts = at - n) => ({ id: `w${n}`, day, key: `k${n}`, title: `k${n}`, outcome: `k${n}`, path: TF, ts });
    const old = obsidian.moment(`${D(-1)} 14:38`);
    const { plugin, el } = await setup("## Tasks\n- [ ] a\n", { _state: { wins: [w(1), w(2), w(3), w(4), w(5), w(6, D(-1), old.valueOf())] } });
    const names = () => [...el.querySelectorAll(".rp-item:not(.is-more) .rp-win .rp-text")].map((x) => x.textContent).join();
    const when = () => [...el.querySelectorAll(".rp-item:not(.is-more) .rp-when")].map((x) => x.textContent);
    assert.strictEqual(names(), "k1,k2,k3,k4");
    assert.deepStrictEqual(when(), Array(4).fill("09:04"));
    plugin.autoTurnWins();
    assert.strictEqual(names(), "k1,k2,k3,k4", "too early");
    const wait = (sec) => { plugin.winsTurnedAt = Date.now() - sec * 1000; plugin.autoTurnWins(); return names(); };
    assert.strictEqual(wait(29), "k1,k2,k3,k4", "too early");
    assert.strictEqual(wait(30), "k2,k3,k4,k5", "one at a time");
    assert.strictEqual(wait(30), "k3,k4,k5,k6");
    assert.strictEqual(when()[3], old.format("D MMM"));
    el.querySelectorAll(".rp-win")[3].click(); await tick();
    assert.strictEqual(names(), "k6", "the others make room");
    assert.strictEqual(el.querySelector(".rp-details").textContent, "First win of the day14:38", "its time, as the date is above");
    assert.strictEqual(wait(60), "k6", "one is being read");
    el.querySelector(".rp-win").click(); await tick();
    plugin.settings.winSeconds = 0;
    assert.strictEqual(wait(60), "k3,k4,k5,k6", "switched off");
    await tickBox(el.querySelector(".rp-row input")); await tick();
    assert.ok(names().startsWith("a,k1"), names());
  });
  await t("win text: effect, stock phrase, or plain title", async () => {
    const { plugin } = await setup();
    assert.strictEqual(plugin.winText({ title: "eat", effect: "fed" }), "fed");
    assert.strictEqual(plugin.winText({ title: "eat" }), "eat");
    Object.assign(plugin.settings, { tonePhrases: true, winTone: "rpg" });
    assert.strictEqual(plugin.winText({ title: "eat" }), "+20 XP · Quest Cleared");
    assert.strictEqual(plugin.winText({ title: "поесть" }), "+20 XP · Квест закрыт");
    plugin.settings.winPhrases = false;
    assert.strictEqual(plugin.winText({ title: "eat", effect: "fed" }), "eat");
  });
  await t("completion date off: only repeating tasks are stamped", async () => {
    const { plugin, el, tasks } = await setup("## Tasks\n- [ ] a\n- [ ] gym [repeat:: daily]\n");
    plugin.settings.completionStamp = false;
    await tickBox(el.querySelector(".rp-row input"));
    await tickBox(el.querySelector(".rp-row input"));
    assert.strictEqual(tasks(), `## Tasks\n- [x] a\n- [x] gym [repeat:: daily] [completion:: ${TODAY}]\n- [ ] gym [repeat:: daily] [scheduled:: ${D(1)}]\n`);
  });
  await t("ticking: no second occurrence when the Tasks plugin added one", async () => {
    const { plugin, app } = await setup();
    const lines = ["- [ ] gym [repeat:: every day]", "- [x] gym [repeat:: every day]"];
    plugin.doneSeen.set(TF, new Map());
    await plugin.scanCompletions(fakeEditor(lines), app.vault.getAbstractFileByPath(TF));
    assert.strictEqual(lines.length, 2, lines.join("|"));
  });
  await t("typing: priority guessed only when the switch is on", async () => {
    const { plugin, type, tasks } = await setup();
    await type(NOTE, ["x", "- [ ] pay rent"]);
    assert.ok(tasks().includes("- [ ] pay rent\n") || tasks().endsWith("- [ ] pay rent"));
    plugin.settings.smartPriority = true;
    await type(NOTE, ["x", "- [ ] renew passport"]);
    await type(NOTE, ["x", "- [ ] read current article"]);
    assert.ok(tasks().includes("- [ ] renew passport [priority:: high]") && !tasks().includes("article ["), tasks());
  });

  const open = async (body) => {
    const x = await setup();
    const lines = body.slice();
    const editor = fakeEditor(lines);
    const info = { file: x.app.vault.getAbstractFileByPath(NOTE) };
    x.app.vault.set(NOTE, lines.join("\n"));
    const edit = (line, text, added = 0) => {
      if (added) lines.splice(line, 0, text); else lines[line] = text;
      editor.cursor = { line, ch: text.length };
      x.app.workspace.emit("editor-change", editor, info);
    };
    const go = (line) => { editor.cursor = { line, ch: 0 }; x.app.workspace.emit("editor-selection-change", editor, info); };
    return { ...x, lines, editor, info, edit, go };
  };
  await t("capture: a new checkbox left without Enter is moved, an old one is not", async () => {
    const x = await open(["a", "", "- [ ] old"]);
    x.go(1);
    for (const s of ["-", "- [ ] ", "- [ ] buy: tea, jam"]) x.edit(1, s);
    await tick();
    assert.ok(!x.tasks().includes("buy"), "not while the cursor is on it");
    x.go(0); await tick();
    assert.ok(x.tasks().includes("- [ ] buy\n    - [ ] tea\n    - [ ] jam"), x.tasks());
    x.go(1); x.edit(1, "- [ ] old, edited"); x.go(0); await tick();
    assert.deepStrictEqual(x.lines, ["a", "- [ ] old, edited"]);
  });
  await t("capture: text turned into a checkbox, and Enter before the text", async () => {
    const x = await open(["a", "call Anna"]);
    x.go(1); x.edit(1, "- [ ] call Anna"); x.go(0); await tick();
    assert.ok(x.tasks().includes("- [ ] call Anna") && x.lines.length === 1, x.lines.join("|"));
    const y = await open(["a", ""]);
    y.go(1); y.edit(1, "- [ ] "); y.edit(1, "- [ ] ten");
    y.lines[1] = "- [ ] "; y.edit(2, "- [ ] ten", 1); await tick();
    assert.ok(!y.tasks().includes("ten"));
    y.go(0); await tick();
    assert.ok(y.tasks().includes("- [ ] ten") && !y.lines.includes("- [ ] ten"));
  });
  await t("capture: two tasks in quick succession both move", async () => {
    const x = await open(["a", "- [ ] one"]);
    x.edit(1, "- [ ] one"); x.edit(2, "- [ ] ", 1); x.edit(2, "- [ ] two"); x.edit(3, "- [ ] ", 1);
    await tick();
    assert.ok(x.tasks().includes("- [ ] one\n- [ ] two"), x.tasks());
    assert.deepStrictEqual(x.lines, ["a", "- [ ] "]);
  });
  await t("capture: another note opened during the move leaves no copy behind", async () => {
    const x = await open(["a", "- [ ] one"]);
    const real = x.app.vault.process;
    x.app.vault.process = async (f, fn) => { const r = await real(f, fn); x.info.file = x.app.vault.getAbstractFileByPath(TF); return r; };
    x.edit(1, "- [ ] one"); x.edit(2, "", 1); await tick();
    assert.ok(x.tasks().includes("- [ ] one") && !x.get(NOTE).includes("one"), x.get(NOTE));
  });
  await t("capture: waits for the Enter key to be released", async () => {
    const x = await open(["a", "- [ ] one"]);
    const press = (type) => document.dispatchEvent(new window.KeyboardEvent(type, { key: "Enter" }));
    x.edit(1, "- [ ] one"); press("keydown"); x.edit(2, "- [ ] ", 1); await tick();
    assert.ok(x.lines.includes("- [ ] one"));
    press("keyup"); await tick();
    assert.ok(!x.lines.includes("- [ ] one") && x.tasks().includes("one"));
  });

  // ---- several devices, one data.json
  const { mergeState } = Plugin.helpers;
  const win = (key, ts, extra = {}) => ({ id: `w-${key}-${ts}`, day: TODAY, key, title: key, outcome: key, path: TF, ts, ...extra });
  const keys = (s) => s.wins.map((w) => w.key).join();
  const copy = (x) => JSON.parse(JSON.stringify(x));
  await t("sync: merging is the same from both sides and settles", () => {
    const a = { wins: [win("a", 1), win("same", 5)], events: [{ ts: 1, type: "completed", key: "a" }], skips: { [TODAY]: { x: 2 } } };
    const b = { wins: [win("b", 2), win("same", 4, { outcome: "Done", phrased: true })], events: [{ ts: 2, type: "completed", key: "b" }], skips: { [D(-1)]: { y: 1 }, [TODAY]: { x: 1, z: 1 } } };
    const m = mergeState(a, b);
    assert.deepStrictEqual(m, mergeState(b, a));
    assert.deepStrictEqual(m, mergeState(m, a));
    assert.strictEqual(keys(m), "a,b,same");
    assert.strictEqual(m.events.length, 2);
    assert.deepStrictEqual(m.skips, { [TODAY]: { x: 2, z: 1 } });
  });
  await t("sync: undone and cleared wins do not come back, a later one does", () => {
    const old = { wins: [win("a", 10), win("b", 11)], events: [{ ts: 10, type: "completed", key: "a" }] };
    const undone = { wins: [win("b", 11)], gone: { [`${TODAY}|a|${TF}`]: 20 } };
    assert.strictEqual(keys(mergeState(old, undone)), "b");
    assert.strictEqual(keys(mergeState(old, { ...undone, wins: [win("a", 30)] })), "b,a");
    const cleared = mergeState(old, { cleared: 15, wins: [win("c", 16)] });
    assert.strictEqual(keys(cleared), "c");
    assert.strictEqual(cleared.events.length, 0);
  });
  await t("sync: two devices saving in turn keep both wins", async () => {
    const A = await setup(), B = await setup();
    const file = { path: TF };
    A.plugin.addWin(file, { key: "one", title: "one" });
    await A.plugin.save();
    await tick(5); // wins in the same millisecond have no fixed order
    B.plugin.addWin(file, { key: "two", title: "two" }); // B has not seen A's win yet
    B.plugin._data = copy(A.plugin._data);
    await B.plugin.save();
    assert.strictEqual(keys(B.plugin._data._state), "one,two");
    A.plugin._data = copy(B.plugin._data);
    await A.plugin.onExternalSettingsChange();
    assert.strictEqual(keys(A.plugin.state), "one,two");
    assert.ok(!A.plugin.saveTimer, "nothing to write back");
  });
  await t("sync: a device that overwrote data.json gets the missing win back", async () => {
    const A = await setup();
    A.plugin.addWin({ path: TF }, { key: "one", title: "one" });
    await A.plugin.save();
    A.plugin._data = { ...copy(A.plugin._data), _state: { wins: [win("two", Date.now() + 5)], events: [] } };
    await A.plugin.onExternalSettingsChange();
    assert.ok(A.plugin.saveTimer, "writes the merged log");
    await A.plugin.save();
    assert.strictEqual(keys(A.plugin._data._state), "one,two");
  });
  await t("sync: the local copy restores wins lost while closed; clearing clears it", async () => {
    const A = await setup(), store = {};
    Object.assign(A.app, { loadLocalStorage: (k) => (store[k] ? JSON.parse(store[k]) : null), saveLocalStorage: (k, v) => { store[k] = JSON.stringify(v); } });
    A.plugin.addWin({ path: TF }, { key: "one", title: "one" });
    await A.plugin.save();
    const again = async () => { const p = new Plugin(A.app, { id: "x" }); p._data = { _state: { wins: [win("two", Date.now() + 5)] } }; await p.onload(); clearTimeout(p.saveTimer); return p; };
    assert.strictEqual(keys((await again()).state), "one,two");
    await A.plugin.clearLog();
    assert.ok(!keys((await again()).state).includes("one"));
  });
  await t("sync: a setting changed elsewhere is kept, one changed here wins", async () => {
    const A = await setup();
    await A.plugin.save();
    A.plugin._data.queueLimit = 9; A.plugin._data.taskFile = "Other.md";
    A.plugin.settings.taskFile = "Mine.md";
    await A.plugin.save();
    assert.strictEqual(A.plugin._data.queueLimit, 9);
    assert.strictEqual(A.plugin._data.taskFile, "Mine.md");
  });
  await t("sync: an unreadable data.json does not lose the log", async () => {
    const A = await setup();
    A.plugin.addWin({ path: TF }, { key: "one", title: "one" });
    A.plugin.loadData = async () => { throw new SyntaxError("half a file"); };
    await A.plugin.save();
    assert.strictEqual(keys(A.plugin._data._state), "one");
  });

  // ---- the block cannot be edited by accident
  await t("block guard: cursor skips the block, edits bounce off, whole removal and source mode work", () => {
    const { EditorState } = require("@codemirror/state");
    const B = "```rollover-plus\nlimit: 4\n```";
    const make = (doc, pos, live = true) => EditorState.create({ doc, selection: { anchor: pos }, extensions: Plugin.helpers.blockGuard(() => live) });
    const doc = `top\n${B}\nend`, from = 4, to = 4 + B.length;
    const head = (s, spec) => s.update(spec).state.selection.main.head;
    const after = (s, changes, userEvent = "input.type") => s.update({ changes, userEvent }).state.doc.toString();
    assert.strictEqual(head(make(doc, 0), { selection: { anchor: from + 5 } }), to + 1);
    assert.strictEqual(head(make(doc, to + 2), { selection: { anchor: to } }), from - 1);
    assert.strictEqual(head(make(doc, 0, false), { selection: { anchor: from + 5 } }), from + 5);
    const s = make(doc, 0);
    assert.strictEqual(after(s, { from: from + 5, insert: "x" }), doc);
    assert.strictEqual(after(s, { from: to, to: to + 1 }, "delete.backward"), doc);
    assert.strictEqual(after(s, { from: from - 1, to: from }, "delete.forward"), doc);
    assert.strictEqual(after(s, { from, to }, "delete.selection"), "top\n\nend");
    assert.strictEqual(after(s, { from: 0, insert: "x" }), "x" + doc);
    assert.strictEqual(after(s, { from: to + 1, insert: "x" }), doc.replace("end", "xend"));
    assert.strictEqual(after(make(doc, 0, false), { from: from + 5, insert: "x" }).length, doc.length + 1);
    assert.strictEqual(s.update({ changes: { from: from + 5, insert: "x" } }).state.doc.length, doc.length + 1, "plugins and sync may write");
    const last = make(`top\n${B}`, 0).update({ selection: { anchor: from + 2 }, userEvent: "select" }).state;
    assert.strictEqual(last.doc.toString(), `top\n${B}\n`, "a way to write below a block that ends the note");
    assert.strictEqual(last.selection.main.head, last.doc.length);
    const other = "```rollover-plus\ncode\n```";
    assert.strictEqual(head(make(`a\n${other}`, 0), { selection: { anchor: 8 } }), 8, "an opening fence above other text is not a block");
  });

  // ---- finishing through the Tasks plugin
  const withTasks = async (body, toggle, settings = {}) => {
    const x = await setup(`## Tasks\n${body}\n`, settings);
    const calls = [];
    x.app.plugins.plugins = { "obsidian-tasks-plugin": { apiV1: { executeToggleTaskDoneCommand: (line, path) => { calls.push([line, path]); return toggle(line); } } } };
    await x.plugin.renderers.values().next().value.fn();
    return { ...x, calls, lines: () => x.tasks().trim().split("\n").slice(1) };
  };
  const doneBy = (l) => `${l.replace("[ ]", "[x]")}  [completion:: ${TODAY}]`;
  await t("tasks: the queue writes what the Tasks plugin returns, and undo works", async () => {
    const line = `- [ ] run [repeat:: every week] [scheduled:: ${D(-1)}]`;
    const x = await withTasks(line, (l) => `${l.replace(D(-1), D(6))}\n${doneBy(l)}`);
    await tickBox(x.el.querySelector(".rp-row input"));
    assert.deepStrictEqual(x.calls, [[line, TF]]);
    assert.deepStrictEqual(x.lines(), [line.replace(D(-1), D(6)), doneBy(line)]);
    assert.strictEqual(x.plugin.state.wins.length, 1);
    await x.plugin.undo([{ file: x.app.vault.getAbstractFileByPath(TF), content: `## Tasks\n${line}\n` }]);
    assert.strictEqual(x.plugin.state.wins.length, 0);
  });
  await t("tasks: subtasks and their parent go through it, a repeating subtask does not", async () => {
    const x = await withTasks("- [ ] trip\n    - [ ] pack\n    - [ ] water [repeat:: every day]", doneBy);
    await tickBox(x.el.querySelectorAll(".rp-sub input")[0]);
    await tickBox(x.el.querySelectorAll(".rp-sub input")[1]);
    assert.deepStrictEqual(x.calls.map(([l]) => l.trim()), ["- [ ] pack", "- [ ] trip"]);
    assert.strictEqual(x.lines().length, 3);
    assert.ok(x.lines().every((l) => l.includes("[x]")), x.lines().join("|"));
  });
  await t("tasks: the built-in way takes over when Tasks cannot do it", async () => {
    const plain = [`- [x] a [completion:: ${TODAY}]`];
    for (const [name, toggle, settings] of [
      ["error", () => { throw new Error("x"); }],
      ["line ignored by the global filter", (l) => l.replace("[ ]", "[x]")],
      ["next status is not done", (l) => l.replace("[ ]", "[/]")],
      ["nothing returned", () => ""],
      ["switched off", (l) => `${l} wrong`, { tasksHandover: false }],
    ]) {
      const x = await withTasks("- [ ] a", toggle, settings);
      await tickBox(x.el.querySelector(".rp-row input"));
      assert.deepStrictEqual(x.lines(), plain, name);
    }
    const r = await withTasks("- [ ] a [repeat:: every day]", doneBy); // the repeat would be lost
    await tickBox(r.el.querySelector(".rp-row input"));
    assert.ok(r.lines().includes(`- [ ] a [repeat:: every day] [scheduled:: ${D(1)}]`), r.lines().join("|"));
  });
  await t("tasks: onCompletion delete removes the line; when done is understood", async () => {
    const x = await withTasks("- [ ] a [onCompletion:: delete]\n- [ ] b", () => "");
    await tickBox(x.el.querySelector(".rp-row input"));
    assert.deepStrictEqual(x.lines(), ["- [ ] b"]);
    assert.strictEqual(nextOccurrence("2026-12-13", "every 2 weeks when done"), "2026-12-27");
    assert.strictEqual(nextOccurrence("2026-12-13", "every week on Monday, Thursday"), "2026-12-14");
  });

  await t("tasks: an emoji repeat rule survives a rewrite of the line", () => {
    const { parseLine } = Plugin.helpers;
    const task = parseLine("- [ ] water 🔁 every 2 weeks when done 📅 2026-12-20 ^ab", 0, "x");
    assert.strictEqual(task.title, "water");
    assert.strictEqual(rebuildBody(task.body, "water plants", {}), "water plants 🔁 every 2 weeks when done 📅 2026-12-20 ^ab");
    assert.strictEqual(rebuildBody("x 🔁 every week", "x", { priority: "high" }), "x [priority:: high] 🔁 every week");
  });

  await t("graph: categories", () => {
    const of = (title) => categorizeT(title).path.join(" › ");
    for (const [title, want] of [
      ["Pay rent", "Finances › Expenses › Shelter"], ["Оплатить интернет", "Finances › Expenses › Utilities"], ["buy groceries", "Finances › Expenses › Food"],
      ["pay taxes", "Finances › Expenses"], ["buy a lamp", "Finances › Expenses"], ["plan the budget", "Finances"],
      // things that cost money are not expenses by themselves
      ["clean the apartment", "Shelter"], ["cook dinner", "Food"], ["fix the internet", "Utilities"], ["send invoice", "Work"], ["pay attention in the course", "Learning"],
      ["Merge OAuth PR", "Work"], ["different current parents", ""], ["zzz", ""],
      ["pay rent #finances/expenses/shelter", "finances › expenses › shelter"], ["pay rent #flat", "flat"], ["issue #12", ""],
    ]) assert.strictEqual(of(title), want, title);
  });
  await t("graph: Expenses holds tasks, never areas; own tags keep their own tree", () => {
    const ev = (ts, title) => ({ ts, day: "2026-12-14", type: "completed", key: title.toLowerCase(), title, path: "T.md" });
    const g = buildGraph({ events: [ev(1, "pay rent"), ev(2, "clean the apartment"), ev(3, "lamp #home/shelter"), ev(4, "old")], links: { old: { categories: ["Weird"], related: ["pay rent"], at: 1 } } });
    const from = (type) => g.edges.filter((e) => e.type === type).map((e) => `${e.source} > ${e.target}`);
    assert.deepStrictEqual(from("SUBCATEGORY_OF"), ["cat:Expenses > cat:Finances", "tag:home/shelter > tag:home"]);
    assert.deepStrictEqual(from("BELONGS_TO"), ["task:pay rent > cat:Shelter", "task:pay rent > cat:Expenses", "task:clean the apartment > cat:Shelter", "task:lamp #home/shelter > tag:home/shelter", "task:old > cat:General"]);
    assert.deepStrictEqual(g.insights.expensesBySub, { Shelter: 1 });
    assert.strictEqual(from("RELATED_TO").length, 1);
  });
  await t("graph: renames keep one history, reopened is open, old wins without id work", () => {
    const ev = (ts, type, key, extra = {}) => ({ ts, day: "2026-12-14", type, key, title: key, path: "T.md", ...extra });
    const g = buildGraph({
      events: [
        ev(1, "created", "milk", { path: "J/a.md", heading: "Ideas" }), ev(2, "skipped", "milk"), ev(3, "skipped", "milk"), ev(4, "rolled", "milk"),
        ev(5, "edited", "oat milk", { was: "milk" }), ev(6, "completed", "oat milk"), ev(7, "reopened", "oat milk"),
        ev(8, "completed", "bag", { parent: "oat milk" }),
      ],
      wins: [{ day: "2026-12-14", key: "bag", title: "bag", outcome: "packed", ts: 8 }, { day: "2026-12-14", key: "x", title: "x", ts: 9 }],
    });
    const tasks = g.nodes.filter((n) => n.type === "Task");
    assert.deepStrictEqual(tasks.map((n) => [n.id, n.meta.status]), [["task:oat milk", "open"], ["task:bag", "completed"], ["task:x", "completed"]]);
    const has = (type) => g.edges.find((e) => e.type === type);
    assert.deepStrictEqual([tasks[0].meta.skipped, tasks[0].meta.heading], [2, "Ideas"]);
    assert.ok(has("SUBTASK_OF") && has("YIELDED") && has("PRECEDED"));
    assert.deepStrictEqual(g.insights.hotspots.map((h) => h.key), ["oat milk"]);
    const ids = new Set(g.nodes.map((n) => n.id));
    assert.ok(g.edges.every((e) => ids.has(e.source) && ids.has(e.target)), "no dangling edges");
    assert.strictEqual(buildGraph().nodes.length, 0);
  });
  await t("graph: view opens, filters, export, switch", async () => {
    const { plugin, el, app } = await setup("## Tasks\n- [ ] pay rent\n");
    await tickBox(el.querySelector(".rp-row input"));
    const view = plugin.views["rollover-plus-graph"]({});
    document.body.appendChild(view.containerEl);
    await view.onOpen();
    assert.ok(view.containerEl.textContent.includes("Done by category: Shelter: 1"));
    assert.ok(view.visibleNodes().length > 3);
    view.containerEl.querySelector(".rp-chip").click();
    assert.ok(!view.visibleNodes().some((n) => n.type === "Task" && n.meta.status !== "completed"));
    await tick();
    await view.onClose();
    await plugin.exportGraph();
    const json = JSON.parse(app.vault.get(`RolloverPlus/trail-${TODAY}.json`));
    assert.ok(json.nodes.length && json.insights.totals.done === 1);
    const cmd = plugin.commands.find((c) => c.id === "open-self-study-graph");
    assert.strictEqual(cmd.checkCallback(true), true);
    plugin.settings.graphView = false;
    plugin.syncRibbon();
    assert.ok(cmd.checkCallback(true) === false && plugin.ribbonEl === null);
  });
  await t("clear log", async () => {
    const { plugin, el } = await setup("## Tasks\n- [ ] a\n");
    await tickBox(el.querySelector(".rp-row input"));
    await plugin.clearLog();
    assert.deepStrictEqual([plugin._data._state.events, plugin._data._state.wins], [[], []]);
  });

  const claude = (o) => ({ content: [{ type: "thinking", thinking: "" }, { type: "text", text: `Here: ${JSON.stringify(o)}` }] });
  await t("LLM off: no request at all", async () => {
    const { type, el } = await setup("## Tasks\n- [ ] a\n", { llmProvider: "anthropic", llmApiKey: "k" });
    reply(claude({ priority: "high" }));
    await type(NOTE, ["x", "- [ ] lunch"]);
    await tickBox(el.querySelector(".rp-row input"));
    assert.strictEqual(reply.calls.length, 0);
  });
  await t("LLM on: labels the moved task, typed priority wins", async () => {
    const { type, tasks } = await setup(undefined, { llm: true, llmProvider: "anthropic", llmApiKey: "k" });
    reply(claude({ priority: "high", effect: "hunger %% ]gone" }));
    await type(NOTE, ["x", "- [ ] lunch"]);
    assert.ok(tasks().includes("- [ ] lunch %%fx: hunger gone%% [priority:: high]"), tasks());
    const body = JSON.parse(reply.calls[0].body);
    assert.ok(reply.calls[0].headers["x-api-key"] === "k" && body.model === "claude-haiku-5-5" && !("temperature" in body));
    await type(NOTE, ["x", "- [ ] dinner !"]);
    assert.ok(tasks().includes("- [ ] dinner %%fx: hunger gone%% [priority:: medium]"), tasks());
  });
  await t("LLM on: labels a task that stays in the open editor", async () => {
    const { type } = await setup(undefined, { llm: true, llmProvider: "openai", llmApiKey: "k" });
    reply({ choices: [{ message: { content: '{"priority":"low","effect":null}' } }] });
    const lines = await type(TF, ["## Tasks", "- [ ] direct"]);
    assert.strictEqual(lines[1], "- [ ] direct [priority:: low]");
  });
  await t("LLM on: win phrase replaces the title; gemini key stays out of the URL", async () => {
    const { plugin, el } = await setup("## Tasks\n- [ ] lunch\n", { llm: true, llmProvider: "gemini", llmApiKey: "secret" });
    reply({ candidates: [{ content: { parts: [{ text: '{"wins":[{"n":1,"outcome":"Well fed","buff":"Energy for the whole afternoon"}]}' }] } }] });
    await tickBox(el.querySelector(".rp-row input"));
    assert.strictEqual(plugin.state.wins[0].outcome, "Well fed");
    assert.ok(el.querySelector(".rp-win").textContent.includes("Well fed") && !reply.calls[0].url.includes("secret"));
  });
  await t("LLM on: an answer that only repeats the task gives way to the area; history and steps are sent", async () => {
    const { plugin, el } = await setup("## Tasks\n- [ ] gym\n    - [x] warm up\n    - [x] swim\n", { llm: true, llmProvider: "anthropic", llmApiKey: "k",
      _state: { wins: [{ id: "g", day: D(-1), key: "gym", title: "gym", outcome: "gym", path: TF, ts: Date.now() - 86400000 }] } });
    reply(claude({ wins: [{ n: 1, outcome: "Gym.", buff: null, area: "Health" }] }));
    await tickBox(el.querySelector(".rp-row input")); await tick();
    assert.ok(/^1\. gym \[(?:.*; )?done 2 times; steps: warm up, swim\]$/.test(JSON.parse(reply.calls[0].body).messages[0].content), reply.calls[0].body.slice(-120));
    assert.strictEqual(plugin.state.wins.at(-1).outcome, "gym");
    assert.strictEqual(el.querySelector(".rp-win .rp-text").textContent, "Health improved");
    el.querySelector(".rp-win").click(); await tick();
    assert.deepStrictEqual([...el.querySelectorAll(".rp-details > div")].map((d) => d.textContent), ["2nd time in a week", "gym · Health"]);
    el.querySelector(".rp-win").click(); await tick();
    assert.strictEqual(plugin.winLabel({ title: "врач", key: "врач", outcome: "врач" }), "врач", "no English over another script");
  });
  await t("wins: the subtasks are behind the count of their task", async () => {
    const { plugin, el } = await setup("## Tasks\n- [ ] zzz\n    - [ ] one\n        - [ ] two\n- [ ] other\n");
    const wins = () => [...el.querySelectorAll(".rp-panel")[1].querySelectorAll(".rp-win .rp-text")].map((x) => x.textContent).join();
    const panel = () => el.querySelectorAll(".rp-panel")[1];
    await tickBox(el.querySelectorAll(".rp-sub input")[0]); await tick();
    assert.strictEqual(wins(), "one", "its task is still open");
    await tickBox(el.querySelectorAll(".rp-sub input")[1]); await tick();
    assert.strictEqual(wins(), "zzz");
    await tickBox(el.querySelector(".rp-row input")); await tick();
    assert.strictEqual(wins(), "other,zzz");
    assert.strictEqual(panel().querySelector(".rp-fold").textContent, "2");
    panel().querySelector(".rp-fold").click(); await tick();
    assert.strictEqual(wins(), "zzz");
    assert.deepStrictEqual([...panel().querySelectorAll(".rp-sub")].map((x) => x.textContent + x.style.getPropertyValue("--rp-depth")), ["one0", "two1"]);
    plugin.winsTurnedAt = 0; plugin.autoTurnWins();
    assert.strictEqual(wins(), "zzz", "stays while it is open");
    panel().querySelector(".rp-fold").click(); await tick();
    assert.strictEqual(wins(), "other,zzz");
    const sub = (title, status) => ({ title, status, indent: "    " });
    plugin.addWin({ path: TF }, { key: "q", title: "q", children: [sub("a", "done"), sub("b", "todo"), sub("c", "dropped")] });
    plugin.addWin({ path: TF }, { key: "r", title: "r", children: [sub("b", "todo")] });
    assert.deepStrictEqual(plugin.state.wins.slice(-2).map((w) => w.steps), [[{ title: "a", depth: 0 }], undefined], "only what was finished");
  });
  await t("win phrases are always short", () => {
    const { short } = Plugin.helpers;
    for (const [input, want] of [
      ["Shelter secured.", "Shelter secured"],
      ["+20 XP · Quest Cleared", "+20 XP · Quest Cleared"],
      ["Жильё оплачено", "Жильё оплачено"],
      ["Rent paid, so the flat is safe for another month", "Rent paid"],
      ["You have a much cleaner and calmer home", "You have a much"],
      ["Peace of mind for the whole month", "Peace of mind"],
      ["Ясная голова и больше сил с утра", "Ясная голова и больше"],
      ["Ten steps closer to the finish", "Ten steps closer"],
      ["", null], [null, null],
    ]) assert.strictEqual(short(input, 4, 32), want, String(input));
    assert.strictEqual(short("The invoice is finally on its way", 4, 32, false), null, "whole or not at all");
    assert.strictEqual(short("Home secured, rent is paid for another month", 4, 32, false), "Home secured");
    assert.strictEqual(short("x".repeat(90), 4, 32).length, 32);
    assert.ok(short("Bundesausbildungsförderungsgesetz Antrag abgeschickt", 4, 32).length <= 32);
  });
  await t("wins: earlier days stay, repeats stack, buffs show; off shows today only", async () => {
    const w = (key, day, ts, extra = {}) => ({ id: `w${ts}`, day: D(day), key, title: key, outcome: key, path: TF, ts, ...extra });
    const { plugin, el } = await setup(undefined, { _state: { wins: [w("run", -2, 1), w("rent", -1, 2, { buff: "Safe home" }), w("run", 0, 3)] } });
    const rows = () => [...el.querySelectorAll(".rp-win")].map((r) => r.textContent);
    assert.deepStrictEqual(rows(), ["Health improved×2", `Home secured${obsidian.moment(D(-1)).format("D MMM")}`]);
    plugin.settings.keepWins = false;
    plugin.refresh(); await tick();
    assert.deepStrictEqual(rows(), ["Health improved"]);
    plugin.settings.winPhrases = false;
    plugin.refresh(); await tick();
    assert.deepStrictEqual(rows(), ["run"]);
  });
  await t("wins: one line each, a click shows the task, tags and buff; the LLM gets the tags", async () => {
    const w = (title, ts, extra) => ({ id: `w${ts}`, day: TODAY, key: title.toLowerCase(), title, outcome: title, path: TF, ts, ...extra });
    const { plugin, el } = await setup(undefined, { llm: true, llmProvider: "anthropic", _state: {
      wins: [w("Pay rent", 4, { outcome: "Shelter secured", buff: "b" }), w("zzz #Garden", 3), w("yyy", 2), w("xxx", 1)],
      links: { yyy: { area: "Home", spends: true, related: [], at: 1 } },
    } });
    assert.deepStrictEqual([...el.querySelectorAll(".rp-win")].map((r) => r.textContent), ["Shelter secured", "zzz #Garden", "Home improved", "xxx"]);
    const click = async (i) => { el.querySelectorAll(".rp-win")[i].click(); await tick(); return [...el.querySelectorAll(".rp-details > div")].map((d) => d.textContent); };
    assert.deepStrictEqual(await click(0), ["b", "Pay rent · Shelter"]);
    assert.deepStrictEqual(await click(0), [], "a second click closes it");
    assert.deepStrictEqual([await click(1), await click(0), await click(2)], [["3rd win of the day", "Garden"], [], ["2nd win of the day", "yyy · Home"]]);
    const seen = [];
    obsidian.requestUrl = async (req) => { seen.push(JSON.parse(req.body).messages[0].content); return { status: 200, json: claude({ wins: [{ n: 1, area: "Work", spends: false, outcome: "All clear", buff: "Free evening" }] }) }; };
    plugin.addWin({ path: TF }, { key: "yyy", title: "yyy" });
    plugin.addWin({ path: TF }, { key: "w", title: "w #a/b" });
    plugin.addWin({ path: TF }, { key: "qqq", title: "qqq" });
    await tick();
    assert.deepStrictEqual(seen, ["1. w #a/b [a > b]", "1. qqq"]);
    assert.deepStrictEqual([plugin.state.links.qqq.area, "w" in plugin.state.links, plugin.state.wins.at(-1).outcome], ["Work", false, "All clear"]);
  });
  await t("wins: as many rows as the queue, never fewer than four", async () => {
    const wins = Array.from({ length: 9 }, (_, i) => ({ id: `w${i}`, day: TODAY, key: `k${i}`, title: `k${i}`, outcome: `k${i}`, path: TF, ts: i + 1 }));
    for (const [tasks, want] of [[6, 6], [1, 4], [12, 8]]) {
      const { el } = await setup(`## Tasks\n${Array.from({ length: tasks }, (_, i) => `- [ ] q${i}`).join("\n")}\n`, { queueLimit: 8, _state: { wins } });
      assert.strictEqual(el.querySelectorAll(".rp-item:not(.is-more) .rp-win").length, want);
      assert.strictEqual(el.querySelectorAll(".rp-item:not(.is-more) .rp-row").length, Math.min(tasks, 8));
    }
  });
  await t("subjects: names are cleaned, junk is refused, loops end", () => {
    const { subjectId, topicPath } = Plugin.helpers;
    assert.deepStrictEqual(["Netflix", "#Phone Bill", "the gym", "Мама", "Expenses", "food", "12", "one two three four", "x".repeat(30), null].map(subjectId),
      ["netflix", "phone-bill", "gym", "мама", null, null, null, null, null, null]);
    const topics = { netflix: { parent: "subscription", area: "Work" }, subscription: { parent: null, area: "Treats" }, a: { parent: "b", area: "Home" }, b: { parent: "a", area: "Home" } };
    assert.deepStrictEqual(topicPath("netflix", topics), { area: "Treats", chain: ["subscription", "netflix"] });
    assert.deepStrictEqual(topicPath("a", topics).chain, ["b", "a"]);
    assert.strictEqual(topicPath("constructor", topics), null);
  });
  await t("subjects: a new task gets its tags, and the graph reads like a wiki", async () => {
    const { plugin, type } = await setup(undefined, { llm: true, llmProvider: "anthropic" });
    const asked = [];
    obsidian.requestUrl = async (req) => { asked.push(JSON.parse(req.body).system); return { status: 200, json: claude({ priority: null, effect: "Netflix is cancelled", area: "Treats", spends: false, subjects: ["Netflix", "Expenses", "ghost"], topics: [{ name: "Netflix", parent: "Subscription", area: "Treats" }] }) }; };
    await type(NOTE, ["- [ ] cancel netflix"]);
    await type(NOTE, ["- [ ] rate netflix show"]);
    assert.ok(!asked[0].includes("Known subjects") && asked[1].includes("Known subjects: netflix (subscription), subscription"), "later requests reuse subjects");
    assert.deepStrictEqual(plugin.state.links["cancel netflix"].subjects, ["netflix"]);
    const g = buildGraph(plugin.state);
    const edges = g.edges.filter((e) => /SUBCATEGORY|ABOUT|BELONGS/.test(e.type)).map((e) => `${e.source} > ${e.target}`);
    assert.deepStrictEqual(edges, ["topic:subscription > cat:Treats", "topic:netflix > topic:subscription", "task:cancel netflix > topic:netflix", "task:rate netflix show > topic:netflix"]);
    const view = plugin.views["rollover-plus-graph"]({});
    await view.onOpen();
    view.renderInspector(view.graph.nodes.find((n) => n.id === "topic:netflix"));
    const lines = () => [...view.inspectorEl.querySelectorAll(".rp-links")].map((l) => l.textContent);
    assert.deepStrictEqual(lines(), ["Part of: Subscription", "Tasks: cancel netflix, rate netflix show"]);
    view.inspectorEl.querySelector("a").click();
    assert.deepStrictEqual(lines(), ["Part of: Treats", "Includes: Netflix"]);
    await view.onClose();
  });
  // Answers both regeneration prompts from the numbered list, after a delay.
  const llmServer = (opts = {}) => {
    const seen = { now: 0, most: 0, bodies: [] };
    obsidian.requestUrl = async (req) => {
      if (JSON.parse(req.body).system.includes("Find duplicates")) return { status: 200, json: claude({ same: [] }) };
      seen.bodies.push(JSON.parse(req.body));
      seen.most = Math.max(seen.most, ++seen.now);
      await tick(15);
      seen.now--;
      const { system, messages } = seen.bodies.at(-1) && JSON.parse(req.body);
      if (opts.fail?.(system)) return { status: 500, json: null };
      const range = system.match(/for tasks (\d+) to (\d+) only/);
      const count = messages[0].content.split("\n").length;
      const json = range
        ? { tasks: Array.from({ length: range[2] - range[1] + 1 }, (_, i) => ({ n: +range[1] + i, area: i % 2 ? "Vibes" : "home", spends: "yes", related: [1, 999, +range[1] + i] })) }
        : { wins: Array.from({ length: count }, (_, i) => ({ n: i + 1, outcome: `O${i}`, buff: `B${i}` })) };
      return { status: 200, json: claude(json) };
    };
    return seen;
  };
  const past = () => {
    const events = [], wins = [];
    for (let i = 0; i < 45; i++) {
      events.push({ ts: i + 1, day: D(-1), type: "completed", key: `t${i}`, title: `t${i}`, path: TF });
      wins.push({ id: `w${i}`, day: D(-1), key: `t${i}`, title: `t${i}`, outcome: i ? `t${i}` : "own effect", path: TF, ts: i + 1 });
    }
    return { llm: true, llmProvider: "anthropic", llmApiKey: "k", _state: { events, wins } };
  };
  await t("graph: linked nodes settle near each other, inside the canvas", async () => {
    const { plugin } = await setup(undefined, past());
    const view = plugin.views["rollover-plus-graph"]({});
    await view.onOpen();
    Object.defineProperty(view.canvas, "isConnected", { value: true });
    const real = window.requestAnimationFrame, frame = global.requestAnimationFrame;
    const ctx = new Proxy({}, { get: () => () => ({ width: 40 }), set: () => true });
    view.canvas.getContext = () => ctx;
    global.requestAnimationFrame = window.requestAnimationFrame = () => 1;
    const keep = { status: "open" };
    view.graph = { nodes: ["a", "b", "c"].map((id) => ({ id, type: "Task", label: id, meta: keep })), edges: [{ source: "a", target: "b", type: "RELATED_TO" }], insights: view.graph.insights };
    view.pos = new Map([["a", { x: 40, y: 40, vx: 0, vy: 0 }], ["b", { x: 600, y: 400, vx: 0, vy: 0 }], ["c", { x: 40, y: 40, vx: 0, vy: 0 }]]);
    for (let i = 0; i < 600; i++) view.tick();
    global.requestAnimationFrame = frame; window.requestAnimationFrame = real;
    const gap = (p, q) => Math.hypot(view.pos.get(p).x - view.pos.get(q).x, view.pos.get(p).y - view.pos.get(q).y);
    assert.ok(gap("a", "b") > 40 && gap("a", "b") < 220, `a-b ${gap("a", "b")}`);
    assert.ok(gap("a", "c") > 40, `a-c ${gap("a", "c")}`);
  });
  await t("regenerate: requests run in parallel and fill buffs, categories and links", async () => {
    const { plugin } = await setup(undefined, past());
    const seen = llmServer(), steps = [];
    await Promise.all([plugin.regenerate({ tags: true, wins: true, all: true }, (n, all) => steps.push(`${n}/${all}`)), plugin.regenerate()]); // a second press does nothing
    assert.strictEqual(seen.bodies.length, 3 + 5);
    assert.strictEqual(seen.most, 5);
    assert.strictEqual(steps.at(-1), "8/8");
    assert.ok(plugin.state.wins.every((w) => /^B\d$/.test(w.buff)));
    assert.deepStrictEqual([plugin.state.wins[0].outcome, plugin.state.wins[1].outcome], ["own effect", "O1"]);
    const g = buildGraph(plugin.state);
    assert.ok(g.nodes.some((n) => n.id === "cat:Home"));
    assert.ok(!g.nodes.some((n) => /Vibes|Expenses/.test(n.id)), "an invented area or a sloppy yes is refused");
    assert.strictEqual(g.edges.filter((e) => e.type === "RELATED_TO").length, 44); // to t0; unknown numbers and itself ignored
    plugin.addWin({ path: TF }, { key: "t3", title: "t3" }); // won again: no new request
    assert.strictEqual(plugin.state.wins.at(-1).buff, "B3");
    assert.strictEqual(seen.bodies.length, 8);
  });
  await t("regenerate: a failed request keeps the rest; clearing meanwhile brings nothing back; off sends nothing", async () => {
    const a = await setup(undefined, past());
    llmServer({ fail: (system) => /tasks 21 to 40/.test(system) });
    await a.plugin.regenerate();
    assert.deepStrictEqual([a.plugin.state.links.t5.related, a.plugin.state.links.t25.related], [["t0"], []]); // t25: no links, only the area from its win
    assert.ok(notices.some((n) => String(n?.message ?? n).includes("1 of 8")), "says what failed");
    const b = await setup(undefined, past());
    llmServer();
    const run = b.plugin.regenerate();
    await b.plugin.clearLog(); await run;
    assert.deepStrictEqual([b.plugin.state.links, b.plugin.state.wins], [{}, []]);
    const c = await setup(undefined, { ...past(), llm: false });
    const seen = llmServer();
    await c.plugin.regenerate();
    assert.strictEqual(seen.bodies.length, 0);
  });
  await t("regenerate: only what is missing, only one part, or only some tasks", async () => {
    const { plugin } = await setup(undefined, past());
    const seen = llmServer();
    const asks = () => seen.bodies.splice(0).map((b) => (/for tasks/.test(b.system) ? "tags" : "wins")).sort().join();
    for (let i = 0; i < 43; i++) plugin.learn(`t${i}`, { area: "Work", spends: false, subjects: [] }, {});
    plugin.state.wins.slice(0, 40).forEach((w) => { w.buff = "kept"; });
    const plan = plugin.regenPlan({ tags: true, wins: true });
    assert.deepStrictEqual([plan.tags, plan.wins.length, plan.list.length, plan.list[0].key], [2, 5, 45, "t43"]);
    await plugin.regenerate();
    assert.ok(/for tasks 1 to 2 only/.test(seen.bodies[0].system));
    assert.strictEqual(asks(), "tags,wins");
    assert.deepStrictEqual([plugin.state.wins[0].buff, plugin.state.wins[44].buff, plugin.state.links.t0.area, plugin.state.links.t43.area], ["kept", "B4", "Work", "Home"]);
    await plugin.regenerate();
    assert.strictEqual(asks(), "", "nothing is missing any more");
    await plugin.regenerate({ tags: true, all: true });
    assert.strictEqual(asks(), "tags,tags,tags");
    await plugin.regenerate({ wins: true, all: true, keys: ["t3"] });
    assert.strictEqual(asks(), "wins");
    assert.deepStrictEqual([plugin.state.wins[3].buff, plugin.state.wins[2].buff], ["B0", "kept"]);
  });
  await t("tags: corrections by hand move, merge and stay through regeneration and sync", async () => {
    const { plugin } = await setup(undefined, past());
    const { topicPath, categorize, GRAPH_PROMPT } = Plugin.helpers;
    const s = plugin.state;
    const topics = { video: { parent: null, area: "Treats" }, netflix: { parent: "video", area: "Treats" }, film: { parent: "netflix", area: "Treats" }, bill: { parent: null, area: "Utilities" } };
    plugin.learn("t1", { area: "Treats", spends: false, subjects: ["netflix"] }, topics);
    plugin.moveTopic("netflix", { parent: "film" }); // below itself: refused
    assert.deepStrictEqual(topicPath("film", s.topics).chain, ["video", "netflix", "film"]);
    plugin.moveTopic("netflix", { parent: "bill" });
    assert.deepStrictEqual(categorize("t1", "t1", s.links, s.topics).path, ["Utilities", "bill", "netflix"]);
    assert.ok(!buildGraph(s).edges.some((e) => e.source === "task:t1" && e.target === "cat:Treats"), "the task follows its tag");
    plugin.learn("t1", { area: "Treats", spends: true, subjects: ["netflix"] }, topics, [], Date.now() + 1);
    assert.deepStrictEqual(topicPath("netflix", s.topics).chain, ["bill", "netflix"]);
    plugin.fixTask("t1", "t1", { spends: false });
    plugin.learn("t1", { area: "Food", spends: true, subjects: ["film"] }, topics);
    assert.strictEqual(categorize("t1", "t1", s.links, s.topics).spends, false);
    plugin.mergeTopic("netflix", "film"); // into a narrower one: it takes the place
    assert.deepStrictEqual(topicPath("netflix", s.topics).chain, ["bill", "film"]);
    assert.ok(!buildGraph(s).nodes.some((n) => n.id === "topic:netflix"));
    plugin.splitTopic("netflix");
    assert.deepStrictEqual(topicPath("netflix", s.topics).chain, ["netflix"]);
    plugin.toggleSubject("t2", "t2", "garden", "Home");
    plugin.toggleSubject("t2", "t2", "bill"); plugin.toggleSubject("t2", "t2", "garden");
    assert.deepStrictEqual(s.links.t2.fixed.subjects, ["bill"]);
    const other = { ...s, links: { t1: { area: "Food", spends: true, subjects: [], related: [], at: Date.now() + 99 } }, topics: { netflix: { parent: null, area: "Treats", at: Date.now() + 99 } } };
    const m = mergeState(s, other);
    assert.deepStrictEqual(m, mergeState(other, s));
    assert.deepStrictEqual([m.links.t1.area, m.links.t1.fixed.spends, topicPath("netflix", m.topics).area], ["Food", false, "Utilities"]);
    assert.ok(/^Task graph\. Wiki-style\./.test(GRAPH_PROMPT));
  });
  await t("tag pages offer only what fits", async () => {
    const { plugin } = await setup(undefined, past());
    plugin.learn("t1", { area: "Treats", spends: false, subjects: ["netflix"] }, { netflix: { parent: null, area: "Treats" } });
    const view = plugin.views["rollover-plus-graph"]({});
    await view.onOpen();
    const buttons = (id) => { view.renderInspector(view.graph.nodes.find((n) => n.id === id)); return [...view.inspectorEl.querySelectorAll("button")].map((b) => b.textContent).join(); };
    assert.strictEqual(buttons("topic:netflix"), "Move to…,Merge into…,Redo its tasks");
    assert.strictEqual(buttons("task:t1"), "Open note,Area…,Tags…,Mark as expense,Redo with LLM,New phrase");
    assert.strictEqual(buttons("cat:Treats"), "");
    plugin.settings.llm = false;
    assert.strictEqual(buttons("topic:netflix"), "Move to…,Merge into…");
    await view.onClose();
  });
  await t("LLM: the graph prompt can be changed, the list of areas cannot", async () => {
    const { plugin } = await setup(undefined, past());
    const seen = llmServer();
    await plugin.llm.connect(["a"], 0, 1, {});
    plugin.settings.graphPrompt = "My rules.";
    await plugin.llm.connect(["a"], 0, 1, {});
    await plugin.llm.label("a", TODAY, {});
    const [first, own, label] = seen.bodies.map((b) => b.system);
    assert.ok(first.includes(Plugin.helpers.GRAPH_PROMPT));
    assert.ok(own.includes("My rules.") && !own.includes("Wiki-style") && own.includes("no others: Shelter") && label.includes("My rules."));
  });
  await t("LLM: waits and tries again after a rate limit, but not after other errors", async () => {
    const { plugin } = await setup(undefined, past());
    const waits = [];
    let sent = 0;
    plugin.llm.sleep = async (ms) => { waits.push(ms); plugin.llm.pausedUntil = 0; };
    const answer = (...list) => { sent = 0; waits.length = 0; plugin.llm.pausedUntil = 0; obsidian.requestUrl = async () => list[Math.min(sent++, list.length - 1)]; };
    const good = { status: 200, json: claude({ ok: 1 }) };
    answer({ status: 429, headers: { "Retry-After": "7" } }, { status: 529 }, good);
    assert.deepStrictEqual(await plugin.llm.callJSON("a", "b"), { ok: 1 });
    assert.ok(waits[0] > 6900 && waits[0] < 8100 && waits[1] > 3900 && waits[1] < 5100, String(waits));
    for (const [bad, times] of [[{ status: 429 }, 4], [{ status: 500 }, 1], [{ status: 401 }, 1], [{ status: 429, headers: { "retry-after": "3600" } }, 1]]) {
      answer(bad);
      assert.strictEqual(await plugin.llm.callJSON("a", "b"), null);
      assert.strictEqual(sent, times);
    }
  });
  await t("unticking takes the win back, in the queue and in the note; deleting a done line does not", async () => {
    const { plugin, app, tasks } = await setup("## Tasks\n- [ ] trip\n\t- [ ] tent\n\t- [ ] food\n");
    const file = app.vault.getAbstractFileByPath(TF);
    const read = () => Plugin.helpers.parseTasks(tasks(), plugin.settings.doneStatusMarkers)[0];
    await plugin.toggleSub(file, read(), read().children[0], true);
    assert.strictEqual(plugin.state.wins.length, 1);
    await plugin.toggleSub(file, read(), read().children[0], false);
    assert.strictEqual(plugin.state.wins.length, 0);
    assert.strictEqual(mergeState(plugin.state, { wins: [{ day: TODAY, key: "tent", title: "tent", path: TF, ts: 5 }] }).wins.length, 0, "not brought back by a sync");
    const lines = ["- [ ] a", "- [ ] b"];
    const editor = fakeEditor(lines);
    plugin.doneSeen.set(TF, plugin.doneCounts(editor.getValue()));
    const set = async (...l) => { lines.splice(0, lines.length, ...l); await plugin.scanCompletions(editor, file); return plugin.state.wins.map((w) => w.key).join(); };
    assert.strictEqual(await set("- [x] a", "- [x] b"), "b,a");
    assert.strictEqual(await set("- [ ] a", "- [x] b"), "b");
    assert.strictEqual(await set("- [ ] a"), "b");
  });
  await t("an edited task keeps its tags and links", async () => {
    const { plugin, app, tasks } = await setup("## Tasks\n- [ ] cancel netflix\n");
    plugin.learn("cancel netflix", { area: "Treats", spends: false, subjects: ["netflix"] }, { netflix: { parent: null, area: "Treats" } }, ["b"]);
    plugin.learn("b", { area: "Work", spends: false, subjects: [] }, {}, ["cancel netflix"]);
    await plugin.editTitle(app.vault.getAbstractFileByPath(TF), Plugin.helpers.parseTasks(tasks(), plugin.settings.doneStatusMarkers)[0], "cancel netflix now");
    assert.deepStrictEqual([plugin.state.links["cancel netflix now"].subjects, plugin.state.links.b.related], [["netflix"], ["cancel netflix now"]]);
  });
  await t("settings: a path is used once it is typed, and leaves no folders behind", async () => {
    const { plugin, app } = await setup("", { taskFile: "" });
    const tab = plugin.settingTab, files = () => [...app.vault.files.keys()].length;
    const before = files();
    for (const v of ["T", "Tas", "Tasks/Q"]) tab.saveLater("taskFile", v);
    assert.strictEqual(plugin.settings.taskFile, "");
    tab.hide(); await tick();
    assert.deepStrictEqual([plugin.settings.taskFile, plugin._data.taskFile, files()], ["Tasks/Q", "Tasks/Q", before]);
    tab.saveLater("exportFolder", "X"); await tab.display();
    assert.strictEqual(plugin.settings.exportFolder, "X", "redrawing the tab keeps what was typed");
  });
  await t("undo takes back one change and keeps later ones", async () => {
    const { takeBack, parseTasks } = Plugin.helpers;
    assert.strictEqual(takeBack("a\nb\nc", "a\nc", "a\nc\nd"), "a\nb\nc\nd");
    assert.strictEqual(takeBack("a\nb", "a\nB", "x\na\nB\ny"), "x\na\nb\ny");
    assert.strictEqual(takeBack("a\nb", "a\nB", "a\nZ"), null, "the same line was edited");
    assert.strictEqual(takeBack("a\nb", "a\nB", "a\nb"), "a\nb", "already taken back");
    assert.strictEqual(takeBack("a\nb", "a\nB\nnext", "a\r\nB\r\nnext\r\nz"), "a\r\nb\r\nz");
    const { plugin, app, tasks } = await setup("## Tasks\n- [ ] a\n- [ ] b\n- [ ] c\n");
    const file = app.vault.getAbstractFileByPath(TF), at = (title) => parseTasks(tasks(), "xX-").find((x) => x.title === title);
    const undos = [];
    plugin.notify = (_, changes) => undos.push(changes);
    await plugin.complete(file, at("a")); await plugin.complete(file, at("b"));
    app.vault.set(TF, `${tasks()}- [ ] later\n`);
    await plugin.undo(undos[0]);
    assert.ok(/- \[ \] a\n- \[x\] b.*\n- \[ \] c\n- \[ \] later/.test(tasks()), tasks());
    assert.deepStrictEqual(plugin.state.wins.map((w) => w.key), ["b"]);
    app.vault.set(TF, tasks().replace(/- \[x\] b.*/, "- [x] b, rewritten"));
    const now = tasks();
    await plugin.undo(undos[1]);
    assert.strictEqual(tasks(), now);
    assert.ok(/edited since/.test(String(notices.at(-1))));
  });
  await t("queue: a task that moved to another line is still the one that gets ticked", async () => {
    const { plugin, app, tasks } = await setup("## Tasks\n- [ ] a\n- [ ] b\n");
    const a = Plugin.helpers.parseTasks(tasks(), "xX-")[0];
    app.vault.set(TF, "## Tasks\n- [ ] new\n- [ ] a\n- [ ] b\n");
    await plugin.complete(app.vault.getAbstractFileByPath(TF), a);
    assert.ok(/- \[ \] new\n- \[x\] a/.test(tasks()), tasks());
  });
  await t("repeat: a scheduled value that is not a date counts from today", () => {
    const { completedLines, parseLine, nextOccurrence } = Plugin.helpers;
    for (const repeat of ["every month on the 15th", "every monday"]) {
      const next = completedLines(parseLine(`- [ ] pay rent [repeat:: ${repeat}] [scheduled:: tomorrow]`, 0, "xX-"), TODAY, true)[1];
      assert.ok(next.includes(`[scheduled:: ${nextOccurrence(TODAY, repeat)}]`), next);
    }
    assert.strictEqual(nextOccurrence("tomorrow", "every month on the 15th"), null);
  });
  await t("ticks: another note opened in the same pane is not scanned as the old one", async () => {
    const { plugin, app } = await setup();
    const lines = ["- [ ] a"], editor = fakeEditor(lines), info = { file: app.vault.getAbstractFileByPath(NOTE) };
    plugin.doneSeen.set(NOTE, new Map());
    app.workspace.emit("editor-change", editor, info);
    info.file = app.vault.getAbstractFileByPath(TF);
    lines.splice(0, 1, "- [x] old thing");
    await tick(600);
    assert.deepStrictEqual([plugin.state.wins.length, lines[0]], [0, "- [x] old thing"]);
  });
  await t("queue: one button puts off all shown tasks and brings up the hidden ones", async () => {
    const { plugin, el } = await setup("## Tasks\n- [ ] a\n- [ ] b\n- [ ] c\n- [ ] d\n- [ ] e\n", { queueLimit: 2 });
    const shown = () => [...el.querySelectorAll(".rp-item:not(.is-more) .rp-row .rp-text")].map((x) => x.textContent).join();
    const press = async () => { el.querySelector(".rp-reroll").click(); await tick(); return shown(); };
    plugin.state.skips = { [TODAY]: { c: 3 } };
    plugin.refresh(); await tick();
    assert.deepStrictEqual([shown(), await press(), await press()], ["a,b", "d,e", "c,a"]);
    assert.strictEqual(plugin.state.events.filter((e) => e.type === "skipped").length, 4);
    plugin.settings.queueLimit = 9;
    const all = document.body.createDiv();
    await plugin.renderQueue(all, 9);
    assert.strictEqual(all.querySelector(".rp-reroll"), null, "nothing hidden, nothing to bring up");
  });
  await t("queue: the sort button goes from priority to newest, oldest and back", async () => {
    const { plugin, el } = await setup("## Tasks\n- [ ] a\n- [ ] b [priority:: high]\n- [ ] c [created:: 2020-01-02]\n- [ ] d\n- [ ] e renamed\n", { queueLimit: 9 });
    const shown = () => [...el.querySelectorAll(".rp-row .rp-text")].map((x) => x.textContent[0]).join("");
    const press = async () => { el.querySelector(".rp-sort").click(); await tick(); return shown(); };
    const typed = (key, n) => ({ ts: Date.now() - n * 60000, day: TODAY, type: "created", key, title: key });
    plugin.state.events = [typed("e", 5), typed("b", 4), { ts: Date.now(), day: TODAY, type: "edited", key: "e renamed", title: "e renamed", was: "e" }];
    plugin.refresh(); await tick();
    assert.strictEqual(shown(), "bacde");
    assert.strictEqual(await press(), "becda", "newest: typed, then dated, then by line");
    assert.ok(/newest first/i.test(el.querySelector(".rp-head").textContent));
    plugin.sortedAt.queueSort -= 3000; plugin.refresh(); await tick();
    assert.ok(!/first/i.test(el.querySelector(".rp-head").textContent), "the words go away");
    assert.strictEqual(await press(), "adceb", "oldest is the exact reverse");
    assert.strictEqual((await plugin.loadData()).queueSort, "oldest", "remembered");
    plugin.state.skips = { [TODAY]: { a: 1 } };
    plugin.refresh(); await tick();
    assert.strictEqual(shown(), "dceba", "put off today = last");
    plugin.state.skips = {};
    assert.strictEqual(await press(), "bacde");
  });
  await t("wins: sort button, and a pause button for the turns", async () => {
    const at = Date.now() - 1000;
    const wins = [1, 2, 3, 4, 5, 6].map((n) => ({ id: `w${n}`, day: TODAY, key: `k${n}`, title: `k${n}`, outcome: `k${n}`, path: TF, buff: "b", ts: at - n }));
    const { plugin, el } = await setup("## Tasks\n- [ ] a\n", { _state: { wins } });
    const shown = () => [...el.querySelectorAll(".rp-win .rp-text")].map((x) => x.textContent).join();
    const click = async (q) => { el.querySelector(q).click(); await tick(); };
    const grains = () => [...el.querySelectorAll(".rp-glass circle")].map((g) => !g.classList.contains("is-off"));
    const fallen = () => { const g = grains(); assert.strictEqual(g.length, 60); assert.strictEqual(g.filter(Boolean).length, 30, "no grain is lost"); return g.slice(30).filter(Boolean).length; };
    await click(".rp-sort");
    assert.ok(shown().startsWith("k6,k5"), shown());
    assert.strictEqual((await plugin.loadData()).winSort, "oldest");
    await click(".rp-sort");
    assert.ok(shown().startsWith("k1,k2"), shown());
    plugin.winsTurnedAt = Date.now() - 12100; plugin.autoTurnWins();
    assert.strictEqual(fallen(), 12, "a grain a second");
    await click(".rp-timer");
    assert.ok(plugin.settings.winsPaused && !el.querySelector(".rp-glass"));
    plugin.winsTurnedAt = 0; plugin.autoTurnWins();
    assert.ok(shown().startsWith("k1"), "paused");
    await click(".rp-timer");
    assert.strictEqual(fallen(), 0, "starts over");
    el.querySelector(".rp-win").click(); await tick();
    const was = (plugin.winsTurnedAt -= 10000);
    plugin.winsTickedAt = Date.now() - 1000; plugin.autoTurnWins();
    assert.ok(plugin.winsTurnedAt - was >= 1000, "time stands still while a win is open");
    el.querySelector(".rp-win").click(); await tick();
    plugin.winsTurnedAt = 0; plugin.autoTurnWins();
    assert.ok(shown().startsWith("k2,k3"), shown());
    assert.strictEqual(fallen(), 0, "turned over");
    plugin.settings.winSeconds = 0; plugin.refresh(); await tick();
    assert.strictEqual(el.querySelector(".rp-timer"), null);
  });
  // jsdom cannot animate, so without this stub the wins change without the movement.
  const animated = async (fn) => {
    const { prototype } = window.Element, runs = [];
    prototype.animate = function () { const run = { el: this }; runs.push(run); return run; };
    try { await fn(() => runs.splice(0).filter((run) => run.el.matches(".rp-item"))); }
    finally { delete prototype.animate; }
  };
  const someWins = (n) => ({ _state: { wins: Array.from({ length: n }, (_, i) => ({ id: `w${i}`, day: TODAY, key: `k${i}`, title: `k${i}`, outcome: `k${i}`, path: TF, ts: n - i })) } });
  await t("wins: a list that shows them all does not turn, another block still does", () => animated(async (moved) => {
    for (const n of [0, 2, 4]) {
      const { plugin, el } = await setup("## Tasks\n- [ ] a\n", someWins(n));
      const list = el.querySelectorAll(".rp-list")[1], was = list.innerHTML;
      plugin.winsTurnedAt = 0; plugin.autoTurnWins();
      assert.deepStrictEqual([list.innerHTML, list.className, moved().length], [was, "rp-list", 0], `${n} wins`);
      assert.strictEqual(list.textContent === "Nothing yet.", n === 0);
    }
    const { plugin, el } = await setup("## Tasks\n- [ ] a\n", someWins(2));
    const small = document.body.createDiv();
    await plugin.processors["rollover-plus"]("limit: 1", small, {});
    const names = (block) => [...block.querySelectorAll(".rp-win .rp-text")].map((x) => x.textContent).join();
    plugin.winsTurnedAt = 0; plugin.autoTurnWins();
    const runs = moved();
    assert.strictEqual(runs.length, 2, "one comes, one goes");
    assert.ok(small.querySelector(".is-turning"));
    runs[1].onfinish();
    assert.deepStrictEqual([names(small), names(el), document.querySelector(".is-turning")], ["k1,k0", "k0,k1", null]);
  }));
  await t("wins: they turn in a block with a limit above what it holds", () => animated(async (moved) => {
    const { plugin } = await setup("## Tasks\n" + "- [ ] a\n".repeat(60), someWins(70));
    const el = document.body.createDiv();
    await plugin.processors["rollover-plus"]("limit: 60", el, {});
    const list = el.querySelectorAll(".rp-list")[1];
    plugin.winsTurnedAt = 0; plugin.autoTurnWins();
    moved().filter((run) => run.onfinish).forEach((run) => run.onfinish());
    assert.deepStrictEqual([list.childElementCount, list.textContent.slice(0, 2), list.className], [50, "k1", "rp-list"]);
    assert.strictEqual(list.parentElement.querySelector(".rp-more").textContent, "+20", "those that are not in the block");
  }));
  await t("queue: a click on the count shows only that task, with its subtasks", async () => {
    const { plugin, el } = await setup("## Tasks\n- [ ] move\n    - [x] sign\n    - [ ] pack\n- [ ] plain\n");
    const folded = () => el.querySelector(".rp-item").classList.contains("is-folded");
    assert.deepStrictEqual([...el.querySelectorAll(".rp-fold")].map((x) => x.textContent), ["1/2"]);
    const tasks = () => [...el.querySelectorAll(".rp-row .rp-text")].map((x) => x.textContent).join();
    assert.ok(folded());
    assert.strictEqual(tasks(), "move,plain");
    el.querySelector(".rp-fold").click(); await tick();
    assert.ok(!folded());
    assert.strictEqual(tasks(), "move");
    assert.ok(el.querySelector(".rp-list.is-focus").style.getPropertyValue("--rp-rows") === "4", "as high as the wins");
    await tickBox(el.querySelectorAll(".rp-sub input")[0], false); await tick();
    assert.strictEqual(el.querySelector(".rp-fold").textContent, "0/2");
    assert.ok(!folded(), "stays open when the list is redrawn");
    el.querySelector(".rp-fold").click(); await tick();
    assert.ok(folded());
    assert.strictEqual(tasks(), "move,plain");
    el.querySelector(".rp-fold").click(); await tick();
    await tickBox(el.querySelector(".rp-row input")); await tick();
    assert.strictEqual(tasks(), "plain", "a finished task gives way to the others");
  });
  await t("settings: wins that never took turns still do not", async () => {
    const { plugin } = await setup("", { rotateWins: 0 });
    assert.strictEqual(plugin.settings.winSeconds, 0);
    assert.ok(!("rotateWins" in plugin.settings));
    assert.strictEqual((await setup("", { rotateWins: 5 })).plugin.settings.winSeconds, 30);
  });
  const inWindow = async (el, n, fn) => {
    const { open, close } = obsidian.Modal.prototype;
    let modal;
    obsidian.Modal.prototype.open = function () { modal = this; document.body.append(this.contentEl); this.onOpen(); };
    obsidian.Modal.prototype.close = function () { this.onClose(); };
    try { el.querySelectorAll(".rp-more")[n].click(); await tick(); await fn(modal.contentEl); modal.close(); }
    finally { Object.assign(obsidian.Modal.prototype, { open, close }); }
  };
  const order = (el) => [...el.querySelectorAll(".rp-row .rp-text")].map((x) => x.textContent).join("");
  // Drags row `from` to where row `to` is. Rows are 28px high.
  const drag = async (el, from, to, type = "mouse", wait = 0) => {
    const rows = [...el.querySelectorAll(".rp-row")].map((x) => x.parentElement), list = rows[0].parentElement, item = rows[from];
    for (const r of rows) r.getBoundingClientRect = () => { const top = [...list.children].indexOf(r) * 28; return { top, height: 28, bottom: top + 28 }; };
    const fire = (name, y) => item.dispatchEvent(Object.assign(new window.Event(name, { bubbles: true, cancelable: true }), { clientX: 100, clientY: y, button: 0, pointerId: 1, pointerType: type }));
    fire("pointerdown", from * 28 + 14);
    await tick(wait);
    fire("pointermove", from * 28 + 14 + Math.sign(to - from) * 7);
    fire("pointermove", to * 28 + 14 + Math.sign(to - from) * 2);
    fire("pointerup", to * 28 + 14);
    item.querySelector(".rp-text").click();
    await tick();
  };
  await t("lists: everything is there to scroll to; the timer waits meanwhile", async () => {
    const wins = Array.from({ length: 60 }, (_, i) => ({ id: `w${i}`, day: TODAY, key: `k${i}`, title: `k${i}`, outcome: `k${i}`, path: TF, ts: i + 1 }));
    const { plugin, el } = await setup("## Tasks\n" + "abcdef".split("").map((x) => `- [ ] ${x}\n`).join(""), { _state: { wins } });
    assert.strictEqual(order(el), "abcdef");
    assert.deepStrictEqual([el.querySelectorAll(".rp-win").length, el.querySelectorAll(".rp-more")[1].textContent], [50, "+56"]);
    const list = el.querySelectorAll(".rp-list")[1];
    list.scrollTop = 40;
    plugin.winsTurnedAt = 0; plugin.winsTickedAt = 0; plugin.autoTurnWins();
    assert.strictEqual(el.querySelector(".rp-win .rp-text").textContent, "k59");
    plugin.refresh(); await tick();
    assert.strictEqual(el.querySelectorAll(".rp-list")[1].scrollTop, 40, "a redraw keeps the place");
    el.querySelectorAll(".rp-list")[1].scrollTop = 0;
    plugin.winsTurnedAt = 0; plugin.autoTurnWins();
    assert.strictEqual(el.querySelector(".rp-win .rp-text").textContent, "k58");
  });
  await t("window: sorting there leaves the block alone until it is pinned", async () => {
    const { plugin, el } = await setup("## Tasks\n- [ ] a\n- [ ] b [priority:: high]\n- [ ] c\n- [ ] d\n- [ ] e\n");
    await inWindow(el, 0, async (w) => {
      assert.strictEqual(w.querySelector(".rp-pin"), null);
      w.querySelector(".rp-sort").click(); await tick();
      assert.deepStrictEqual([order(w), order(el), plugin.settings.queueSort], ["edcba", "bacde", "priority"]);
      w.querySelector(".rp-pin").click(); await tick();
      assert.deepStrictEqual([order(w), order(el), (await plugin.loadData()).queueSort, w.querySelector(".rp-pin")], ["edcba", "edcba", "newest", null]);
    });
  });
  await t("queue: dragging makes an order of its own, which stays the next day", async () => {
    const { plugin, el, tasks } = await setup("## Tasks\n- [ ] a\n- [ ] b [priority:: high]\n- [ ] c\n- [ ] d\n");
    el.parentElement.setAttribute("contenteditable", "true"); // as in Live Preview
    const text = tasks();
    assert.strictEqual(order(el), "bacd");
    await drag(el, 3, 0);
    assert.deepStrictEqual([order(el), plugin.settings.queueSort, tasks()], ["dbac", "custom", text]);
    assert.strictEqual(el.querySelector(".rp-text[contenteditable='true']"), null, "the end of a drag is not a click");
    assert.deepStrictEqual((await plugin.loadData())._state.order.keys, ["d", "b", "a", "c"]);
    plugin.state.skips = { [TODAY]: { d: 1 } }; plugin.refresh(); await tick();
    assert.strictEqual(order(el), "bacd", "put off = last for today");
    await drag(el, 2, 0);
    assert.strictEqual(order(el), "cbad");
    plugin.state.skips = { [D(-1)]: { d: 1 } }; plugin.refresh(); await tick();
    assert.strictEqual(order(el), "dcba", "back in its place the next day");
    plugin.state.skips = { [TODAY]: { d: 1 } }; plugin.refresh(); await tick();
    await drag(el, 3, 1);
    assert.strictEqual(order(el), "cdba", "a drag brings back what was put off");
    await plugin.app.vault.modify(plugin.app.vault.getAbstractFileByPath(TF), "## Tasks\n- [ ] new\n" + tasks().split("\n").slice(1).join("\n"));
    plugin.refresh(); await tick();
    assert.strictEqual(order(el), "cdbanew", "new ones come last");
    el.querySelector(".rp-sort").click(); await tick();
    assert.strictEqual(plugin.settings.queueSort, "priority");
    for (const want of ["newest", "oldest", "custom"]) { el.querySelector(".rp-sort").click(); await tick(); assert.strictEqual(plugin.settings.queueSort, want); }
    assert.strictEqual(order(el), "cdbanew", "kept while other orders were used");
    el.parentElement.removeAttribute("contenteditable");
  });
  await t("queue: in your own order a new !!! task comes first until it is dragged or put off", async () => {
    const { plugin, el, tasks } = await setup("## Tasks\n- [ ] a\n- [ ] b\n- [ ] c\n");
    await drag(el, 2, 0);
    assert.strictEqual(order(el), "cab");
    await plugin.app.vault.modify(plugin.app.vault.getAbstractFileByPath(TF), `${tasks().trimEnd()}\n- [ ] h [priority:: high]\n- [ ] u [priority:: highest]\n`);
    plugin.refresh(); await tick();
    assert.strictEqual(order(el), "ucabh");
    plugin.state.skips = { [TODAY]: { u: 1 } }; plugin.refresh(); await tick();
    assert.strictEqual(order(el), "cabhu", "put off = last for today");
    plugin.state.skips = {}; plugin.refresh(); await tick();
    await drag(el, 2, 1);
    assert.strictEqual(order(el), "uacbh", "still first after another task was moved");
    await drag(el, 0, 2);
    assert.strictEqual(order(el), "acubh", "stays where it was put");
  });
  await t("queue: on a touch screen a task moves only after it was held; the newest order wins a sync", async () => {
    const { plugin, el } = await setup("## Tasks\n- [ ] a\n- [ ] b\n- [ ] c\n");
    await drag(el, 0, 2, "touch");
    assert.deepStrictEqual([order(el), plugin.state.order], ["abc", undefined]);
    plugin.refresh(); await tick();
    await drag(el, 0, 2, "touch", 450);
    assert.strictEqual(order(el), "bca");
    const { mergeState } = Plugin.helpers;
    const x = { order: { keys: ["a"], at: 1 } }, y = { order: { keys: ["b"], at: 2 } };
    assert.deepStrictEqual([mergeState(x, y).order.keys, mergeState(y, x).order.keys, mergeState(x, { cleared: 5 }).order], [["b"], ["b"], null]);
  });
  await t("queue: a subtask inside a subtask is indented further", async () => {
    const { el } = await setup("## Tasks\n- [ ] move\n    - [ ] pack\n        - [ ] glasses\n            - [ ] wrap\n        - [ ] boxes\n\t- [ ] keys\n");
    const depth = [...el.querySelectorAll(".rp-sub")].map((x) => x.textContent + x.style.getPropertyValue("--rp-depth"));
    assert.deepStrictEqual(depth, ["pack0", "glasses1", "wrap2", "boxes1", "keys0"]);
  });
  await t("quick capture: dates, subtasks, commands and undo", async () => {
    const { plugin, tasks } = await setup("## Tasks\n- [ ] dentist [scheduled:: 2099-01-01]\n");
    let undo;
    plugin.notify = (_, changes) => { undo = changes; };
    await plugin.quickCapture("  ");
    await plugin.quickCapture("- [ ] call Anna tomorrow !!");
    assert.ok(tasks().includes(`- [ ] call Anna [scheduled:: ${D(1)}] [priority:: high]`), tasks());
    await plugin.quickCapture("Buy: eggs, milk, bread");
    assert.ok(/- \[ \] Buy\n +- \[ \] eggs\n +- \[ \] milk/.test(tasks()), tasks());
    await plugin.undo(undo);
    assert.ok(!tasks().includes("eggs") && tasks().includes("call Anna"));
    await plugin.quickCapture("cancel dentist");
    assert.ok(/- \[-\] dentist/.test(tasks()), tasks());
    assert.ok(plugin.commands.some((c) => c.id === "quick-capture"));
  });
  await t("LLM: a request that never answers is given up", async () => {
    const { plugin } = await setup(undefined, past());
    plugin.llm.timeout = 20;
    obsidian.requestUrl = () => new Promise(() => {});
    assert.strictEqual(await plugin.llm.callJSON("a", "b"), null);
  });
  await t("graph: the animation stops, zoom keeps the point under the cursor, notes open", async () => {
    const { plugin, app } = await setup(undefined, past());
    const view = plugin.views["rollover-plus-graph"]({});
    const real = global.requestAnimationFrame;
    let asked = 0;
    global.requestAnimationFrame = () => ++asked;
    await view.onOpen();
    Object.defineProperty(view.canvas, "isConnected", { value: true });
    view.canvas.getContext = () => new Proxy({}, { get: () => () => ({ width: 40 }), set: () => true });
    let frames = 0;
    while (view.raf && frames < 2000) { view.tick(); frames++; }
    assert.ok(frames > 100 && frames < 400, `${frames} frames`);
    view.refresh(); view.tick();
    assert.strictEqual(view.raf, null, "nothing new: drawn once");
    global.requestAnimationFrame = real;
    const node = view.graph.nodes.find((n) => n.type === "Task"), p = view.onScreen(node.id), { k } = view.view;
    view.zoom(p, 2);
    assert.ok(Math.hypot(view.onScreen(node.id).x - p.x, view.onScreen(node.id).y - p.y) < 1e-6 && Math.abs(view.view.k - Math.min(8, k * 2)) < 1e-9);
    [...view.containerEl.querySelectorAll("button")].find((b) => b.textContent === "Reset layout").click();
    assert.strictEqual(view.heat, 1, "a reset lays the nodes out again");
    let opened;
    app.workspace.openLinkText = (...a) => { opened = a; };
    view.openNote(node);
    assert.deepStrictEqual(opened, [TF, "", "tab"]);
    await view.onClose();
  });
  await t("trail: the time a task was added is a tree down to the minute", () => {
    const at = (text) => obsidian.moment(text).valueOf();
    const ev = (text, key, extra = {}) => ({ ts: at(text), day: text.slice(0, 10), type: "created", key, title: key, path: TF, ...extra });
    const g = buildGraph({ events: [
      ev("2020-10-10 14:38", "a"), ev("2020-10-10 14:38", "b"), ev("2020-11-03 14:05", "c"),
      { ...ev("2026-12-14 09:00", "old"), type: "rolled", from: "Journal/2026-12-01.md" }, { ...ev("2020-11-03 01:00", "zone"), ts: 5 },
    ] });
    const path = (id) => { const up = (x, type) => g.edges.find((e) => e.source === x && e.type === type)?.target; const out = []; for (let x = up(id, "CREATED_AT"); x; x = up(x, "WITHIN")) out.unshift(g.nodes.find((n) => n.id === x).label); return out.join(" "); };
    assert.deepStrictEqual(["a", "b", "c", "old", "zone"].map((k) => path(`task:${k}`)), ["2020 10 10 14 38", "2020 10 10 14 38", "2020 11 03 14 05", "2026 12 01", "2020 11 03"]);
    assert.strictEqual(g.nodes.filter((n) => n.label === "2020").length, 1);
    assert.ok(!g.nodes.some((n) => n.type === "Note" || n.type === "Day"));
  });
  await t("tags: a title that names a known tag gets it, unless the user chose; a missing parent is filled in", async () => {
    const { plugin } = await setup(undefined, past());
    const { categorize } = Plugin.helpers, s = plugin.state;
    plugin.learn("pay phone bill", { area: "Utilities", spends: true, subjects: ["phone"] }, { phone: { parent: null, area: "Utilities" }, mom: { parent: null, area: "Personal" } });
    const tag = (title) => categorize(title, title.toLowerCase(), s.links, s.topics).path.join(" › ");
    assert.deepStrictEqual(["desktop phone", "sort phones", "microphone", "call mom"].map(tag), ["Utilities › phone", "Utilities › phone", "", "Personal › mom"]);
    plugin.fixTask("desktop phone", "desktop phone", { subjects: [] });
    assert.strictEqual(tag("desktop phone"), "");
    plugin.learn("x", { area: "Personal", spends: false, subjects: ["mom"] }, { mom: { parent: "family", area: "Personal" }, family: { parent: null, area: "Personal" } });
    assert.strictEqual(tag("call mom"), "Personal › family › mom");
    assert.ok(/call mom = mom, not phone/.test(Plugin.helpers.GRAPH_PROMPT));
  });
  await t("trail: short labels, wins without a logged task are linked, everything fits a phone", async () => {
    const data = past();
    data._state.wins.push({ id: "far", day: TODAY, key: "fix the old desktop phone", title: "Fix the old desktop phone", outcome: "The phone works again", path: "x.md", ts: Date.now() });
    const { plugin } = await setup(undefined, data);
    plugin.learn("fix the old desktop phone", { area: "Utilities", spends: false, subjects: ["phone"], short: "desktop phone" }, { phone: { parent: null, area: "Utilities" } });
    const g = buildGraph(plugin.state), edge = (a, b) => g.edges.some((e) => e.source === a && e.target === b);
    assert.ok(edge("task:fix the old desktop phone", "win:far") && edge("task:fix the old desktop phone", "topic:phone"));
    assert.strictEqual(g.nodes.find((n) => n.id === "win:far").meta.short, "desktop phone");
    const view = plugin.views["rollover-plus-graph"]({});
    const real = global.requestAnimationFrame; global.requestAnimationFrame = () => 1;
    await view.onOpen();
    Object.defineProperty(view.canvas, "isConnected", { value: true });
    Object.defineProperty(view.canvas, "clientWidth", { value: 360 }); Object.defineProperty(view.canvas, "clientHeight", { value: 320 });
    const drawn = [];
    view.canvas.getContext = () => new Proxy({}, { get: (_, k) => (k === "fillText" ? (text, x, y) => drawn.push({ text, x, y }) : () => ({ width: 60 })), set: () => true });
    while (view.raf && view.heat !== 0) { drawn.length = 0; view.tick(); }
    global.requestAnimationFrame = real;
    for (const n of view.visibleNodes()) { const p = view.onScreen(n.id); assert.ok(p.x > 0 && p.x < 360 && p.y > 0 && p.y < 320, `${n.id} ${p.x},${p.y}`); }
    assert.ok(drawn.length > 5 && drawn.every((a, i) => drawn.slice(i + 1).every((b) => Math.abs(a.x - b.x) >= 60 || Math.abs(a.y - b.y) >= 16)), "labels do not overlap");
    assert.ok(drawn.every((d) => d.text.length <= 25));
    await view.onClose();
  });
  await t("trail: nothing is drawn twice", () => {
    const at = (text) => obsidian.moment(text).valueOf();
    const ev = (text, key, type = "created") => ({ ts: at(text), day: text.slice(0, 10), type, key, title: key, path: TF });
    const win = (id, text) => ({ id, ts: at(text), day: text.slice(0, 10), key: "cook dinner", title: "cook dinner", outcome: `Dinner ${id}`, path: TF });
    const { tidyGraph, labelOf } = Plugin.helpers;
    const full = buildGraph({
      events: [ev("2020-10-10 14:38", "cook dinner"), ev("2020-10-10 14:50", "b"), ev("2020-10-12 09:05", "c"), ev("2020-10-12 10:00", "cook dinner", "completed")],
      wins: [win("w1", "2020-10-11 19:00"), win("w2", "2020-10-12 10:00")],
      links: { "cook dinner": { area: "Food", subjects: ["dinner"], short: "dinner", related: [], at: 1 } }, topics: { dinner: { parent: null, area: "Food" } },
    });
    const { nodes, edges } = tidyGraph(full);
    const task = nodes.find((n) => n.id === "task:cook dinner");
    assert.ok(!nodes.some((n) => n.type === "Win") && full.nodes.filter((n) => n.type === "Win").length === 2, "the export still has them");
    assert.deepStrictEqual([labelOf(task), task.meta.wins.map((w) => w.outcome)], ["Cook dinner", ["Dinner w1", "Dinner w2"]]);
    const name = (id) => nodes.find((n) => n.id === id).label;
    assert.deepStrictEqual(nodes.filter((n) => n.type === "Time").map((n) => n.label).sort(), ["10 14", "12 09:05", "2020-10", "38", "50"]);
    assert.deepStrictEqual(edges.filter((e) => e.type === "WITHIN").map((e) => `${name(e.source)} < ${name(e.target)}`).sort(), ["10 14 < 2020-10", "12 09:05 < 2020-10", "38 < 10 14", "50 < 10 14"]);
  });
  await t("trail: the same task in two languages is one node between its action and its subject", async () => {
    const { plugin } = await setup(undefined, past());
    const events = ["call mom", "позвонить маме"].map((title, i) => ({ ts: i + 1, day: TODAY, type: "created", key: title, title, path: TF }));
    Object.assign(plugin.state, { events, wins: [] });
    const asked = [];
    const answer = (n, action, subject, short) => ({ n, action, short, area: "Personal", spends: false, subjects: [subject], related: [] });
    const topics = (...names) => names.map((name) => ({ name, parent: name === "маме" ? "семья" : "family", area: "Personal" }));
    const replies = [
      { tasks: [answer(1, "call", "mom", "call mom"), answer(2, "позвонить", "маме", "позвонить маме")], subjects: topics("mom", "маме") },
      { tasks: [answer(1, "call", "mom", "call mom"), answer(2, "call", "mom", "call mom")], subjects: topics("mom") },
    ];
    obsidian.requestUrl = async (req) => { asked.push(JSON.parse(req.body)); return { status: 200, json: claude(replies[asked.length - 1]) }; };
    await plugin.regenerate({ tags: true });
    assert.strictEqual(asked.length, 2, "sent back once");
    assert.ok(asked[0].system.includes("ALWAYS English"));
    assert.match(asked[1].messages[0].content, /broke the rules:\n- n 2: "позвонить маме" is not English\n- n 2: "позвонить" is not English/);
    const { nodes, edges } = Plugin.helpers.tidyGraph(buildGraph(plugin.state));
    const tasks = nodes.filter((n) => n.type === "Task");
    assert.deepStrictEqual(tasks.map((n) => [Plugin.helpers.labelOf(n), n.meta.tasks.map((x) => x.title)]), [["Call mom", ["call mom", "позвонить маме"]]]);
    assert.deepStrictEqual(edges.filter((e) => e.source === tasks[0].id && e.type !== "CREATED_AT").map((e) => e.target).sort(), ["action:call", "topic:mom"]);
    // Still wrong after the second try: nothing foreign is stored.
    asked.length = 0; replies[1] = replies[0];
    Object.assign(plugin.state, { links: {}, topics: {} });
    await plugin.regenerate({ tags: true });
    const link = plugin.state.links["позвонить маме"];
    assert.deepStrictEqual([asked.length, link.action, link.short, link.subjects, Object.keys(plugin.state.topics).sort()], [2, null, "", [], ["family", "mom"]]);
  });
  await t("trail: names in another language, and back, without touching the tags", async () => {
    const { plugin } = await setup(undefined, past());
    plugin.state.events = [{ ts: 1, day: TODAY, type: "created", key: "read a book", title: "read a book", path: TF }, { ts: 2, day: TODAY, type: "created", key: "lamp #home/desk", title: "lamp #home/desk", path: TF }];
    plugin.state.wins = [];
    plugin.learn("read a book", { area: "Learning", spends: false, subjects: ["book"], action: "read", short: "read book" }, { book: { parent: null, area: "Learning" } });
    const words = { "read (verb)": "Читати", book: "книга", "read book": "Читати книгу", learning: "Навчання" }, asked = [];
    let skip = "book";
    obsidian.requestUrl = async (req) => {
      const body = JSON.parse(req.body); asked.push(body);
      const names = body.messages[0].content.split("\n").map((l) => l.match(/^(\d+)\. (.*)/)).filter((m) => m[2] !== skip).map((m) => ({ n: +m[1], name: words[m[2].toLowerCase()] }));
      skip = null;
      return { status: 200, json: claude({ names }) };
    };
    const view = plugin.views["rollover-plus-graph"]({});
    await view.onOpen();
    const label = (id) => Plugin.helpers.labelOf(view.graph.nodes.find((n) => n.id === id));
    const all = () => { view.refresh(); return ["action:read", "topic:book", "cat:Learning", "task:read a book", "tag:home/desk"].map(label); };
    const english = ["Read", "Book", "Learning", "Read book", "Desk"];
    await plugin.renameGraph({ all: true });
    assert.deepStrictEqual([all(), asked.length], [english, 0], "English needs no LLM");
    plugin.settings.graphLanguage = "Українська";
    assert.deepStrictEqual(all(), english, "nothing is sent before the button is pressed");
    await plugin.renameGraph({ all: true });
    assert.deepStrictEqual(all(), ["Читати", "Книга", "Навчання", "Читати книгу", "Desk"]);
    assert.strictEqual(asked[1].messages[0].content.split("\n").length, 1, "only the missing one is asked again");
    assert.deepStrictEqual(plugin.state.links["read a book"].subjects, ["book"]);
    await plugin.renameGraph();
    assert.strictEqual(asked.length, 2, "nothing new to name");
    const merged = mergeState(plugin.state, { names: { "spanish|word:book": { name: "libro", at: 5 } } });
    assert.ok(merged.names["spanish|word:book"] && merged.names["українська|word:book"]);
    plugin.settings.graphLanguage = "English";
    assert.deepStrictEqual(all(), english);
    await view.onClose();
  });
  const deletable = (app) => { // the mock vault has no delete
    app.vault.delete = async (f) => { app.vault.files.delete(f.path); const dir = app.vault.getAbstractFileByPath(f.path.split("/").slice(0, -1).join("/")); dir.children = dir.children.filter((x) => x !== f); };
  };
  const task = (...titles) => titles.map((title, i) => ({ ts: i + 1, day: TODAY, type: "created", key: title.toLowerCase(), title, path: TF }));
  const about = (...subjects) => ({ area: "Treats", spends: false, subjects });
  await t("trail history: a version before each change, and back again, also against another device", async () => {
    const { plugin, app } = await setup(undefined, past());
    deletable(app);
    const topics = { luggage: { parent: null, area: "Treats" }, baggage: { parent: null, area: "Treats" } };
    plugin.learn("t1", about("luggage"), topics); plugin.learn("t2", about("baggage"), topics);
    const ids = () => Object.keys(plugin.state.topics).sort().join();
    const old = JSON.parse(JSON.stringify(plugin.state));
    plugin.mergeTopic("baggage", "luggage");
    await plugin.committing;
    const versions = () => Promise.all(plugin.versionFiles().map((f) => plugin.readVersion(f)));
    assert.deepStrictEqual((await versions()).map((v) => v.message), ["before correcting a tag"]);
    assert.ok(!app.vault.get(plugin.versionFiles()[0].path).includes("llm"), "no settings in it");
    await tick(5);
    plugin.learn("t3", about("film"), { film: { parent: null, area: "Treats" } });
    const merged = JSON.parse(JSON.stringify(plugin.state));
    await tick(5);
    await plugin.restoreGraph((await versions())[0]);
    assert.strictEqual(ids(), "baggage,luggage");
    assert.ok(!plugin.state.topics.baggage.fixed && plugin.state.wins.length === 45, "tasks and wins are not touched");
    for (const device of [old, merged]) {
      const both = mergeState(plugin.state, device);
      assert.deepStrictEqual(both, mergeState(device, plugin.state));
      assert.ok(!both.topics.film && !both.topics.baggage.fixed, "what was undone does not come back");
    }
    const [back] = await versions();
    assert.ok(/^before going back/.test(back.message));
    await tick(5);
    await plugin.restoreGraph(back); // going back can be undone
    assert.strictEqual(ids(), "baggage,film,luggage");
    assert.strictEqual(plugin.state.topics.baggage.fixed.alias, "luggage");
    const n = plugin.versionFiles().length;
    plugin.lastCommit = null; await plugin.commitGraph("again");
    plugin.lastCommit = null; await plugin.commitGraph("and again");
    assert.ok(plugin.versionFiles().length <= n + 1, "no second copy of the same graph");
    await plugin.clearLog();
    assert.strictEqual(plugin.versionFiles().length, 0);
  });
  await t("trail history: old versions are thinned out to one a day", async () => {
    const { plugin, app } = await setup(undefined, past());
    deletable(app);
    await app.vault.createFolder("RolloverPlus/Trail history");
    for (let day = 1; day <= 9; day++) for (let h = 0; h < 5; h++) await app.vault.create(`RolloverPlus/Trail history/2026-01-0${day} 0${h}0000-000.json`, "{}");
    await app.vault.create("RolloverPlus/Trail history/mine.json", "{}");
    await plugin.pruneVersions();
    assert.deepStrictEqual(plugin.versionFiles().slice(30).map((f) => f.path.slice(-26, -5)), ["2026-01-03 040000-000", "2026-01-02 040000-000", "2026-01-01 040000-000"]);
    assert.ok(app.vault.get("RolloverPlus/Trail history/mine.json"), "other files stay");
  });
  await t("duplicates: proposed in their own block, merged only when approved, not proposed twice", async () => {
    const { plugin } = await setup(undefined, past());
    Object.assign(plugin.state, { wins: [], events: task("renew passport", "renew the passport", "pay rent", "pay rent for the garage", "budget 2026", "budget 2027", "pack luggage", "check baggage", "extend passport") });
    const topics = { trip: { parent: null, area: "Treats" }, trips: { parent: null, area: "Treats" }, luggage: { parent: null, area: "Treats" }, baggage: { parent: null, area: "Treats" }, doctor: { parent: null, area: "Health" }, dentist: { parent: "doctor", area: "Health" } };
    plugin.learn("pack luggage", about("luggage", "trip"), topics); plugin.learn("check baggage", about("baggage", "trips"), topics); plugin.learn("pay rent", about("dentist"), topics);
    const found = () => Plugin.helpers.findDuplicates(plugin.state).map((p) => [p.from.name, p.into.name].sort().join(" = ")).sort();
    assert.deepStrictEqual(found(), ["renew passport = renew the passport", "trip = trips"]);
    const asked = [];
    obsidian.requestUrl = async (req) => {
      const lines = JSON.parse(req.body).messages[0].content.split("\n"); asked.push(lines);
      const n = (text) => lines.findIndex((l) => l.endsWith(`: ${text}`)) + 1;
      return { status: 200, json: claude({ same: [[n("luggage"), n("baggage")], [n("dentist"), n("doctor")], [n("luggage"), n("pay rent")], [n("renew passport"), n("extend passport")], [1, 999], "x"] }) };
    };
    assert.strictEqual(await plugin.checkDuplicates(), true);
    assert.deepStrictEqual(found(), ["baggage = luggage", "extend passport = renew passport", "renew passport = renew the passport", "trip = trips"]);
    assert.strictEqual(await plugin.checkDuplicates(), false, "nothing new, nothing sent");
    assert.strictEqual(asked.length, 1);

    const view = plugin.views["rollover-plus-graph"]({});
    await view.onOpen();
    const press = (names, label) => { view.refresh(); [...view.duplicatesEl.querySelectorAll(".rp-pair")].find((r) => names.every((x) => r.textContent.includes(x))).querySelectorAll("button")[label === "Merge" ? 0 : 1].click(); view.refresh(); };
    const nodes = () => view.graph.nodes;
    assert.ok(nodes().some((n) => n.id === "topic:trips") && nodes().some((n) => n.id === "topic:trip"), "nothing merged yet");
    press(["Trip"], "Merge");
    assert.strictEqual(nodes().filter((n) => /^topic:trips?$/.test(n.id)).length, 1);
    press(["Baggage"], "Keep both");
    press(["renew the passport"], "Merge");
    const one = nodes().find((n) => n.meta.tasks?.length === 2);
    assert.deepStrictEqual(one.meta.tasks.map((x) => x.title).sort(), ["renew passport", "renew the passport"]);
    assert.deepStrictEqual(found(), ["extend passport = renew passport"]);
    view.renderInspector(one);
    [...view.inspectorEl.querySelectorAll("button")].find((b) => b.textContent.startsWith("Separate")).click();
    view.refresh();
    assert.ok(!nodes().some((n) => n.meta.tasks?.length > 1));
    assert.ok(!found().includes("renew passport = renew the passport"), "not proposed again");
    await view.onClose();
  });
  await t("trail: time can be off from the start", async () => {
    const { plugin } = await setup(undefined, { ...past(), graphTime: false });
    const view = plugin.views["rollover-plus-graph"]({});
    await view.onOpen();
    const times = () => view.visibleNodes().some((n) => n.type === "Time");
    assert.strictEqual(times(), false);
    plugin.settings.graphTime = true; view.refresh();
    assert.strictEqual(times(), true);
    view.chips.Time.click(); view.refresh();
    assert.strictEqual(times(), false, "the button holds until the setting changes");
    await view.onClose();
  });
  await t("trail: labels have no articles and no #tags", () => {
    const { labelOf } = Plugin.helpers;
    const of = (label, short, type = "Task") => labelOf({ type, label, meta: { short } });
    assert.deepStrictEqual([of("clean the apartment"), of("x", "the budget"), of("desk #home/office"), of("#home"), of("fix issue #12"), of("take vitamin A"), of("The Hague", "", "Category")],
      ["Clean apartment", "Budget", "Desk", "#home", "Fix issue #12", "Take vitamin A", "The Hague"]);
  });
  await t("export: times to the minute, no raw clock values", async () => {
    const { plugin, app } = await setup(undefined, past());
    await plugin.exportLog();
    const json = JSON.parse(app.vault.get(`RolloverPlus/rollover-plus-log-${TODAY}.json`));
    for (const e of [...json.events, ...json.wins]) assert.ok(/^\d{4}-\d\d-\d\d \d\d:\d\d$/.test(e.time) && !("ts" in e));
  });
  await t("sync: buffs and links merge the same from both sides", () => {
    const w = { id: "w1", day: TODAY, key: "a", title: "a", outcome: "a", path: TF, ts: 5 };
    const x = { wins: [{ ...w, buff: "old", describedAt: 10 }], links: { a: { area: "Home", related: [], at: 10 } } };
    const y = { wins: [{ ...w, outcome: "New", buff: "new", describedAt: 20 }], links: { a: { area: "Work", related: [], at: 20 }, b: { area: "Food", related: ["a"], at: 1 } } };
    const m = mergeState(x, y);
    assert.deepStrictEqual(m, mergeState(y, x));
    assert.deepStrictEqual([m.wins[0].buff, m.wins[0].outcome, m.links.a.area, Object.keys(m.links).length], ["new", "New", "Work", 2]);
    assert.strictEqual(mergeState(x, { wins: [w] }).wins[0].buff, "old");
  });
  await t("LLM down or refusing: task and win are kept as typed", async () => {
    for (const fake of [() => reply(null, 500), () => reply({ content: [], stop_reason: "refusal" }), () => { obsidian.requestUrl = async () => { throw new Error("offline"); }; }]) {
      fake();
      const { plugin, type, el, tasks } = await setup("## Tasks\n- [ ] a\n", { llm: true, llmProvider: "anthropic" });
      await type(NOTE, ["x", "- [ ] lunch"]);
      await tickBox(el.querySelector(".rp-row input"));
      assert.ok(/- \[.\] lunch( \[completion|$|\n)/.test(tasks()), tasks());
      assert.strictEqual(plugin.state.wins[0].outcome, "a");
    }
  });
  await t("LLM command line: refused on mobile", async () => {
    const { plugin } = await setup(undefined, { llm: true, llmProvider: "claude-code", llmBridgeMode: "cli" });
    assert.strictEqual(await plugin.llm.callJSON("a", "b"), null);
  });

  await t("data from 1.0, 4.0 and 5.2 is taken over", async () => {
    const { plugin } = await setup(undefined, {
      winTone: "warm", settings: { llmModel: "m1", winTone: "rpg", journalFolder: "J" }, features: { winsPanel: false, dashboard: true },
      _state: { wins: [{ day: TODAY, key: "a", title: "a", outcome: "a", ts: 1 }], events: [] },
    });
    assert.deepStrictEqual([plugin.settings.winTone, plugin.settings.llmModel, plugin.settings.winsPanel, plugin.settings.llm], ["warm", "m1", false, false]);
    assert.ok(plugin.state.wins[0].id);
    await plugin.save();
    assert.strictEqual(plugin._data.settings.journalFolder, "J", "unknown saved data is kept");
  });
  await t("settings tab renders for every provider", async () => {
    const { plugin } = await setup();
    for (const llmProvider of Object.keys(Plugin.helpers.PROVIDERS)) {
      Object.assign(plugin.settings, { llmProvider, winTone: "custom" });
      await plugin.settingTab.display();
      assert.ok(plugin.settingTab.containerEl.childElementCount > 40);
    }
  });
  await t("renamed", () => {
    const manifest = require("../manifest.json");
    assert.deepStrictEqual([manifest.id, manifest.name, manifest.version], ["rollover-plus-next", "Rollover Plus Next", require("../package.json").version]);
  });

  console.log(`features: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.log("CRASH", e); process.exit(1); });
