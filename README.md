# Rollover Plus Next

Move unfinished tasks between daily notes without copying and pasting. Rollover Plus Next has eight commands:

- **Rollover to today:** Bring unfinished tasks from your most recent earlier daily note into today's list, or from the last seven daily notes if you choose that in settings.
- **Rollover to-dos from the past week:** Bring unfinished tasks from the seven most recent earlier daily notes into today.
- **Rollover to tomorrow:** Send every unfinished task in today's note to tomorrow's note.
- **Send selection to tomorrow:** Send the selected task or tasks from any Markdown note to tomorrow's note, from the command palette, a hotkey, or the editor's right-click menu.
- **Quick capture task:** Type one task from anywhere, without opening a note. See [Quick capture](#quick-capture).
- **Export event log (JSON):** Save the event log to a file. See [Event log](#event-log).
- **Open Trail** and **Export Trail (JSON):** See [Trail](#trail).

![Rollover Plus Next moving sample tasks into today's note](assets/rollover-plus.gif)

The plugin uses the folder, filename format, and template from Obsidian's Daily Notes plugin or the daily-note settings in Periodic Notes. An optional folder override is available in Rollover Plus Next settings.

## Install

1. Create a folder named `rollover-plus-next` inside `.obsidian/plugins/` in your vault.
2. Copy `main.js`, `styles.css` and `manifest.json` into that folder.
3. Restart Obsidian, open **Settings > Community plugins**, and turn on **Rollover Plus Next**.

Rollover Plus Next needs Obsidian 1.4.0 or newer.

### Moving from Rollover Plus

Before 5.3.0 this plugin had the id `rollover-plus`. Obsidian treats the new id as a different plugin. To keep your settings, event log and wins, copy `data.json` from `.obsidian/plugins/rollover-plus/` into `.obsidian/plugins/rollover-plus-next/` before you turn the new plugin on. Turn the old one off first: both handle the same notes and code block. Hotkeys have to be set again.

The `rollover-plus` code block and the `RolloverPlus/` folder keep their names, so your notes don't change.

## Where tasks go

By default, tasks that Rollover Plus Next moves into your day go to a **task file**, `RolloverPlus/Tasks.md`. The file is created the first time it is needed, with a `## Tasks` heading. The Queue block reads from this file, so your daily notes keep only your text.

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

After a rollover or a move, the notice shows an **Undo** link. Clicking it takes back that one action, in every file it changed. Anything you typed or finished afterwards stays. If the same lines were edited since, nothing is undone and a notice says so. The link stays on screen for about 8 seconds. Undo history is kept only while Obsidian is open.

## Task lines

A task is a normal Markdown checkbox. Rollover Plus Next adds fields in square brackets at the end of the line:

```markdown
- [ ] Call Anna %%fx: she said yes%% [scheduled:: 2026-12-20] [priority:: high] [repeat:: every monday]
```

- **`- [ ]`**: an open task. `- [x]` (or any character in **Done status markers**) is done. `- [-]` is dropped.
- **Task text**: what you see in the Queue and in the moved task.
- **`%%fx: ...%%`** (optional): the outcome shown in the Wins list when you finish the task. If it's missing, the task text is shown instead. Obsidian hides `%%...%%` comments in reading view.
- **`[scheduled:: YYYY-MM-DD]`** (optional): the day the task is due to appear. Until then it is held: it doesn't move on rollover and doesn't appear in the Queue. Needs **Hold scheduled tasks** on, which is the default.
- **`[priority:: highest | high | medium | low | lowest]`** (optional): sets the order when tasks are rolled over and in the Queue. Tasks with `high` or `highest` are shown in bold in the Queue. Tasks without a priority sort between `medium` and `low`.
- **`[repeat:: ...]`** (optional): when you finish the task, Rollover Plus Next adds its next occurrence below. Accepted values: `every day`, `every week`, `every month`, `every year`, `every 3 days` (or any number with days, weeks, months or years), `every monday` (any weekday name), `every monday and thursday`, `every weekday`, and `every month on the 15th`. The next date is counted from the scheduled date if it is in the future, otherwise from today.
- **`[completion:: YYYY-MM-DD]`**: added by Rollover Plus Next when you finish the task. You don't need to write it.
- **`[cancelled:: YYYY-MM-DD]`**: added when you drop a task. You don't need to write it.
- **`^block-id`** at the end of the line is kept as it is.

You can write the fields yourself, or let Rollover Plus Next write them from words you type (see below).

## Typed tasks

When you press Enter at the end of a new checkbox line, or move the cursor off it, in a capture note (see **Capture from folders**), Rollover Plus Next reads that line and:

- turns typed dates and priority into fields, and removes the typed words from the text;
- splits the line into a task and subtasks if it has commas (see below);
- moves a top-level task to the task file, if **Move new checkboxes to the queue** is on.

If a typed task is held until a later day, a notice says so.

### Dates

Type a date as one word after `@`, or as a phrase without `@`:

- `@today`, `@tomorrow` (or `@tmrw`), `@friday`, `@2026-12-20`
- `on friday`: the next Friday after today.
- `next friday`: the same, but if that Friday is within the next 3 days, the one after it.
- `day after tomorrow`, `next week`, `next month`, `next year` (counted from today)
- `in 3 days`, `in 2 weeks`, `in 3 months`, `in 2 years`, or `@in3d`, `@in2w`, `@in3m`, `@in2y`
- `15 march`, `march 15`, `15 march 2027`: the next time that date comes, unless you give a year. A month first is read as a date only at the end of the text.
- `@daily`, `@weekly`, `@monthly`, `@yearly` (these set the repeat)

A weekday with `@` (such as `@friday`) means the next time that day comes, after today.

Other languages work the same way. These are on by default:

| Language | Examples |
|---|---|
| English | `tomorrow`, `on friday`, `next friday`, `in 3 days`, `next week`, `every monday`, `every day` |
| Russian | `завтра`, `в пятницу`, `через 3 дня`, `на следующей неделе`, `каждый понедельник`, `каждый день` |
| Ukrainian | `завтра`, `у п'ятницю`, `через 3 дні`, `наступного тижня`, `кожного понеділка`, `кожного дня` |
| Polish | `jutro`, `w piątek`, `za 3 dni`, `w przyszłym tygodniu`, `w każdy poniedziałek`, `każdego dnia` |
| Hebrew | `מחר`, `ביום שישי`, `בעוד 3 ימים`, `בשבוע הבא`, `כל יום שני`, `כל יום` |
| Spanish | `mañana`, `el viernes`, `en 3 días`, `la próxima semana`, `cada lunes`, `cada día` |
| German | `morgen`, `am Freitag`, `in 3 Tagen`, `nächste Woche`, `jeden Montag`, `jeden Tag` |
| French | `demain`, `le vendredi`, `dans 3 jours`, `la semaine prochaine`, `chaque lundi`, `chaque jour` |

Most of these words come from the language data built into Obsidian, so you can add other languages. Put their codes, such as `it` or `cs`, in **Languages for date words**. Italian, Portuguese, Dutch, Czech, Swedish and Turkish also understand "every monday" and "every 2 weeks". Any other language understands tomorrow, next week, "in 3 days", dates such as "15 march", and weekdays typed with `@`.

A task is checked against every language in the list, so a shorter list means fewer accidental matches. `morgen`, for example, also means "morning" in German.

### Priority

Type `!` (medium), `!!` (high) or `!!!` (highest) as its own word, or `!!` or `!!!` at the end of the text (`buy milk!!`). A single `!` at the end of a word is not read as priority.

### Repeating

Type `@daily`, `@weekly`, `@monthly`, `@quarterly` or `@yearly`, or a phrase. Each sets `[repeat:: ...]`:

- any weekday: `every monday`, `every monday and thursday`, `on mondays`
- `every weekday` (Monday to Friday), `every weekend` (Saturday)
- `every day`, `every week`, `every month`, `every year`
- `every 2 weeks`, `every 3 months`, `every other week`
- `every 15th` or `every month on the 15th`. In shorter months, the 31st means the last day.
- `every year on march 15`

Weekdays and units work in all the languages in the table above, for example `каждые 2 недели`, `co 3 miesiące`, `cada viernes`, `montags`.

### Commas make subtasks

With **Commas make subtasks** on (the default), a typed task with commas is split at the commas:

- `call Anna, ask about rent` becomes the task `call Anna` with the subtask `ask about rent`.
- `Buy: eggs, milk, bread` becomes the task `Buy` with three subtasks.
- A comma between digits, such as `1,200`, never splits.

This applies only to top-level tasks, not to tasks that are already indented.

### Commands for held tasks

A task scheduled for a later day is out of sight. To change it without looking for it, type a new checkbox:

- `- [ ] cancel dentist` marks the held task "dentist" as dropped.
- `- [ ] move dentist to friday` gives it a new date.

The line you typed is then removed, and the notice has an **Undo** link. A held task matches when it shares more than half of the words you typed. If none matches, your line stays an ordinary task. This works in all eight languages above, for example `отмени врача` or `przenieś raport na piątek`.

## Queue and Wins block

Add a code block to your daily note template to show the Queue and Wins lists:

````markdown
```rollover-plus
limit: 4
```
````

The `limit: 4` line is optional. It sets how many tasks each list shows, from 1 to 99. Without it, the **Visible tasks** setting is used (default 4). The two lists sit side by side, or one above the other on narrow screens.

- **Queue:** open tasks from the task file (or from today's note, if the task file is blank). Tasks you postponed today come last. Otherwise the order is priority, then scheduled date, then position in the note. Held tasks are not shown. `+N` shows how many are hidden. Clicking `+N` postpones the top task in the Queue, or shows the next wins in Wins.
- **Wins:** finished tasks, newest first, shown by their outcome text (or task text) and when you finished them: the time for today, the date for earlier days. Click a win to see both.

Each Queue task has a checkbox (finish it), a **Later** button (move it down for today), and a **Drop** button (mark it dropped). Swiping a task sideways on a phone or tablet does the same as **Later**. Subtasks have their own checkboxes, and ticking the last open one also finishes the task above it.

In Live Preview the block is protected: the cursor skips it and typing cannot change it. To change its `limit` or remove it, switch the note to Source mode.

Click a task's text to edit it. Enter saves and Escape cancels. Typed dates and `!` work here too. An edit can raise a task's priority but not lower it.

Finishing a task from the Queue or from the note adds `[completion:: ...]`, adds the next occurrence if the task repeats, and records a win. Ticking a task with `-` in the note drops it.

## Task file

The default task file is `RolloverPlus/Tasks.md`. Set **Task file** to another path to change it. `.md` is added if you leave it off. If you clear the setting, tasks stay under today's **Roll over to heading** section.

Checkboxes you type in the task file are read the same way as those in daily notes.

## Settings

Default values are in brackets. Every setting is on the Rollover Plus Next settings tab.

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
- **Undo link in notices** [on]: show an **Undo** link after a rollover, move or queue action.
- **Hold scheduled tasks** [on]: a task with a `[scheduled::]` date later than the day it would move to stays where it is until that day.
- **Most important first** [on]: rolled tasks are ordered by `[priority::]`. Tasks with the same priority keep their order.

### Typing

- **Dates and priority in typed tasks** [on]: after Enter, turn typed `@` dates, phrases and `!` priorities into fields.
- **Date words without @** [on]: also read words such as `tomorrow` or `next friday`. Off means only `@` dates are read.
- **Languages for date words** [`en, ru, uk, pl, he, es, de, fr`]: see [Dates](#dates). English is always on.
- **Typed commands for held tasks** [on]: see [Commands for held tasks](#commands-for-held-tasks).
- **Guess high priority from words** [off]: typed tasks that mention rent, tax, passport, urgent and similar get high priority, unless you set one.
- **Move new checkboxes to the queue** [on]: a top-level checkbox you type in a note moves to the task file (or under today's Tasks heading, if the task file is blank). Indented checkboxes stay where you type them.
- **Capture from folders** [blank]: which notes count as capture notes. Blank means the daily notes folder, plus any note named as a date. `/` means the whole vault. A comma list of folders, such as `Journal, Inbox`, means only those folders. If your daily notes are in the vault root, blank means the whole vault.
- **Commas make subtasks** [on]: split typed tasks at commas. See [Commas make subtasks](#commas-make-subtasks).
- **Repeating tasks** [on]: when you finish a task with `[repeat::]`, add its next occurrence below. If the Tasks plugin has already added it, a second one is not added.
- **Finish tasks with the Tasks plugin** [on]: when the [Tasks](https://github.com/obsidian-tasks-group/obsidian-tasks) plugin is enabled, ticking in the Queue lets it finish the task, so its settings decide the dates, the next occurrence and where that goes. It counts an overdue repeat from its original date; end the rule with `when done` to count from today. If Tasks skips a line, for example because of its global filter, the built-in way is used. Repeating subtasks never add a next occurrence from the Queue.
- **Completion date** [on]: finishing a task adds `[completion::]`. Repeating tasks always get it.

### Queue block

- **Task file** [`RolloverPlus/Tasks.md`]: where typed checkboxes and rolled-over tasks go, and where the Queue reads from. Blank means tasks stay under today's Tasks heading.
- **Visible tasks** [4]: how many tasks each list in the block shows by default. A `limit:` line in the block overrides it. Allowed values are 1 to 99.
- **Show the block** [on]: off leaves the code blocks empty.
- **Wins panel**, **Edit in the queue**, **Later button**, **Swipe for later**, **Drop button**, **Finish the parent with its last subtask** [all on]: turn off the parts you don't want.
- With **Later button** on, the Queue header also has a button that puts off all tasks shown and brings up the next ones. It appears when some tasks are hidden.
- **Keep earlier wins** [on]: wins from earlier days stay in the panel under today's, with their date. A task finished several times shows once, as `×3`. Off shows only today's wins.
- Each win takes one line, and the panel has as many rows as the queue, but at least four. Click a win for its task, date, tags and second line. `+N` brings up the others.
- **Rotate wins** [5]: minutes until the Wins panel shows the next ones, when not all fit. It starts again from the newest when you finish a task, and waits while you have a win open. 0 turns it off.
- **Win phrases** [on]: wins show the task's `%%fx: ...%%` outcome. Off shows the task text.
- **Stock phrase for other wins** [off]: wins without an outcome show a fixed phrase, such as `Open loop closed`.
- **Win tone** [Plain]: the style of stock phrases and of LLM phrases.

### Event log

- **Record events** [on]: keep a log of created, rolled, skipped, completed, dropped and moved tasks. Turning it off stops new events; existing ones stay.
- **Export folder** [`RolloverPlus`]: where the export commands write their JSON files.
- **Trail** [on]: the graph tab, its ribbon icon and its commands.
- **Time in Trail** [on]: show the time nodes when Trail opens. The **Time** button in Trail switches them for the moment.
- **Clear event log**: removes all recorded events and wins, and the versions of Trail. It asks for a second click and cannot be undone.

### LLM

See [LLM](#llm-optional).

## Quick capture

Run **Quick capture task** from the command palette, or give it a hotkey in **Settings > Hotkeys**. Type one task and press Enter. It goes to the same place as a checkbox typed in a note, and is read the same way:

- `call Anna tomorrow !!` gets a date and a priority;
- `Buy: eggs, milk, bread` becomes a task with three subtasks;
- `move dentist to friday` changes the matching held task.

## Exporting the event log

When **Record events** is on, Rollover Plus Next keeps a record of what happened to tasks: created, edited, scheduled, rolled over, moved, skipped (postponed), completed, reopened by undo, dropped and cancelled. It also keeps the list of wins. Both are stored in the plugin's data file, and each keeps the most recent 5,000 entries.

**Several devices:** the log, wins and settings are kept in the plugin's `data.json`. When a sync brings in another device's copy, the two are merged, so wins from both stay. Each device also keeps its own copy of the log in case a sync replaces the file. Your sync has to include plugin settings, and every device needs version 5.3.0 or later, because older versions still overwrite the file.

Run **Export event log (JSON)** from the command palette to save them as `rollover-plus-log-YYYY-MM-DD.json` in the export folder. Running it again on the same day replaces that day's file.

## Trail

**Open Trail** (also on the ribbon) draws your tasks, their tags, your wins and when tasks were added as a graph. It is built from the event log, so it starts empty and needs **Record events** on.

- Click anything to open its page at the side: what it is part of, what it includes, its tasks. A finished task also shows when you finished it, with its win phrase. The links there lead to the next page.
- Drag a node to move it, and the background to move around. Scroll or pinch to zoom. **Reset layout** goes back to the start.
- Double-click a task or note to open its note in a new tab, or use **Open note** on its page.
- The buttons at the top show or hide each kind. **Task** is open tasks, **Win** is finished ones.
- Tasks are drawn with a label of up to three words, without articles and `#tags`. Their page has the full text. Labels that would cover each other appear as you zoom in.
- With the LLM on, a task is linked to its **Action** and its tags: `call mom` and `позвонить маме` both lead to Call and Mom, and share one node. Its page lists both. An answer that breaks these rules is sent back to the LLM once, and whatever is still wrong is not used.
- The names are in English unless you set **Trail language** and press **Rename everything**. That changes only what is shown: tags, links and your corrections stay, and you can switch back at any time. Tags you typed in a note stay as you wrote them.
- **Time** shows when a task was added: a task from 2020-10-10 14:38 leads to 38, inside 14, inside 10, inside 10, inside 2020. Parts that lead to only one next step share a node, such as `2020-10`. If only the day is known, it ends there. Open a day to get to its daily note.
- **Same thing?** keeps looking for tags and tasks that may be duplicates and lists up to five at a time. **Merge** makes them one node, and **Keep both** stops the question. Nothing is merged without your click, and your notes are never changed. The page of a merged node has a **Separate** button. Spelling variants are found without an LLM. With one, words that only mean the same are found too, after every five or so new tags and tasks or with **Check now**.
- **History…** goes back to an earlier version. One is saved before each regeneration, merge, correction and renaming, and the first time Obsidian starts on a day. A version holds tags, links, names and merges, not your tasks and wins, so going back never loses those. The files are in `Trail history` in the export folder: the newest 30, and one a day before that for up to 60 days. **Clear event log** deletes them.
- **Insights** lists expenses by type, finished tasks by category and weekday, and hotspots: open tasks that were postponed or rolled over three times or more.
- **Regenerate…** asks the LLM to sort your tasks, name their subjects, link related ones (coloured lines) and write the phrases of your wins. It opens a menu that shows how many tasks and wins each choice covers:
  - **Fill in what's missing** leaves everything that already has tags or a phrase as it is.
  - **Redo tags and links**, **Redo win phrases** and **Redo everything** start that part again.

  Each run covers up to 300 tasks and 300 wins, the newest first, with up to five requests at once. If the provider is busy, it waits and tries again. If some requests still fail, the rest are kept, and you can press it again. It needs the [LLM](#llm-optional) to be on. An outcome you wrote yourself with `%%fx: ...%%` is kept.
- The page of a tag, task or win also has a button to redo just that one.
- Until you regenerate, areas are guessed from words in the task text, mostly English, with some Russian, Ukrainian and Polish.

### Areas and expenses

- A task has one area: Shelter, Utilities, Food, Commute, Treats, Finances, Work, Home, Health, Learning or Personal. The LLM can only pick from this list, and a task it is unsure about gets no tag.
- **Expenses** is a separate yes or no: does doing this task pay for something? `pay rent` and `buy milk` do. `clean the apartment`, `cook dinner` and `send an invoice` do not.
- An expense is shown as `Finances › Expenses › Shelter`; anything else only by its area.
- With the LLM on, a task also gets one or two subjects, such as `#phone` or `#netflix`. A subject can sit inside a broader one, and always leads up to one area: Treats › subscription › netflix. The same subject is reused for later tasks. These tags exist only in the plugin; your notes are not changed.
- A task whose text names a subject you already have gets it too, also without the LLM: `fix desktop phone` is about `#phone`. `call mom` is about `#mom`, not the phone.
- To correct a tag, open its page in the graph. **Move to…** puts it under another area or subject, and its tasks follow. **Merge into…** makes it another name for an existing one; **Separate** on that page undoes it. On a task's page you can change its area and tags, and whether it is an expense. Corrections stay when you regenerate.
- To decide yourself, write a tag in the task, such as `#finances/expenses/shelter` or `#home/garden`. It is used exactly as written, and the first tag counts.

**Export Trail (JSON)** saves it as `trail-YYYY-MM-DD.json` in the export folder.

## LLM (optional)

This is off by default, and while it is off the plugin sends nothing over the network. Turn on **Use an LLM** and choose a provider: Anthropic, Gemini, OpenAI, OpenRouter, Ollama, any OpenAI-compatible address, or a local bridge or command line for Claude Code or Google Antigravity. The command line works on desktop only.

When it is on:

- a task you type gets a suggested priority and outcome, unless it already has them;
- a win gets a short everyday phrase, if it has no outcome of its own, and a second line about what is better now. Both use the **Win tone**. A repeated task keeps the text it already has;
- new tasks and wins get subject tags, see [Areas and expenses](#areas-and-expenses);
- the search for duplicates in Trail sends your tags and the labels or text of up to 300 tasks;
- **Rename everything** sends the names in Trail: tags, actions and task labels. With another language set, new ones are sent as they appear;
- **Regenerate…** in [Trail](#trail) sends the text of the tasks and wins it covers, and of up to 300 tasks in total to find links between them.

**Graph prompt** holds the rules for sorting tasks into areas, expenses and subjects. Change it as you like, and use the arrow next to it to get the default back. The list of areas and the answer format are always added, so a changed prompt cannot invent new areas.

Tasks are saved first and the suggestion is added when it arrives, so a slow or failed request changes nothing.

### Claude Code or Google Antigravity

Choose the provider, then how to reach it under **Connection**:

- **Command line** (desktop only): the plugin runs the program itself. Install it, sign in once in a terminal, and leave **Command** as `claude` or `antigravity`. If Obsidian cannot find it, enter the full path, which `which claude` prints.
- **Local HTTP bridge**: for a bridge you run yourself that accepts OpenAI-style chat requests. Enter its **Address**. A phone can only use it if the address is reachable from the phone.

**Privacy:** the text of those tasks is sent to the provider you choose. The API key is stored as plain text in the plugin's `data.json`, so be careful if you sync or share your vault's `.obsidian` folder.

## Requirements

Works with Obsidian's core Daily Notes plugin or Periodic Notes with daily notes enabled. If neither is on, daily notes are read from the vault root as `YYYY-MM-DD.md`.

## Development

The source is in `src/`. Run `npm install`, then `npm run build` to bundle it into `main.js`, the single file Obsidian loads. Commit both. `npm run check` rebuilds, confirms that `main.js` is up to date, and runs the tests.

`rollover-plus-agent-kit/` is a standalone copy of the plan, tests and target code used for the 5.2 rewrite.

## Attribution

Rollover Plus Next is based on [Rollover Daily Todos by Lukas Mölschl](https://github.com/lumoe/obsidian-rollover-daily-todos), originally created by Matthew Sessions. The upstream project is available under the MIT License. See [LICENSE](LICENSE).
