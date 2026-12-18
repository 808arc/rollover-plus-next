# Step 08: Ticking in the editor
Labels: step, feat · Branch: `step/08-completions`
Modules: `src/capture.js`, `src/plugin.js`

## Port verbatim
`doneSeen` in `onload`, `snapshotDone` (+ its calls on `file-open` / `onLayoutReady`), `doneCounts`, `scanCompletions`, the `scanTimer` lines in `onEditorChange`.

## Gate
`node tools/gate.js 8` → `ticking in editor: stamp + repeat once, same-day repeat counted again`.
