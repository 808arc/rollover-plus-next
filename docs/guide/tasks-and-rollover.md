# Tasks and rollover

[Back to the README](../../README.md)

- [Where tasks go](#where-tasks-go)
- [Commands](#commands)
- [Automatic rollover](#automatic-rollover)
- [Undo](#undo)
- [How a task line is written](#how-a-task-line-is-written)

## Where tasks go

Tasks go to one note, the **task file**: `RolloverPlus/Tasks.md`. The plugin creates it when it is first needed. The Inbox reads from this file, so your daily notes keep only your text.

You can choose another file in the **Task file** setting. If you clear the setting, tasks go to today's daily note:

- They go under the heading chosen in **Roll over to heading**. If the note does not have it, they go under the first heading with the word "task", or to the end of the note.
- Today's daily note must exist before you run a rollover to today.

The two "tomorrow" commands always write to tomorrow's daily note, not to the task file.

## Commands

Run them from the command palette, or give them a hotkey in **Settings > Hotkeys**.

| Command | What it does |
|---|---|
| **Rollover to today** | Brings unfinished tasks from your last daily note before today, even if some days are missing. |
| **Rollover to-dos from the past week** | The same, from your last seven daily notes. |
| **Rollover to tomorrow** | Sends unfinished tasks from today's daily note to tomorrow's. |
| **Send selection to tomorrow** | Sends only the tasks you selected. |
| **Quick capture task** | Adds one task from anywhere. See [Quick capture](typing-tasks.md#quick-capture). |
| **Open Trail** | Opens the map of your tasks. See [Trail](trail.md). |
| **Go back to an earlier Trail** | Lists the saved versions. See [History](trail.md#history). |
| **Export Trail (JSON)** | Saves Trail to a file. |
| **Export event log (JSON)** | Saves the log to a file. See [Event log](settings.md#event-log). |

### What the rollover commands have in common

- Tasks are **moved**. To copy them instead, turn off **Delete tasks from source note**.
- Indented lines under a task go with it.
- Empty checkboxes are removed.
- Tasks with a later date stay where they are until that day.
- More important tasks come first.
- If you chose a heading in **Roll over from heading**, only tasks under that heading are taken.
- Tasks are saved in the new place first, and only then removed from the old one. If a note changes during the move, its tasks stay there and a message says so.

All of this can be changed in the [settings](settings.md#rollover), except the last point.

### Past week

"Past week" means the **seven most recent daily notes before today**, not seven days. Missing days do not count. Notes without open tasks do. If there are fewer than seven notes, all of them are used.

If you set **Rollover to today source** to **Past week**, **Rollover to today** does the same, and the separate command is hidden.

### Rollover to tomorrow

Tomorrow's note is created from your template if it does not exist, but only when there are tasks to move.

If a task starts with `tomorrow` or `tmrw`, that word is removed: `tomorrow: call Anna` arrives as `call Anna`. **Send selection to tomorrow** does this too.

### Send selection to tomorrow

Put the cursor on an open task, or select several, and run the command. It is also in the menu you get with a right click in the editor. It works in any note.

- A task that is only partly selected is moved whole, with the lines under it.
- The tasks are always moved, never copied, even if **Delete tasks from source note** is off.
- If the same text is in the note twice, only the one you selected moves.

## Automatic rollover

Turn on **Automatic rollover on daily note open** (it is off by default). When you open today's daily note, open tasks come into today's list. Tasks are moved this way at most once a day. Today's note is never created for you.

**Automatic rollover source** decides where the tasks come from:

| Choice | Where it looks |
|---|---|
| **Yesterday** (default) | Only yesterday's note. If there is none, nothing happens. |
| **Past week** | The seven most recent daily notes before today. |

If you copy tasks instead of moving them, **Past week** copies them again each day while they are in those notes.

## Undo

After a rollover or move, and after you finish or drop a task in the Inbox, the message has an **Undo** link. It stays for about 8 seconds. It is not kept when you close Obsidian.

Undo takes back only that action, in every note it changed. What you did after it stays. If you have edited the same lines since, nothing is changed and a message says so.

## How a task line is written

A task is a normal checkbox. Extra facts are in square brackets at the end:

```markdown
- [ ] Call Anna %%fx: she said yes%% [scheduled:: 2026-12-20] [priority:: high] [repeat:: every monday]
```

You do not have to write these yourself: the plugin adds them from [the words you type](typing-tasks.md).

| Part | Meaning |
|---|---|
| `- [ ]` | Open |
| `- [x]` | Finished. You can add other marks in **Done status markers**. |
| `- [-]` | Dropped: you decided not to do it |
| `%%fx: ...%%` | What is shown under Wins when you finish the task. Without it, the task text is shown. Obsidian hides it in reading view. |
| `[scheduled:: 2026-12-20]` | Hidden until this day: it does not roll over to an earlier day and is not in the Inbox. |
| `[priority:: high]` | `highest`, `high`, `medium`, `low` or `lowest`. A task without one comes between `medium` and `low`. |
| `[repeat:: every monday]` | Comes back after you finish it. See below. |
| `[completion:: 2026-12-20]` | Added when you finish the task |
| `[cancelled:: 2026-12-20]` | Added when you drop the task |
| `^block-id` | Kept as it is |

### Repeat rules

When you finish a repeating task, the next one is added below it. These rules work inside `[repeat:: ...]`:

- `every day`, `every week`, `every month`, `every year`
- `every 3 days`, or any other number of days, weeks, months or years
- `every monday`, `every monday and thursday`, `every weekday`
- `every month on the 15th`

The next date is counted from the task's date if that is still in the future, and from today if not. To always count from today, end the rule with `when done`.

### Finishing a task in a note

You can tick a task in the note instead of the Inbox. The plugin notices this in the task file, in your daily notes and in the folders set in **Capture from folders**. It adds the finish date and the next repeat, and records the win. If you untick it the same day, the win is removed.
