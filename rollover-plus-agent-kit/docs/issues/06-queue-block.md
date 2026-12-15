# Step 06: Queue / Wins code block
Labels: step, feat · Branch: `step/06-queue-block`
Modules: `src/queue.js`, `src/history.js` (`addWin`), `src/markdown.js` (`rebuildBody`, `completedLines`), `src/defaults.js`, `src/plugin.js`

## Port verbatim
- `rebuildBody`, `completedLines`; helpers += `rebuildBody, completedLines`.
- `DEFAULTS` += `queueLimit`, `recurringTasks`.
- Plugin: code-block processor + `renderers` set in `onload`, vault `modify` listener, `refresh` (replace stub), `renderQueue`, `panel`, `taskRow`, `attachSwipe`, `editLine`, `complete`, `toggleSub`, `drop`, `later`, `addWin`.
- `styles.css` = `reference/styles.css`.

## Stubs kept
`taskFilePath()` null, `queueFile()` = today's daily note (step 9).

## Gate
`node tools/gate.js 6` → 5 queue tests.
