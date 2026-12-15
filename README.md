# Rollover Plus

Move unfinished tasks between daily notes without copying and pasting. Rollover Plus has five commands:

- **Rollover to today:** Bring unfinished tasks from your most recent earlier daily note into today's list, or from the last seven daily notes if you choose that in settings.
- **Rollover to-dos from the past week:** Bring unfinished tasks from the seven most recent earlier daily notes into today.
- **Rollover to tomorrow:** Send every unfinished task in today's note to tomorrow's note.
- **Send selection to tomorrow:** Send the selected task or tasks from any Markdown note to tomorrow's note, from the command palette, a hotkey, or the editor's right-click menu.
- **Export event log (JSON):** Save the event log to a file. See [Event log](#event-log).

![Rollover Plus moving sample tasks into today's note](assets/rollover-plus.gif)

The plugin uses the folder, filename format, and template from Obsidian's Daily Notes plugin or the daily-note settings in Periodic Notes. An optional folder override is available in Rollover Plus settings.

## Install

1. Create a folder named `rollover-plus` inside `.obsidian/plugins/` in your vault.
2. Copy `main.js`, `styles.css` and `manifest.json` into that folder.
3. Restart Obsidian, open **Settings > Community plugins**, and turn on **Rollover Plus**.

Rollover Plus needs Obsidian 1.4.0 or newer.

## Where tasks go

By default, tasks that Rollover Plus moves into your day go to a **task file**, `RolloverPlus/Tasks.md`. The file is created the first time it is needed, with a `## Tasks` heading. The Queue block reads from this file, so your daily notes keep only your text.

If you clear the **Task file** setting, tasks go under the **Roll over to heading** section of today's daily note instead (by default, the first heading that contains "task", or the end of the note if there is none). In that case today's daily note must already exist before you run a rollover to today.

Rollover to tomorrow and Send selection to tomorrow always write to tomorrow's daily note, not the task file.

## Automatic rollover

Enable **Automatic rollover on daily note open** in settings to bring unfinished tasks into today's list when you open today's daily note, including when Obsidian starts with that note already open. It runs once per day. The toggle is off by default.

**Automatic rollover source** sets where those tasks come from. **Yesterday** is the default: it looks only at yesterday's note, and does nothing if that note is missing or has no matching unfinished tasks. **Past week** checks the seven most recent earlier daily notes, even if there are gaps between them. If you copy tasks instead of moving them, Past week copies them again each day while they remain in those notes. Automatic rollover never creates today's daily note, and this setting is separate from **Rollover to today source**.

## Rollover commands

### Rollover to tomorrow

Moves or copies every unfinished task from today's daily note into tomorrow's. Tomorrow's note is created through Daily Notes or Periodic Notes, and only once tasks have been found.

### Rollover to today

By default, moves or copies every unfinished task from the closest earlier daily note. That source can be yesterday, or an older note if there are gaps. The tasks go to the task file (see [Where tasks go](#where-tasks-go)).

Set **Rollover to today source** to **Yesterday** (the default) or **Past week**. Past week makes this command collect from the seven most recent earlier daily notes, and hides the separate **Rollover to-dos from the past week** command until you switch back.

If a **Roll over from heading** is selected, only unfinished tasks inside that section of the earlier note are included.

### Rollover to-dos from the past week

Collects unfinished tasks from the **seven most recent daily notes before today**, newest first. Missing dates don't count toward the seven, so notes from earlier weeks are included when needed, and if fewer than seven exist it uses what's there. Notes with no matching unfinished tasks do count. Today and future notes are excluded.

It uses the same source heading, destination, status markers, child-task handling, empty-task cleanup, and move/copy settings as **Rollover to today**. Identical task text stays separate, as it does in regular rollover.

All collected tasks are written to the destination in one save before any source task is removed. If a source note is edited during the rollover, its tasks are kept there and a notice says so.

### Send selection to tomorrow

Put the cursor on one unfinished task, or select any part of one or more task lines, then run **Send selection to tomorrow** from the command palette, a hotkey, or the editor's right-click menu. The menu item appears when the selection contains a task. Each task line moves into tomorrow's daily note, so no empty checkbox is left behind.

A partly selected line counts, so a selection that starts or ends mid-line still moves that whole task.

This command:

- works from any Markdown note;
- moves only the exact selected tasks when identical task text appears elsewhere;
- includes the indented lines under a selected task;
- always removes the selected source tasks after the destination is saved, even when **Delete tasks from source note** is off;
- keeps the source tasks if the note changes while tomorrow's note is being saved.

### Moved tasks and "tomorrow"

When a task moves to tomorrow (by either tomorrow command), a leading word `tomorrow` or `tmrw` is removed from it. So `- [ ] tomorrow: call Anna` arrives as `- [ ] call Anna`.

### Undo

After a rollover or a move, the notice shows an **Undo** link. Clicking it restores every file that the action changed. The link stays on screen for about 8 seconds. Undo history is kept only while Obsidian is open.

## Task lines

A task is a normal Markdown checkbox. Rollover Plus adds fields in square brackets at the end of the line:

```markdown
- [ ] Call Anna %%fx: she said yes%% [scheduled:: 2026-12-20] [priority:: high] [repeat:: every monday]
```

- **`- [ ]`**: an open task. `- [x]` (or any character in **Done status markers**) is done. `- [-]` is dropped.
- **Task text**: what you see in the Queue and in the moved task.
- **`%%fx: ...%%`** (optional): the outcome shown in the Wins list when you finish the task. If it's missing, the task text is shown instead. Obsidian hides `%%...%%` comments in reading view.
- **`[scheduled:: YYYY-MM-DD]`** (optional): the day the task is due to appear. Until then it is held: it doesn't move on rollover and doesn't appear in the Queue. Needs **Hold scheduled tasks** on, which is the default.
- **`[priority:: highest | high | medium | low | lowest]`** (optional): sets the order when tasks are rolled over and in the Queue. Tasks with `high` or `highest` are shown in bold in the Queue. Tasks without a priority sort between `medium` and `low`.
- **`[repeat:: ...]`** (optional): when you finish the task, Rollover Plus adds its next occurrence below. Accepted values: `every day`, `every week`, `every month`, `every year`, `every 3 days` (or any number with days, weeks, months or years), and `every monday` (any weekday name). The next date is counted from the scheduled date if it is in the future, otherwise from today.
- **`[completion:: YYYY-MM-DD]`**: added by Rollover Plus when you finish the task. You don't need to write it.
- **`[cancelled:: YYYY-MM-DD]`**: added when you drop a task. You don't need to write it.
- **`^block-id`** at the end of the line is kept as it is.

You can write the fields yourself, or let Rollover Plus write them from words you type (see below).

## Typed tasks

When you press Enter at the end of a checkbox line in a capture note (see **Capture from folders**), Rollover Plus reads that line and:

- turns typed dates and priority into fields, and removes the typed words from the text;
- splits the line into a task and subtasks if it has commas (see below);
- moves a top-level task to the task file, if **Move new checkboxes to the queue** is on.

If a typed task is held until a later day, a notice says so.

### Dates

Type a date as one word after `@`, or as a phrase without `@`:

- `@today`, `@tomorrow` (or `@tmrw`), `@friday`, `@2026-12-20`
- `on friday`: the next Friday after today.
- `next friday`: the same, but if that Friday is within the next 3 days, the one after it.
- `day after tomorrow`, `next week` (seven days from today)
- `in 3 days`
- `@daily`, `@weekly`, `@monthly`, `@yearly` (these set the repeat)

A weekday with `@` (such as `@friday`) means the next time that day comes, after today.

Words in other languages work the same way:

- **Russian:** сегодня, завтра, послезавтра, на следующей неделе, через 3 дня, понедельник to воскресенье, в пятницу, ежедневно, еженедельно, ежемесячно, ежегодно, каждый день, каждую неделю, каждый понедельник.
- **Ukrainian:** сьогодні, завтра, післязавтра, наступного тижня, через 3 дні, понеділок to неділя, у п'ятницю, щодня, щотижня, щомісяця, щороку, кожного дня, кожного тижня.
- **Polish:** dziś, dzisiaj, jutro, pojutrze, w przyszłym tygodniu, za 3 dni, poniedziałek to niedziela, w piątek, codziennie, co tydzień, co miesiąc, co rok, każdego dnia, w każdy poniedziałek.
- **Hebrew:** היום, מחר, מחרתיים, בשבוע הבא, בעוד 3 ימים, ראשון to שבת, ביום שני, כל יום, כל יום שני.

Words in a language are recognised whatever language the rest of the note is in.

### Priority

Type `!` (medium), `!!` (high) or `!!!` (highest) as its own word, or `!!` or `!!!` at the end of the text (`buy milk!!`). A single `!` at the end of a word is not read as priority.

### Repeating

Type `@daily`, `@weekly`, `@monthly` or `@yearly`, or a phrase such as `every monday`, `every day`, `every 2 weeks`, or the Russian, Ukrainian, Polish or Hebrew forms above. Each sets `[repeat:: ...]`.

### Commas make subtasks

With **Commas make subtasks** on (the default), a typed task with commas is split at the commas:

- `call Anna, ask about rent` becomes the task `call Anna` with the subtask `ask about rent`.
- `Buy: eggs, milk, bread` becomes the task `Buy` with three subtasks.
- A comma between digits, such as `1,200`, never splits.

This applies only to top-level tasks, not to tasks that are already indented.

## Queue and Wins block

Add a code block to your daily note template to show the Queue and Wins lists:

````markdown
```rollover-plus
limit: 4
```
````

The `limit: 4` line is optional. It sets how many tasks each list shows, from 1 to 99. Without it, the **Visible tasks** setting is used (default 4). The two lists sit side by side, or one above the other on narrow screens.

- **Queue:** open tasks from the task file (or from today's note, if the task file is blank). Tasks you postponed today come last. Otherwise the order is priority, then scheduled date, then position in the note. Held tasks are not shown. `+N` shows how many are hidden. Clicking `+N` in the Queue postpones the top task.
- **Wins:** tasks you finished today, shown by their outcome text (or task text).

Each Queue task has a checkbox (finish it), a **Later** button (move it down for today), and a **Drop** button (mark it dropped). Swiping a task sideways on a phone or tablet does the same as **Later**. Subtasks have their own checkboxes.

Finishing a task from the Queue or from the note adds `[completion:: ...]`, adds the next occurrence if the task repeats, and records a win. Ticking a task with `-` in the note drops it.

## Task file

The default task file is `RolloverPlus/Tasks.md`. Set **Task file** to another path to change it. `.md` is added if you leave it off. If you clear the setting, tasks stay under today's **Roll over to heading** section.

Checkboxes you type in the task file are read the same way as those in daily notes.

## Settings

Default values are in brackets. Every setting is on the Rollover Plus settings tab.

### Rollover

- **Automatic rollover on daily note open** [off]: when you open today's daily note, roll over unfinished tasks from the source below. Runs once per day.
- **Automatic rollover source** [Yesterday]: **Yesterday** checks only yesterday's note. **Past week** uses the seven most recent earlier notes, even with gaps.
- **Daily note folder** [blank]: leave blank to use the Daily Notes or Periodic Notes folder. Type a folder to override it.
- **Rollover to today source** [Yesterday]: **Yesterday** uses the most recent earlier daily note. **Past week** uses the seven most recent earlier notes.
- **Roll over from heading** [All headings]: only collect unfinished tasks inside this heading. The choices come from your daily template.
- **Roll over to heading** [`### ⭐ Tasks:`]: rolled and typed tasks go to the end of this section. If your daily template has no heading with exactly this text, the dropdown shows it as "(saved setting)". The plugin then uses the first heading containing "task", or the end of the note. Choose **Auto-detect Tasks heading** to skip the exact match.
- **Delete tasks from source note** [on]: move tasks instead of copying them. **Send selection to tomorrow** always moves.
- **Remove empty tasks in rollover** [on]: skip empty task boxes. When moving, they are also removed from the source.
- **Roll over task children** [on]: move indented lines under a task together with it.
- **Done status markers** [`xX-`]: characters that count as done. Any character listed here, such as `x` or `X`, counts as done. `[-]` is always treated as dropped.
- **Hold scheduled tasks** [on]: a task with a `[scheduled::]` date later than the day it would move to stays where it is until that day.
- **Most important first** [on]: rolled tasks are ordered by `[priority::]`. Tasks with the same priority keep their order.

### Typing

- **Dates and priority in typed tasks** [on]: after Enter, turn typed `@` dates, phrases and `!` priorities into fields.
- **Move new checkboxes to the queue** [on]: a top-level checkbox you type in a note moves to the task file (or under today's Tasks heading, if the task file is blank). Indented checkboxes stay where you type them.
- **Capture from folders** [blank]: which notes count as capture notes. Blank means the daily notes folder, plus any note named as a date. `/` means the whole vault. A comma list of folders, such as `Journal, Inbox`, means only those folders. If your daily notes are in the vault root, blank means the whole vault.
- **Commas make subtasks** [on]: split typed tasks at commas. See [Commas make subtasks](#commas-make-subtasks).
- **Repeating tasks** [on]: when you finish a task with `[repeat::]`, add its next occurrence below.

### Queue block

- **Task file** [`RolloverPlus/Tasks.md`]: where typed checkboxes and rolled-over tasks go, and where the Queue reads from. Blank means tasks stay under today's Tasks heading.
- **Visible tasks** [4]: how many tasks each list in the block shows by default. A `limit:` line in the block overrides it. Allowed values are 1 to 99.

### Event log

- **Record events** [on]: keep a log of created, rolled, skipped, completed, dropped and moved tasks. Turning it off stops new events; existing ones stay.
- **Export folder** [`RolloverPlus`]: where the export command writes its JSON file.

## Exporting the event log

When **Record events** is on, Rollover Plus keeps a record of what happened to tasks: created, rolled over, moved, skipped (postponed), completed and dropped. It also keeps the list of wins. Both are stored in the plugin's data file, and each keeps the most recent 5,000 entries.

Run **Export event log (JSON)** from the command palette to save them as `rollover-plus-log-YYYY-MM-DD.json` in the export folder. Running it again on the same day replaces that day's file.

## Requirements

Works with Obsidian's core Daily Notes plugin or Periodic Notes with daily notes enabled. If neither is on, daily notes are read from the vault root as `YYYY-MM-DD.md`.

## Development

The source is in `src/`. Run `npm install`, then `npm run build` to bundle it into `main.js`, the single file Obsidian loads. Commit both. `npm run check` rebuilds, confirms that `main.js` is up to date, and runs the tests.

`rollover-plus-agent-kit/` is a standalone copy of the plan, tests and target code used for the 5.2 rewrite.

## Attribution

Rollover Plus is based on [Rollover Daily Todos by Lukas Mölschl](https://github.com/lumoe/obsidian-rollover-daily-todos), originally created by Matthew Sessions. The upstream project is available under the MIT License. See [LICENSE](LICENSE).
