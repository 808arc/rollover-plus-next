# Step 11: Settings tab, manifest, release 5.2.0
Labels: step, chore · Branch: `step/11-release`
Modules: `src/settings.js`, `src/plugin.js`

## Do
- `RolloverSettingTab` = reference class verbatim; drop the `saveSettings` alias.
- Reconcile any remaining difference until `diff -r src reference/src` is empty, then `npm run build`.
- `manifest.json` = `reference/manifest.json`; `README.md` with install steps, template block, task line format, settings list.
- After merge: tag `step-11` and `v5.2.0`; GitHub release with `main.js`, `styles.css`, `manifest.json`.
- Human check (note in PR): load in a scratch vault on desktop and iOS; type `- [ ] Buy: eggs, milk @tomorrow !!` → appears in the Queue.

## Gate
`node tools/gate.js 11` → all 55 tests.
