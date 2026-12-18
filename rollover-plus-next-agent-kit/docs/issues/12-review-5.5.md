# Review list for 5.5.0
Labels: fix, feat · Branch: `fix/review-list`

The list was written against an older single-file version, so each point was checked against 5.4.0 first.

| # | Point | Result |
|---|---|---|
| 1 | Settings save per letter and create junk files | Real, reproduced. `saveLater` in `src/settings.js`; a refresh no longer creates the task file |
| 2 | Capture misses auto-continued lists | Already solved: the line above the cursor is read, wherever the cursor is |
| 3 | Edits by line number | Half real: the text was checked, but a shifted line was refused. `editLine` now looks for the line |
| 3 | Undo restores whole files | Real, reproduced. `src/diff.js` |
| 3 | Hidden ids in task lines | Declined: they clutter the notes, and matching by text is enough |
| 4 | Interface waits for the LLM | Already solved. The missing time limit was real: two minutes, because local models are slow and nothing waits |
| 5 | Graph animation never stops | Real, reproduced from 60 nodes up. Cools down in about 300 frames |
| 6 | Key in `data.json` | Open: the owner asked to leave API keys alone for now |
| 6 | Unlimited growth | Already solved: skips keep one day, wins and events 5,000 entries each |
| 6 | History in its own file | Declined for now: merging already handles two devices |
| 7 | Devices overwrite each other's counts | Already solved in `src/sync.js` |
| 8 | Open notes from the graph, zoom, pan | Added |
| 9 | Unticked subtask keeps its win | Already solved in 5.4.0 |
| 10 | Own categories | Already solved: corrections in the graph, `#tags`, and the graph prompt |
| 11 | Quick capture command | Added in `src/quick-capture.js` |
| P3 | `styles.css`, modules, esbuild, tests | Already solved |
| P3 | Release workflow | Added: pushing a `v*` tag publishes the release |
| P3 | TypeScript, vitest | Declined: a rewrite without a change for users; the pure functions are already tested |
| P3 | `main.js` out of git | Declined: the gate and manual installs use it, and CI checks that it matches `src/` |
