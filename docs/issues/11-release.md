# Step 11: Settings tab, manifest, release 5.2.0
Labels: step, chore · Branch: `step/11-release`

## Do
- `RolloverSettingTab` = reference class verbatim; drop the `saveSettings` alias.
- Reconcile any remaining difference until `main.js` is byte-identical to `reference/main.js` (`diff main.js reference/main.js` empty).
- `manifest.json` = `reference/manifest.json`; `README.md` with install steps, template block, task line format, settings list.
- After merge: tag `step-11` and `v5.2.0`; GitHub release with `main.js`, `styles.css`, `manifest.json`.
- Human check (note in PR): load in a scratch vault on desktop and iOS; type `- [ ] Buy: eggs, milk @tomorrow !!` → appears in the Queue.

## Gate
`node tools/gate.js 11` → all 56 tests + identity check.
