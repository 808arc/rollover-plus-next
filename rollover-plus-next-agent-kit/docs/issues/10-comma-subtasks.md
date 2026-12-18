# Step 10: Commas make subtasks
Labels: step, feat · Branch: `step/10-comma-subtasks`
Modules: `src/markdown.js`, `src/capture.js`, `src/defaults.js`, `src/plugin.js`

## Port verbatim
`splitSubtasks`; `DEFAULTS` += `splitSubtasks: true`; replace the step-7 stub in `capture` with the reference `parts` line; helpers += `splitSubtasks`.

## Gate
`node tools/gate.js 10` → `splitSubtasks` + 3 `subtasks:` tests.
