# Inbox and Wins

[Back to the README](../../README.md)

- [Add the block](#add-the-block)
- [Inbox](#inbox)
- [Wins](#wins)

![A daily note in the dark theme, with Inbox and Wins side by side](../images/dashboard-dark.png)

*The pictures show made-up example data.*

## Add the block

Put this in your daily note template, or in any note (you can use either ```rollover-plus or ```rollover-plus-next):

````markdown
```rollover-plus
limit: 4
```
````

`limit` is how many tasks to show, from 1 to 99. You can leave the line out. Then the **Visible tasks** setting is used (4 by default).

The two lists are side by side. In a narrow window or on a phone, one is above the other:

<img src="../images/phone-dashboard.png" alt="The Inbox above the Wins at phone size" width="300">

In Live Preview the block is protected, so you cannot change it by mistake. To change `limit` or remove the block, switch the note to Source mode.

## Inbox

The Inbox shows open tasks from the [task file](tasks-and-rollover.md#where-tasks-go). Tasks with a later date are not shown. The order is:

1. Tasks you put off today come last, the one put off most recently at the very end. They return to their usual place tomorrow.
2. Then by priority. `high` and `highest` are in bold.
3. Then by date.
4. Then by their place in the note.

The first button at the top of the Inbox changes this. Its sign shows the order: `!` by priority, ↓ newest first, ↑ oldest first. Press once for **newest first**, again for **oldest first**, and once more to go back to priority. This goes by when you typed the task. Tasks the plugin did not see you type count as the oldest. Tasks you put off today still come last. The new order appears next to the title for a moment. Your choice is remembered.

![A button at the top of the Inbox brings up other tasks, then a task is ticked and appears under Wins](../images/queue.gif)

| To do this | Do that |
|---|---|
| Finish a task | Tick its checkbox. On a touch screen you can also swipe the task to the right. |
| See subtasks | Click the count next to the task, such as `1/3`: one of three is done. The other tasks are hidden until you click it again. |
| Finish a subtask | Tick it under the task. The last one also finishes the task above it. |
| Make your own order | Drag a task up or down. On a touch screen, hold it first, then move it. |
| Put a task off until tomorrow | Press **Later**, the round arrow next to it. The task moves to the end of the Inbox for today. On a touch screen you can also swipe the task to the left. |
| Put off all tasks shown until tomorrow | Press **Put off all shown until tomorrow**, the round arrow at the top of the Inbox. The waiting tasks take their place. It is there only when more tasks are waiting. |
| Give up a task | Press **Drop**, the ×. It stays in the note, marked `[-]`. |
| Change the text | Click or tap the text and type. Enter saves, and so does clicking elsewhere. Escape puts the old text back. Empty text is never saved. |

**Swiping** works on a touch screen, in the Inbox only. Swipe quickly and clearly sideways: a check (Done) or a round arrow (Later) shows which side you are on, and lights up when letting go will act. A short or slow swipe snaps back and does nothing, and moving up or down scrolls the note as usual. After a swipe to the right, **Undo** in the notice takes it back, as after ticking. Swiping needs **Later** on, and can be turned off with **Swipe for later**. With reduced motion set on your device, the task does not slide; the swipe still acts.

**Your own order** is kept on the next days. New tasks come last in it, except `!!!` ones: they come first until you drag them. A task you put off returns to its place the next day. The sort button then has it as a fourth choice, shown by six dots.

Scroll the list to see tasks that do not fit, with a finger on a phone. When it holds more than fits, reaching its end does not scroll the note. `+N` at the top is their number. Click it to see all tasks in a window, where you can tick, edit, sort, put off and drop them too. Sorting there does not change the dashboard, unless you press the pin.

When you change a text, dates and `!` [work as in a note](typing-tasks.md#dates). You can raise the priority this way, but not lower it. To lower it, change `[priority:: ...]` in the note.

### Commands

You can work the Inbox from anywhere in Obsidian, without the mouse. Run these from the command palette, or give them a hotkey in **Settings > Hotkeys**. They have none until you set one.

| Command | What it does |
|---|---|
| **Complete top Inbox task** | Ticks the first task the Inbox shows, in its current order. The notice has **Undo**, as when you tick it. |
| **Later top Inbox task** | Puts that task off for today, like its **Later** button. It is in the list only while the **Later button** setting is on. |
| **Open Inbox task file** | Opens the file the Inbox shows: the [task file](tasks-and-rollover.md#where-tasks-go), or today's note if you have none. |

When the Inbox is empty, a notice says so and nothing changes.

When you finish a task, the plugin adds the finish date, adds the next one if the task repeats, and records a win. If you use the Tasks plugin, it [finishes the task instead](settings.md#typing), with its own rules.

## Wins

Wins are your finished tasks, the newest first. Each takes one line: the text and when you finished it. This is the time for today, and the date for earlier days. A task you finished several times is shown once, with a number such as `×3`.

- **Click a win** to see what it was good for, its task and area, and the subtasks you finished. The other wins are hidden until you click it again. The first line is written by the [LLM](llm.md). Without one, it is a fact from your history, such as `3rd Work win in a week`.
- **The text** says what got better, such as `Health improved`. It is the result you wrote in `%%fx: ...%%`, or the [LLM](llm.md)'s text, or a fixed one for the task's area in [Trail](trail.md). If none of these is known, you see the task itself.
- **A number** such as `6` is how many subtasks you finished with it. Unfinished ones are not shown.
- **The length** follows the Inbox. There is room for at least four wins, unless `limit` is lower.
- **If not all fit**, the top one makes room for the next every 30 seconds. The sand timer at the top shows how long is left. The time stands still while a win is open, the list is scrolled down or Obsidian is hidden. Click the timer to pause, and click again to go on.
- **The arrow at the top** switches between newest first (↓), oldest first (↑) and by priority (`!`: highest first, then newest). A win takes its priority from the task line when you tick it.
- **To see them all,** click `+N`. They open in a window.

To show only today's wins, turn off **Keep earlier wins**. Other options are in the [settings](settings.md#inbox).
