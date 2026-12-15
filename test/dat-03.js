// DAT-03: typed ISO dates must be real calendar dates, in every time zone.
// Both entry points are checked: parseTokens (@2026-02-30) and whenToIso (via detectCommand "move x to ...").
// Time zones: this file re-runs itself (execFile, fixed args) with TZ=Pacific/Kiritimati (UTC+14) and
// TZ=America/Los_Angeles, and fails unless every result is identical to the run in the current zone.
// By hand: TZ=Pacific/Kiritimati node test/dat-03.js ; TZ=America/Los_Angeles node test/dat-03.js
const assert = require("assert");
const Module = require("module");
const path = require("path");
const { obsidian } = require("./mock-obsidian");
const load = Module._load;
Module._load = function (req, ...rest) { return req === "obsidian" ? obsidian : load.call(this, req, ...rest); };
const Plugin = require(path.join(__dirname, "..", "main.js"));
const { parseTokens, detectCommand } = Plugin.helpers;
console.warn = () => {};

const R = "2026-12-13";
let pass = 0, fail = 0;
function t(name, fn) {
  try { fn(); pass++; }
  catch (e) { fail++; console.log("FAIL", name, "\n  ", String(e?.stack).split("\n").slice(0, 6).join("\n   ")); }
}
// Both entry points agree: the date, or null when it is not a real date.
const seen = [];
const viaTokens = (iso) => { const r = parseTokens(`pay rent @${iso}`, R); seen.push(r.scheduled); return r.scheduled; };
const viaWhen = (iso) => { const v = detectCommand(`move pay rent to ${iso}`, R)?.date ?? null; seen.push(v); return v; };
const ok = (iso) => { assert.strictEqual(viaTokens(iso), iso, `parseTokens ${iso}`); assert.strictEqual(viaWhen(iso), iso, `whenToIso ${iso}`); };
const bad = (iso) => { assert.strictEqual(viaTokens(iso), null, `parseTokens ${iso}`); assert.strictEqual(viaWhen(iso), null, `whenToIso ${iso}`); };

t("DAT-03 invalid dates rejected by both entry points", () => {
  for (const iso of ["2026-02-30", "2026-13-01", "2026-00-10", "2026-01-00", "2026-01-32", "2026-04-31", "0000-01-01", "2026-1-01", "2026-01-1", "20260-01-01"]) bad(iso);
});
t("DAT-03 rejected @date stays in the title", () => {
  const r = parseTokens("pay rent @2026-02-30", R);
  assert.deepStrictEqual([r.title, r.scheduled, r.changed], ["pay rent @2026-02-30", null, false]);
});
t("DAT-03 leap years", () => {
  ok("2024-02-29"); ok("2000-02-29"); ok("2028-02-29"); ok("2400-02-29");
  bad("2025-02-29"); bad("1900-02-29"); bad("2100-02-29"); bad("2024-02-30");
  ok("2025-02-28"); ok("1900-02-28");
});
t("DAT-03 month ends 30/31", () => {
  for (const m of ["01", "03", "05", "07", "08", "10", "12"]) { ok(`2026-${m}-31`); bad(`2026-${m}-32`); }
  for (const m of ["04", "06", "09", "11"]) { ok(`2026-${m}-30`); bad(`2026-${m}-31`); }
});
t("DAT-03 year and day boundaries unchanged (time-zone independent)", () => {
  for (const iso of ["2026-12-31", "2027-01-01", "2026-01-01", "1970-01-01", "1969-12-31", "9999-12-31"]) ok(iso);
});
t("DAT-03 valid behaviour unchanged elsewhere", () => {
  assert.strictEqual(parseTokens("x @2026-12-20.", R).scheduled, "2026-12-20");
  assert.strictEqual(detectCommand("move x to 2026-12-20!", R).date, "2026-12-20");
  assert.strictEqual(detectCommand("move x to tomorrow", R).date, "2026-12-14");
  assert.strictEqual(parseTokens("x @tomorrow", R).scheduled, "2026-12-14");
});

const fingerprint = JSON.stringify(seen);
if (process.env.DAT03_CHILD) { process.stdout.write(fingerprint); process.exit(fail ? 1 : 0); }
const { execFileSync } = require("child_process");
for (const tz of ["Pacific/Kiritimati", "America/Los_Angeles"]) {
  t(`DAT-03 identical results with TZ=${tz}`, () => {
    const out = execFileSync(process.execPath, [__filename], { env: { ...process.env, TZ: tz, DAT03_CHILD: "1" }, encoding: "utf8" });
    assert.strictEqual(out, fingerprint);
  });
}

console.log(`DAT-03 (TZ=${process.env.TZ || "system"}): ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
