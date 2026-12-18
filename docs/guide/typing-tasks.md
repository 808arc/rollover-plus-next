# Typing tasks

[Back to the README](../../README.md)

- [How it works](#how-it-works)
- [Dates](#dates)
- [Priority](#priority)
- [Repeating](#repeating)
- [Commas make subtasks](#commas-make-subtasks)
- [Commands for held tasks](#commands-for-held-tasks)
- [Quick capture](#quick-capture)

## How it works

Type a new checkbox in a daily note. When you press Enter, or move the cursor to another line, the plugin reads the line:

1. Dates and priority are taken out of the text and saved as fields.
2. Commas split the line into a task and subtasks.
3. The task moves to the [task file](tasks-and-rollover.md#where-tasks-go). Indented checkboxes stay where you typed them.

A task with a later date is **held**: it is not in the Inbox until that day. A message tells you so.

![Two tasks are typed in a note, "call Anna !!" and "water the plants tomorrow". Each one leaves the note for the task list.](../images/typing.gif)

*The pictures show made-up example data.*

This works in your daily notes and in the task file. To use it in other notes too, see **Capture from folders** in the [settings](settings.md#typing). Each step can also be turned off there.

## Dates

Type a date with `@`, or as normal words:

| You type | Meaning |
|---|---|
| `@today`, `@tomorrow`, `@tmrw` | Today, tomorrow |
| `@friday`, `on friday` | The next Friday after today |
| `next friday` | The same, but if that Friday is 3 days away or less, the one after it |
| `@2026-12-20` | That day |
| `day after tomorrow`, `next week`, `next month`, `next year` | Counted from today |
| `in 3 days`, `in 2 weeks`, `in 3 months`, `in 2 years` | Counted from today |
| `@in3d`, `@in2w`, `@in3m`, `@in2y` | The same, shorter |
| `15 march`, `march 15`, `15 march 2027` | The next time that date comes, or in the year you give |

With the month first, as in `march 15`, the date should be at the end of the text. This way `may 5 people come` is not read as a date.

If normal words are read as dates too often, turn off **Date words without @**. Then only words with `@` count.

### Languages

These languages are on by default:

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

To add a language, put its code, such as `it` or `cs`, in **Languages for date words**.

- Italian, Portuguese, Dutch, Czech, Swedish and Turkish also understand "every monday" and "every 2 weeks".
- Other languages understand tomorrow, next week, "in 3 days", dates such as "15 march", and weekdays with `@`.

Every language in the list is checked for every task. If words are read as dates by mistake, make the list shorter. For example, German `morgen` means both "tomorrow" and "morning". English is always on.

## Priority

| You type | Priority |
|---|---|
| `!` | Medium |
| `!!` | High |
| `!!!` | Highest |

Put it at the start or the end of the task, with a space between it and the text: `! buy milk` or `buy milk !`. Spaces after it do not matter. `!!` and `!!!` also work right after the last word: `buy milk!!`. A single `!` after a word is only punctuation, and a `!` inside the text (`buy ! milk`, `a != b`) is left alone. The `!` leaves the text and becomes `[priority:: …]` on the task line.

To change the priority later, type a new `!` at the start or end of the task: in the Inbox when you edit its text, or in the note, where it is read when you move the cursor to another line or click outside the note. Text without `!` keeps the priority the task has.

## Repeating

Type one of these, and the task comes back after you finish it:

- `@daily`, `@weekly`, `@monthly`, `@quarterly`, `@yearly`
- `every day`, `every week`, `every month`, `every year`
- `every monday`, `every monday and thursday`, `on mondays`
- `every weekday` (Monday to Friday), `every weekend` (Saturday)
- `every 2 weeks`, `every 3 months`, `every other week`
- `every 15th`, `every month on the 15th`. In shorter months, the 31st means the last day.
- `every year on march 15`

Weekdays and "every 2 weeks" work in all eight languages above, for example `каждые 2 недели`, `co 3 miesiące`, `cada viernes`, `montags`.

How the next date is counted: [Repeat rules](tasks-and-rollover.md#repeat-rules).

## Commas make subtasks

| You type | You get |
|---|---|
| `call Anna, ask about rent` | The task `call Anna` with the subtask `ask about rent` |
| `Buy: eggs, milk, bread` | The task `Buy` with three subtasks |
| `pay 1,200 for rent` | One task. A comma between digits never splits. |

Only new tasks that are not indented are split. To turn this off, use the **Commas make subtasks** setting.

## Commands for held tasks

A held task is out of sight. To change it without looking for it, type a new checkbox:

- `- [ ] cancel dentist` drops the held task "dentist".
- `- [ ] move dentist to friday` gives it a new date.

The line you typed is then removed, and the message has an **Undo** link.

This is on by default. To stop it, turn off **Typed commands for held tasks**.

A held task is found when more than half of the words you typed are in it. It is changed at once only when it is the only one found and the words are whole words in it. A word that is only the start of a longer word finds nothing: `cancel gym` leaves `gymnastics class` alone. If more than one task is found, or a word differs from the task by its ending (`врача` and `врач`, `plan` and `plant`), a list asks which task you mean. Close the list to change nothing. If none is found, your line stays a normal task. This works in all eight languages above, for example `отмени врача` or `przenieś raport na piątek`.

## Quick capture

Run **Quick capture task** to add a task without opening a note. Type one line and press Enter. It is read in the same way as a checkbox in a note:

- `call Anna tomorrow !!` gets a date and a priority.
- `Buy: eggs, milk, bread` becomes a task with three subtasks.
- `move dentist to friday` changes the held task.

Give the command a hotkey in **Settings > Hotkeys** to use it often.
