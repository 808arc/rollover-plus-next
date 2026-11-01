# Rollover Plus

Move unfinished tasks between daily notes without copying and pasting. Rollover Plus has four commands:

![Rollover Plus moving sample tasks into today's note](assets/rollover-plus.gif)

- **Rollover to today:** Bring unfinished tasks from your most recent earlier daily note into today's note, or choose the last seven daily notes in settings.
- **Rollover to-dos from the past week:** Bring unfinished tasks from the seven most recent earlier daily notes into today.
- **Rollover to tomorrow:** Send every unfinished task in today's note to tomorrow's note.
- **Send selection to tomorrow:** Send the selected task or tasks from any Markdown note to tomorrow's note, from the command palette, a hotkey, or the editor's right-click menu.

The plugin uses the folder, filename format, and template from Obsidian's Daily Notes plugin or the daily-note settings in Periodic Notes. An optional folder override is available in Rollover Plus settings.

## Automatic rollover

Enable **Automatic rollover on daily note open** in settings to bring unfinished tasks into today's note when you open it, including when Obsidian starts with that note already open. The toggle is off by default unless an existing automatic-rollover preference was saved.

**Automatic rollover source** sets where those tasks come from. **Yesterday** is the default: it looks up yesterday's note directly without scanning the daily-note folder, and does nothing if that note is missing or has no matching unfinished tasks. **Past week** checks the seven most recent earlier daily notes, even if there are gaps between them. If you copy tasks instead of moving them, Past week copies them again each day while they remain in those notes. Automatic rollover never creates today's note, and this setting is separate from **Rollover to today source**.

## Rollover commands

### Rollover to tomorrow

Moves or copies every unfinished task from today's daily note into tomorrow's daily note. Tomorrow's note is created through the existing Daily Notes or Periodic Notes pathway only after tasks have been found.

### Rollover to today

Moves or copies every unfinished task from the closest earlier daily note into today's existing daily note by default. The source can be yesterday or an older note if there are gaps.

Use the **Rollover to today source** dropdown to choose **Yesterday** (the default) or **Past week**. Past week makes this command collect from the seven most recent earlier daily notes and disables the separate past-week command. Switching back to Yesterday makes the separate command available again.

Create today's daily note before running this command. This matches the manual rollover behavior from the original Rollover Daily Todos plugin.

If a **Roll over from heading** is selected, only unfinished tasks inside that section of the earlier note are included.

### Rollover to-dos from the past week

Collects unfinished tasks from the **seven most recent daily notes before today**, ordered newest first. Missing dates do not count toward the seven: notes from earlier weeks are included when needed. If fewer than seven earlier notes exist, it uses those available. Notes with no matching unfinished tasks still count toward the seven. Today and future notes are excluded.

This uses the same source heading, destination heading, status markers, child-task handling, empty-task cleanup, and move/copy settings as regular rollover to today. Identical task text remains separate, just as it does in regular rollover. Today's note must already exist.

All collected tasks are saved to today in one write before any source tasks are removed. **Undo last rollover** restores the whole operation, including completed writes if a later source write fails. A source edited during the rollover is kept, and a notice explains why.

### Send selection to tomorrow

Put the cursor anywhere on one unfinished task, or select any part of one or more task lines, then run **Send selection to tomorrow** from the command palette, a hotkey, or the editor's right-click menu. This was previously named **Rollover current selection to tomorrow**; its command ID is unchanged, so existing Rollover Plus hotkeys still work. Rollover Plus moves each complete task line into tomorrow's daily note, so it never leaves an empty checkbox shell behind.

Every task line the selection touches is moved, including lines that are only partly selected. A selection that starts or ends in the middle of a line still includes that whole task.

This command:

- works from any Markdown note;
- moves only the exact selected tasks when identical task text appears elsewhere;
- includes indented child lines when **Roll over task children** is enabled, even when you select the parent and its children together;
- always removes the selected source tasks after the destination is saved, even when bulk rollover is set to copy;
- keeps the source tasks if the editor changes while tomorrow's note is being saved.

It also works inside Journal View, including from the command palette. Pending Journal View edits are saved before anything moves, and **Undo last rollover** restores the whole note, including frontmatter and a hidden daily-note title.

### Undo last rollover

Restores every file changed by the last rollover. One undo is kept in memory for two minutes. Undo history is cleared when Obsidian closes.

## Requirements

Enable either Obsidian's core Daily Notes plugin or Periodic Notes with daily notes enabled.

## Attribution

Rollover Plus is based on [Rollover Daily Todos by Lukas Mölschl](https://github.com/lumoe/obsidian-rollover-daily-todos), originally created by Matthew Sessions. The upstream project is available under the MIT License. See [LICENSE](LICENSE).
