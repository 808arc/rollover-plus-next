// What only this device decides: the LLM command, address and key, and which programs may run here.
// None of it is in data.json, so a synced file from another device cannot change which program is started.
import { Modal, Platform } from "obsidian";
import { DEFAULTS } from "./defaults";

export const DEVICE_ONLY = ["llmCliCommand", "llmEndpoint", "llmApiKey"];
const DEVICE_KEY = "rollover-plus-next-device";

// data.json without what stays on this device.
export const withoutDevice = (settings) => Object.fromEntries(Object.entries(settings).filter(([k]) => !DEVICE_ONLY.includes(k)));

// The full path of the program `command` starts, or null if there is none.
export function resolveCommand(command) {
  if (!Platform.isDesktop) return null;
  if (!Platform.isDesktopApp) return null;
  // Loaded only here, behind the desktop checks above: mobile has no Node.
  // eslint-disable-next-line @typescript-eslint/no-require-imports, no-undef -- Obsidian runs plugins as CommonJS
  const fs = require("fs"), path = require("path");
  const name = String(command || "").trim();
  if (!name) return null;
  const isFile = (p) => { try { return fs.statSync(p).isFile(); } catch { return false; } };
  const { env, platform } = window.process;
  const exts = platform === "win32" && !path.extname(name) ? ["", ...(env.PATHEXT || ".EXE;.CMD;.BAT;.COM").split(";").filter(Boolean)] : [""];
  const dirs = /[/\\]/.test(name) ? [""] : (env.PATH || env.Path || "").split(path.delimiter).filter(Boolean);
  for (const dir of dirs) {
    for (const ext of exts) {
      const file = path.resolve(dir, name + ext);
      if (isFile(file)) return file;
    }
  }
  return null;
}

class ApproveModal extends Modal {
  constructor(app, file, done) { super(app); this.file = file; this.done = done; }
  onOpen() {
    this.titleEl?.setText("Run this program?");
    const el = this.contentEl;
    el.createEl("p", { text: "This plugin is about to start this program for the LLM, on this device:" });
    el.createEl("pre").createEl("code", { text: this.file });
    el.createEl("p", { text: "Allow it only if you set it up yourself. You are asked again when the path changes." });
    const row = el.createDiv({ cls: "modal-button-container" });
    row.createEl("button", { text: "Cancel" }).addEventListener("click", () => this.answer(false));
    row.createEl("button", { text: "Run", cls: "mod-warning" }).addEventListener("click", () => this.answer(true));
  }
  answer(yes) {
    const done = this.done;
    this.done = null;
    done?.(yes);
    this.close();
  }
  onClose() {
    this.contentEl.empty();
    this.answer(false); // closed without a choice
  }
}

export const withDevice = (Base) => class extends Base {
  deviceStore() {
    const app = this.app;
    if (app.loadLocalStorage && app.saveLocalStorage) return { load: (k) => app.loadLocalStorage(k), save: (k, v) => app.saveLocalStorage(k, v) };
    return null; // Obsidian before 1.8.7: still kept in data.json, but never taken over from a sync while running
  }

  // Takes this device's values; the first time, the ones data.json had (they leave it with the next save).
  loadDevice(saved = {}) {
    const store = this.deviceStore();
    let local = store?.load(DEVICE_KEY);
    const first = !local || typeof local !== "object";
    if (first) local = Object.fromEntries(DEVICE_ONLY.map((k) => [k, this.settings[k]]));
    this.device = { ...local, approved: Array.isArray(local.approved) ? local.approved.filter((p) => typeof p === "string") : [] };
    for (const k of DEVICE_ONLY) this.settings[k] = typeof local[k] === "string" ? local[k] : DEFAULTS[k];
    if (first) this.keepDevice();
    if (this.deviceStore() && DEVICE_ONLY.some((k) => k in saved)) this.saveSoon(); // out of data.json
  }

  keepDevice() {
    if (!this.device) return;
    for (const k of DEVICE_ONLY) this.device[k] = this.settings[k];
    try { this.deviceStore()?.save(DEVICE_KEY, this.device); }
    catch (error) { console.warn("Rollover Plus Next: device settings not saved", error); }
  }

  // True once the person agreed to run `file` on this device. Asks once per path; requests made meanwhile wait for the answer.
  async allowProgram(file) {
    if (this.device?.approved.includes(file)) return true;
    this.asking ||= new Map();
    if (!this.asking.has(file)) {
      this.asking.set(file, new Promise((resolve) => new ApproveModal(this.app, file, resolve).open()).then((yes) => {
        if (yes) {
          this.asking.delete(file);
          this.device.approved = [...this.device.approved.filter((p) => p !== file), file];
          this.keepDevice();
        } else {
          window.setTimeout(() => this.asking.delete(file), 60000); // background requests must not ask again right away
        }
        return yes;
      }));
    }
    return this.asking.get(file);
  }
};
