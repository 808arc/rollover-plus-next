# Step 04: One rollover pipeline, notice undo, event log
Labels: step, refactor · Branch: `step/04-pipeline`
Modules: `src/defaults.js`, `src/plugin.js`, `src/notes.js`, `src/rollover.js`, `src/history.js`, `src/capture.js` (`editorReplace` only)

## Port verbatim from `reference/src/`
- Top: `ISO`, `isoOf`, `LOG_CAP`, `DEFAULTS` (only keys: the 3.1 rollover keys + `holdScheduled`, `prioritySort`, `eventLog`, `exportFolder`; later steps add theirs).
- Plugin: `onload` (only: settings/state load, `run`, `file-open` → `autoRollover`, `onLayoutReady`, `editor-menu`, the 5 rollover/export commands), `onunload`, `save`, `saveSoon`, `run`, `dailyConfig`, `notePath`, `dailyNote`, `noteDate`, `notesBefore`, `ensureDailyNote`, `findHeading`, `taskSection`, `insertTasks`, `removeBlocks`, `collect`, `moveBlocks`, `writeIfUnchanged`, `report`, `sourcesFrom`, `rolloverToToday`, `autoRollover`, `rolloverToTomorrow`, `selectedBlocks`, `sendSelection`, `notify`, `undo`, `log`, `exportLog`, `editorReplace`.
- Keep `saveSettings() { return this.save(); }` as an alias until step 11 (old settings tab calls it).
- Old settings tab: replace `getDailyNoteSettings(this.app)` with `this.plugin.dailyConfig()` and `this.plugin.extractTemplateHeadings(...)` with the reference `templateHeadings()` logic.

## Stubs (until the named step)
- `taskFilePath()` → `return null;` (step 9). `queueFile()` → `return this.dailyNote(moment());` (step 9).
- `this.refresh()` → `{}` no-op (step 6). `undo` keeps its wins filter (state.wins exists, empty).

## Remove
`createDailyNote`, `createOrGetDailyNote`, `getNotePath`, `getTemplateContents`, `getDailyNoteSettings`, `getEffectiveDailyNoteSettings`, `DailyNotesFolderMissingError`, `UndoModal`, `undo-last-rollover` command, `recordUndo`, `restoreUndoChanges`, `applyRollover*`, `insertIntoDestination`, `writeSourceSafely`, `prepareTodoBlocks`, all blank-line/heading-residue helpers, `getTodoBlocksInSelection`, `expandSelectedTaskBlock`, `rolloverCurrentSelection`, `getAllConfiguredDailyNotes`, `getRecentDailyNotesBefore`.

## Data
Plugin data = flat settings + `_state: {skips, wins, events}` (3.1 `data.json` keys keep working).

## Gate
`node tools/gate.js 4` → 7 rollover/export tests pass.
