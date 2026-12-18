# Rollover Plus Next

An Obsidian plugin for people who keep to-do lists in daily notes. It moves unfinished tasks to the next day, hides tasks until their date comes, and shows what to do now next to what you have finished.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/dashboard-dark.png">
  <img src="docs/images/dashboard-light.png" alt="A daily note with two lists side by side: Inbox with open tasks, and Wins with finished tasks">
</picture>

*All pictures here and in the guide show made-up example data.*

## What it does

### Inbox and Wins

A small block in your daily note. The Inbox shows the next few tasks, the most important first. You can also sort by age or drag tasks into your own order. Tick one, and it appears under **Wins**. **Later** (the round arrow) moves a task down for today, and **Drop** (the ×) takes it off the list.

![A button at the top of the Inbox brings up other tasks, then a task is ticked and appears under Wins](docs/images/queue.gif)

More: [Inbox and Wins](docs/guide/inbox-and-wins.md)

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

1. In your vault, create the folder `.obsidian/plugins/rollover-plus-next-next/`.
2. Copy `main.js`, `styles.css` and `manifest.json` into it.
3. Restart Obsidian, open **Settings > Community plugins**, and turn on **Rollover Plus Next**.

### Updates

Every change merged into `main` is released at once as the next patch version (for example 5.6.0, then 5.6.1), with `main.js`, `manifest.json` and `styles.css` attached to the GitHub release and the notes from `CHANGELOG.md`. BRAT and the release page always have the latest. Minor and major versions (5.7.0, 6.0.0) are released by hand.

### Moving from Rollover Plus

Before version 5.3.0 the plugin had the id `rollover-plus-next`. Obsidian sees the new one as a different plugin. To keep your settings and wins:

1. Turn the old plugin off. Both use the same notes, so they must not run together.
2. Copy `data.json` from `.obsidian/plugins/rollover-plus-next/` to `.obsidian/plugins/rollover-plus-next-next/`.
3. Turn the new plugin on, and set your hotkeys again.

Your notes do not change. The code block is still called `rollover-plus-next`, and the folder is still `RolloverPlus/`.

## Quick start

1. Turn on Obsidian's **Daily notes** plugin, and add this block to your daily note template, or to today's note:

   ````markdown
   ```rollover-plus-next
   ```
   ````

2. In today's note, type `- [ ] buy milk !` and press Enter. The task moves to the Inbox.
3. Tomorrow, run **Rollover to today** from the command palette to collect tasks left in earlier notes. To do this without a command, turn on **Automatic rollover on daily note open** in the settings.

Your tasks are kept in a normal note, `RolloverPlus/Tasks.md`. To keep them in your daily notes instead, see [Where tasks go](docs/guide/tasks-and-rollover.md#where-tasks-go).

## Privacy

- **The plugin sends nothing over the network by default.** It only does so if you turn on **Use an LLM** (an AI model) and choose a provider. Then the text of your tasks is sent to that provider. See [what is sent](docs/guide/llm.md#what-is-sent).
- **What is stored:** settings, a log of what happened to your tasks, and your wins are in the plugin's `data.json`. Earlier versions of Trail are files in your vault. See [History](docs/guide/settings.md#history).
- **Your API key stays on this device**, not in the synced `data.json`. On Obsidian 1.11.4 or later it is encrypted in Obsidian's secret storage; on older versions it is plain text on this device. Before Obsidian 1.8.7 it is plain text in `data.json`: be careful if you sync or share the `.obsidian` folder.

## Guide

| Page | What is in it |
|---|---|
| [Tasks and rollover](docs/guide/tasks-and-rollover.md) | Commands, automatic rollover, undo, how a task line is written |
| [Typing tasks](docs/guide/typing-tasks.md) | Dates, languages, priority, repeating tasks, subtasks, quick capture |
| [Inbox and Wins](docs/guide/inbox-and-wins.md) | The block in your daily note |
| [Trail](docs/guide/trail.md) | The map, tags, duplicates, history |
| [Settings](docs/guide/settings.md) | Every setting and its default, event log, several devices |
| [LLM](docs/guide/llm.md) | Optional AI help: providers and what is sent |

What is new in each version is in the [changelog](CHANGELOG.md).

## Requirements

- Obsidian 1.4.0 or newer, on a computer, phone or tablet.
- The **Daily notes** core plugin, or **Periodic Notes** with daily notes turned on. The plugin uses their folder, file name format and template. Without them it looks for notes named `YYYY-MM-DD.md` in the main folder of the vault.

## Development

The source is in `src/`. Run `npm install`, then `npm run build` to make `main.js`, the one file Obsidian loads. Commit both. `npm run check` builds again, confirms that `main.js` is up to date, and runs the tests.

Every merge to `main` is a release. `.github/workflows/release.yml` runs the checks, raises the patch version in `manifest.json`, `package.json` and `package-lock.json` with `tools/release-bump.mjs`, turns `## Unreleased` in `CHANGELOG.md` into that version (or, when it is empty, uses the merged pull request titles), commits `Release x.y.z`, tags `vx.y.z` and publishes the release. Pull requests never change the version. For a minor or major release, run the workflow by hand (**Actions > Release > Run workflow**) and pick the level. There is no tag trigger, so pushing a tag by hand releases nothing. The release commit and its tag are pushed together or not at all; if publishing fails after that, re-run all jobs and the existing tag is published.

`node tools/bench-graph.mjs` times how long Trail takes to build its graph from 1k to 20k events, and counts how often it is built on a Trail open, a refresh and a change. It is not part of `npm test`.

### Test vault

`npm run test-vault` builds the plugin, puts it into a scratch vault with sample notes and opens that vault in Obsidian, for checks by hand. The vault is `.test-vault/` in the repository (git-ignored); `--vault <path>` picks another folder. Its `README.md` has the checklist: keyboard, mouse, text selection, typed dates and commands, drag, quick capture, Trail, the dummy-key settings flow and mobile.

| Option | What it does |
|---|---|
| `--vault <path>` | Use this folder instead of `.test-vault/` |
| `--reset` | Write the sample notes and the plugin's sample data again |
| `--watch` | Rebuild when `src/`, `styles.css` or `manifest.json` change, and copy the result into the vault |
| `--with-tasks` | Also install the Tasks plugin from its latest GitHub release |
| `--with-hot-reload` | Also install Hot Reload, so Obsidian reloads the plugin after each copy |
| `--no-open` | Do not open Obsidian; print the folder to open by hand |
| `--help` | Show the options |

Options go after `--`: `npm run test-vault -- --reset --watch --with-hot-reload`.

Safety: it writes only into a folder that is new, empty, or holds the file `.rollover-test-vault`, which it leaves there; any other folder is refused, and so is any folder inside a vault (a parent folder holds `.obsidian/`), so a real vault is never touched. It does not write through links or hard links. `--reset` works only in such a marked vault and deletes nothing outside it. The sample notes hold no real data and no keys. It goes online only with a `--with-*` option, only to GitHub (`github.com` and its release download hosts), and at most 20 MB per file. It starts programs with `execFile`, a fixed program and fixed arguments (`/usr/bin/open` on macOS, `%SystemRoot%\System32\rundll32.exe url.dll,FileProtocolHandler` on Windows, `/usr/bin/xdg-open` on Linux) and no shell. `--watch` needs Node 20 or newer. If Obsidian does not open, use **Open folder as vault** with the printed path.

`rollover-plus-next-agent-kit/` is a separate copy of the plan, tests and target code used for the 5.2 rewrite.

## Attribution and licence

Kudos to [turnipsforme](https://github.com/turnipsforme) for [Rollover Plus](https://github.com/turnipsforme/rollover-plus-next), the plugin this one started from.

Rollover Plus is itself based on [Rollover Daily Todos by Lukas Mölschl](https://github.com/lumoe/obsidian-rollover-daily-todos), originally created by Matthew Sessions.

All of them are available under the MIT License, and so is this plugin. See [LICENSE](LICENSE).
