# LLM (optional)

[Back to the README](../../README.md)

An LLM is an AI model that reads and writes text. The plugin works without one. It is **off by default**, and while it is off the plugin sends nothing over the network.

- [What it adds](#what-it-adds)
- [Turn it on](#turn-it-on)
- [What is sent](#what-is-sent)
- [Claude Code or Google Antigravity](#claude-code-or-google-antigravity)
- [Change the sorting rules](#change-the-sorting-rules)

## What it adds

- **New tasks** get a priority and a result text for Wins, if you did not write them yourself.
- **Wins** get two to four words about what got better, such as "Health improved" or "Secured big financial goal", and a second line when you click them. This is based on the task's tags in Trail, how often you did it and the names of its finished subtasks, so a short task such as "buy" is understood too. You can choose the style in **Win tone**. If you wrote a result in `%%fx: ...%%`, it stays.
- **[Trail](trail.md)** gets tags, actions, links between tasks, short labels and names in your language. It also finds duplicates that are written differently.

Your task is saved first, and the LLM's part is added when it arrives. A slow or failed request does not change your task. After two minutes without an answer, the plugin gives up.

For tasks and wins from before you turned it on, run [**Regenerate… > Fill in what's missing**](trail.md#regenerate) in Trail.

## Turn it on

1. In **Settings > Rollover Plus Next**, turn on **Use an LLM**.
2. Choose a **Provider**. Its address and model are filled in.
3. Enter your **API key**, if the provider needs one.

| Provider | Runs | Model filled in |
|---|---|---|
| Anthropic Claude API | Online | `claude-haiku-5-5` |
| Google Gemini API | Online | `gemini-3.8-flash` |
| OpenAI API | Online | `gpt-4o-mini` |
| OpenRouter | Online | `anthropic/claude-haiku-5.5` |
| Local Ollama / llama.cpp | On your computer | `gemma3:4b` |
| Claude Code (local bridge) | Through a bridge you run on your computer | `claude-sonnet-5-5` |
| Google Antigravity (local bridge) | Through a bridge you run on your computer | `gemini-3.8-flash` |
| Custom OpenAI-compatible | At the address you enter | `local-model` |

Online providers may charge you for use. **Regenerate…** and **Rename everything** can send many requests.

## What is sent

Only when **Use an LLM** is on and a provider is chosen, and only to that provider:

| When | What is sent |
|---|---|
| You type or capture a task | The task text and today's date, unless the task already has a priority and a result |
| You finish a task | The task text and its tags. A repeated task keeps the text it has, and is not sent again. |
| The plugin looks for duplicates | Your tags, and the text of up to 300 tasks |
| You press **Regenerate…** | The tasks and wins it covers, and up to 300 tasks in total to find links between them |
| You press **Rename everything** | The names in Trail: tags, actions and task labels. With a language other than English, new names are sent as they appear. |

Requests that sort tasks also contain the names of your tags, so that the LLM can use them again, and your **Graph prompt**. Other text in your notes is not sent.

To stop sending finished tasks, turn off **Win phrases**. To stop everything, turn off **Use an LLM**.

**Your API key** stays on this device and is not synced. On Obsidian 1.11.4 or later it is encrypted in Obsidian's secret storage. On older versions it is plain text on this device, and a message tells you so once. Before Obsidian 1.8.7 it is plain text in the plugin's `data.json`: be careful if you sync or share the `.obsidian` folder.

A key found in the synced `data.json` is used only after you confirm it. You see its last four characters. **Use it** keeps it, **Remove** takes it off this device. If you close the window, requests go without that key and you are asked again after a few minutes.

If this device already has a key and the synced `data.json` holds a different one (for example, one you entered in an earlier version of the plugin), you are asked **Replace this device's API key?** instead. Both keys are shown by their last four characters. This device's key stays in use until you choose **Replace**.

## Claude Code or Google Antigravity

These providers go through a local HTTP bridge that you run yourself and that accepts OpenAI-style chat requests. The address is filled in (`127.0.0.1:8787` for Claude Code, `127.0.0.1:8899` for Google Antigravity); change **Address** if your bridge listens elsewhere. A phone can use it only if it can reach that address.

The plugin no longer starts these programs itself: the command-line bridge was removed for safety. If you used it, the plugin switched you to the local HTTP bridge and told you once. You can also choose Anthropic or an OpenAI-compatible provider instead.

Both programs use an online service, so your task text leaves your computer.

## Change the sorting rules

**Graph prompt** holds the rules for sorting tasks into areas, expenses and tags. You can change the text. The arrow next to it brings the built-in rules back.

The list of areas and the form of the answer are always added, so your rules cannot add new areas. To use new rules for older tasks, choose **Redo tags and links** in Trail.

The plugin checks every answer. If an answer about tags breaks the rules, it is sent back once. What is still wrong is not used.
