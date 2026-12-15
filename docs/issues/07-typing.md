# Step 07: Typed checkbox → parsed and moved to the queue
Labels: step, feat · Branch: `step/07-typing`
Modules: `src/capture.js`, `src/notes.js` (`isCaptureFile`), `src/defaults.js`, `src/plugin.js`

## Port verbatim
- `DEFAULTS` += `typeToSchedule`, `moveToQueue`, `captureFolders`.
- Plugin: `lineCounts` in `onload`, `editor-change` listener, `isCaptureFile`, `editorWrite`, `onEditorChange` (capture part; the scan timer arrives in step 8), `capture`, `moveToQueue`.

## Stubs
- In `capture`: `const parts = null;` instead of the `splitSubtasks(...)` line (step 10).
- `onEditorChange`: omit the `scanTimer` lines (step 8).

## Gate
`node tools/gate.js 7` → 6 typing tests.
