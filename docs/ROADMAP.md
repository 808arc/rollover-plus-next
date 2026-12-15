# Rollover Plus 3.1 → 5.2 — agent roadmap

Goal: rewrite the original plugin (`main.js` 3.1, 1,760 lines) into 5.2 (`reference/main.js`, 1,016 lines) in 11 fixed steps.
One step = one issue = one branch = one PR = one tag. Progress is decided by `node tools/gate.js <step>`, not by judgement.

## Ground rules (read before every step)

1. **Source of truth:** `reference/` (target code), `test/test.js` (behaviour), `tools/gate.js` (which tests each step owns). Never edit these three; a needed change is a separate issue for the human.
2. **Port, don't invent.** Copy the functions a step names from `reference/main.js` verbatim. Only the *stub rule* below allows deviation.
3. **Stub rule.** When a ported function calls something from a later step, use the stub listed in that step's issue (e.g. `queueFile()` returns today's daily note until step 9). The later step replaces the stub with the reference body.
4. **Scope.** Touch only what the issue lists. Unrelated fixes → new issue, labelled `follow-up`.
5. **Gate.** A PR merges only when `node tools/gate.js <N>` exits 0 (CI runs it). Gates are cumulative: every earlier step's tests must still pass.
6. **Stop rule.** Gate fails twice after honest fixes → stop, paste output into the issue, add label `blocked`, do not start the next step.
7. **Order.** Never branch step N+1 before step N is merged and tagged.

## Git protocol

| Item | Rule |
|---|---|
| Base | `main` (protected: PR + green `gate` check required) |
| Branch | `step/NN-slug` from fresh `main`, e.g. `step/03-single-parser` |
| Commits | Conventional: `refactor(parser): port parseTasks from reference` + footer `Refs #<issue>` |
| PR title | `Step NN: <issue title>` |
| PR body | `Closes #<issue>`, gate output (last 15 lines), list of functions ported / removed, line count of `main.js` |
| Merge | squash, delete branch |
| Tag | `step-NN` on the merge commit; step 11 also `v5.2.0` + GitHub release with `main.js`, `styles.css`, `manifest.json` |
| Labels | `step`, `refactor` / `feat` / `chore`, `blocked`, `follow-up` |
| Milestone | `v5.2.0` (all 11 issues) |

## Steps

| # | Branch | Type | What | Gate owns |
|---|---|---|---|---|
| 1 | `step/01-harness` | chore | Add `reference/`, `test/`, `tools/gate.js`, `package.json`, CI. `main.js` untouched. | baseline only |
| 2 | `step/02-drop-legacy` | refactor | Remove pre-1.4 / Journal View code, `minAppVersion` 1.4.0 | no regressions |
| 3 | `step/03-single-parser` | refactor | One task parser (`parseTasks`); delete `TodoParser` | 1 test |
| 4 | `step/04-pipeline` | refactor | One collect → insert → remove pipeline for all 5 rollover paths; hold + priority sort; undo via notices; event log + export | 7 tests |
| 5 | `step/05-dates` | feat | Typed dates/priority/repeat parser (EN RU UK PL HE) | 22 tests |
| 6 | `step/06-queue-block` | feat | `rollover-plus` Queue/Wins block + `styles.css` | 5 tests |
| 7 | `step/07-typing` | feat | Parse typed checkbox on Enter; move it to the queue; capture folders | 6 tests |
| 8 | `step/08-completions` | feat | Ticking in the editor: completion stamp, repeat, win | 1 test |
| 9 | `step/09-task-file` | feat | Task file mode (`RolloverPlus/Tasks.md`) | 8 tests |
| 10 | `step/10-comma-subtasks` | feat | `Buy: eggs, milk` → task + subtasks | 4 tests |
| 11 | `step/11-release` | chore | Final settings tab, manifest, README; `main.js` == `reference/main.js`; tag `v5.2.0` | all 56 + identity |

Details, exact function lists and stubs: `docs/issues/NN-*.md` (these become the GitHub issue bodies).

## Commands

```bash
npm install                      # jsdom + moment for the mock Obsidian
node tools/gate.js 3             # gate for step 3 (exit 0 = mergeable)
npm test                         # full suite, informative before step 11
bash scripts/create-issues.sh    # once: labels, milestone, 11 issues (needs gh auth)
```

## Definition of done (whole project)

- 11 issues closed, tags `step-01` … `step-11`, `v5.2.0` released.
- `node tools/gate.js 11` green on `main` (56 tests + `main.js` identical to reference).
- Plugin manually loaded once in a scratch vault (desktop + iOS) — human check, noted in the step-11 PR.
