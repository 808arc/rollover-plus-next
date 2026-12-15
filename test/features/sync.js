// Feature tests: several devices sharing one data.json. Run alone with `node test/features/sync.js`.
const { run, assert, Plugin, D, TODAY, tick, TF, setup, tickBox, mergeState, win, keys, copy } = require("./_helpers");

run("features/sync", async (t) => {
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
  await t("sync: buffs and links merge the same from both sides", () => {
    const w = { id: "w1", day: TODAY, key: "a", title: "a", outcome: "a", path: TF, ts: 5 };
    const x = { wins: [{ ...w, buff: "old", describedAt: 10 }], links: { a: { area: "Home", related: [], at: 10 } } };
    const y = { wins: [{ ...w, outcome: "New", buff: "new", describedAt: 20 }], links: { a: { area: "Work", related: [], at: 20 }, b: { area: "Food", related: ["a"], at: 1 } } };
    const m = mergeState(x, y);
    assert.deepStrictEqual(m, mergeState(y, x));
    assert.deepStrictEqual([m.wins[0].buff, m.wins[0].outcome, m.links.a.area, Object.keys(m.links).length], ["new", "New", "Work", 2]);
    assert.strictEqual(mergeState(x, { wins: [w] }).wins[0].buff, "old");
  });

  // ---- regression: merging two devices' data.json drops no event
  const ev = (ts, type, key, path = TF) => ({ ts, day: TODAY, type, key, title: key, path });
  const evKeys = (s) => s.events.map((e) => `${e.ts}|${e.type}|${e.key}`).sort().join();

  await t("sync: merging two data.json files keeps every event of both, in time order", () => {
    const a = { events: [ev(1, "created", "a"), ev(3, "completed", "a"), ev(5, "rolled", "x")] };
    const b = { events: [ev(2, "created", "b"), ev(3, "completed", "b"), ev(4, "skipped", "a"), ev(5, "rolled", "x", "Journal/other.md")] };
    const m = mergeState(a, b);
    assert.strictEqual(m.events.length, 7, "only exact copies are one event");
    assert.strictEqual(evKeys(m), evKeys({ events: [...a.events, ...b.events] }));
    assert.deepStrictEqual(m.events.map((e) => e.ts), [1, 2, 3, 3, 4, 5, 5]);
    assert.deepStrictEqual(m, mergeState(b, a));
    assert.deepStrictEqual(mergeState(m, a), m, "merging again adds nothing");
  });

  await t("sync: undoing a win on one device keeps the events of both", () => {
    const a = { wins: [win("a", 10)], events: [ev(10, "completed", "a")] };
    const b = { wins: [], gone: { [`${TODAY}|a|${TF}`]: 20 }, events: [ev(10, "completed", "a"), ev(20, "reopened", "a"), ev(21, "created", "z")] };
    const m = mergeState(a, b);
    assert.strictEqual(keys(m), "");
    assert.strictEqual(evKeys(m), "10|completed|a,20|reopened|a,21|created|z");
  });

  await t("sync: two devices working at once, saving in turn, end with the same full log", async () => {
    const A = await setup("## Tasks\n- [ ] one\n- [ ] two\n"), B = await setup("## Tasks\n- [ ] three\n");
    await A.plugin.save();
    B.plugin._data = copy(A.plugin._data); // both start from the same data.json
    await tickBox(A.el.querySelector(".rp-row input"));
    A.plugin.log("skipped", { key: "two", title: "two" }, { path: TF });
    await tick(5);
    await tickBox(B.el.querySelector(".rp-row input"));
    B.plugin.log("created", { key: "four", title: "four" }, { path: TF });
    const all = evKeys({ events: [...A.plugin.state.events, ...B.plugin.state.events] });
    await A.plugin.save(); // A writes first
    B.plugin._data = copy(A.plugin._data); // the sync brings A's file to B, then B writes
    await B.plugin.save();
    assert.strictEqual(evKeys(B.plugin._data._state), all);
    assert.strictEqual(keys({ wins: B.plugin._data._state.wins.slice().sort((x, y) => x.key.localeCompare(y.key)) }), "one,three");
    A.plugin._data = copy(B.plugin._data);
    await A.plugin.onExternalSettingsChange();
    assert.strictEqual(evKeys(A.plugin.state), all);
    assert.deepStrictEqual(mergeState(A.plugin.state), mergeState(B.plugin.state), "both devices settle on one log");
  });

  await t("sync: a data.json written by a device that never saw these events does not remove them", async () => {
    const A = await setup();
    for (let i = 0; i < 5; i++) A.plugin.log("created", { key: `k${i}`, title: `k${i}` }, { path: TF });
    await A.plugin.save();
    const mine = evKeys(A.plugin._data._state);
    A.plugin._data = { ...copy(A.plugin._data), _state: { events: [ev(Date.now() + 9, "created", "elsewhere")], wins: [] } };
    await A.plugin.onExternalSettingsChange();
    await A.plugin.save();
    assert.strictEqual(evKeys(A.plugin._data._state), [mine, `${A.plugin._data._state.events.at(-1).ts}|created|elsewhere`].join());
  });
});
