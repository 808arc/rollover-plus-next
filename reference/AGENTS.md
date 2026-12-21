# Agent guide: Rollover Plus Next

Read this before you change anything in this repository. It describes how the repository works today (after the W1 security wave, PRs #44–#74). `test/rep-02.js` checks that the module table and the gate command below still match the code.

Where an older guide says otherwise (`rollover-plus-next-agent-kit/AGENT.md`, the 5.2 step list in `docs/ROADMAP.md`), this file wins. Those stay as the record of the 5.2 rewrite.

## Terms

| Term | Rule |
|---|---|
| **Inbox** | The list in the daily-note block (old name: Queue). Write Inbox in UI text, docs, issues and PRs. Code identifiers (`queue.js`, `moveToQueue`, `queueSort`) and saved setting keys stay as they are; renaming saved keys needs a migration |
| **Tasks plugin** | The task-format authority: use its Dataview fields (`[id:: ]`, `[dependsOn:: ]`, dates, priority) and its `apiV1` where present (`src/tasks-plugin.js`); do not invent parallel fields. Use the Tasks API under the hood: today only `executeToggleTaskDoneCommand` is used (`src/tasks-plugin.js`); `queryTasks` is planned for DAT-01 (#76). Feature-detect each, as `src/tasks-plugin.js` does, but keep our UI as clean as it is: no Tasks modals in our flows, and never show `[id:: ]`/`[dependsOn:: ]` fields in the Inbox or our views |

## 1. Repository map

| Path | What it is | May you edit it? |
|---|---|---|
| `src/*.js`, `src/*.ts` | Plugin source, ES modules | yes |
| `main.js` | Bundle built from `src/` by `npm run build` (esbuild, `build.mjs`). The only script Obsidian loads | never by hand: build and commit it |
| `styles.css`, `manifest.json` | Plugin styles and manifest | yes, within the item's scope, but never `version` (see Versions below) |
| `test/` | Tests (see below) | yes, except `test/test.js` |
| `CHANGELOG.md`, `README.md`, `docs/guide/` | User-facing docs | yes |
| `reference/` | This guide plus the read-only 5.2 snapshot (see `reference/README.md`) | only `AGENTS.md` and `README.md` |
| `tools/test-vault.mjs` | `npm run test-vault`: scratch vault for checks by hand (see "Test vault" below) | yes |
| `tools/gate.js`, `docs/ROADMAP.md`, `docs/issues/` | Step gate and record of the 5.2 rewrite | no |
| `rollover-plus-next-agent-kit/` | Earlier agent kit (history) | no |
| `.github/workflows/check.yml` | CI: `npm ci`, advisory lint, `npm run check` | only inside a matrix item about CI |
| `.github/workflows/release.yml`, `tools/release-bump.mjs` | Release on every merge to `main` (REL-01, #103; short per-release summary REL-02): gate, version bump, `Release x.y.z` commit, tag `vx.y.z`, GitHub release, step summary. Tested by `test/rel-01.js`, `test/rel-02.js` | only inside a matrix item about CI or releases |

### Modules

| File | Holds |
|---|---|
| `src/plugin.js` | Plugin class: `onload` (settings load and migrations), commands, saving, `run`; `helpers` for the tests |
| `src/defaults.js` | `DEFAULTS`, `ISO`, `isoOf`, `LOG_CAP`, `count` ("2 tasks") |
| `src/markdown.js` | Task parser, fields, headings, `splitSubtasks`, `completedLines` |
| `src/dates.js` | Typed dates, priority and repeat; `isIsoDate`, the one strict date check |
| `src/date-words.js` | Date words per language, from `Intl` plus a short list of exceptions |
| `src/commands.js` | `cancel …` / `move … to friday` for held tasks: detection and whole-word matching |
| `src/notes.js` | Daily notes, task file, capture scope |
| `src/daily-index.js` | Index of daily-note paths and dates, kept up to date from vault events (PRF-01) |
| `src/rollover.js` | Collect → insert → remove pipeline, rollover commands |
| `src/history.js` | Notices with undo, event log, wins, export |
| `src/sync.js` | Saving, and merging `data.json` with another device's copy |
| `src/device.js` | What only this device decides: LLM address and per-provider keys (`DEVICE_ONLY`, `RETIRED`, `keyFor`, migrations) |
| `src/endpoint.js` | `checkEndpoint`: where an LLM request may go (https, or http to loopback only) |
| `src/llm.js` | LLM providers and requests; every failure returns null |
| `src/block-guard.js` | Keeps the Inbox/Wins block from being edited in Live Preview |
| `src/tasks-plugin.js` | Finishing a task through the Tasks plugin |
| `src/queue.js` | Inbox/Wins block, editing a title in it |
| `src/full-list.js` | All tasks or all wins in a window (what `+N` opens) |
| `src/drag.js` | Moving a row up or down: mouse at once, touch after holding |
| `src/sand-timer.js` | The drawn hourglass at the top of Wins |
| `src/capture.js` | Typing and ticking in notes, `editorReplace` |
| `src/quick-capture.js` | The quick capture command and its window |
| `src/pick.js` | Searchable list to pick one thing from |
| `src/diff.ts` | Line differences; undoing one change without touching later ones (pure) |
| `src/categories.js` | The fixed list of areas, the expense rule, own `#tags`; checks the LLM's answers |
| `src/graph-data.js` | Trail data: tasks, tags, wins, time (pure) |
| `src/graph-view.js` | Trail tab: canvas, filters, insights |
| `src/graph.js` | Trail ribbon icon, commands and export |
| `src/regenerate.js` | Parallel LLM work over the log: win buffs, task tags and links |
| `src/trail-history.js` | Versions of the graph in files: saving, thinning out, going back |
| `src/duplicates.js` | Finds tags and tasks that mean the same; merges only what the user approves |
| `src/graph-names.js` | Names in Trail in the user's language; ids stay English |
| `src/tag-edits.js` | Tags corrected by hand (`fixed`), which the LLM never overrides |
| `src/settings.js` | Settings tab |

A new file in `src/` needs a row here, or `test/rep-02.js` fails.

**Mixins.** Plugin methods live in mixins (`export const withQueue = (Base) => class extends Base { … }`), combined in one chain in `src/plugin.js`. A mixin calls another mixin's methods through `this`. Pure functions are imported from their module. Never import `src/plugin.js`.

### Tests

| File | Role |
|---|---|
| `test/test.js` | Fixed 5.2 suite, used by `tools/gate.js`. Do not edit |
| `test/features/<domain>.js` | Feature tests by domain (`queue`, `sync`, `llm`, `wins`, …) |
| `test/features/_helpers.js` | Shared setup for `test/features/*.js` |
| `test/<id>.js` | One file per matrix item, e.g. `test/sec-02.js`, `test/dat-03.js` |
| `test/mock-obsidian.js` | The Obsidian mock (`obsidian`, `makeApp`, `notices`). No real vault is ever used |
| `test/run.js` | `npm test`. Runs `test/test.js`, then every other `test/*.js`, then `test/features/*.js`, each in its own process |

A suite is plain Node: it loads the built `main.js` with `obsidian` mapped to the mock, prints `<name>: N passed, M failed` and exits 1 on failure. The count line must be the last non-empty line the suite prints to stdout, after all its tests have run (`, K pending …` or `, K skipped` may follow it on the same line). A count line earlier in the output, such as a sub-count per part, does not count; stderr is not read, so warnings there may come after it. `test/run.js` fails the run and names the file when a file exits non-zero, prints no count line, prints one that is not last ("count line is not last"), reports 0 tests (pending ones count as tests), reports failures, or runs past `TEST_FILE_TIMEOUT` seconds (default 120). Each suite runs in its own process group (on Windows, its process tree), and a timed-out suite is stopped with every program it started (POSIX: the group is killed; Windows: `taskkill /T /F`). Ctrl-C or SIGTERM to the runner stops the current suite and its programs, and the runner exits with 130 (SIGINT) or 143 (SIGTERM). A suite that waits on something nobody answers (a modal, a promise) can exit 0 without a count line, or after a sub-count line, and the runner fails it (`test/bug-96.js`). `test/run.js` finds new files by itself: do not edit the `test` script. A new helper module (not a suite) goes into `HELPERS` in `test/run.js`. `node test/run.js sync` runs only matching files.

## 2. Gate

Run before every commit and paste the tail into the PR:

```
npm ci --ignore-scripts && npm run build && git diff --exit-code -- main.js && npm test && npm run lint
```

| Step | Must be |
|---|---|
| `npm run build` then `git diff --exit-code -- main.js` | clean: the committed `main.js` is the build of the committed `src/` |
| `npm test` | 0 failed |
| `npm run lint` | no more problems than `main` (50 after #74), none new in touched files. CI runs it as advisory |

`npm run check` is the CI part (build, diff, test). After a rebase, rebuild `main.js`: never resolve a conflict in it by hand.

### Test vault

For checks by hand in Obsidian (a11y, drag, settings flows) run `npm run test-vault` (`tools/test-vault.mjs`, Node built-ins only, tested by `test/tool-01.js`). It builds, installs `main.js`, `manifest.json` and `styles.css` into `<vault>/.obsidian/plugins/rollover-plus-next/`, enables the plugin, sets the core daily notes to `Journal` / `YYYY-MM-DD`, seeds sample notes and a `README.md` checklist, and opens the vault through `obsidian://open?path=…` (or `obsidian://choose-vault` while Obsidian does not know the vault yet).

| Flag | Effect |
|---|---|
| `--vault <path>` | Folder to use; default `.test-vault/` in the repo (git-ignored) |
| `--reset` | Seed the notes and the plugin's `data.json` again; dated notes in `Journal/` that are not samples are deleted |
| `--watch` | Rebuild on change in `src/`, `styles.css`, `manifest.json` and copy into the vault (Node 20 or newer) |
| `--with-tasks`, `--with-hot-reload` | Download the latest release of obsidian-tasks-group/obsidian-tasks or pjeby/hot-reload; each file must answer 200, be non-empty and at most 20 MB, and redirects may go only to `github.com`, `objects.githubusercontent.com`, `release-assets.githubusercontent.com` |
| `--no-open`, `--help` | Do not start Obsidian; show the options |

| Safety rule | How |
|---|---|
| Never a real vault | Writes only into a new or empty folder, or one holding the marker `.rollover-test-vault`; otherwise it stops with "Refusing …" and changes nothing, before the build. A folder inside a vault (any parent holds `.obsidian/`) is refused too. A folder given as a link, a link inside the vault, or a hard-linked file is refused |
| `--reset` stays inside | Only in a marked vault, only on the sample files and old dated notes in its `Journal/` |
| No keys, no real data | Sample notes only; the settings check uses the dummy key `sk-test-000` |
| No network by default | Only `--with-*` downloads |
| No shell | `execFile` with a fixed program and fixed args: `process.execPath build.mjs`; `/usr/bin/open`, `%SystemRoot%\System32\rundll32.exe url.dll,FileProtocolHandler` or `/usr/bin/xdg-open` (absolute paths) with the encoded URI. If one is missing, it prints the "Open folder as vault" step |
| Tests | `test/tool-01.js` runs it with `TEST_VAULT_SKIP_BUILD=1 --no-open --vault <tmpdir>`, and loads the seeded notes into the built plugin with `test/mock-obsidian.js` to check that the checklist's rollover step is what happens; no network, no Obsidian |

## 3. Work rules

| Rule | How |
|---|---|
| One item, one thread | One matrix ID = one issue = one branch = one PR. Extra findings become follow-up issues, not extra commits |
| Verify before fixing | By the issue's **Verification** line. `Confirmed`: still cite the current `file:line` (matrix line numbers drift). `Needs check`: reproduce in current source or measure first; not reproduced → stop, report the evidence, recommend closing (`not-reproduced`). `Decision`: write a memo, do not code |
| Test first | Write the failing test, run it against `main`, paste the `FAIL` lines and `N passed, M failed` into the PR |
| Scope | Minimal fix inside the item. Every extra file is listed in the PR with the reason (e.g. #65 updated `test/sec-01.js`) |
| Defaults | A default changes for new installs only. Existing users keep their saved value through a migration in `onload` (see `futureCommands` in `src/plugin.js`), with a test for both |
| Markdown is the truth | Task lines stay plain Markdown: no hidden ids. The Tasks fields `[id:: ]`/`[dependsOn:: ]` are visible Markdown in the note and are hidden only in our views; nothing else may be hidden. Find a line by its text nearest to where it was (`locate`), never by number alone. Undo takes back one action (`takeBack` in `src/diff.js`) |
| Hand edits win | What the user corrected (`fixed`) is never overwritten by the LLM. Nothing waits for the LLM: save first, add its answer later. Showing something must not create files |
| LLM never replaces `fixed` | LLM output never replaces a value the user set by hand (`fixed`). That covers every LLM path (Regenerate, per-task learning, win phrases, names in another language) and the place of the tags a hand-placed tag sits under or was merged into: those stay where they are until the user moves them, by design. An answer asked for before **Clear log** or going back to a version is dropped (`graphMark()`). `test/trl-02.js` checks each Trail edit against each path; a new hand edit adds its case there |
| Old phones | No regex lookbehind and no `findLast` (older iOS) |
| No secrets | Dummy keys only (`sk-test-000`, `sk-CUST`). No calls to real LLM providers |
| No real vaults | Tests use `test/mock-obsidian.js`. Never the owner's vault or key |
| Stop | After 2 honest red runs (tests or CI): report the output and stop. Do not push broken work |
| Order | Respect `Depends on`. Items on one file land in order, e.g. SEC-01 → SEC-02 → SEC-03 → SEC-07 on `src/llm.js` |
| Versions | Every merge to `main` is a release: `.github/workflows/release.yml` raises the patch version (`5.6.0` → `5.6.1`) and turns `## Unreleased` in `CHANGELOG.md` into `## 5.6.1`. A PR never edits a version field: `version` in `manifest.json`, `package.json` and `package-lock.json`, or a `## x.y.z` heading. Write CHANGELOG lines under `## Unreleased` only. Minor and major releases are run by the owner (**Run workflow**, level `minor` or `major`) |
| Hotspots | `src/plugin.js`, `src/llm.js`, `src/device.js`, `src/settings.js`, `src/queue.js`, `CHANGELOG.md`, `main.js`: one open PR at a time per file; the second rebases, keeps both CHANGELOG entries and rebuilds |
| Don'ts | Do not merge, release, tag or comment outside your own issue and PR unless told to. No force-push to `main`; no history rewrite except the SEC-06 secret scrub, and only with the owner's OK |

## 4. Security rules (W1)

| Rule | Where it is enforced |
|---|---|
| The plugin starts no program: no `child_process`, `exec`, `spawn`, no `require` of Node modules (`fs`, `path`, `electron`), no `eval` / `new Function`. `main.js` requires only `obsidian` and `@codemirror/state` | `build.mjs` externals; `test/sec-07.js` `bridge gone: …` (SEC-07, #74) |
| No exec or shell strings: if a future approved feature ever starts a program, `execFile` with a fixed program and fixed args only, never user or synced text in them | review |
| No `innerHTML` / `outerHTML` / `insertAdjacentHTML`. Build DOM with `createEl`, `setText`, `setIcon` | review |
| LLM address and keys are device-local: they live in `App.loadLocalStorage`, listed in `DEVICE_ONLY`, never written to `data.json` | `src/device.js`, `src/sync.js` (SEC-01, #46) |
| One key per provider (`llmApiKeys`, `keyFor`). A key goes only to its own provider; an address is used only with the provider it was set for (`llmEndpointFor`) | `src/llm.js`, `test/sec-02.js` (SEC-02, #65) |
| Every request goes through `LLM.post` → `checkEndpoint`: `https://`, or `http://` only to loopback. No user info in the URL, redirects are not followed | `src/endpoint.js`, `test/sec-03.js` (SEC-03, #66) |
| Synced `data.json` is untrusted for keys, addresses and executables. A synced address waits for a confirmation that names provider and host; settings in `RETIRED` are dropped on merge | `src/device.js` `loadDevice`, `src/sync.js` |
| No real `data.json` in git; the sample is `data.example.json` | `.gitignore`, `test/sec-06.js` (SEC-06, #50) |

## 5. Style

### Issues

Title `<ID>: <short title>`. Body (from #29):

```
**Matrix:** SEC-02 · Wave 1 · Verification: Confirmed · Depends on: –

**Fix:** Key per provider or clear on switch (`settings.js:146`, `llm.js:107`)

**Definition of done**
- [ ] Switching provider never sends another provider's key
- [ ] tests cover every auth header format
```

| Kind | Form |
|---|---|
| Follow-up | Title `Follow-up (<ID>): …`. Body: source (`From review of #45.`), each point with `file:line`, last line `Matrix: <ID> follow-up.` Labels: domain + `follow-up`, no milestone (#51, #64, #73) |
| Decision | Title `<ID>: Decision: …`, label `decision`. Comment `## Decision memo — <topic> (<ID>)`: facts with `file:line` and LOC, an options table (Option / effect / migration / risk), a recommendation, what it blocks (#41, #42). The human's answer is recorded as `**Decision (<owner>, <date>):** …` or `**Gate:** … not approved` |
| Bug from outside | Plain title, steps to reproduce (#48, #49) |

Labels: `wave-1`…`wave-4`; domain `security`, `data`, `ux`, `refactor`, `a11y`, `documentation`; state `decision`, `follow-up`, `blocked`, `not-reproduced`, `scope-cut`; GitHub's `bug`, `enhancement`. Milestones `W1`–`W4` = waves. A PR gets the issue's labels and milestone.

### Branches and commits

| Thing | Form | Example |
|---|---|---|
| Branch | `opt/<ID>-<slug>` | `opt/SEC-02-key-per-provider` |
| External port | `opt/ext-<issue>-<slug>` | `opt/ext-48-wins-rotation` |
| Commit | `type(scope): summary`, body says what changed for the user and why, then footer | `fix(llm): bind API key and address to their provider` |
| Footer | `Refs #<issue>` and `Matrix: <ID>` (agents add their co-author and session lines) | |
| Squash title | `<ID>: <short title> (#<PR>)` | `SEC-03: Require HTTPS for LLM addresses unless loopback; show destination host (#66)` |

Types seen: `feat`, `fix`, `refactor`, `docs`, `test`, `style`, `chore`; `!` for a removal (`fix(llm)!: remove the command-line bridge`).

### Pull requests

Title `<ID>: <short title>`. Body sections, in order (#65, #74):

| Section | Contents |
|---|---|
| `Closes #<issue>` | first line; scope note if a decision narrowed it |
| Verification evidence | `file:line` on `main` before, and what is there after |
| Changes / Removed | per file; every extra file with its reason; exact list of what was removed |
| Migration | when saved settings are touched |
| DoD | each box ticked, followed by the test names that prove it |
| Tests added | file and count, plus the `FAIL` output against `main` |
| Local npm test (tail) | last lines of `npm test`, lint count vs `main` |
| Defaults changed | `y`/`n`, and for whom |
| Follow-ups | not done here, with issue numbers |

Review fixes go in new commits and a `## Review follow-up (commit <sha>)` section.

### Reviews

An independent reviewer (not the author agent) reviews each PR in a fresh worktree. SEC-\*, DAT-01, DAT-02 and DUP-01 need 2 reviews. Comment format:

```
## Review <k> — <ID>

**Verdict: approve | request changes** (one line why)

Head `<sha>`. Fresh worktree: build gives identical main.js; node test/run.js N passed / 0 failed;
lint N (same as main); CI green. Test file copied onto main: N passed / M failed.

| DoD clause | Status | Evidence |
|---|---|---|

### Findings
1. **[blocking]** … with file:line and a repro
```

A re-review after fixes is `Review <k>b` and covers only the new commits.

### User-facing text and CHANGELOG

- UI text is sentence case (`obsidianmd/ui/sentence-case` in `eslint.config.mjs`). Settings and buttons named in docs are bold: **Rotate wins**.
- Plain, short sentences about what the user sees, not about code. Say what was wrong before and what happens now, and what an existing user must do.
- Every user-visible change adds a line under `## Unreleased` in `CHANGELOG.md`, in `### Security`, `### Changed`, `### Fixed` or `### Removed`. Example:

  > Nothing told you when **Daily note folder** was set to a folder that does not exist, so rollover and capture seemed broken. The setting now shows a warning, with the folder that is used if you leave it blank.

### External contributions

1. Review for safety first: new dependencies, workflow changes, exec, network calls, `innerHTML`. Write it down in the port PR.
2. Port onto an `opt/ext-…` branch with authorship kept (cherry-pick, author unchanged). Move tests into the current layout; list what differs from the original.
3. The squash commit carries `Co-authored-by: <contributor>` and `Ported from #<n> by @<login>. Closes #<issue>.` (#61, #62).

## 6. Human gates

Agents prepare these; only the owner decides.

| Gate | Example |
|---|---|
| Anything labelled `decision` | YAG-01 Trail boundary, YAG-02 provider set, GOV-01 feature freeze |
| Deleting or archiving files or features | REP-02: `reference/` stays (decision on #38). Trail, Regenerate and Duplicates stay (#41) |
| Changing a default for existing users | UX-09 |
| Merging, releases, tags, version bumps | merge only when told for that item. Merging is releasing: each merge to `main` ships to every user as the next patch version. Minor and major bumps stay manual |
| API keys and where task text is sent | new providers or hosts |
| Net-new features | wave-4 epics (#67–#72) wait for a go |
| Contacting people outside the repo | thanks to or questions for contributors |
