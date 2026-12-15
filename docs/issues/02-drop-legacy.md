# Step 02: Remove legacy compatibility code
Labels: step, refactor · Branch: `step/02-drop-legacy`

## Goal
Drop code that only exists for Obsidian < 1.4 or the Journal View plugin.

## Move first
`git mv main.js src/plugin.js`, change `require`/`module.exports` to `import`/`export default`, then `npm run build`.

## Remove from `src/plugin.js`
- `vault.process` fallbacks in `insertIntoDestination` and `writeSourceSafely` (always call `vault.process`).
- `getActiveEditorTarget` (Journal View + `MarkdownView` fallback); `send-selection-to-tomorrow` becomes `editorCheckCallback: (checking, editor, ctx) => …` using `ctx.file`.
- Journal View `undoContent` / `flushAll` block in `rolloverCurrentSelection`.
- `applyEditorContentChange` `setValue` fallback, `getMinimalEditorLineEdit`, `getEditorPositionAtOffset` → replace with reference `editorReplace` (uses `editor.offsetToPos`).
- `isDailyNotesEnabled` / `checkDailyNotesEnabled` and their call sites.
- `manifest.json`: `minAppVersion` → `1.4.0`.

## Keep
All commands and settings behave as before.

## Gate
`node tools/gate.js 2` → exit 0. PR lists removed functions and new line count.
