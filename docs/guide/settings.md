# Settings

[Back to the README](../../README.md)

Open **Settings > Rollover Plus Next**. These are all the settings, in the same order, with their defaults.

- [Daily notes](#daily-notes): [rollover](#rollover) and [typing](#typing)
- [Inbox](#inbox)
- [History](#history)
- [AI](#ai)
- [Several devices](#several-devices)

![The settings tab of Rollover Plus Next](../images/settings.png)

## Daily notes

The first part of this group is about rollover, the second about typing tasks. In the tab they are one list, in this order.

### Rollover

How this works: [Tasks and rollover](tasks-and-rollover.md).

| Setting | Default | What it does |
|---|---|---|
| **Automatic rollover on daily note open** | Off | Brings in open tasks when you open today's daily note, once a day. |
| **Automatic rollover source** | Yesterday | **Yesterday** looks only at yesterday's note. **Past week** looks at the seven most recent notes before today. |
| **Daily note folder** | Empty | Empty means the folder from Daily notes or Periodic Notes. A warning appears here if the folder you typed does not exist. |
| **Rollover to today source** | Last daily note | **Last daily note** is your last daily note before today, even if that is not yesterday. **Past week** means the last seven. Used by **Rollover to today**. |
| **Roll over from heading** | All headings | Takes only tasks under this heading. The list comes from your daily template. |
| **Roll over to heading** | `### ⭐ Tasks:` | Tasks go to the end of this section. If the note does not have it, the first heading with the word "task" is used, or the end of the note. **Auto-detect Tasks heading** always does that. |
| **Delete tasks from source note** | On | Moves tasks. Off copies them. **Send selection to tomorrow** always moves. |
| **Remove empty tasks in rollover** | On | Skips empty checkboxes, and removes them from the old note when moving. |
| **Roll over task children** | On | Moves the indented lines under a task with it. |
| **Done status markers** | `xX-` | Marks that mean "done". `[-]` always means dropped. |
| **Undo link in notices** | On | Shows **Undo** in messages. |
| **Hold scheduled tasks** | On | A task with a later scheduled date does not move, and stays out of the Inbox, until that day. |
| **Most important first** | On | Sorts moved tasks by priority. |

If your template does not have the heading `### ⭐ Tasks:`, the setting shows it as "(saved setting)". This is fine.

### Typing

How this works: [Typing tasks](typing-tasks.md).

| Setting | Default | What it does |
|---|---|---|
| **Dates and priority in typed tasks** | On | Reads dates, repeats and `!` when you press Enter. |
| **Date words without @** | On | Also reads `tomorrow` or `next friday`. Off reads only words with `@`. |
| **Languages for date words** | `en, ru, uk, pl, he, es, de, fr` | [Languages](typing-tasks.md#languages) to check. English is always on. |
| **Typed commands for held tasks** | On | Lets you type `cancel dentist` or `move dentist to friday`. |
| **Guess high priority from words** | Off | Tasks with words such as rent, tax, passport or urgent get high priority, unless you set one. |
| **Move new checkboxes to the Inbox** | On | Moves new tasks to the task file, or under the Tasks heading of today's note if **Task file** is empty. Indented ones stay. |
| **Capture from folders** | Empty | Where new checkboxes are read. See below. |
| **Commas make subtasks** | On | Splits a task at its commas. |
| **Repeating tasks** | On | Adds the next one when you finish a repeating task. |
| **Finish tasks with the Tasks plugin** | On | See below. |
| **Completion date** | On | Adds the date when you finish a task. Repeating tasks always get it. |

**Capture from folders:**

- Empty means the daily notes folder. If your daily notes are in the main folder of the vault, this is the whole vault.
- `/` means the whole vault.
- A list such as `Journal, Inbox` means those folders.

Your daily notes and the task file always count, whatever you write here.

**Finish tasks with the Tasks plugin** matters only if you use the [Tasks](https://github.com/obsidian-tasks-group/obsidian-tasks) plugin. When you tick a task in the Inbox, Tasks then writes the dates and the next repeat, by its own settings.

- Tasks counts a late repeat from its original date. To count from today, end the rule with `when done`.
- If Tasks skips a line, for example because of its global filter, this plugin finishes it in its own way.
- A repeating subtask does not add a next one from the Inbox.

## Inbox

How this works: [Inbox and Wins](inbox-and-wins.md).

| Setting | Default | What it does |
|---|---|---|
| **Task file** | `RolloverPlus/Tasks.md` | Where tasks are kept: typed tasks and tasks rolled over to today go here. Empty means today's daily note. `.md` is added if you leave it out. |
| **Visible tasks** | 4 | How many tasks to show, from 1 to 99. `limit:` in a block goes before this. |
| **Show the block** | On | Off leaves the block empty. |
| **Wins panel** | On | Shows Wins beside the Inbox. |
| **Keep earlier wins** | On | Also shows wins from earlier days. |
| **Rotate wins** | 30 | Seconds until the next win comes up, when not all fit. At least 5. 0 means never. |
| **Edit in the Inbox** | On | Lets you change a task's text where it stands: click it and type. |
| **Later button** | On | Puts a task off for today. Also shows the button for all tasks at the top. |
| **Swipe for later** | On | Swipe a task sideways to put it off. Needs the Later button. |
| **Drop button** | On | Marks a task as dropped. |
| **Finish the parent with its last subtask** | On | Ticking the last subtask also finishes the task above it. |
| **Win phrases** | On | Shows what got better: the result in `%%fx: ...%%`, the LLM's text, or a fixed text for the task's area. Off shows the task text. |
| **Stock phrase for other wins** | Off | Wins without a result show a fixed text, such as `Open loop closed`. |
| **Win tone** | Plain | The style of these texts: Plain, RPG / gamified, Warm / encouraging, or Custom prompt. |
| **Custom win prompt** | A short example | Shown only for **Custom prompt**, while **Use an LLM** is on. Tells the LLM which style you want. |

## History

The log is a list of what happened to your tasks: added, changed, moved, put off, finished or dropped. [Trail](trail.md) is made from it. The log and your wins are kept in the plugin's `data.json`, the newest 5,000 of each.

| Setting | Default | What it does |
|---|---|---|
| **Record events** | On | Keeps the log of tasks added, edited, rolled over, moved, put off, finished, dropped or reopened. Off stops new entries. Old ones stay. |
| **Export folder** | `RolloverPlus` | Where exports and earlier versions of Trail are saved. |
| **Trail** | On | Shows the icon and the commands for Trail. |
| **Time in Trail** | On | Shows the time points when Trail opens. |
| **Trail language** | English | Language of the [names in Trail](trail.md#names-in-your-language). Names already translated show without the LLM, and English needs none. **Rename everything** changes the names you already have, and needs **Use an LLM**. |
| **Clear event log** | | Deletes the log, all wins, Trail's tags, links and names, its saved versions, and the task order you set by hand in the Inbox. It asks for a second click. **This cannot be undone.** Your tasks stay in your notes. |

The command **Export event log (JSON)** saves the log and wins as `rollover-plus-log-YYYY-MM-DD.json` in the export folder. If you run it again the same day, the file is replaced.

## AI

How this works, and what is sent: [LLM](llm.md).

| Setting | Default | What it does |
|---|---|---|
| **Use an LLM** | Off | Off means nothing is sent. |
| **Provider** | Offline (no LLM) | The service to use. Choosing one fills in its address and model. |
| **Graph prompt** | Built-in rules | The rules for sorting tasks. The arrow brings the built-in rules back. |
| **Address**, **Model** | From the provider | Change them if you need another address or model. |
| **API key** | Empty | Your key from the provider, one per provider. It stays on this device: encrypted in Obsidian's secret storage on Obsidian 1.11.4 or later, plain text on older versions. Leave it empty for models on your own computer. |

Everything below **Use an LLM** is shown only while it is on; turning it on shows the rows at once. **Address**, **Model** and **API key** are shown only for a provider that has an address. **Trail language** is under [History](#history), because it works without the LLM.

## Several devices

Settings, the log and wins are in the plugin's `data.json`. If your sync includes plugin settings, changes from all your devices are joined, so wins from each of them stay. Every device needs version 5.3.0 or newer, because older versions overwrite the file.

Each device also keeps its own copy of your wins and the newest part of the log, in case a sync replaces the file.
