# Trail

[Back to the README](../../README.md)

Trail is a map of your tasks, their tags and when you added them. Open it with the **Open Trail** command or the icon in the left bar.

- [Look around](#look-around)
- [Time](#time)
- [Tags, areas and expenses](#tags-areas-and-expenses)
- [Correct a tag](#correct-a-tag)
- [Same thing?](#same-thing)
- [History](#history)
- [Names in your language](#names-in-your-language)
- [Regenerate](#regenerate)
- [Insights](#insights)
- [Export](#export)

![Trail with tasks, tags and actions as linked points, and a page at the side](../images/trail.png)

*The pictures show made-up example data, with an LLM turned on.*

Trail is made from the [event log](settings.md#history). It is empty at first and grows as you use tasks, so keep **Record events** on. Trail never changes the text of your notes.

## Look around

![Clicking a point in Trail opens its page at the side](../images/trail.gif)

| To do this | Do that |
|---|---|
| See what something is linked to | Click it. Its page opens at the side, with links to other pages. |
| Browse with the keyboard | Tab to the graph. Use ↑ and ↓ to select a visible point, or Home and End to jump to the first or last. Press Enter to focus its details, then Tab to reach links and actions. |
| Move around | Drag the background |
| Zoom | Scroll, or pinch |
| Move one point | Drag it |
| Open the note of a task, or the daily note of a day | Double-click it, or press **Open note** on its page |
| Show or hide a kind | Use the buttons at the top: **Task**, **Tag**, **Action**, **Win**, **Time** |
| Start again | Press **Reset layout** |

**Task** is tasks that are not finished, and **Win** is finished ones. Dropped tasks are red.

Labels have up to three words. The full text is on the page of the task. When there is no room for all labels, zoom in to see more.

With an [LLM](llm.md), a task is also linked to its **Action**, such as Call or Buy. Tasks that say the same become one point: `call mom` and `ring mom` both lead to Call and Mom. This also works across languages.

![The page of "call mom", which also lists "ring mom"](../images/trail-task.png)

On a small screen, the page is under the map:

<img src="../images/phone-trail.png" alt="Trail at phone size" width="300">

## Time

**Time** shows when a task was added. A task from 2020-10-10 14:38 is linked to minute 38, inside hour 14, inside day 10, inside month 10, inside 2020. Steps that lead to only one next step are joined, such as `2020-10`. If only the day is known, it ends at the day.

![Tasks and wins linked to the minute, hour and day they were added. Tags and actions are hidden here.](../images/trail-time.png)

The **Time** button hides or shows these points for now. To start without them, turn off the **Time in Trail** setting.

## Tags, areas and expenses

Every task can have one **area**: Shelter, Utilities, Food, Commute, Treats, Finances, Work, Home, Health, Learning or Personal. If the plugin is not sure, the task gets none.

**Expenses** is a separate question: do you pay for something when you do this task? `pay rent` and `buy milk` are expenses. `clean the apartment` and `send an invoice` are not. An expense is shown as `Finances › Expenses › Shelter`.

With an LLM, a task also gets one or two **tags** for what it is about, such as `phone` or `netflix`. A tag can be inside a broader one: Treats › subscription › netflix.

- A task that names a tag you already have gets that tag, also without an LLM: `fix desktop phone` gets `phone`.
- Without an LLM, areas are guessed from words. This works best in English, and for some words in Russian, Ukrainian and Polish.
- To decide yourself, write a tag in the task, such as `#home/garden` or `#finances/expenses/shelter`. It is used as you wrote it. If there are several, the first one counts.

## Correct a tag

Open the page of a tag or task in Trail:

| Page | Button | What it does |
|---|---|---|
| Tag | **Move to…** | Puts the tag under another area or tag. Its tasks follow. |
| Tag | **Merge into…** | Makes it another name for a tag you have |
| Task | **Area…** | Changes the area |
| Task | **Tags…** | Adds or removes a tag. A task can have two. A third replaces the oldest. |
| Task | **Mark as expense**, **Not an expense** | Changes whether you pay for it |
| Both | **Separate …** | Takes back a merge |

The LLM never changes your corrections. A task with its own `#tag` is changed in the note, not here.

## Same thing?

This list at the side shows tags and tasks that may be duplicates, up to five at a time.

![The "Same thing?" list, with Merge and Keep both buttons for each pair](../images/duplicates.png)

- **Merge** makes them one point. Your notes do not change. The page of the point then has a **Separate** button.
- **Keep both** means they are different. You are not asked about them again.

Nothing is merged until you press the button. Small differences, such as `trip` and `trips`, are found without an LLM. With one, words that mean the same, such as `luggage` and `baggage`, are found too. It looks after about every five new tags and tasks, after **Regenerate…**, or when you press **Check now**.

## History

**History…** lists earlier versions of Trail, with the number of differences from now. Choose one to go back to it. The command **Go back to an earlier Trail** opens the same list.

![The list of earlier versions, with time, reason and number of differences](../images/history.png)

A version is saved before you regenerate, merge, correct or rename, and the first time Obsidian starts each day. Going back is saved too, so you can undo it.

- A version holds tags, links, names and merges. It does not hold tasks or wins, so you never lose those by going back.
- The files are in `Trail history`, inside the export folder (`RolloverPlus` by default).
- The newest 30 are kept. Of older ones, the last of each day is kept, for up to 60 days.
- **Clear event log** in the settings deletes them.

## Names in your language

Names in Trail are in English. To change this, you need an LLM:

1. Write a language in the **Trail language** setting, such as `Українська` or `Spanish`.
2. Press **Rename everything**.

New names follow by themselves. Only what you see changes: your tags, links and corrections stay. Tags you typed in a note stay as you wrote them. To go back, write `English`.

## Regenerate

**Regenerate…** asks the [LLM](llm.md) to sort and link your tasks, and to write short texts for your wins. Related tasks get a coloured line between them. Each choice shows how many tasks and wins it covers:

| Choice | What it does |
|---|---|
| **Fill in what's missing** | Leaves everything that is already done |
| **Redo tags and links** | Starts the tags and links again |
| **Redo win phrases** | Starts the texts of wins again |
| **Redo everything** | Both |

Results you wrote yourself with `%%fx: ...%%` are kept, and so are your corrections.

One run covers up to 300 tasks and 300 wins, the newest first. If some requests fail, the rest is kept, and you can run it again. To redo only one tag, task or win, use the button on its page.

## Insights

At the side you also see:

- expenses by area
- finished tasks by area and by weekday
- **Hotspots:** open tasks that were put off or rolled over three times or more, up to ten
- how many tasks are done, dropped and open

## Export

**Export JSON** in Trail, or the command **Export Trail (JSON)**, saves Trail as `trail-YYYY-MM-DD.json` in the export folder. In the file, wins are separate from tasks, and times are to the minute.
