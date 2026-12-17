// Feature tests: the wins panel and win phrases. Run alone with `node test/features/wins.js`.
const { run, assert, obsidian, Plugin, D, TODAY, tick, TF, setup, tickBox, claude, clockAt } = require("./_helpers");

run("features/wins", async (t) => {
  await t("wins: those that do not fit take turns; a new one or an open one stops that", async () => {
    // The wins below are at 09:05 today: before that hour they would be in the future and a new win would sort
    // below them (#60). Noon keeps them in the past whenever the suite runs.
    const restore = clockAt(`${TODAY} 12:00`);
    try {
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
      assert.strictEqual(wait(30), "k5,k2,k3,k4", "one slot at a time (UX-17)");
      assert.strictEqual(wait(30), "k5,k6,k3,k4");
      assert.strictEqual(when()[1], old.format("D MMM"));
      el.querySelectorAll(".rp-win")[1].click(); await tick();
      assert.strictEqual(names(), "k6", "the others make room");
      assert.strictEqual(el.querySelector(".rp-details").textContent, "First win of the day14:38", "its time, as the date is above");
      assert.strictEqual(wait(60), "k6", "one is being read");
      el.querySelector(".rp-win").click(); await tick();
      plugin.settings.winSeconds = 0;
      assert.strictEqual(wait(60), "k5,k6,k3,k4", "switched off");
      await tickBox(el.querySelector(".rp-row input")); await tick();
      assert.ok(names().startsWith("a,k1"), names());
    } finally { restore(); }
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
  await t("wins: the subtasks are behind the count of their task", async () => {
    const { plugin, el } = await setup("## Tasks\n- [ ] zzz\n    - [ ] one\n        - [ ] two\n- [ ] other\n");
    const wins = () => [...el.querySelectorAll(".rp-panel")[1].querySelectorAll(".rp-win .rp-text")].map((x) => x.textContent).join();
    const panel = () => el.querySelectorAll(".rp-panel")[1];
    await tickBox(el.querySelectorAll(".rp-sub input")[0]); await tick();
    assert.strictEqual(wins(), "one", "its task is still open");
    await tickBox(el.querySelectorAll(".rp-sub input")[1]); await tick();
    assert.strictEqual(wins(), "zzz");
    for (const w of plugin.state.wins) w.ts -= 1; // "other" is newer even if it is ticked in the same millisecond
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
    assert.ok(shown().startsWith("k5,k2,k3,k4"), shown()); // one slot turned (UX-17)
    assert.strictEqual(fallen(), 0, "turned over");
    plugin.settings.winSeconds = 0; plugin.refresh(); await tick();
    assert.strictEqual(el.querySelector(".rp-timer"), null);
  });
  // jsdom cannot animate, so without this stub the wins change without the movement.
  const animated = async (fn) => {
    const { prototype } = window.Element, runs = [];
    prototype.animate = function () { const run = { el: this, cancel() {} }; runs.push(run); return run; };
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
    assert.strictEqual(runs.length, 1, "the one in the slot fades out (UX-17)");
    runs[0].onfinish();
    assert.strictEqual(moved().length, 1, "the next one fades in");
    assert.deepStrictEqual([names(small), names(el)], ["k1,k0", "k0,k1"]);
  }));
  await t("wins: they turn in a block with a limit above what it holds", () => animated(async (moved) => {
    const { plugin } = await setup("## Tasks\n" + "- [ ] a\n".repeat(60), someWins(70));
    const el = document.body.createDiv();
    await plugin.processors["rollover-plus"]("limit: 60", el, {});
    const list = el.querySelectorAll(".rp-list")[1];
    plugin.winsTurnedAt = 0; plugin.autoTurnWins();
    moved().filter((run) => run.onfinish).forEach((run) => run.onfinish());
    assert.deepStrictEqual([list.childElementCount, list.querySelector(".rp-win .rp-text").textContent, list.className], [50, "k50", "rp-list"]); // slot 1 took the next win (UX-17)
    assert.strictEqual(list.parentElement.querySelector(".rp-more").textContent, "+20", "those that are not in the block");
  }));
});
