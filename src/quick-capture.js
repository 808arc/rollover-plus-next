// "Quick capture task": one line from anywhere, straight into the queue.
import { Modal, moment } from "obsidian";
import { count, isoOf } from "./defaults";
import { parseLine } from "./markdown";
import { detectCommand } from "./commands";

class CaptureModal extends Modal {
  constructor(app, onSubmit, value = "") { super(app); this.onSubmit = onSubmit; this.value = value; }
  onOpen() {
    this.titleEl?.setText("Quick capture task");
    const input = this.contentEl.createEl("input", { type: "text", cls: "rp-capture", attr: { placeholder: "Call Anna tomorrow !!", "aria-label": "Task", enterkeyhint: "done" } });
    input.value = this.value;
    input.addEventListener("keydown", (e) => {
      if (e.key !== "Enter" || e.isComposing) return;
      e.preventDefault();
      this.close();
      this.onSubmit(input.value);
    });
    input.focus();
  }
  onClose() { this.contentEl.empty(); }
}

export const withQuickCapture = (Base) => class extends Base {
  registerQuickCapture() {
    this.addCommand({
      id: "quick-capture", name: "Quick capture task",
      callback: () => this.openQuickCapture(),
    });
  }

  openQuickCapture(value = "") {
    new CaptureModal(this.app, (text) => void this.run("Quick capture", () => this.quickCapture(text)), value).open();
  }

  // Reads the same dates, priorities, commas and commands as a checkbox typed in a note.
  async quickCapture(raw) {
    const s = this.settings, today = isoOf();
    const text = raw.replace(/^\s*(?:[-*+]\s+)?(?:\[.?\]\s+)?/u, "").trim();
    if (!text) return;
    const command = s.futureCommands && detectCommand(text, today, s.dateLanguages);
    const { target, asked } = command ? await this.commandTarget(command, await this.heldTasks()) : {};
    if (asked && !target) return this.openQuickCapture(raw); // the list was closed: the typed text comes back, as in a note
    if (target) {
      const change = await this.editLine(target.file, target, [this.commandLine(target, command)]);
      if (change) this.commandDone(target, command, [change]);
      return this.refresh();
    }
    const typed = this.typedBlock(parseLine(`- [ ] ${text}`, 0, s.doneStatusMarkers), today);
    const file = (await this.queueFile()) || (await this.ensureDailyNote(moment()));
    const change = await this.addTasks(file, typed.block, { mergeParent: typed.subs.length > 0 });
    if (change.merged) {
      for (const sub of typed.subs) this.log("created", { key: sub.toLowerCase(), title: sub }, file, { parent: typed.key });
      this.notify(`Added ${count(typed.subs.length, "subtask")} to ${typed.title}`, [change]);
      this.refresh();
      return;
    }
    this.logCreated(typed, file, null);
    this.notify(typed.held ? `Held until ${typed.scheduled}: ${typed.title}` : `Added: ${typed.title}`, [change]);
    this.refresh();
    if (this.llm.enabled) void this.labelTask(null, {}, file, typed.block[0]).catch((error) => console.error("Rollover Plus Next: label failed", error));
  }
};
