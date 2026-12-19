# Changelog

## Unreleased

### Changed

- **Trail** reuses its graph without reading through the whole log again when you refresh an unchanged view.

## 5.6.22

> **Summary:** Every release now starts with a short one-line summary in CHANGELOG.md, GitHub Release…

### Changed

- Every release now starts with a short one-line summary in `CHANGELOG.md`, GitHub Release notes, and the release workflow summary.

## 5.6.21

### Changed

- Hovering over a task's **Later** button now shows **Put off until tomorrow**.

## 5.6.20

### Changed

- **Open Trail** now has its Trail icon in the mobile toolbar.

## 5.6.19

### Fixed

- In **Trail**, you can now use the up and down arrows to select a point and press Enter to reach its details.

## 5.6.18

### Fixed

- **Undo** on a task you typed in an open note no longer leaves it in the Inbox. The line came back in the note, and the open note then moved it to the Inbox again. Now it stays where the undo put it.

## 5.6.17

### Changed

- A link with a comma in it, such as `https://x.com/a,b`, is kept whole: a task is no longer split at the comma inside the link. Times such as `10:30` are kept whole too.
- In a list after a colon, **and** also separates subtasks, as commas already did: `Improve home: measure the area, order a carpet and arrange delivery` makes three subtasks under **Improve home**. The same works in Russian (`и`), Ukrainian (`і`, `та`), German (`und`), Polish (`oraz`) and Swedish (`och`). Commas work as before, and numbers such as `1,000`, links, times and text without a colon stay as they were.

## 5.6.16

### Added

- The full Inbox list (the **+N** button) has a **Search by title** field. It shows the tasks whose title contains what you type, in any case, and updates as you type. Escape clears it. The dashboard itself has no search field.

## 5.6.15

### Fixed

- **Later** sometimes left a task where it was: after another task had been put off, a task with a higher priority, an earlier date or an earlier place stayed above it. Later now always moves the task to the end of the Inbox for today, in every sort order and in your own order, and it comes back to its place tomorrow.

### Changed

- The round arrow at the top of the Inbox is now named **Put off all shown until tomorrow**, so it reads apart from each task's **Later** and says what happens.

## 5.6.14

- DOC: Rename agent kit folder to rollover-plus-next-agent-kit (#184)

## 5.6.13

- Delete .github/workflows/codacy.yml
- Delete .github/workflows/apisec-scan.yml
- Create apisec-scan.yml
- Create codacy.yml

## 5.6.12

- Update README.md

## 5.6.11

### Changed

- In Trail, tags on a task tagged `#private`, or on one of its subtasks, were not linked as **Seen with**. `#private` no longer means anything special: these tags are now linked like the tags on any other task.

## 5.6.10

### Changed

- `!` marks priority only at the start or the end of a task: `! Buy milk`, `Buy milk !`. Spaces after it do not matter, so `Buy milk ! ` works too. A `!` inside the text, such as `Buy ! milk` or `a != b`, used to set priority and now stays text. `!` is medium, `!!` high and `!!!` highest, as before; a single `!` right after a word (`Done!`) is still punctuation.
- Changing a task's text now reads its priority again. In the Inbox, a new `!` sets the priority, also to a lower one; text without `!` keeps the priority the task has. In a note, a task you edit gets its `!` read when the cursor leaves the line or you click outside the note, also if you open another note. `move dentist to friday !!` sets the priority too.

## 5.6.9

### Changed

- On a phone, the Inbox and Wins lists grew to show only their first tasks and wins, and a finger always scrolled the whole note. They now keep the same height as on a computer and scroll inside the block: tasks and wins that do not fit are a scroll away, as on a computer. Reaching the end of a list that has more than fits does not go on to scroll the note; over a short list and outside the block, the note scrolls as before. Swiping, holding to move a task (the list scrolls when you hold it near the top or bottom) and editing a task where it stands work inside the scrolled list. The window that `+N` opens is unchanged.

## 5.6.8

### Fixed

- Editing a task's text in the Inbox to `Improve the house: measure the area, order the carpet` kept it as one task with the colon and commas in its name. It now becomes **Improve the house** with two subtasks, as when you type the line in a note. Subtasks the task already has stay first and are not added twice. With **Commas make subtasks** off, the text is kept as typed.

## 5.6.7

### Fixed

- In Live Preview, the Inbox/Wins block was protected only if its first line was exactly ` ```rollover-plus `. Written another way that Obsidian also shows as the block, such as ` ``` rollover-plus ` with a space, with more backticks or with `~~~`, the cursor could go inside and typing changed it. It is now protected in all these forms.

## 5.6.6

### Fixed

- On a wide screen, the buttons at the top of the Inbox (**Later for all shown** and `+N`) stood a few pixels left or right of the tasks' **Later** and **Drop** buttons, depending on how your system draws scrollbars (for example, scrollbars that show only while scrolling). They now stand exactly above them. On a phone they already lined up.

## 5.6.5

### Added

- **Sort wins by priority.** The sort button of Wins now also offers **by priority** (shown as `!`), as in the Inbox: highest first, and wins with the same priority newest first. A win takes its priority from the task line when you tick it (`[priority:: high]`), so wins from before this version count as having none. The default order stays newest first, and your saved choice is kept.

## 5.6.4

### Changed

- **Wins take turns one at a time.** Before, when not all wins fit, the whole list moved up by one on each turn, so every row changed. Now only one row changes per turn: the first, then the second, and so on, then the first again. Each time, the next win not on screen fades in, and the others stay where they are. The sand timer and the pause button work as before.

## 5.6.3

### Fixed

- With **Drop** off, the round arrow at the top of the Inbox (**Later for all shown**) stood one button left of each task's **Later**. It now stands right above them. `+N` moves to its left in that case.

## 5.6.2

### Changed

- **A task's text in the Inbox is editable where it stands; the Edit button and the long-press from 5.6.1 are gone.** Click or tap the text and type. Enter or clicking elsewhere saves, Escape puts the old text back, and empty text is never saved. Ticking the checkbox, dragging (on a touch screen, hold first, then move) and swiping work as before; holding the text still without moving does nothing. By keyboard or screen reader, Tab reaches each task's text, and after Enter the focus stays in it.

## 5.6.1

### Added

- **Commands for the Inbox**, for the keyboard: **Complete top Inbox task**, **Later top Inbox task** and **Open Inbox task file**. They act on the first task the Inbox shows, in its current order, the same way as its checkbox and **Later** button, with **Undo**. They have no hotkeys until you give them one in **Settings > Hotkeys**. When the Inbox is empty, a notice says so.

### Security

- **API keys are encrypted in Obsidian's secret storage** on Obsidian 1.11.4 or later. Before, they were plain text in the synced `data.json` (5.6.0), or on this device. Keys you already have move there by themselves. A plain copy stays on this device until the next time the plugin loads and reads the key back from the secret storage, so a secret storage that forgets on restart loses nothing. If the secret storage does not keep keys (for example, no keyring on Linux), they stay plain text on this device; the **API key** setting says so, and a message tells you once. On Obsidian versions before 1.11.4 keys stay plain text on this device, with the same message once. Before Obsidian 1.8.7 they stay in `data.json`, and while **Use an LLM** is on the message says so each time Obsidian starts. If you go back from Obsidian 1.11.4 or later to an older Obsidian, your keys look empty there until you update Obsidian again: they are kept, but only the newer Obsidian can read them.
- **A key found in the synced `data.json` is used only after you confirm it.** Anyone who can write to your vault could put their own key there and see what is sent with it. The first time such a key would be used, you are asked about it, with its last four characters: **Use it** keeps it, **Remove** takes it off this device. If you close the window instead, requests go without that key and you are asked again after a few minutes. If you already use an LLM with a key, you are asked once too: 5.6.0 kept the key in `data.json`, and the plugin cannot tell your key from a planted one. Keys you type in settings are never asked about.
- **Going back to an earlier plugin version and updating again:** an earlier version does not see the keys kept on this device, and a key you enter there is saved in `data.json`. After updating, you are asked **Replace this device's API key?**, with the last four characters of both keys. The key this device had stays in use until you answer. **Replace** switches to the key from `data.json`; **Keep this device's key** drops the other one. Replace it only if you changed the key while on the earlier version: a key put into `data.json` by someone else is asked about the same way.
- A key left in the old 1.0 `settings` block of `data.json` is now moved to this device like any other key and removed from `data.json`. Before, it stayed there and was synced.

### Changed

- **Every tag in Trail is connected.** Before, some tags floated alone: your own `#tags` that name no area (and the top of a `#tag/subtag` tree) linked only to their tasks, and a tag whose area was empty or unknown got a made-up area, or stopped the Trail tab from opening. Now each tag leads up to its area (one of Shelter, Utilities, Food, Commute, Treats, Finances, Work, Home, Health, Learning, Personal); a tag with no area hangs under one **No area** tag, with **General**. Tags used on the same task are linked (**Seen with**), except on tasks tagged `#private`. Nothing is sent to the LLM to build these links; the new **No area** tag, like any area, is translated only when you rename Trail into another language.
- **Swiping an Inbox task on a touch screen: left is Later, right is Done.** Before, a swipe either way put the task off, also with a mouse, a slow drag counted, and nothing showed which way it would go. Now a swipe to the right finishes the task, the same as its checkbox, with **Undo**; a swipe to the left is **Later**. An icon shows the side while you swipe. Only a quick, clearly sideways swipe acts; a short or slow one snaps back, moving up or down scrolls, and holding a task still drags or edits it. With a mouse, dragging sideways no longer puts a task off. Wins cannot be swiped.
- **Every change is released as soon as it is merged**, as the next patch version (5.6.1, 5.6.2, …), with notes from this changelog. Before, each release was made by hand, so fixes could wait in `main`. BRAT picks up each one; you need do nothing. Minor and major versions are still released by hand.
- **Editing a task in the Inbox starts from Edit, the pencil next to it.** Before, a tap on a task's text started an edit, which on a phone happened by accident while scrolling, and a stray tap elsewhere then saved it. Now a tap or click on the text does nothing; on a touch screen you can also hold the text and let go without moving (holding and moving still drags it). Enter saves and Escape cancels. Clicking elsewhere still saves what you typed; an edit begun by touch is cancelled by tapping elsewhere. By keyboard or screen reader, Tab reaches **Edit** instead of the text, and the focus goes back to it after the edit.
- **Replace this device's API key?** now says to replace the key only if you entered it yourself, for example in an older version of the plugin or on another device. Before, it said only "if you changed the key on another device", which missed the usual case. After you choose **Keep this device's key**, you are no longer asked about that same key on every start while an older plugin version keeps writing it to `data.json`; a different key is still asked about. This device remembers only a short fingerprint of the key you turned down, never the key or its last characters, and it is not synced.

### Removed

- **The command-line bridge for Claude Code and Google Antigravity** (the **Connection** and **Command** settings). The plugin no longer starts any program on your computer. If you used it, the provider stays selected and goes through its local HTTP bridge (`127.0.0.1:8787` for Claude Code, `127.0.0.1:8899` for Google Antigravity), and a message tells you once. You can also choose Anthropic or an OpenAI-compatible provider. The stored command and the programs you had allowed to run are deleted from this device.

### Fixed

- **Trail keeps the tags you placed by hand.** Before, when you moved a tag under another tag or merged it into one, **Regenerate** or a newly typed task could move that other tag to another area or under a new parent, and your tag moved with it. Now the LLM leaves the place of those tags alone. Also, if you go back to an earlier version of Trail or clear the log while the LLM is still answering (**Regenerate**, tags for a task you just typed, names in another language), its answers are no longer written over the version you brought back.
- Nothing told you when **Daily note folder** was set to a folder that does not exist, so rollover and capture seemed broken. The setting now shows a warning, with the folder that is used if you leave it blank.
- With **Rotate wins** on, a Wins list that shows everything stays as it is. Before, an error came up every time the wins should have changed, and an empty list lost its `Nothing yet.`
- The same error in a block with a `limit` above 50. Its lists are now at most 50 rows high, which is what a block holds, and `+N` counts all wins that are not in it.
- While one task or win is open on its own, `+N` counts all the others. Before, it went on counting as if the whole list were shown, so the number was too low or missing.

### Changed

- **The settings are in four groups: Daily notes, Inbox, History and AI.** The options under **Use an LLM** (and **Custom win prompt**) are hidden while it is off, and show as soon as you turn it on. Some descriptions said less than the setting does and now match it: **Move new checkboxes to the Inbox** and **Task file** say tasks go to the task file, also when rolled over to today; **Visible tasks** says what it counts; **Hold scheduled tasks** says held tasks stay out of the Inbox; **Export folder** says earlier versions of Trail are kept there; **Clear event log** says it also removes Trail's tags, links and names, and the task order you set by hand in the Inbox. **Trail language** moved to History, next to Trail, and stays shown with the LLM off. **Rollover to today source** calls its first option **Last daily note**, which is what it always used. Nothing you saved changes.
- **Each LLM provider has its own API key**, kept on this device only. A key is sent only to its own provider, and a custom address is used only with the provider it was set for, also when a sync changes the provider. Your existing key stays with the provider you have selected. If the LLM was set to Offline, the key goes to the first provider you pick in settings. Going back to an earlier version loses the stored key: enter it again there.

- **Typed commands for held tasks** (`cancel dentist`, `move dentist to friday`) are on by default for new installs. If you already use Rollover Plus Next, nothing changes: the setting keeps the value it had.
- Typed commands act at once only on a single held task that has the typed words as whole words. `cancel gym` no longer cancels `gymnastics class`, and `cancel plan` no longer cancels `plant watering`. A list asks which task you mean when more than one fits, or when a word matches only with a different ending (`врача` and `врач`). Closing the list changes nothing and keeps what you typed.
- **The Inbox and Wins work by keyboard and screen reader.** Tab reaches every checkbox, title and button, and Enter or Space presses it; a win opens the same way. Each checkbox is named after its task. After a tick, Later or a sort, the focus stays where it was, on the task that took its place, and wins do not turn while you are on one. A ring shows where you are, only when you use the keyboard: with the mouse or by touch the block looks and works as before. Trail also has a list of what it shows, for screen readers.
- The **Later for all shown** button at the top of the Inbox now has the same circular arrow as **Later** on each task, so it is clear they do the same thing. Before, it had a skip-forward icon. Screen readers still name the two buttons differently.
- The list in the daily-note block is called the **Inbox** everywhere: settings (**Move new checkboxes to the Inbox**, **Edit in the Inbox**, the **Inbox block** heading) and the guide. Before, the block said Inbox but settings and docs said Queue. Your settings, hotkeys and blocks keep working as they are. The guide page is now `docs/guide/inbox-and-wins.md`.

## 5.6.0

### Added

- Drag a task up or down to make your own order. On a touch screen, hold it first. The order is kept on the next days and becomes a choice of the sort button. New tasks come last in it, but new `!!!` tasks come first.
- Both lists scroll, so tasks and wins that do not fit can be reached without opening the window. On a phone, use `+N`.
- Sort buttons at the top of the Queue (by priority, newest first or oldest first) and Wins (newest or oldest first). The sign on the button shows the order: `!`, ↓ or ↑. The new order also appears next to the title for a moment. The choice is remembered.
- Wins show what got better, in two to four words, such as `Health improved`. The LLM bases this on the tags in Trail, how often you did the task and the names of its finished subtasks. Without an LLM, or if its answer only repeats the task, the task's area decides. Click the win to see the task.
- A win with subtasks shows how many you finished. They no longer take up lines of their own.
- A sand timer at the top of Wins shows when the next win comes up. Click it to pause.
- The time stands still while a win is open, the list is scrolled down or Obsidian is hidden.

### Fixed

- Swiping a task sideways for **Later** did not start in Live Preview.
- Subtasks inside subtasks are indented in the Queue. They looked like subtasks of the main task.

### Changed

- Wins change with a smooth movement, or a fade if your system is set to reduce motion.
- Sorting in the window that `+N` opens does not change the dashboard. The pin there uses that order in the dashboard too.
- Subtasks in the Queue are folded, so each task takes one line. A count such as `1/3` shows how many are done. Click it to see only that task with its subtasks, in the same space. Click again to go back.
- The Queue is titled **Inbox** in the block. Settings and commands still call it Queue.
- No frame appears around the block when you point at it.
- A click on a win shows only that win, in the same space: what it was good for, or how it adds up (`3rd Work win in a week`), then its task, area and subtasks. Click again to go back.
- Wins that don't fit come up one at a time, every 30 seconds. Before, all of them changed every five minutes. **Rotate wins** is now in seconds and starts at 30, unless you had turned it off.
- `+N` at the top of the Queue or Wins opens all tasks or all wins in a window. You can tick, edit, put off and drop tasks there too. Before, it only showed the next ones.

## 5.5.0

### Changes to existing behaviour

- **Undo** takes back only the action it belongs to. Edits and tasks added after it stay. If the same lines were edited since, nothing is changed and a notice says so.
- The self-study graph is now called **Trail**. Hotkeys keep working. Its export is named `trail-YYYY-MM-DD.json`.
- In Trail, the Day and Note nodes are replaced by **Time**: each task leads to the minute it was added, inside its hour, day, month and year.
- In Trail a finished task is one green node. Its page lists when you finished it and the win phrases. Exports still have wins as separate nodes.
- **Later** and **Drop** are always visible in the Queue, dimmed until you point at them, and stand below the matching buttons of its header.
- Exports show times to the minute.
- Text settings are saved when you pause typing or leave the field, not on every letter.

### Added

- Trail links each task to its **Action**, such as Call or Buy. Tasks that say the same in different languages share a node. The LLM's answers are checked, and wrong ones are sent back once. Run **Fill in what's missing** to add this to older tasks.
- **Trail language** setting with a **Rename everything** button: the names in Trail in any language.
- **Trail history:** a version of Trail is saved before every larger change, and once a day. **History…** lists them with the number of differences from now, and brings one back. Going back is saved too, so it can be undone.
- **Same thing?** block in Trail: tags and tasks that may be duplicates, such as `trip` and `trips`. With an LLM also `luggage` and `baggage`. They are merged only when you press **Merge**; **Keep both** stops the question.
- **Time in Trail** setting: start Trail without the time nodes.
- A button at the top of the Queue puts off all tasks shown and brings up the next ones.
- Wins show when they were finished. Those that don't fit take turns every five minutes (setting **Rotate wins**), and `+N` shows the next set at once.
- **Quick capture task** command: type one task from anywhere and it goes to the queue. Dates, priorities, commas and commands such as `move dentist to friday` work as in a note.
- Trail shows tags without the `#`: `phone`, not `#phone`. Tags in your notes stay as you wrote them.
- Trail shows tasks and wins as labels of up to three words; the page at the side has the full text. With an LLM, the labels are written for you: run **Fill in what's missing** once.
- A task whose text names a known tag gets that tag, such as `fix desktop phone` and `#phone`.
- Trail can be zoomed (scroll or pinch) and panned (drag the background). Double-click a task or note to open its note, or use **Open note** on its page.

### Fixed

- Typing a task file path in settings created a file or folder for every letter while a Queue block was open.
- Ticking a task in the Queue works when other lines were added above it in the meantime.
- On a narrow screen, such as a phone, the graph's nodes piled up at the edges with their labels on top of each other.
- A tag that was first found without a broader tag never got one later, so `#mom` could stay outside `#family`.
- Lines between a tag and its broader tag were hard to see. Selecting something now also highlights what it is linked to.
- Wins without a logged task were not linked to anything in the graph.
- Trail kept redrawing for as long as it was open when it had many nodes, which used battery. It now stops after about five seconds.
- Finishing a monthly task whose scheduled date is not a date, such as `[scheduled:: tomorrow]`, froze Obsidian.
- Switching to another note within half a second of an edit could record its old finished tasks as today's wins.
- An LLM request that gets no answer is given up after two minutes.

## 5.4.0

### Changes to existing behaviour

- The Wins panel also shows wins from earlier days, with their date. Turn off **Keep earlier wins** to see only today's.
- Graph categories are stricter. A task has one area from a fixed list, and counts as an expense only if doing it pays for something: `pay rent` does, `clean the apartment` does not. Expenses sits under Finances, areas no longer sit under Expenses, and the Valuable category is gone.
- A task's own `#tag/subtag` replaces its guessed category.
- Days and notes are hidden in the graph until you turn them on.
- The win tone **Clinical / minimal** is now **Plain**.
- With the LLM on, every finished task is sent to your provider for a description, including tasks that already have an outcome. Turn off **Win phrases** to stop this.

### Added

- Subject tags: with the LLM on, every task gets tags for what it is about, such as `#netflix` inside `#subscription` inside Treats. In the graph each tag opens like a wiki page, with what it is part of, what it includes and the tasks about it.
- With the LLM on, each win gets a plain, everyday phrase, such as `Rent's paid, home is sorted`, and a second line about what is better now.
- A task finished several times shows once in Wins, as `×3`.
- Wins take one line each, and the panel has as many rows as the queue (at least four). Click a win for its task, tags, date and second line.
- Win phrases stay short: at most 7 words from the LLM, and always one line in the panel.
- **Regenerate…** in the self-study graph: the LLM sorts and links your tasks, names their subjects, and writes win phrases. Choose to fill in only what's missing, redo one part, or redo everything; the menu shows how much each covers. Up to five requests run at the same time. A tag, task or win can also be redone on its own page.
- Tags can be corrected in the graph: move or merge a subject, change a task's area and tags, or say whether it is an expense. The LLM never overrides a correction.
- **Graph prompt** setting: the rules the LLM follows when it sorts tasks.

### Fixed

- The self-study graph pushed connected nodes into the corners instead of pulling them together.
- Unticking a subtask in the Queue, or a task in the open note, takes back its win of that day.
- LLM requests wait and try again when the provider reports a rate limit or overload.

## 5.3.0

The plugin is now called **Rollover Plus Next**, with the id `rollover-plus-next`. Obsidian treats it as a different plugin: copy `data.json` from the old folder to keep your settings, and set your hotkeys again. See **Moving from Rollover Plus** in the README.

### Changes to existing behaviour

- Ticking the last open subtask in the Queue also finishes the task above it. Turn off **Finish the parent with its last subtask** to stop this.
- A new checkbox such as `cancel dentist` or `move dentist to friday` changes a matching held task. Turn off **Typed commands for held tasks** to stop this.
- Spanish, German and French date words are read by default. Shorten **Languages for date words** if they match text you didn't mean as a date.
- A ribbon icon opens the self-study graph. Turn off **Self-study graph** to remove it.
- In Live Preview the Queue/Wins block can no longer be edited as text. Use Source mode to change or remove it.

### Added

- If the Tasks plugin is on, finishing a task in the Queue goes through it, so its own dates and repeat rules apply. Turn off **Finish tasks with the Tasks plugin** to keep the built-in way.
- Repeat rules ending in `when done`.
- Self-study graph of tasks, categories, wins, days and notes, with insights and a JSON export.
- Editing a task's text in the Queue.
- Optional LLM for priority, outcomes and win phrases. Off by default.
- Any language for date words, by adding its code. Weekdays, tomorrow, next week and "in 3 days" now come from the language data built into Obsidian instead of a fixed list.
- Weeks, months and years in every language: `in 2 weeks`, `next month`, `every 3 months`.
- Dates such as `15 march`, and repeats such as `every monday and thursday`, `every weekday` and `every 15th`.
- `@in3d`, `@in2w`, `@in3m`, `@in2y`, and repeat values from older versions (`daily`, `weekly:1`).
- Switches for each part of the Queue block, undo links, completion dates, win phrases and date words without `@`.
- Wins beyond the visible limit can be reached with `+N`.
- **Clear event log**.

### Fixed

- Editing or parsing a typed task keeps its comments and Tasks plugin dates and repeats (`📅 2026-12-20`, `🔁 every week`).
- A repeating task is not added twice when the Tasks plugin has already added it.
- Unticking a subtask and ticking it again straight away works.
- A new checkbox also moves to the Queue when you leave its line without pressing Enter, or when you turn existing text into a checkbox. Before, it stayed in the note.
- Wins, the event log and settings no longer overwrite each other when two devices sync one vault. Every device needs 5.3.0.
- Tasks typed quickly one after another all move, and `- []` is read as a checkbox.

## 5.2.0

If you are upgrading from 3.1, read the first section. These changes affect how your notes behave.

### Changes to existing behaviour

- The minimum Obsidian version is now **1.4.0**.
- The **Undo last rollover** command is gone. After a rollover or a move, the notice shows an **Undo** link instead. The link stays for about 8 seconds, so the two-minute undo window from 3.x no longer applies.
- Journal View is no longer supported. The plugin has no Journal View handling.
- Rollover to today, Rollover to-dos from the past week and Automatic rollover now write to the **Task file** when one is set. It is set by default to `RolloverPlus/Tasks.md`, which is created on first use. To keep the old behaviour, clear the **Task file** setting. Today's daily note then has to exist before a rollover to today.
- Checkboxes you type in a note move to the task file by default (**Move new checkboxes to the queue** is on). To keep them in the note, turn that setting off, or clear the **Task file** setting so they stay under today's Tasks heading.
- Scheduled tasks are held. A task with `[scheduled:: date]` stays where it is until that day, is not rolled over early, and does not show in the Queue before then. Turn off **Hold scheduled tasks** to get the old behaviour.
- **Commas make subtasks** is on by default. A typed task with a comma is split, so `buy eggs, milk` becomes the task `buy eggs` with the subtask `milk`. Turn the setting off to keep commas as they are.
- Dates, phrases and `!` priorities in typed tasks are converted when you press Enter. Turn off **Dates and priority in typed tasks** to keep the text as typed.
- **Record events** is on by default, and events are stored in the plugin's data.

### Added

- A `rollover-plus` code block that shows a **Queue** of open tasks and a **Wins** list of tasks finished today. The number of tasks shown is set by `limit:` in the block, or by **Visible tasks**.
- Typed dates in English, Russian, Ukrainian, Polish and Hebrew, such as `@tomorrow`, `next friday` or `через 3 дня`.
- Typed priority with `!`, `!!` and `!!!`, and repeating tasks with `@daily` or `every monday`. A finished repeating task adds its next occurrence below.
- `[priority::]` ordering for rolled-over tasks and the Queue (**Most important first**).
- **Export event log (JSON)** command, which writes the event log to the **Export folder**.
- Settings for **Task file**, **Visible tasks**, **Capture from folders** and **Export folder**.

## 3.1.0

- Add an **Automatic rollover source** setting with **Yesterday** (the default, unchanged behavior) and **Past week**, which collects from the seven most recent earlier daily notes when today's note opens.

## 3.0.0

- Roll over every unfinished task line the selection touches, including lines that are only partly selected and selections that span several tasks. Previously the command refused a selection with more than one task.
- Show **Send selection to tomorrow** in the editor menu whenever the selection contains a task, not only when it contains exactly one.
- Make the command work inside Journal View without changing that plugin. The command palette no longer loses the day's editor when it takes focus, and pending Journal View edits are saved before tasks move.
- Keep **Undo last rollover** safe in editors that show only the note body. The full source note, including frontmatter and a hidden daily-note title, is captured before the move and restored on undo.

## 2.3.0

- Restore **Automatic rollover on daily note open**, using the preference key from Rollover Daily Todos. Enable it in settings to run when today's note opens or is already open at startup.
- Automatic rollover looks up yesterday's exact note directly, even when the manual source is set to Past week. It uses the existing heading, move/copy, task-child, cleanup, and undo behavior.
- Remember completed automatic rollovers across reopens and restarts to avoid duplicate copies. Keep partial moves undoable without repeating them automatically.
- Rename the selection command to **Send selection to tomorrow** and add it to the editor's right-click menu for an unfinished task. Keep the command ID so existing hotkeys work.
- Allow selecting a parent task and its children together without treating the children as separate selected tasks.

## 2.2.0

- Add **Rollover to-dos from the past week**, collecting from the seven most recent daily notes before today, even when dates are missing.
- Add a **Rollover to today source** dropdown with **Yesterday** and **Past week**. Choosing Past week gives the regular command the seven-note behavior and disables the separate past-week command.
- Use the existing rollover filters and move/copy settings for both commands. Save today's note once, and keep one undo for the entire batch, including completed writes after a partial failure.
- Ignore frontmatter and fenced code examples when finding tasks and headings.
- Prevent outdated or expired undo confirmations from restoring an earlier operation, and block undo while rollover is running.
- Use the active app instance, honor Periodic Notes when enabled, and keep source tasks if a configured template cannot be read.
- Remove unused periodic-note helpers and legacy task-removal paths. Collect daily-note dates in one pass and retain only the requested recent notes when selecting sources.
- Add repeatable regression checks, official Obsidian lint checks, and a GitHub checks workflow.
