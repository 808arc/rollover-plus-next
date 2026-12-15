# Step 01: Test harness and reference files
Labels: step, chore · Branch: `step/01-harness`

## Goal
Make progress measurable before touching code.

## Do
- Add `reference/src/`, `reference/styles.css`, `reference/manifest.json` (target 5.2.0, read-only).
- Add `test/mock-obsidian.js`, `test/test.js` (read-only), `tools/gate.js` (read-only), `package.json`, `build.mjs`, `.github/workflows/gate.yml`, `docs/`.
- Do **not** change `main.js`, `manifest.json`.
- In the PR body paste the baseline: `npm test` summary line (expected: most tests fail or the run crashes — that is fine).

## Gate
`node tools/gate.js 1` → exit 0 (syntax check only).
