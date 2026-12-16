# Rollover Plus Next

An Obsidian plugin for people who keep to-do lists in daily notes. It moves unfinished tasks to the next day, hides tasks until their date comes, and shows what to do now next to what you have finished.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/dashboard-dark.png">
  <img src="docs/images/dashboard-light.png" alt="A daily note with two lists side by side: Inbox with open tasks, and Wins with finished tasks">
</picture>

*All pictures here and in the guide show made-up example data.*

## What it does

### Queue and Wins

A small block in your daily note. The Queue, titled **Inbox**, shows the next few tasks, the most important first. You can also sort by age or drag tasks into your own order. Tick one, and it appears under **Wins**. **Later** (the round arrow) moves a task down for today, and **Drop** (the ×) takes it off the list.

![A button at the top of the Inbox brings up other tasks, then a task is ticked and appears under Wins](docs/images/queue.gif)

More: [Queue and Wins](docs/guide/queue-and-wins.md)

### Type a task with a date

Type a checkbox as you always do, for example `- [ ] call Anna tomorrow !!`. When you press Enter, the plugin reads the date and the priority, and moves the task to your task list. It stays hidden until that day. English, Russian, Ukrainian, Polish, Hebrew, Spanish, German and French work from the start.

![Two tasks are typed in a note, "call Anna !!" and "water the plants tomorrow". Each one leaves the note for the task list.](docs/images/typing.gif)

More: [Typing tasks](docs/guide/typing-tasks.md)

### Rollover

One command brings the unfinished tasks from your last daily note into today's list. It can also run by itself when you open today's note. A wrong move can be taken back with **Undo** in the message.

More: [Tasks and rollover](docs/guide/tasks-and-rollover.md)

### Trail

Trail draws your tasks, their tags and when you added them as a map. Click anything to see what it is linked to. Most tags in the pictures come from an [LLM](docs/guide/llm.md), an AI model you can turn on. Without one, Trail shows tasks, time and a rough area for each task.

![Clicking a point in Trail opens its page at the side](docs/images/trail.gif)

More: [Trail](docs/guide/trail.md)

### Duplicates and history

Trail asks about tags and tasks that may be the same thing, such as `clean my desk` and `clean the desk`. Nothing is merged until you press **Merge**. Earlier versions of Trail are saved, so you can go back.

![The "Same thing?" list, with Merge and Keep both buttons for each pair](docs/images/duplicates.png)

More: [Duplicates](docs/guide/trail.md#same-thing) and [History](docs/guide/trail.md#history)

## Install

You need Obsidian 1.4.0 or newer.

1. In your vault, create the folder `.obsidian/plugins/rollover-plus-next/`.
2. Copy `main.js`, `styles.css` and `manifest.json` into it.
3. Restart Obsidian, open **Settings > Community plugins**, and turn on **Rollover Plus Next**.

### Moving from Rollover Plus

Before version 5.3.0 the plugin had the id `rollover-plus`. Obsidian sees the new one as a different plugin. To keep your settings and wins:

1. Turn the old plugin off. Both use the same notes, so they must not run together.
2. Copy `data.json` from `.obsidian/plugins/rollover-plus/` to `.obsidian/plugins/rollover-plus-next/`.
3. Turn the new plugin on, and set your hotkeys again.

Your notes do not change. The code block is still called `rollover-plus`, and the folder is still `RolloverPlus/`.

## Quick start

1. Turn on Obsidian's **Daily notes** plugin, and add this block to your daily note template, or to today's note:

   ````markdown
   ```rollover-plus
   ```
   ````

2. In today's note, type `- [ ] buy milk !` and press Enter. The task moves to the Queue.
3. Tomorrow, run **Rollover to today** from the command palette to collect tasks left in earlier notes. To do this without a command, turn on **Automatic rollover on daily note open** in the settings.

Your tasks are kept in a normal note, `RolloverPlus/Tasks.md`. To keep them in your daily notes instead, see [Where tasks go](docs/guide/tasks-and-rollover.md#where-tasks-go).

## Privacy

- **The plugin sends nothing over the network by default.** It only does so if you turn on **Use an LLM** (an AI model) and choose a provider. Then the text of your tasks is sent to that provider. See [what is sent](docs/guide/llm.md#what-is-sent).
- **What is stored:** settings, a log of what happened to your tasks, and your wins are in the plugin's `data.json`. Earlier versions of Trail are files in your vault. See [Event log](docs/guide/settings.md#event-log).
- **Your API key stays on this device**, not in the synced `data.json`. On Obsidian 1.11.4 or later it is encrypted in Obsidian's secret storage; on older versions it is plain text on this device. Before Obsidian 1.8.7 it is plain text in `data.json`: be careful if you sync or share the `.obsidian` folder.

## Guide

| Page | What is in it |
|---|---|
| [Tasks and rollover](docs/guide/tasks-and-rollover.md) | Commands, automatic rollover, undo, how a task line is written |
| [Typing tasks](docs/guide/typing-tasks.md) | Dates, languages, priority, repeating tasks, subtasks, quick capture |
| [Queue and Wins](docs/guide/queue-and-wins.md) | The block in your daily note |
| [Trail](docs/guide/trail.md) | The map, tags, duplicates, history |
| [Settings](docs/guide/settings.md) | Every setting and its default, event log, several devices |
| [LLM](docs/guide/llm.md) | Optional AI help: providers and what is sent |

What is new in each version is in the [changelog](CHANGELOG.md).

## Requirements

- Obsidian 1.4.0 or newer, on a computer, phone or tablet.
- The **Daily notes** core plugin, or **Periodic Notes** with daily notes turned on. The plugin uses their folder, file name format and template. Without them it looks for notes named `YYYY-MM-DD.md` in the main folder of the vault.

## Development

The source is in `src/`. Run `npm install`, then `npm run build` to make `main.js`, the one file Obsidian loads. Commit both. `npm run check` builds again, confirms that `main.js` is up to date, and runs the tests.

`rollover-plus-agent-kit/` is a separate copy of the plan, tests and target code used for the 5.2 rewrite.

## Attribution and licence

Kudos to [turnipsforme](https://github.com/turnipsforme) for [Rollover Plus](https://github.com/turnipsforme/rollover-plus), the plugin this one started from.

Rollover Plus is itself based on [Rollover Daily Todos by Lukas Mölschl](https://github.com/lumoe/obsidian-rollover-daily-todos), originally created by Matthew Sessions.

All of them are available under the MIT License, and so is this plugin. See [LICENSE](LICENSE).
