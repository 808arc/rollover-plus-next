# DAT-01: Task identity through the Tasks `id` and `dependsOn` fields

Issue #76 · Wave 2 · Status: **design, waiting for the owner's OK**. No code changes until it is approved.

Revised after Reviews 1, 1b, 1c, 1d and 1e on #90. The changes are listed in [section 16](#16-changes-after-the-reviews).

Tests that encode this design: `test/dat-01.js`. Guards pass now and must keep passing. Pending tests fail now; they are reported as `PENDING (DAT-01 design)` and not counted, so CI stays green. A pending test that starts to pass **fails** the run (strict xfail): the PR that makes it pass turns it into a guard. `DAT01_STRICT=1 node test/dat-01.js` counts every pending test as a failure.

- [1. Where we are](#1-where-we-are)
- [2. Decision](#2-decision)
- [3. Facts from the Tasks docs](#3-facts-from-the-tasks-docs)
- [4. The id and how it is made](#4-the-id-and-how-it-is-made)
- [5. When an id is written](#5-when-an-id-is-written)
- [6. Reading, with and without Tasks](#6-reading-with-and-without-tasks)
- [7. Formats on one line](#7-formats-on-one-line)
- [8. History: references, re-keying, orphans, duplicates](#8-history-references-re-keying-orphans-duplicates)
- [9. Sync and merge](#9-sync-and-merge)
- [10. Hidden in our views](#10-hidden-in-our-views)
- [11. One completion path](#11-one-completion-path)
- [12. Risks](#12-risks)
- [13. Open questions for the owner](#13-open-questions-for-the-owner)
- [14. Test plan](#14-test-plan)
- [15. Implementation plan](#15-implementation-plan)
- [16. Changes after the reviews](#16-changes-after-the-reviews)

## 1. Where we are

A task's identity is its title. `parseLine` sets `key: title.toLowerCase()` (`src/markdown.js:68`). The title is the body without fields, comments, block id and Tasks emoji dates (`stripMeta`, `src/markdown.js:46-54`).

Everything that points to a task uses that key:

| Where | What uses the title key | Lines |
|---|---|---|
| History | Event log entries (`key`), win dedupe (same day, key, note), a repeated task keeps its buff, undo drops wins by counting done tasks with the key | `src/history.js:41,45,55,90,92,93,99` |
| Ticks in notes | Done/open counts per key; unticking drops the win of that key; "Tasks already added the next occurrence" compares keys | `src/capture.js:77-84,297-330,336` |
| Capture | `created` events for the task and its subtasks | `src/capture.js:155,159-160` |
| Inbox | Focus, put-off counts (`skips`), the user's own order (`order.keys`), "newest/oldest" sort, an edit renames all of these | `src/queue.js:53,107-136,314-317,389-397,477,500-520` |
| Rollover | `rolled` events, with `from` the source note | `src/rollover.js:115` |
| Trail | One record per key; an `edited` event renames the record; wins find their task through the rename chain | `src/graph-data.js:10-38,66-69,77,105-115` |
| Duplicates | Task nodes are `task:<key>`; a merge writes `same: <key>` into `links` | `src/duplicates.js:37,44,88-102` |
| Regenerate | LLM answers are stored per key in `links`; wins are grouped per key | `src/regenerate.js:34-45,51-59,74-89` |
| Tag edits | Hand corrections per key | `src/tag-edits.js:19-33` |
| Sync | A win is `day|key|path`, and so is an undone win in `gone`; an event is `ts|type|key|title|path` | `src/sync.js:11-12,52-68` |

What goes wrong:

- Two open tasks with the same title in one note share one key. Finishing both gives one win (`src/history.js:90`). Undo, unticking, put-off counts, focus and the custom order mix them up.
- A rename by hand in the note starts a new history. Only a rename through the Inbox is followed, through the `edited` event.
- Emoji `🆔`/`⛔` fields are not stripped, so they show in the Inbox today (#91).
- `completedLines` copies `[id:: ]` and `[dependsOn:: ]` into the next occurrence of a repeating task (`src/markdown.js:133-141`, #92). Two open tasks then share one id. Tasks itself removes both fields from the next occurrence.

## 2. Decision

From the owner, on #76:

- Use the Tasks plugin format and API. No `^tXXXX` block ids.
- A task's identity is the Tasks `id` field. It is added only when a task must be referenced.
- Links between tasks use the Tasks `dependsOn` field. No field of our own.
- With Tasks installed, use `apiV1` (`queryTasks`, `executeToggleTaskDoneCommand`), feature-detected. Without it, our parser reads the same fields. The Markdown is the same either way.
- The UI stays exactly as clean as it is. No Tasks modals in our flows. `id` and `dependsOn` are never shown in the Inbox or our views.
- Plugin state holds ids only. The Markdown is the source of truth.
- Title-keyed history and Trail are re-keyed lazily. Ids are checked for uniqueness before they are written.

The owner chose the Dataview form `[id:: abc123]`. This note keeps it as the default and asks (question 1) to write `🆔` on lines that already use Tasks emoji fields, because `[id:: ]` there breaks Tasks' reading of the line ([section 7](#7-formats-on-one-line)).

## 3. Facts from the Tasks docs

Checked against Tasks `main` (`docs/Advanced/Tasks Api.md`, `docs/Getting Started/Task Dependencies.md`, `docs/Getting Started/Recurring Tasks.md`, `docs/Reference/Task Formats/*.md`, `docs/Queries/Filters.md`) and `src/Task/TaskDependency.ts`. Review 1 checked each row again.

| Fact | Source | What it means for us |
|---|---|---|
| `apiV1` is at `app.plugins.plugins['obsidian-tasks-plugin'].apiV1` (Tasks 2.0.0) | Tasks Api | Private path: feature-detect, as `src/tasks-plugin.js` does |
| `executeToggleTaskDoneCommand(line, path)` came in **7.2.0**. It returns two lines when a repeating task is done | Tasks Api | Used today (`src/tasks-plugin.js:13`) |
| `queryTasks(query, path?)` came in **8.7.0**, not 7. It is synchronous and returns frozen `ReadOnlyTask`s with `id`, `dependsOn`, `path`, `lineNumber`, `originalMarkdown` | Tasks Api | Detect the function, not the version |
| `ReadOnlyTask.id` is `""` when the task has none (not `null`); `dependsOn` is an array | Tasks Api | Treat `""` as "no id" |
| `queryTasks` returns `[]` on a cold cache (just after start). It only sees tasks that match the **Global Filter**. It also applies the user's **Global Query** (a `not done`, `path includes` or `limit` there hides tasks), and throws if that query needs a file path we do not give | Tasks Api, caveats | Its answer is always a **subset**, never "the" answer. Our ids sit on done lines, which a `not done` Global Query hides. We always union it with our scan and state |
| `editTaskLineModal` came in 7.21.0, `createTaskLineModal` in 2.0.0 | Tasks Api | Not used: no modals in our flows |
| Dependencies came in **6.1.0**. `id` is one or more of `a-z A-Z 0-9 _ -`. `dependsOn` is ids separated by commas, spaces allowed | Task Dependencies | Our parser accepts exactly this charset |
| Ids "are intended to be unique across the whole vault ... there is no checking for this" | Task Dependencies | We check before we write |
| When a repeating task is done, the next occurrence has `id` and `dependsOn` removed | Task Dependencies, Recurring Tasks | Our own repeat path must do the same (#92) |
| Dataview form: `[id:: dcf64c]`, `[dependsOn:: dcf64c,0h17ye]`; `()` works too, Tasks writes `[]` | Dataview Format (3.3.0) | Same shape as our date and priority fields |
| Emoji form: `🆔 dcf64c`, `⛔ dcf64c,0h17ye` | Tasks Emoji Format | The user's lines may use these |
| **Tasks reads and writes one format at a time.** The default is emoji. With emoji selected, Tasks does not read `[id:: ]` | About Task Formats | See [section 7](#7-formats-on-one-line) |
| Tasks reads fields only at the **end** of the line. Text after the last field turns the fields before it into description | About Task Formats | A Dataview field appended after emoji fields hides them from Tasks |
| Filters `has id`, `id includes <s>` (case-insensitive), `is blocked` exist | Filters | After `id includes`, match `t.id` exactly |
| Tasks' own generator: `Math.random().toString(36).substring(2, 8)`, retried against the known ids | `TaskDependency.ts` `generateUniqueId` | Our ids look the same: 6 characters `a-z0-9` |

## 4. The id and how it is made

- Six characters from `a-z0-9`, like the ids Tasks generates (`dcf64c`, `4ijuhy`). That gives 2.2 billion values.
- Made with `crypto.getRandomValues` (present in Obsidian on desktop and mobile). A byte of 252 or more is drawn again, so every character is equally likely.
- `newTaskId(taken, random)` in a new pure module `src/task-id.js`. `taken` is a set of ids already in use. `random` is only for tests.
- Collision: if the id is in `taken`, draw again. After 20 draws, use 8 characters. If those collide 20 times too, throw `no free id`; the caller then writes no id and keeps the title key.
- `taken` comes from `takenIds()` ([section 6](#6-reading-with-and-without-tasks)), just before an id is written.
- Before drawing, an **orphaned id** of the same task is reused ([section 8](#8-history-references-re-keying-orphans-duplicates)).
- Ids we read are compared exactly, case and all, as Tasks does. Ids outside the Tasks charset are ignored.

## 5. When an id is written

The rule: **an id is written when one of our own actions on one task makes plugin state point to that task, and only in the edit we make to that line anyway.** We never make an extra write just for an id, except when the user links two tasks.

| Action | Writes an id? | Why |
|---|---|---|
| Finish in the Inbox (row tick, subtask tick, parent finished with its last subtask) | yes, on the done line, in the same edit | The win and the `completed` event point to this task |
| Tick in a note, when we stamp `[completion:: ]` or add the next occurrence | yes, in the same replace | Same |
| Tick in a note when we write nothing (stamp off, not repeating) | no | We do not write the line. The win keeps the title key, as today |
| Edit the title in the Inbox | yes, in the same edit | The history follows the rename without the rename chain |
| Drop in the Inbox, or `cancel …` / `move … to friday` | yes, in the same edit | The event points to the task |
| Put off, drag to a new place | no | These do not write the line. Two id-less tasks with one title in one note share a put-off count and a place, as today |
| Capture (typing, quick capture) | no | A new task needs no reference yet. Its `created` event keeps the title key and is re-keyed later |
| Rollover | no | It moves many lines. Ids that are there move with the line |
| Regenerate, Duplicates, Trail, sync, rendering | never | Background work and showing things never write notes |
| The user links two tasks (future, e.g. #67) | yes | The target gets an `id`, the source gets `dependsOn`, in one undoable change |

The first draft also wrote an id as its own edit on a "clash" (put off or drag on one of two same-title tasks). Review 1 asked that such a write be undone with its action, but put off and drag have no Undo. The clash write is **dropped**: no action writes a line it would not write anyway. If the owner wants it back, it joins the action's change list, so one Undo takes back both (question 2).

Not written: a second id on a line that has one in any form (`[id:: ]`, `(id:: )`, `🆔`). We use the one that is there. Where the id goes on the line, and in which form, is in [section 7](#7-formats-on-one-line).

A typical Inbox task stays clean while it is open. It gets its id when it is finished, edited or dropped. Old notes are never touched.

## 6. Reading, with and without Tasks

The Inbox keeps reading its own note with our parser (`queueTasks`, `src/queue.js:94-100`). Reasons: `queryTasks` is empty on a cold cache, misses lines outside the Global Filter or Global Query, and its line numbers can be older than the note. The Inbox must show exactly what is in the note.

`parseLine` gains `id` (string or `null`) and `dependsOn` (array, maybe empty). It reads `[id:: ]`, `(id:: )`, `🆔`, and the same three forms of `dependsOn` (`⛔` with or without `U+FE0F`). On a line with two ids, the first one counts.

Vault-wide reads go through one function, `vaultTasks(query)`, in `src/tasks-plugin.js`. `queryTasks` is a **subset** source: its answer is always added to ours, never used alone.

| | With `apiV1.queryTasks` | Without it |
|---|---|---|
| Ids in use (`takenIds`) | `queryTasks('has id')` ∪ our scan ∪ ids in state (including aliases) | Our scan ∪ ids in state |
| Find a task by id (Trail "open", later #85 search) | `queryTasks('id includes <id>')`, then an exact match on `t.id`; if none, our scan | Our scan |
| Is a task blocked (later, not in DAT-01) | `queryTasks('is blocked')` | Our scan of `dependsOn` |

- A missing function, a throw, a non-array or an empty answer means "Tasks does not know". It never means "there are no ids".
- `t.id === ""` means no id.
- Our scan reads Markdown files with `cachedRead`. It runs only when an id is about to be written, or on a user request. It is never part of rendering. PRF-01 (#89, #97) may give it an index later.
- `ReadOnlyTask` objects are frozen snapshots. We copy what we need and keep nothing.

## 7. Formats on one line

Our lines already use Dataview fields for `scheduled`, `priority`, `repeat`, `completion` and `cancelled`. Users with Tasks in emoji format (the Tasks default) may have lines like `- [ ] gym 🔁 every week 📅 2026-12-20`.

Tasks reads fields only at the end of the line, and in one format at a time. So `- [ ] gym 🔁 every week 📅 2026-12-20 [id:: k3x9q2]` loses its repeat and due date for an emoji-format Tasks: the Dataview text at the end hides them. Review 1, finding 1.

The rules:

- **Read both forms**, always. `🆔`/`⛔` and `[id:: ]`/`[dependsOn:: ]` (and `()`) all count. All are stripped from the title.
- **Write in the format of the line's last field, at the end of the line.** One pure helper does it: `setTaskId(body, id)` in `src/markdown.js`. Review 1b, N1.
  - The **trailing field run** is what is left when we read the line from its end: first a block id (`^blk`), which stays last; then, as long as they come, Tasks emoji fields (a signifier `📅 ⏳ 🛫 ➕ ✅ ❌ 🔁 ⏫ 🔼 🔽 ⏬ 🔺 🆔 ⛔ 🏁` with its value: a date for the date signifiers, a rule for `🔁`, ids for `🆔`/`⛔`, a word for `🏁`, nothing for the priorities), Dataview fields (`[k:: v]`, `(k:: v)`), `%%…%%` comments and `#tags`. The run stops at the first other text.
  - The id goes at the end of that run, before the block id. Its form is that of the **last field** in the run: emoji gives `🆔 k3x9q2`, Dataview gives `[id:: k3x9q2]`. A run with no fields gives `[id:: k3x9q2]`.
  - The format is found only from the trailing run. "buy 📅 planner" has no field (no date after `📅`), so it gets `[id:: ]`.
  - So the id never hides fields that Tasks could read before. A line that ends in our `[completion:: ]` after emoji fields is already unreadable for emoji-mode Tasks (#98); it gets `[id:: ]`, and #98 fixes the stamp.
  - No private read of Tasks' settings is needed: the line says which format it uses.
- **Write after the Tasks toggle.** In the Inbox, the line goes to `executeToggleTaskDoneCommand` exactly as it is in the note. The id is added afterwards, to the done line only, in the same write.
- **Strip from next occurrences.** Any next-occurrence line, ours or Tasks', loses `id` and `dependsOn` in every form.
- **Never convert** an existing field from one form to the other.

Examples:

```
- [ ] call mom [scheduled:: 2026-12-18]                → - [x] call mom [scheduled:: 2026-12-18] [completion:: 2026-12-18] [id:: k3x9q2]
- [ ] gym 🔁 every week 📅 2026-12-20  (Tasks toggle)  → - [ ] gym 🔁 every week 📅 2026-12-27
                                                         - [x] gym 🔁 every week 📅 2026-12-20 ✅ 2026-12-18 🆔 k3x9q2
- [x] pay 📅 2026-12-20 ^blk  (note tick, stamp off)   → - [x] pay 📅 2026-12-20 🆔 k3x9q2 ^blk
```

Left as it is: our own `[completion:: ]` stamp on an emoji line, when Tasks did not finish it, is appended after the emoji fields today (`setField`). That has the same effect on Tasks as finding 1. It is older than DAT-01 and is issue #98, not part of this item.

With an emoji-format Tasks, `[id:: ]` on a Dataview line is invisible to Tasks: `is blocked` and `has id` do not see it. Our own scan still finds it, so uniqueness holds.

## 8. History: references, re-keying, orphans, duplicates

**State shape.** Events and wins get a field `task` with the Tasks id. (`id` on a win is already the win's own id.) `key` stays on every entry: it is the title, used to group "the same kind of task" (repeats, areas, LLM links) and as the fallback when there is no id. Events and wins for a line with a repeat rule (`[repeat:: ]` or `🔁`) also carry `repeat: true` (Review 1c, D2).

**How `log()` fills `task`.** `log(type, x, file, extra)` (`src/history.js:53-58`) builds an event from `x.key` and `x.title` today. It also copies the id: `x.task` when `x` is a win or an event, and the parsed line's `id` when `x` is a task from `parseLine` (it has `raw`). A win's own `id` is never copied. So the `reopened` event that `dropWin` logs carries `win.task`. It copies `repeat: true` the same way.

The parsed task is read **before** our write, so it has no id yet when we have just drawn one. So every writer passes the id it just wrote: `finishTask` logs `{ ...task, task: X }`, and the Inbox edit, drop and the typed commands do the same. The first `completed`, `edited`, `dropped`, `cancelled` or `scheduled` event of a task therefore carries its id (test `log: the first completed and dropped events carry the id just written`; Review 1d, nit 2).

New in state:

- `aliases`: a map from a dropped id to the id that replaced it, with the time it was made: `{ bbbbbb: { to: "aaaaaa", at } }`.
- `unkeyed`: tombstones for re-keys taken back by Undo: `{ aaaaaa: at }` ([below](#undo-and-the-re-key)).

Both are pruned only when nothing refers to their id any more ([section 9](#9-sync-and-merge)). They are the only new state besides `task` (and `keyedAt`, below).

A reference in code is one helper: `ref(x) = resolve(x.task) || x.key`. `resolve` follows `aliases` and stops at the first id it has seen before, so a loop cannot hang. Merged aliases have no loops ([section 9](#9-sync-and-merge)), so this stop is only a guard.

`links`, `topics`, `names`, `pairs` stay keyed by title. They describe what a task is about, not one task.

**The task's trail.** For a task with key `K` in note `P`, its notes are `P` and every note it was rolled or moved from: follow `rolled` and `moved` events with key `K` backwards through their `from`. Review 1, finding 5.

**Lazy re-keying.** When we write id `X` to a task with key `K` in note `P`:

- If no other task line in the task's notes has key `K`, every event and win with `key: K`, a path among the task's notes, and no `task`, gets `task: X` and `keyedAt: <now>`.
- If another line there has key `K` (two open "call mom", or old done instances of a repeating task), old entries stay on the title. Nothing is guessed. Trail shows them as before.
- The re-key is **part of the action**. The change that goes into the Undo notice records which entries got `task: X`. Undo takes the line back and removes `task` and `keyedAt` from exactly those entries. Review 1, finding 3.
- Nothing in old notes is rewritten. Nothing is re-keyed in bulk.

<a id="undo-and-the-re-key"></a>**Undo and the re-key across saves.** The action is saved before the user clicks Undo, so the re-keyed copies are on disk, and maybe on other devices. A plain merge would bring `task: X` back. So Undo also writes a tombstone `unkeyed[X] = <now>`. On merge, an entry with `task: X` and `keyedAt` not after `unkeyed[X]` loses `task` and `keyedAt`. Entries logged with `task: X` by the action itself (no `keyedAt`) keep it; they are how the orphan rule below finds `X`. A later re-key to `X` has a newer `keyedAt`, so it stays. Review 1b, B4.

**Orphans.** An orphan is an id in state (`task` on an event or win) with key `K` and a path among the task's notes, that no line in the vault carries any more. "No line carries it" is a proof of absence, so it needs **our full scan** of the vault's notes. `queryTasks` is a subset (Global Filter, Global Query) and can never prove that an id is gone.

An orphan `X` is **usable** for a line with key `K` only when both hold (Review 1b, B2):

1. no other task line in the task's notes has key `K` (the same check as the re-key); and
2. `X` was **ended and then taken back**: `X` has no standing win (none in `wins` that is not `gone`), it has at least one terminal event (`completed`, `dropped` or `cancelled`), and its last terminal event is followed by a `reopened` event for `X`. An id with no terminal event (written by an edit or by `move … to friday`) is never usable: nothing was undone (Review 1c, D1).

**Undo logs `reopened`.** Every change that wrote an id records it (`wrote: [X]`). Undo of that change logs one `reopened` event with `task: X` for each id it took back: for a finish this is the event `dropWin` logs already (carrying `win.task`); for a drop, `cancel …` or `move … to` it is a new `reopened` event. So a drop that is undone and then finished keeps its id, and a drop that stands never gives its id away.

**With Event log off** (`eventLog`), there are no events, so no id has a terminal event and none is ever reused. The next finish after an Undo draws a new id. Nothing is split: the undone win is gone, and the undone re-key was taken back.

**Lost ids.** An id written on an **open** task (by an Inbox edit or `move … to`) has no terminal event. If the user then deletes that open line, or edits the id by hand, the id is gone from the vault but would count as "open" forever in Trail (rule 3 below) and split every later task with that title (Review 1d, E1). So: the full scan that runs before an id is written also lists the orphans with key `K` **anywhere in the vault** that have no terminal event and no `lost` event after their last event. For each, we log one `lost` event with `task: X`, in the same change. The scan is a full scan already, so this costs nothing more. Only the reuse rule stays limited to the task's notes (Review 1e, F1). Example: yesterday's "call mom" was edited in the Inbox (id `X`) and then deleted, so it was never rolled; finishing a new "call mom" today logs `lost` for `X`, and Trail shows one node.

`lost` is final only while nothing follows it. If `X` gets any event after its `lost` (the line came back through the editor's undo, file recovery or a sync), its span is open again from that event, as if `lost` had not happened. A later scan can log a new `lost` (Review 1e, N1). `lost` ends the id's open span in Trail. `lost` is **not** a terminal event for the reuse rule, and `reopened` never follows it, so such an id is still never reused (D1 is unchanged). The `lost` event is not undone with its change: the id is gone either way, and a second scan would log it again. With Event log off nothing is logged, and nothing is needed: without events there are no spans.

When we act on a line with key `K` in note `P`:

- The line has **no id**, and exactly one orphan is usable: write it back instead of drawing a new id. With none, or several, draw a new id. Nothing is guessed.
- The line **has id `Y`**, and exactly one orphan is usable: it gets an alias `orphan → Y`. Otherwise no alias.

So a task undone and finished again keeps one id. A done or dropped line deleted by hand was **not** taken back: its win or its `dropped` event stands, so a new task with the same title gets a new id and its own history. An id edited by hand on an open task gets no alias; its history stays under the old id.

**Duplicate ids.** Review 1, finding 4.

- **Two ids on one line** (two devices wrote different ids, and the note sync kept both): the first one stays. Our next edit of that line removes the second and records an alias `second → first`. Entries under the second id now resolve to the first.
- **The same id on two lines in one note** (copy and paste): the earlier line keeps it. The later line gets a new id the next time we write it. A `dependsOn` to that id stays as it is, so it points to the earlier line.
- **The same id in two notes:** the line in the note that the newest state entry for that id names keeps it. This is read from the merged state, after `absorb`, so two devices decide the same once they have synced. A sync conflict copy (`… (conflicted copy).md` or similar) is a note like any other. Without such an entry, the first note by path order keeps it. The other line gets a new id the next time we write it.
- A copy is a new task: it gets no alias.

**Trail.** Trail shows a task as today unless ids prove that two tasks with one title existed at the same time (Review 1c, D2; question 9). Records are built from events in this order:

1. Events with `repeat: true` go to the record of their **title key**: a repeating task is one series, one node, as today, though every occurrence has its own id.
2. Every other event joins its title key and its id. Events that share a key or an id are one record. So a rename by hand in the note keeps one node once the task has an id, and same-title tasks done one after another are one node, as today. This joins **transitively**: a task renamed from "call mom" to "call mum" joins every one-after-another "call mom" and every "call mum" into one node. Today's rename chain (`src/graph-data.js:12-19`) does much the same, so this is intended; the implementation keeps it (Review 1d, nit 3).
3. Except: two ids of one key whose **open spans overlap** are kept apart. An id's span runs from its first event to its last terminal event (`completed`, `dropped`, `cancelled`), or its `lost` event when no event for the id follows it, or to now while it has neither. Each overlapping id gets its own record, linked by its id only, and title-only events of that key stay in a record of their own. This is the case the DoD is about: two "call mom" open at once.

There is **no other join at render time**. The re-key, which follows the task's trail and checks for other lines with the same title, is the only place where title-only entries become id entries. So a task created in a daily note, rolled and finished in the task file is one node (guard `Trail: … (re-keyed events) is one node`), and an old done "call mom" stays out of both nodes when two new "call mom" are open together (test `… joins neither of two open-together id tasks (3 nodes)`). Title-only events work as today, rename chain included.

Wins, Undo and unticking always work by `ref`, never by title, also for repeating tasks.

Task nodes get `meta.key` (the title key), so Regenerate, Duplicates and tag edits look up `links` by `meta.key`, not by slicing the node id.

**Repeats.** Each occurrence gets its own id when it is finished, because the next line has none (as in Tasks). In Trail the series is one node by title (rule 1 above); each occurrence's win is its own, by `ref`.

## 9. Sync and merge

Merge runs on **every save**: `save()` → `absorb()` → `mergeState(disk, memory)` (`src/sync.js:95-104,121-133`). So the merge rules must land **before** any id is written (Review 1, finding 2).

`src/sync.js`:

The merge runs in this order:

1. **Aliases first.** Union of both maps. If two devices map one id to different ids, the alias written first stays (by `at`), ties by string order. Then every **cycle** is broken: all its members point to the smallest id in the cycle (string order), and that id gets no alias. Example: device A made `X → Y`, device B made `Y → X` after a note-sync conflict; the merge gives `Y → X` in both orders (Review 1b, B1). Then aliases are pruned: an alias goes only when no event, no win and no `gone` key refers to its source id any more, and it is older than 30 days (so data from a device that has not synced yet can still find it), or when it is older than `cleared`. There is no flat count cap: events and wins are already capped by `LOG_CAP`, and an alias lives as long as they need it (Review 1c, nit 3).
2. **Tombstones**: `unkeyed` merges by the newest time per id. Entries with `task: X` and `keyedAt` not after `unkeyed[X]` lose both fields. A tombstone is pruned by the same rule as an alias: only when no event or win carries `task: X` and it is older than 30 days, or older than `cleared`. Tested in both merge orders, with a newer re-key that survives.
3. **Wins and undone wins.** `winKey` becomes `day|ref|path`, with `ref` through the merged aliases. `gone` keys are resolved through the merged aliases too, so a `gone` written under `b` before `b → a` was known still hides the win under `a`. Two "call mom" wins on one day stay two, and undoing one does not remove the other.
4. **Events.**

Details:

- A win without `task` (from a device not yet updated) and a win with `task` for the same day, key and note are one win, when exactly one such id win exists. Two wins made apart for one task (other win ids, other times) are one win: their `ref` is the same.
- `described()` (`src/sync.js:37-44`) builds the merged win from the first copy. It must also take `task` when only the other copy has it.
- `eventKey` stays `ts|type|key|title|path`, without `task`. An event re-keyed on one device and not on the other is still one event. Today the first copy is kept (`src/sync.js:68`); the merge must keep the copy with `task`, in both orders, after the tombstones of step 2 are applied.
- Merge stays order-independent: `merge(a, b)` equals `merge(b, a)`. Tests run both orders.
- **No save loop** (Review 1e, N2). Since PRF-02, `absorb` compares the disk state with the merge through `shape`, built from the keys of `mergeState()` (`src/sync.js:90-104`). So `mergeState()` with no input returns `aliases: {}` and `unkeyed: {}`, the same as a disk state that has neither. Then what `save()` wrote reads back as "no change", and no second write follows (guard `sync: with aliases present, … no second write`; pending `sync: an empty merge gives {} …`).
- The 30-day prune makes the merge depend on the clock: on the day an alias or tombstone becomes prunable, the merge returns less than the disk has. That gives **one** extra write, then the state is stable again.

**Mixed versions.** A device not yet updated keeps writing `skips` and `order.keys` by title. An updated device writes them by `ref`. To keep the user's order across that, `queueOrder` looks up `ref` first and the title key second, for both `order.keys` and `skips`. When both devices are updated, entries are by `ref`. The CHANGELOG line for DAT-01f says: "Update the plugin on all devices; until then, a task you dragged on an older device may lose its place once."

**Sync of notes.** Ids travel inside the notes. Conflicts between two devices end in the duplicate and orphan rules of [section 8](#8-history-references-re-keying-orphans-duplicates).

## 10. Hidden in our views

- `stripMeta` already removes every `[name:: value]` field, so Dataview `id` and `dependsOn` never reach a title. The guards `parse: Dataview id/dependsOn never reach the title` and `UI: … Dataview id/dependsOn fields` hold this on `main` today.
- It also has to remove `(id:: )`, `(dependsOn:: )`, `🆔 …` and `⛔ …`. Only these names in `()`, so the user's own text in brackets stays (#91).
- `rebuildBody` keeps all of them when the title is edited, like the emoji dates it keeps today.
- Titles go everywhere from `parseLine`: the Inbox, Wins, the full list, Trail, pickers, notices, LLM prompts. Nothing else needs to change for the fields to stay hidden.
- `data-key` on Inbox rows (`src/queue.js:314`) holds `ref(task)` instead of the title key. It is not visible.
- No new elements. No Tasks modal (`createTaskLineModal`, `editTaskLineModal`) is ever called. A guard checks this today for tick, edit and drop.
- Exports (event log, Trail JSON) carry `task` and `aliases` as data. They are files, not views.

## 11. One completion path

Today a task is finished in four places: an Inbox row (`complete`), an Inbox subtask (`toggleSub`), the parent after its last subtask, and a tick in a note (`scanCompletions`). The first three share `finishedLines` (`src/queue.js:459-462`); the note path has its own copy of the repeat logic (`src/capture.js:321-323`).

"One completion path" (the W2 exit item) means: every finish goes through one method, `finishTask(file, task, how)`, in a new mixin `src/finish.js`. `src/queue.js` and `src/capture.js` only call it. It does, in order:

1. Get the new lines:
   - from the Inbox: `executeToggleTaskDoneCommand` on the line **as it is**, when Tasks is there and **Finish tasks with the Tasks plugin** is on, checked as today (`finishWithTasks`); otherwise `completedLines`;
   - from a note: the user already ticked it (by click or by Tasks' own command), so Tasks is not called again. We add the stamp and the next occurrence only if Tasks did not (`hasNextOccurrence`, by `ref` now).
2. Remove `id` and `dependsOn`, in every form, from any next occurrence, whoever wrote it.
3. Find the id: the one on the line (the first, if there are two), else the one usable orphan ([section 8](#8-history-references-re-keying-orphans-duplicates)), else `newTaskId(takenIds())`. Write it onto the done line with `setTaskId` ([section 7](#7-formats-on-one-line)).
4. Write the lines (`editLine` or the editor replace) as one change.
5. Record the win and the `completed` event by `ref`, re-key old entries, add aliases. The re-key goes into the same change, so Undo takes back the line, the win and the re-key together, and leaves an `unkeyed` tombstone so a save does not bring the re-key back.

Unticking and Undo find "this task's win" by `ref`, not by counting titles.

## 12. Risks

| Risk | Effect | Mitigation |
|---|---|---|
| Emoji-format Tasks and a Dataview field at the end | Tasks loses the line's dates and repeat | `🆔` on emoji lines; id written after the toggle; tests |
| Tasks in emoji format does not read `[id:: ]` on Dataview lines | Tasks' dependency features do not see those ids | Our scan sees them; question 1 |
| `queryTasks` cold, filtered by Global Filter or Global Query, or throwing | Missed ids | Always a subset, unioned with scan and state |
| Vault scan on large vaults | A pause when an id is written | Only at that moment; `cachedRead`; PRF-01 (#89) |
| More text on done lines | `[id:: k3x9q2]` or `🆔 k3x9q2` in Source mode | Six characters; only on tasks we act on; never on old notes |
| Mixed versions on two devices | Wins counted twice; custom order lost | `ref` in `winKey`/`gone`, merge rules, key fallback in `queueOrder`; tested; CHANGELOG |
| Undo, hand edits, sync conflicts | Split history | Re-key undone with its action, with a tombstone; orphan reuse only when unambiguous and undone; aliases |
| Orphan reuse joins two different tasks | An old task's history moves to a new one | Reuse only when the title is unique in the task's notes and the orphan's last finish or drop was taken back (`reopened`); several candidates: none; absence proved by our full scan |
| Clock skew between devices | `keyedAt` (device A) is compared with `unkeyed` (device B); a fast clock can keep or drop a re-key wrongly | Accepted, as for `gone` today. The worst case is a re-key that comes back or stays away; orphan reuse and the next re-key repair it |
| A device offline for more than 30 days | It can bring back entries under an alias or tombstone that was pruned meanwhile, and they split once | Accepted: the prune needs both "nothing refers to the id" and 30 days; the split affects only that old data (Review 1d, nit 4) |
| Alias cycles after a note-sync conflict | Wins under two ids never meet | Cycles broken to the smallest id on every merge; tested in both orders |
| Hotspots | `src/queue.js` and `src/graph-view.js` (A11Y-01), `src/sync.js` (PRF-02), `src/capture.js` (PRF-01), `src/plugin.js`, `main.js` | Order in section 15 |
| Tasks' API is private | It may change | Feature-detect each function; every failure falls back |

## 13. Open questions for the owner

Each has Review 1's recommendation.

1. **Emoji-format users.** Write the id at the end of the line in the format of the line's last field: `🆔` after Tasks emoji fields, `[id:: ]` otherwise? Recommended (Review 1 and 1b, and this note): yes. The format is read only from the trailing fields, never from text in the title. Read both forms, never convert, no private read of Tasks' settings, strip both forms from next occurrences. This narrows the decision "write Dataview".
2. **Triggers.** Id on finish, edit, drop, typed command and link; not on capture, rollover, put off or drag? Recommended: yes. The clash write is dropped (section 5); if wanted, it joins its action's Undo.
3. **"State holds ids only".** Events and wins keep the title `key` next to `task` (and `keyedAt` on re-keyed entries); `links`/`topics`/`names`/`pairs` stay by title; the new maps are `aliases` (cycle-free) and the `unkeyed` tombstones, both pruned only when nothing refers to their id; events and wins of repeating lines carry `repeat: true`. Recommended: yes.
4. **Inbox source.** Our parser for the Inbox note; `queryTasks` only for vault-wide reads, always unioned with our scan and state. Recommended: yes.
5. **Blocked tasks.** Not in DAT-01; a separate item, because it changes what the Inbox shows. Recommended: yes.
6. **Trail edges.** `dependsOn` edges in Trail are left to #67. Recommended: yes.
7. **Minimum version.** No minimum; each function is detected. The guide says: `queryTasks` needs Tasks 8.7.0 or later, the toggle 7.2.0, ids and `dependsOn` 6.1.0. A non-array or throwing `queryTasks` counts as "unknown". Recommended: yes.
8. **Sub-IDs.** AGENTS.md says one matrix ID = one PR. Split DAT-01 into DAT-01a…DAT-01g, one PR each, all "Part of #76"? Recommended: yes (section 15).
9. **Trail grouping of same-title tasks.** Repeating tasks stay one node by title (events carry `repeat: true`); same-title tasks done one after another stay one node, as today; separate nodes only when two ids with the same title were open at the same time. Wins and Undo are by id in every case. Recommended (Review 1c): yes.

## 14. Test plan

All tests use `test/mock-obsidian.js` and a Tasks `apiV1` stub. No real vault. `test/dat-01.js` now has 17 guards (pass on `main`) and 59 pending tests.

| Group | Tests |
|---|---|
| Parsing | `[]`, `()` and emoji forms of `id` and `dependsOn`; bad charset ignored; titles stay clean |
| Generator | shape `^[a-z0-9]{6}$`; a taken id is drawn again; 8 characters after collisions; error after that |
| Rewrites | an Inbox edit keeps every form; next occurrence has no `id`/`dependsOn`, Dataview or emoji; the same after a Tasks toggle that copied `[id:: ]` |
| Emoji lines | Tasks gets the line unchanged and the done line gets `🆔` after `✅`; a note tick on an emoji line writes `🆔`, never `[id:: ]`; `setTaskId` places the id by the last trailing field, before `^blk`, after `#tags`, not fooled by "buy 📅 planner", and as `[id:: ]` after a `[completion:: ]` (#98) |
| Triggers | capture adds no id; rollover adds none and carries one that is there; finishing in the Inbox writes one; a line with an id gets no second one |
| Uniqueness | ids from `queryTasks('has id')` are taken; without Tasks, ids in notes are taken; missing, throwing or empty `queryTasks` falls back |
| Same title | two "call mom" give two wins, also after save → `absorb` → reload; undo of one keeps the other, also after save; unticking one in the note drops only its win; an Inbox edit of one does not rename the other; two notes rolled on one day then finished give two wins |
| Trail | two ids with one title open at the same time: two nodes; an id ended by `lost` does not split later same-title tasks (guard); an event after `lost` reopens the span; same-title tasks done one after another: one node (guard); a repeating task with an id per occurrence and `repeat: true`: one node (guard); a rename by hand with one id: one node; created in a daily note, rolled, finished in the task file, with re-keyed events: one node; an old title-only done task joins neither of two open-together id tasks (3 nodes); title-only events still work |
| Re-key | one matching task: old entries get the id; two: old entries stay; re-key follows rollover; Undo takes the re-key back, also after a save before and after the Undo and after a reload, and the next finish reuses the id |
| Orphans | an undone finish is reused when the title is unique; an open task's id lost by deleting its line gets a `lost` event, is not reused, and Trail keeps one node; the same for an orphan in yesterday's note, outside the task's notes; the first `completed` and `dropped` events carry the id just written; a deleted done line plus a new same-title task gives a new id; a dropped then deleted line plus a new same-title task gives a new id; an id written only by `move … to` is not reused; a drop undone then finished keeps its id, and Undo logs `reopened` with the id; the `reopened` of an undone finish carries `win.task`; two open same-title tasks give no reuse; two usable orphans give no reuse; an id only our scan sees (missed by `queryTasks`) is not an orphan; an id edited by hand on an open task gets no alias (guard) |
| Duplicates | two ids on one line keep the first and alias the second; a copied id in one note stays on the earlier line; in two notes, on the line state points to |
| Sync | old win + id win: one win, both orders; two ids: two wins; two wins made apart for one task: one win; a re-keyed event is one event and keeps `task` in both orders; aliases merge; an alias cycle becomes the smallest id in both orders with one win; a `gone` under an alias hides the win under its id; an alias is pruned only when nothing refers to its id; an `unkeyed` tombstone removes a re-keyed copy in both orders and a newer re-key survives; an empty merge gives `{}` for both new maps; with aliases present, what `save()` wrote reads back as no change (guard) |
| UI | Inbox, Wins and full list DOM (with `data-key` masked) identical with and without Dataview fields, and with emoji fields; no Tasks modal on tick, edit or drop (guard); the id is still written when Tasks finishes the task |

Each implementation PR also runs every existing suite unchanged, and adds tests for what it touches that are not here (the parent finished by its last subtask; `cancel …`/`move …` writing the id; `queueOrder` with an old title-keyed order).

## 15. Implementation plan

One PR per sub-ID, in this order. Each is "Part of #76", runs the full gate, and adds a CHANGELOG line when users see a change. Files in bold are hotspots (AGENTS.md §3): one open PR at a time per file.

| Sub-ID | Changes | Files | Tests made guards | CHANGELOG |
|---|---|---|---|---|
| DAT-01a: read and hide the fields | `parseLine` gets `id`, `dependsOn`; `stripMeta`, `rebuildBody` handle `()` and emoji forms; `stripTaskRefs`; `setTaskId` (pure, unused until DAT-01e); next occurrences lose both fields. Fixes #91, #92 | `src/markdown.js`, **`src/plugin.js`** (helpers), **`main.js`**, **`CHANGELOG.md`** | parsing, rewrites, `setTaskId`, UI emoji | `### Fixed`: `🆔`/`⛔` no longer shown in the Inbox; a repeating task's next occurrence no longer copies its id |
| DAT-01b: make ids | `src/task-id.js` (`newTaskId`); `vaultTasks`, `takenIds` with the subset rule | `src/task-id.js` (new row in `reference/AGENTS.md`), `src/tasks-plugin.js`, **`src/plugin.js`**, **`main.js`** | generator, uniqueness | none (nothing visible) |
| DAT-01c: references and sync | `ref` with cycle-safe `resolve`; alias merge first, with cycles broken to the smallest id; aliases and `unkeyed` tombstones pruned only when unreferenced; tombstones merged and applied; `mergeState()` returns `{}` for both new maps; `log()` copies `task` and `repeat`; `winKey`/`gone` by `ref` through aliases; `described()` keeps `task`; `eventKey` merge keeps `task` | **`src/sync.js`**, `src/history.js` (`ref` helper), **`main.js`** | sync | none (no ids are written yet) |
| DAT-01d: history and Trail | Re-key with the task's trail and `keyedAt`; re-key recorded in the change, Undo removes it, writes the `unkeyed` tombstone and logs `reopened` for each id it took back; usable-orphan rule (terminal event taken back) with our full scan; Trail grouping: repeats by title, overlap splits by id, `lost` ends a span; `lost` events from the pre-write scan, vault-wide, superseded by any later event; writers pass the id they wrote to `log()`; duplicate rules on merged state; no render-time join; `taskRecords` by `ref`; `meta.key` on task nodes; Regenerate, Duplicates, tag edits use `meta.key` | `src/history.js`, `src/graph-data.js`, `src/regenerate.js`, `src/duplicates.js`, `src/tag-edits.js`, `src/graph-view.js`, **`main.js`** | Trail, parts of re-key | none (no ids are written yet) |
| DAT-01e: one completion path | `src/finish.js` mixin `finishTask`; Inbox and note ticks call it; ids written on finish, in the line's format, after the toggle | `src/finish.js` (new row), **`src/queue.js`** (calls only), `src/capture.js`, `src/history.js`, **`src/plugin.js`** (mixin chain), **`main.js`**, **`CHANGELOG.md`** | triggers, emoji lines, same title, re-key, orphans, duplicates | `### Changed`: a finished task gets a short Tasks id (`[id:: …]` or `🆔 …`) so two tasks with one title keep separate wins |
| DAT-01f: other writers | Edit, drop, typed commands write the id; `skips`, `order`, focus, `data-key` by `ref` with title fallback | **`src/queue.js`**, `src/capture.js`, `src/commands.js`, **`main.js`**, **`CHANGELOG.md`** | the rest | `### Changed`: edit and drop keep a task's history; mixed-version order note (section 9) |
| DAT-01g: docs and close | `docs/guide/tasks-and-rollover.md` ("How a task line is written", Tasks versions); remove `pending()` from `test/dat-01.js` | docs, `test/dat-01.js`, **`CHANGELOG.md`** if wording changes | all | — |

Order against other work (checked against the open PRs' files):

- **A11Y-01 (#88, PR #93)** is merged. It changed `src/queue.js` and `src/graph-view.js`; this branch includes it. DAT-01e keeps its `queue.js` change to calling `finishTask`; the logic lives in `src/finish.js`.
- **PRF-01 (PR #97)** is merged (it changed `src/capture.js`, `reference/AGENTS.md` and `test/features/_helpers.js`). This branch includes it and `test/dat-01.js` still runs on the new `_helpers.js`. DAT-01b, DAT-01e and DAT-01f start from it; the vault scan in `takenIds` should reuse its index where it fits.
- **PRF-02 (#99, PR #102)** is merged. It changed `src/sync.js` (`absorb` now merges once and compares a `shape` built from `mergeState()`'s keys, `src/sync.js:90-104`). DAT-01c builds on it: the new maps `aliases` and `unkeyed` must be returned by `mergeState()` so that `shape` sees them.
- **SEC-05 (#87, PR #94)** does not touch `src/sync.js` (it changes `device.js`, `llm.js`, `settings.js`, `test/mock-obsidian.js`). It only shares `main.js`, `src/plugin.js` and `CHANGELOG.md` rebases with DAT-01.
- **`src/plugin.js`**: DAT-01a, DAT-01b and DAT-01e each touch it. They are opened one at a time, and not while another item has a `plugin.js` PR open.
- DAT-01a and DAT-01b can start as soon as this note is approved. DAT-01c can too. With #93, #97 and #102 merged, nothing outside DAT-01 blocks DAT-01c to DAT-01f.
- DUP-01, DUP-06, PRF-03 and UX-08 wait for DAT-01d (they use task identity).

## 16. Changes after the reviews

### Review 1

| Review point | Change |
|---|---|
| 1. `[id:: ]` after emoji fields breaks Tasks | Section 7: id written after the toggle; `🆔` on lines with emoji fields; both forms stripped from next occurrences. Tests: `emoji line via Tasks…`, `emoji line ticked in the note…`, `repeat: emoji 🆔/⛔ are stripped…` |
| 2. Step 3 needs `sync.js` | Section 9; sync is DAT-01c, before any id is written (DAT-01e). Tests through save → `absorb` → reload |
| 3. Re-key not undone; orphans | Section 8: re-key recorded in the change and undone; orphan reuse and orphan aliases. Tests: `re-key is undone…`, `orphan: …` |
| 4. Duplicate ids | Section 8: `aliases`; two ids on one line; earlier line in one note; note by state across notes. Tests: `two ids on one line…`, `copied id…`, `sync: aliases merge…` |
| 5. Rolled tasks split in Trail | Section 8: the task's trail follows `rolled`/`moved`; one-id records join. Tests: `re-key follows rollover…`, guard `Trail: created in a daily note…` |
| Nit: `described()`, `eventKey` | Section 9; test `sync: the re-keyed copy of an event wins, in both orders` |
| Nit: mixed-version order | Section 9: title fallback in `queueOrder`; CHANGELOG line in DAT-01f |
| Nit: clash write and Undo | Section 5: clash write dropped; if wanted, it joins its action's Undo |
| Fact: `ReadOnlyTask.id` is `""` | Section 3 and 6 |
| Fact: Global Query | Section 3 and 6: `queryTasks` is always a subset |
| Tests: strict xfail | `pending()` that passes fails the run |
| Tests: modal guard | Split: `UI: no Tasks modal…` is a guard (tick, edit, drop); the id part stays pending |
| Tests: rollover guard | Now runs rollover in daily-note mode |
| Plan | Sub-IDs DAT-01a…g; order against A11Y-01, SEC-05, PRF-02; CHANGELOG in every user-visible step |

### Review 1b

| Review point | Change |
|---|---|
| B1. Alias cycles | Section 9: aliases merge first; cycles point to the smallest id; `resolve` stops at the first repeat. Test: `sync: an alias cycle … in both orders, with one win` |
| B2. Orphan reuse guesses | Section 8: an orphan is usable only when the title is unique in the task's notes and its finish was undone; several: none; absence needs our full scan, not `queryTasks`. Same rule for orphan aliases. Tests: `orphan: …` (6) |
| B3. Trail join | Section 8: no join at render time; only the re-key joins. The rollover guard's events now carry the id; counter-test `Trail: an old title-only done 'call mom' and a new one with an id are two nodes` |
| B4. Undone re-key and save | Section 8: `keyedAt` on re-keyed entries and an `unkeyed` tombstone written by Undo, applied on merge. The undo test saves before and after Undo and reloads |
| N1. Where the id goes | Section 7: the trailing field run is defined; the id goes at its end in the format of its last field, before `^blk`; format only from the run. Our stamp is #98. Test: `setTaskId: …` |
| N2. Merge details | Section 9: aliases merged before win and undo keys; `gone` resolved through aliases; `ALIAS_CAP` (replaced in Review 1c by pruning when unreferenced); "same id in two notes" read from merged state; conflict copies are notes. Tests: `sync: an undone win under an alias…`, `sync: aliases are capped…` |
| N3. Plan facts | Section 15: #94 does not touch `sync.js`; #93 also touches `graph-view.js`, so DAT-01d goes after it; #97 added; PRF-02 is #99 |

### Review 1c

| Review point | Change |
|---|---|
| D1. Dropped tasks as orphans | Section 8: usable only if the last terminal event (`completed`, `dropped`, `cancelled`) was followed by `reopened`; ids with no terminal event never; Undo logs `reopened` with each id it took back; Event log off means no reuse. Tests: `orphan: dropped, line deleted…`, `orphan: an id written only by 'move … to'…`, `orphan: a drop undone, then finished…`; the hand-edited id test is now a guard (no alias) |
| D2. Repeats in Trail | Section 8: `repeat: true` on events of repeating lines, grouped by title; other events join by key and id; overlapping ids split. Q9 added. Tests: `Trail: a repeating task…` (guard), `Trail: same-title tasks done one after another…` (guard), `Trail: two ids with one title open at the same time…`, `… (3 nodes)` |
| Caps | Section 9: no flat cap; aliases and tombstones pruned only when no event, win or `gone` key refers to their id (and older than 30 days), or older than `cleared`. Test: `sync: an alias is pruned only when nothing refers to its id…` |
| Test gaps | Pure merge test for `unkeyed` in both orders with a newer re-key; `log()` copies `task` (test `log: the reopened event … carries win.task`); Event log off stated in section 8 |
| Clock skew | Section 12 |

### Review 1d

| Review point | Change |
|---|---|
| E1. Orphans with no terminal event open forever | Section 8: the pre-write scan logs `lost` for such orphans; `lost` ends the Trail span and does not count for reuse. Tests: `orphan: an open task's id lost by deleting its line…` (pending), `Trail: an id ended by lost…` (guard) |
| Nit: id passed to `log()` | Section 8: writers log `{ ...task, task: X }`. Test: `log: the first completed and dropped events carry the id just written` |
| Nit: transitive join | Section 8, rule 2: joins through renames, like today's rename chain; intended |
| Nit: 30-day prune vs offline device | Section 12, accepted |
| PRF-02 merged | Section 9 and 15: line numbers; `mergeState()` must return the new maps for `shape` |

### Review 1e

| Review point | Change |
|---|---|
| F1. `lost` only in the task's notes | Section 8: `lost` is logged for orphans of that title anywhere in the vault; reuse stays limited to the task's notes. Test: `orphan: lost is logged for an orphan … yesterday's note (F1)` |
| N1. Event after `lost` | Section 8 and Trail rule 3: a later event for the id reopens its span. Test: `Trail: an event for an id after its lost reopens its span` |
| N2. `shape` and the new maps | Section 9: `mergeState()` returns `{}` for `aliases`/`unkeyed`; the 30-day prune gives one extra write, then stable. Tests: `sync: an empty merge gives {} …` (pending), `sync: with aliases present, … no second write` (guard) |

