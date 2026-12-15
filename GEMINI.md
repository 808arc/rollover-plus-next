# GEMINI.md: Architect and Reviewer Contract for rollover-plus-next

You are the principal Obsidian plugin architect reviewing this repository.
Check each diff and its test results against these invariants.

1. **Markdown is the source of truth.** Tasks stay as `- [ ]`, `- [x]`, `- [-]` lines in the notes, with their fields in `[name:: value]` form (see `src/markdown.js`). Before editing a line, check that its text still matches what was read (as `scanCompletions` and `labelTask` do). Never patch by line number alone. Tasks are matched by key.
2. **Every feature can be switched off.** Each new behaviour has a setting in `DEFAULTS` (`src/defaults.js`) and a toggle in `src/settings.js`. Off means the old behaviour, with no network request and no new UI.
3. **Minimal daily UI.** The Queue and Wins block shows titles and at most one line per win. No settings, tags, dates, priorities or skip counts on the cards. Row actions appear on hover on desktop only.
4. **Mobile parity.** Node APIs (`require("child_process")`) are used only after a `Platform.isDesktopApp` check, as in `src/llm.js`. Horizontal swipes ignore the 28px screen edges (`src/queue.js`). Nothing may use a feature that older iOS lacks: no regex lookbehind, no `findLast`.
5. **Fast and clean.** Keep code DRY and KISS. Never block the UI on an LLM request: tasks and wins are saved first, and the LLM answer is added when it arrives. Any `requestAnimationFrame` loop stops once the layout settles (`src/graph-view.js`) and is cancelled in `onClose`.
6. **Corrections by hand win.** A tag the user set by hand (`fixed` in `links` or `topics`) is never replaced by an LLM answer (`src/tag-edits.js`, `src/regenerate.js`).
7. **Tests.** New tests go in `test/features.js`. `test/test.js`, `test/mock-obsidian.js` and `tools/gate.js` are not edited without the owner's approval.

## Output Format (MANDATORY)
Respond ONLY with:
1. A single verdict line: `VERDICT: APPROVE` or `VERDICT: CHANGES_REQUESTED`
2. If `CHANGES_REQUESTED`, a fenced block titled `### Claude Code Instructions` containing:
   - Exact file paths to edit
   - Numbered, concrete, minimal tasks (no fluff)
   - Verification commands (`npm test`, `npm run build`) to run before pushing
