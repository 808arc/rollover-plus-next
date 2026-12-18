# Step 05: Typed dates, priority, repeat (EN RU UK PL HE)
Labels: step, feat · Branch: `step/05-dates`
Modules: `src/dates.js`

## Port verbatim
`dict`, `alt`, `END`, `norm`, `WEEKDAYS`, `OFFSETS`, `AT_REPEAT`, `REPEAT_PHRASES`, `DAY_NAMES`, `WD`, `RE`, `addDays`, `nextWeekday`, `nextOccurrence`, `parseTokens`.
Extend `RolloverPlusPlugin.helpers` with `parseTokens, nextOccurrence`.
Pure functions only — nothing calls them yet.

## Gate
`node tools/gate.js 5` → all `parse: …` tests + `nextOccurrence`.
