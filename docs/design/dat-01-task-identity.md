# DAT-01: Task identity through the Tasks `id` and `dependsOn` fields

Issue #76 · Wave 2 · Status: **design, waiting for the owner's OK**. No code changes until it is approved.

Tests that encode this design: `test/dat-01.js`. They run in `npm test` and are reported as `PENDING (DAT-01 design)`, so CI stays green. `DAT01_STRICT=1 node test/dat-01.js` counts them as failures.

- [1. Where we are](#1-where-we-are)
- [2. Decision](#2-decision)
- [3. Facts from the Tasks docs](#3-facts-from-the-tasks-docs)
- [4. The id and how it is made](#4-the-id-and-how-it-is-made)
- [5. When an id is written](#5-when-an-id-is-written)
- [6. Reading, with and without Tasks](#6-reading-with-and-without-tasks)
- [7. Formats on one line](#7-formats-on-one-line)
- [8. Old history, sync and merge](#8-old-history-sync-and-merge)
- [9. Hidden in our views](#9-hidden-in-our-views)
- [10. One completion path](#10-one-completion-path)
- [11. Risks](#11-risks)
- [12. Open questions for the owner](#12-open-questions-for-the-owner)
- [13. Test plan](#13-test-plan)
- [14. Implementation steps](#14-implementation-steps)

## 1. Where we are

A task's identity is its title. `parseLine` sets `key: title.toLowerCase()` (`src/markdown.js:68`). The title is the body without fields, comments, block id and Tasks emoji dates (`stripMeta`, `src/markdown.js:46-54`).

Everything that points to a task uses that key:

| Where | What uses the title key | Lines |
|---|---|---|
| History | Event log entries (`key`), win dedupe (same day, key, note), a repeated task keeps its buff, undo drops wins by counting done tasks with the key | `src/history.js:41,45,55,90,92,93,99` |
| Ticks in notes | Done/open counts per key; unticking drops the win of that key; "Tasks already added the next occurrence" compares keys | `src/capture.js:77-84,297-330,336` |
| Capture | `created` events for the task and its subtasks | `src/capture.js:155,159-160` |
| Inbox | Focus, put-off counts (`skips`), the user's own order (`order.keys`), "newest/oldest" sort, an edit renames all of these | `src/queue.js:53,107-136,314-317,389-397,477,500-520` |
| Rollover | `rolled` events | `src/rollover.js:115` |
| Trail | One record per key; an `edited` event renames the record; wins find their task through the rename chain | `src/graph-data.js:10-38,66-69,77,105-115` |
| Duplicates | Task nodes are `task:<key>`; a merge writes `same: <key>` into `links` | `src/duplicates.js:37,44,88-102` |
| Regenerate | LLM answers are stored per key in `links`; wins are grouped per key | `src/regenerate.js:34-45,51-59,74-89` |
| Tag edits | Hand corrections per key | `src/tag-edits.js:19-33` |
| Sync | A win is `day|key|path`; an event is `ts|type|key|title|path` | `src/sync.js:11-12,58-68` |

What goes wrong:

- Two open tasks with the same title in one note share one key. Finishing both gives one win (`src/history.js:90`). Undo, unticking, put-off counts, focus and the custom order mix them up.
- A rename by hand in the note starts a new history. Only a rename through the Inbox is followed, through the `edited` event.
- Emoji `🆔`/`⛔` fields are not stripped, so they show in the Inbox today (see the test `UI: ... emoji 🆔/⛔ fields`).
- `completedLines` copies `[id:: ]` and `[dependsOn:: ]` into the next occurrence of a repeating task (`src/markdown.js:133-141`). Two open tasks would then share one id. Tasks itself removes both fields from the next occurrence.

## 2. Decision

From the owner, on #76:

- Use the Tasks plugin format and API. No `^tXXXX` block ids.
- A task's identity is the Tasks `id` field, written in Dataview format: `[id:: k3x9q2]`. It is added only when a task must be referenced.
- Links between tasks use the Tasks `dependsOn` field: `[dependsOn:: k3x9q2]`. No field of our own.
- With Tasks installed, use `apiV1` (`queryTasks`, `executeToggleTaskDoneCommand`), feature-detected. Without it, our parser reads the same fields. The Markdown is the same either way.
- The UI stays exactly as clean as it is. No Tasks modals in our flows. `id` and `dependsOn` are never shown in the Inbox or our views.
- Plugin state holds ids only. The Markdown is the source of truth.
- Title-keyed history and Trail are re-keyed lazily. Ids are checked for uniqueness before they are written.

## 3. Facts from the Tasks docs

Checked against the Tasks docs on `main` (`docs/Advanced/Tasks Api.md`, `docs/Getting Started/Task Dependencies.md`, `docs/Reference/Task Formats/*.md`) and `src/Task/TaskDependency.ts`.

| Fact | Source | What it means for us |
|---|---|---|
| `apiV1` is at `app.plugins.plugins['obsidian-tasks-plugin'].apiV1` (Tasks 2.0.0) | Tasks Api | Private path: feature-detect, as `src/tasks-plugin.js` does |
| `executeToggleTaskDoneCommand(line, path)` came in **7.2.0**. It returns two lines when a repeating task is done | Tasks Api | Used today (`src/tasks-plugin.js:13`) |
| `queryTasks(query, path?)` came in **8.7.0**, not 7. It is synchronous and returns frozen `ReadOnlyTask`s with `id`, `dependsOn`, `path`, `lineNumber`, `originalMarkdown` | Tasks Api | Detect the function, not the version |
| `queryTasks` returns `[]` on a cold cache (just after start). It only sees tasks that match the Global Filter. It applies the Global Query, and throws if that needs a file path we do not give | Tasks Api, caveats | It cannot be the only source. An empty or failed answer falls back to our scan |
| `editTaskLineModal` came in 7.21.0, `createTaskLineModal` in 2.0.0 | Tasks Api | Not used: no modals in our flows |
| Dependencies came in **6.1.0**. `id` is one or more of `a-z A-Z 0-9 _ -`. `dependsOn` is ids separated by commas, spaces allowed | Task Dependencies | Our parser accepts exactly this charset |
| Ids "are intended to be unique across the whole vault ... there is no checking for this" | Task Dependencies | We check before we write |
| When a repeating task is done, the next occurrence has `id` and `dependsOn` removed | Task Dependencies, Recurring Tasks | Our own repeat path must do the same |
| Dataview format: `[id:: dcf64c]`, `[dependsOn:: dcf64c,0h17ye]`; `()` works too, Tasks writes `[]` | Dataview Format (Tasks 3.3.0) | Same shape as our date and priority fields |
| Emoji format: `🆔 dcf64c`, `⛔ dcf64c,0h17ye` | Tasks Emoji Format | The user's lines may use these |
| **Tasks reads and writes one format at a time.** The default is emoji. With emoji selected, Tasks does not read `[id:: ]` | About Task Formats | See [section 7](#7-formats-on-one-line) and question 1 |
| Tasks reads fields only at the end of the line | About Task Formats, Dataview Format | `setField` already appends fields at the end |
| Tasks' own generator: `Math.random().toString(36).substring(2, 8)`, retried against the known ids | `TaskDependency.ts` `generateUniqueId` | Our ids look the same: 6 characters `a-z0-9` |

## 4. The id and how it is made

- Six characters from `a-z0-9`, like the ids Tasks generates (`dcf64c`, `4ijuhy`). That gives 2.2 billion values.
- Made with `crypto.getRandomValues` (present in Obsidian on desktop and mobile). A byte of 252 or more is drawn again, so every character is equally likely.
- `newTaskId(taken, random)` in a new pure module `src/task-id.js`. `taken` is a set of ids already in use. `random` is only for tests.
- Collision: if the id is in `taken`, draw again. After 20 draws, use 8 characters. If those collide 20 times too, throw `no free id`; the caller then writes no id and keeps the title key.
- `taken` is built by `takenIds()` (see [section 6](#6-reading-with-and-without-tasks)) just before an id is written. It holds the ids from `queryTasks('has id')` when that works, the ids found by our scan, and the ids in plugin state.
- Ids we read are compared exactly, case and all, as Tasks does. Ids outside the Tasks charset are ignored.

## 5. When an id is written

The rule: **an id is written when one of our own actions on one task makes plugin state point to that task, and only in the edit we make to that line anyway.** We never make an extra write just for an id, except for the two cases marked below.

| Action | Writes an id? | Why |
|---|---|---|
| Finish in the Inbox (row tick, subtask tick, parent finished with its last subtask) | yes, in the same edit as the tick | The win and the `completed` event point to this task |
| Tick in a note, when we stamp `[completion:: ]` or add the next occurrence | yes, in the same replace | Same |
| Tick in a note when we write nothing (stamp off, not repeating) | no | We do not write the line. The win keeps the title key, as today |
| Edit the title in the Inbox | yes, in the same edit | The history follows the rename without the rename chain |
| Drop in the Inbox, or `cancel …` / `move … to friday` | yes, in the same edit | The event points to the task |
| Put off, drag to a new place | only on a clash (*) | These do not write the line |
| Capture (typing, quick capture) | no | A new task needs no reference yet. Its `created` event keeps the title key and is re-keyed later |
| Rollover | no | It moves many lines. Ids that are there move with the line |
| Regenerate, Duplicates, Trail, sync, rendering | never | Background work and showing things never write notes |
| A link between two tasks is made (future, e.g. #67) | yes (*) | The target gets an `id`, the source gets `dependsOn` |

(*) **Clash:** two open tasks in the same note have the same title, the user acts on one of them, and it has no id. Then that one gets an id first, as its own edit, so the action cannot hit the other one.

Not written: a second id on a line that has one in any form (`[id:: ]`, `(id:: )`, `🆔`). We use the one that is there.

A typical Inbox task stays clean while it is open. It gets its id when it is finished, edited or dropped. Old notes are never touched.

## 6. Reading, with and without Tasks

The Inbox keeps reading its own note with our parser (`queueTasks`, `src/queue.js:94-100`). Reasons: `queryTasks` is empty on a cold cache, misses lines that do not match the Global Filter, and its line numbers can be older than the note. The Inbox must show exactly what is in the note.

`parseLine` gains `id` (string or `null`) and `dependsOn` (array, maybe empty). It reads `[id:: ]`, `(id:: )`, `🆔`, and the same three forms of `dependsOn` (`⛔` with or without `U+FE0F`).

Vault-wide reads go through one function, `vaultTasks(query)`, in `src/tasks-plugin.js`:

| | With `apiV1.queryTasks` | Without it, or when it throws or returns `[]` |
|---|---|---|
| Ids in use (`takenIds`) | `queryTasks('has id')`, plus our scan of the task file and today's note, plus state | Our scan of every Markdown file (`cachedRead`), plus state |
| Find a task by id (Trail "open", later #85 search) | `queryTasks('id includes <id>')`, then an exact match on `t.id` | Our scan |
| Is a task blocked (later, not in DAT-01) | `queryTasks('is blocked')` | Our scan of `dependsOn` |

- An empty answer is treated as "Tasks does not know yet", never as "there are no ids".
- Our scan runs only when an id is about to be written, or on a user request. It is never part of rendering.
- `ReadOnlyTask` objects are frozen snapshots. We copy what we need and keep nothing.

## 7. Formats on one line

Our lines already use Dataview fields for `scheduled`, `priority`, `repeat`, `completion` and `cancelled`. `[id:: ]` and `[dependsOn:: ]` sit next to them, at the end of the line, before a block id if there is one (`setField`, `src/markdown.js:35-40`):

```
- [ ] call mom [scheduled:: 2026-12-18] [id:: k3x9q2]
- [ ] book flights [dependsOn:: k3x9q2]
```

Users with Tasks in emoji format may have lines like `- [ ] do this first 🆔 abcdef`.

Recommendation:

- **Read both forms.** `🆔` and `⛔` are read as `id` and `dependsOn`, stripped from the title, and kept when we rewrite the line. This also fixes the visible `🆔` in the Inbox today.
- **Write Dataview only.** It is our format already, and the owner chose it.
- **Never convert** a field from one format to the other.

The catch: Tasks reads one format at a time. If the user's Tasks is set to emoji (the default), Tasks does not see our `[id:: ]`, nor our `[scheduled:: ]` today. Then:

- Tasks' `is blocked` and its dependency view do not see our ids.
- When Tasks finishes a repeating task, it copies `[id:: ]` as plain text into the next occurrence. We strip it from that line (see [section 10](#10-one-completion-path)).
- `queryTasks('has id')` does not return our ids. Our own scan still finds them, so uniqueness holds.

The Tasks format setting is not in `apiV1`. Reading it from the plugin's settings would be another private path. See question 1.

## 8. Old history, sync and merge

**State shape.** Events and wins get a field `task` with the Tasks id. (`id` on a win is already the win's own id.) `key` stays on every entry: it is the title, used to group "the same kind of task" (repeats, areas, LLM links) and as the fallback when there is no id. A task reference in code is `ref(x) = x.task || x.key`, one helper used everywhere.

`links`, `topics`, `names`, `pairs` stay keyed by title. They describe what a task is about, not one task. See question 3.

**Lazy re-keying.** When we write id `X` to a task with key `K` in note `P`:

- If no other task line in `P` has key `K`, every event and win with `key: K`, `path: P` and no `task` gets `task: X`. This happens in memory, in the same save.
- If another line in `P` has key `K` (two open "call mom", or old done instances of a repeating task), old entries stay on the title. Nothing is guessed. Trail shows them as before.
- Nothing in old notes is rewritten. Nothing is re-keyed in bulk.

**Trail.** One record per `ref`. Events with a `task` id join that record, whatever the title was. A rename by hand in the note keeps its history once the task has an id. Title-only events work as today, rename chain included. Task nodes get `meta.key` (the title key), so Regenerate, Duplicates and tag edits look up `links` by `meta.key`, not by slicing the node id.

**Repeats.** Each occurrence gets its own id when it is finished, because the next line has none (as in Tasks). The series is grouped by title, as today.

**Copied lines.** If two lines carry one id (copy and paste, a sync conflict file), the first one we act on keeps it when state already points to its note; otherwise the line we act on gets a new id. A `dependsOn` to a doubled id is left alone (Tasks treats it as a link to both).

**Sync of `data.json`** (`src/sync.js`):

- `winKey` becomes `day|ref|path`. A win without `task` (from a device not yet updated) and a win with `task` for the same day, key and note are one win when exactly one such id win exists. The merged win keeps `task`.
- `eventKey` stays `ts|type|key|title|path`, without `task`. An event re-keyed on one device and not on the other is still one event; the merge keeps the copy with `task`.
- Merge stays order-independent: `merge(a, b)` equals `merge(b, a)`.

**Sync of notes.** Ids travel inside the notes. If two devices add an id to the same line while apart, the note sync decides the text. A line with two ids uses the first; our next edit of that line removes the second.

## 9. Hidden in our views

- `stripMeta` already removes every `[name:: value]` field, so Dataview `id` and `dependsOn` never reach a title. The tests `parse: Dataview id/dependsOn never reach the title` and `UI: ... Dataview id/dependsOn fields` hold this on `main` today.
- It also has to remove `(id:: )`, `(dependsOn:: )`, `🆔 …` and `⛔ …`. Only these names in `()`, so the user's own text in brackets stays.
- `rebuildBody` keeps all of them when the title is edited, like the emoji dates it keeps today.
- Titles go everywhere from `parseLine`: the Inbox, Wins, the full list, Trail, pickers, notices, LLM prompts. Nothing else needs to change for the fields to stay hidden.
- `data-key` on Inbox rows (`src/queue.js:314`) holds `ref(task)` instead of the title key. It is not visible.
- No new elements. No Tasks modal (`createTaskLineModal`, `editTaskLineModal`) is ever called.
- Exports (event log, Trail JSON) carry `task` as data. They are files, not views.

## 10. One completion path

Today a task is finished in four places: an Inbox row (`complete`), an Inbox subtask (`toggleSub`), the parent after its last subtask, and a tick in a note (`scanCompletions`). The first three share `finishedLines` (`src/queue.js:459-462`); the note path has its own copy of the repeat logic (`src/capture.js:321-323`).

"One completion path" (the W2 exit item) means: every finish goes through one method, `finishTask(file, task, how)`, in a new mixin `src/finish.js`. It does, in order:

1. Make sure the task has an id ([section 5](#5-when-an-id-is-written)), in the text it is about to write.
2. Get the new lines:
   - from the Inbox: `executeToggleTaskDoneCommand` when Tasks is there and **Finish tasks with the Tasks plugin** is on, checked as today (`finishWithTasks`); otherwise `completedLines`;
   - from a note: the user already ticked it (by click or by Tasks' own command), so Tasks is not called again. We add the stamp and the next occurrence only if Tasks did not (`hasNextOccurrence`, by `ref` now).
3. Remove `id` and `dependsOn` from any next occurrence, whoever wrote it.
4. Write the lines (`editLine` or the editor replace), so Undo takes back exactly this edit.
5. Record the win and the `completed` event by `ref`, and re-key old entries.

Unticking and Undo find "this task's win" by `ref`, not by counting titles.

## 11. Risks

| Risk | Effect | Mitigation |
|---|---|---|
| Tasks in emoji format does not read `[id:: ]` | Tasks' dependency features do not see our ids; next occurrence keeps the text | We strip it from the next line; question 1 |
| `queryTasks` cold, filtered or throwing | Missed ids, a rare collision | Fallback scan; empty is never "no ids"; 2.2 billion values |
| Vault scan on large vaults | A pause when an id is written | Only at that moment; `cachedRead`; measured against PRF-01 (#89) |
| More text on done lines | `[id:: k3x9q2]` in Source mode | Six characters; only on tasks we act on; never on old notes |
| Mixed versions on two devices | Wins counted twice | `winKey` by `ref` plus the merge rule in section 8; tested |
| A user deletes or edits an id by hand | The task starts a new history | Re-keyed by title again when unambiguous |
| Hotspots | `src/queue.js`, `src/plugin.js`, `main.js` | One PR at a time, in the order of section 14 |
| Tasks' API is private | It may change | Feature-detect each function; every failure falls back |

## 12. Open questions for the owner

1. **Emoji-format Tasks users.** Write `[id:: ]` always (as decided), or write `🆔` when the Tasks setting is emoji? The second needs a private read of Tasks' settings. Recommended: always Dataview, read both, strip from next occurrences.
2. **Triggers.** Is "id on finish, edit, drop, typed command, clash and link; not on capture or rollover" right? The other choice is "every task we capture gets an id at once", which puts an id on every Inbox line.
3. **"State holds ids only".** Is it fine that events and wins keep the title `key` next to `task` (for grouping and old entries), and that `links`/`topics` stay keyed by title?
4. **Inbox source.** Keep reading the Inbox note with our parser (recommended, for the reasons in section 6), and use `queryTasks` only for vault-wide reads?
5. **Blocked tasks.** Should the Inbox hold back tasks that Tasks calls blocked? Recommended: not in DAT-01; a separate item, since it changes what the Inbox shows.
6. **Trail edges.** Show `dependsOn` as an edge in Trail in DAT-01, or leave it to #67? Recommended: #67, since it changes the Trail view.
7. **Minimum Tasks version.** No minimum: each function is detected. `queryTasks` needs Tasks 8.7.0 or later. The note on #76 said 7; is detection enough?

## 13. Test plan

All tests use `test/mock-obsidian.js` and a Tasks `apiV1` stub. No real vault.

`test/dat-01.js` (in this PR; 8 guards pass now, 25 pending):

| Group | Tests |
|---|---|
| Parsing | `[]`, `()` and emoji forms of `id` and `dependsOn`; bad charset ignored; titles stay clean |
| Generator | shape `^[a-z0-9]{6}$`; a taken id is drawn again; 8 characters after collisions; error after that |
| Rewrites | an Inbox edit keeps every form; a repeat's next occurrence has no `id`/`dependsOn`; the same after a Tasks toggle that copied `[id:: ]` |
| Triggers | capture and rollover add no id; finishing in the Inbox adds one in the same edit; a line with `🆔` gets no second id |
| Uniqueness | ids from `queryTasks('has id')` are taken; without Tasks, ids in notes are taken; missing, throwing or empty `queryTasks` falls back |
| Same title | two "call mom" give two wins; undo of one keeps the other; unticking one in the note drops only its win |
| Trail | two ids, one title: two nodes; a rename by hand with one id: one node; title-only events still work |
| Re-key | one matching task: old entries get the id; two: old entries stay on the title |
| Sync | old win + id win: one win, both orders; two ids: two wins; re-keyed event: one event |
| UI | Inbox, Wins and full list DOM (with `data-key` masked) identical with and without Dataview fields, and with emoji fields; no Tasks modal is called |

The implementation PR also:

- runs every existing suite unchanged (`test/test.js` and `test/features/*`);
- turns each `pending(...)` into `guard(...)` as it lands, and ends with `DAT01_STRICT=1` passing;
- adds a test for the parent finished by its last subtask, and for `cancel …`/`move …` writing the id.

## 14. Implementation steps

One PR per step, in this order. Each runs the full gate.

| Step | Changes | Files (hotspots in bold) | Tests made real |
|---|---|---|---|
| 1. Read the fields | `parseLine` gets `id`, `dependsOn`; `stripMeta` and `rebuildBody` handle `()` and emoji forms; `stripTaskRefs`; next occurrence drops both fields | `src/markdown.js`, `src/tasks-plugin.js`, **`main.js`** | parsing, rewrites, UI emoji |
| 2. Make ids | `src/task-id.js` (`newTaskId`); `vaultTasks`, `takenIds` with the `queryTasks` fallback | `src/task-id.js` (new row in `reference/AGENTS.md`), `src/tasks-plugin.js`, **`src/plugin.js`** (helpers), **`main.js`** | generator, uniqueness |
| 3. One completion path | `src/finish.js` mixin `finishTask`; Inbox and note ticks use it; id written on finish; wins and events get `task`; `ref()` | `src/finish.js` (new row), **`src/queue.js`**, `src/capture.js`, `src/history.js`, **`src/plugin.js`**, **`main.js`** | triggers, same title |
| 4. Other writers | Edit, drop, typed commands write the id; clash rule for put off and drag; `skips`, `order`, focus by `ref` | **`src/queue.js`**, `src/capture.js`, `src/commands.js`, **`main.js`** | the rest of triggers |
| 5. History and Trail | Lazy re-key; `taskRecords` by `ref`; `meta.key` on task nodes; Regenerate, Duplicates, tag edits use `meta.key` | `src/history.js`, `src/graph-data.js`, `src/regenerate.js`, `src/duplicates.js`, `src/tag-edits.js`, `src/graph-view.js`, **`main.js`** | Trail, re-key |
| 6. Sync | `winKey` by `ref`, merge rule for old wins, `eventKey` keeps `task` copies | `src/sync.js`, **`main.js`** | sync |
| 7. Docs | `docs/guide/tasks-and-rollover.md` ("How a task line is written"), `CHANGELOG.md` | **`CHANGELOG.md`** | all pending tests are guards |

Steps 1 and 2 change no behaviour the user sees except the hidden emoji fields. Each later step keeps the DOM tests green.
