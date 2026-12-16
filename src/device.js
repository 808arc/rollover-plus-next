// What only this device decides: the LLM command, address and key, and which programs may run here.
// None of it is in data.json, so a synced file from another device cannot change which program is started.
import { Modal, Platform } from "obsidian";
import { DEFAULTS } from "./defaults";
import { checkEndpoint } from "./endpoint";

// llmApiKeys: {provider: key}, each key only ever sent to its own provider. llmEndpointFor: the provider llmEndpoint was set for.
// llmApiKey: older versions kept one key for all providers, kept here only so it never goes back into data.json.
// llmParkedKey: that key, when no provider was chosen at the upgrade; the first provider picked in settings gets it.
export const DEVICE_ONLY = ["llmCliCommand", "llmEndpoint", "llmEndpointFor", "llmApiKeys", "llmApiKey", "llmParkedKey"];
const TEXT_ONLY = ["llmCliCommand", "llmEndpoint", "llmParkedKey"];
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
  const exts = platform === "win32" && !path.extname(name) ? [...(env.PATHEXT || ".COM;.EXE;.BAT;.CMD").split(";").filter(Boolean), ""] : [""];
  const dirs = /[/\\]/.test(name) ? [""] : (env.PATH || env.Path || "").split(path.delimiter).filter(Boolean);
  for (const dir of dirs) {
    for (const ext of exts) {
      const file = path.resolve(dir, name + ext);
      if (isFile(file)) return fs.realpathSync(file); // a link is approved for where it points
    }
  }
  return null;
}

// Asks one yes/no question; closing the window counts as no.
class AskModal extends Modal {
  constructor(app, { title, before, code, after, yes }, done) { super(app); Object.assign(this, { title, before, code, after, yes, done }); }
  onOpen() {
    this.titleEl?.setText(this.title);
    const el = this.contentEl;
    el.createEl("p", { text: this.before });
    el.createEl("pre").createEl("code", { text: this.code });
    el.createEl("p", { text: this.after });
    const row = el.createDiv({ cls: "modal-button-container" });
    row.createEl("button", { text: "Cancel" }).addEventListener("click", () => this.answer(false));
    row.createEl("button", { text: this.yes, cls: "mod-warning" }).addEventListener("click", () => this.answer(true));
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
const ask = (app, question) => new Promise((resolve) => new AskModal(app, question, resolve).open());
// {provider: key} with text keys only, as own properties (a provider named __proto__ stays a plain entry).
export const keysOf = (keys) => Object.fromEntries(Object.entries(keys && typeof keys === "object" ? keys : {}).filter(([, v]) => typeof v === "string" && v));
// The key that may go to `provider`: its own, or none.
export const keyFor = (keys, provider) => (keys && Object.hasOwn(keys, provider) && typeof keys[provider] === "string" ? keys[provider] : "");
const hostOf = (url) => { try { return new URL(url).host; } catch { return String(url); } };

export const withDevice = (Base) => class extends Base {
  deviceStore() {
    const app = this.app;
    if (app.loadLocalStorage && app.saveLocalStorage) return { load: (k) => app.loadLocalStorage(k), save: (k, v) => app.saveLocalStorage(k, v) };
    return null; // Obsidian before 1.8.7: still kept in data.json, but never taken over from a sync while running
  }

  // Takes this device's values. The first time, the ones data.json had (they leave it with the next save);
  // an address that is not a provider's own waits until the person confirms it (`pendingEndpoint`), for the provider chosen then (`pendingFor`).
  // `preset`: the chosen provider's own address; none for offline.
  loadDevice(saved = {}, preset = "") {
    const store = this.deviceStore();
    let local = store?.load(DEVICE_KEY);
    const first = !local || typeof local !== "object";
    if (first) {
      local = Object.fromEntries(DEVICE_ONLY.map((k) => [k, this.settings[k]]));
      const endpoint = local.llmEndpoint;
      if (typeof endpoint === "string" && endpoint && endpoint !== preset) Object.assign(local, { llmEndpoint: "", pendingEndpoint: endpoint, pendingFor: this.settings.llmProvider });
      delete local.llmEndpointFor; // data.json does not say which provider an address is for: the one it was checked against is
    }
    this.device = { ...local, approved: Array.isArray(local.approved) ? local.approved.filter((p) => typeof p === "string") : [] };
    for (const k of TEXT_ONLY) this.settings[k] = typeof local[k] === "string" ? local[k] : DEFAULTS[k];
    const provider = this.settings.llmProvider;
    if (typeof this.device.pendingEndpoint !== "string") delete this.device.pendingEndpoint;
    else if (typeof this.device.pendingFor !== "string") this.device.pendingFor = provider; // waiting since before SEC-02
    // Older versions had one key for every provider: it stays with the provider chosen now, the others start empty.
    // With none chosen (offline), it waits for the first provider the person picks.
    const shared = typeof local.llmApiKey === "string" ? local.llmApiKey : "";
    const keys = keysOf(local.llmApiKeys);
    if (shared && !preset) this.settings.llmParkedKey ||= shared;
    this.settings.llmApiKeys = shared && preset && !Object.hasOwn(keys, provider) ? keysOf(Object.fromEntries([...Object.entries(keys), [provider, shared]])) : keys;
    // Older versions set the address for the provider chosen then, which is the one chosen now.
    this.settings.llmEndpointFor = typeof local.llmEndpointFor === "string" ? local.llmEndpointFor : provider;
    delete this.settings.llmApiKey;
    this.denied = new Set(); // programs refused in this session
    if (first || "llmApiKey" in local || typeof local.llmEndpointFor !== "string" || local.pendingFor !== this.device.pendingFor) this.keepDevice();
    if (this.deviceStore() && DEVICE_ONLY.some((k) => k in saved)) this.saveSoon(); // out of data.json
  }

  // What data.json holds while this device cannot keep its own values: the settings as they were, a waiting address included.
  deviceFallback() {
    return { ...this.settings, ...(this.device?.pendingEndpoint && !this.settings.llmEndpoint && { llmEndpoint: this.device.pendingEndpoint }) };
  }

  // Saves this device's values. True only if they can be read back, so data.json keeps them otherwise.
  keepDevice() {
    if (!this.device) return false;
    if (this.device.llmCliCommand !== this.settings.llmCliCommand) this.denied?.clear(); // a new command may be asked about again
    if (this.settings.llmEndpoint) { delete this.device.pendingEndpoint; delete this.device.pendingFor; } // typed by hand
    for (const k of DEVICE_ONLY) this.device[k] = this.settings[k];
    const store = this.deviceStore();
    if (!store) return false;
    try {
      store.save(DEVICE_KEY, this.device);
      return JSON.stringify(store.load(DEVICE_KEY)) === JSON.stringify(this.device);
    } catch (error) {
      console.warn("Rollover Plus Next: device settings not saved", error); // storage full
      return false;
    }
  }

  // An address taken over from data.json is used only once the person agrees; until then nothing is sent.
  // It is for the provider chosen when it came; another provider never uses it, so it is not asked about then.
  // labelOf: provider id → name shown in the question.
  async confirmEndpoint(labelOf = (id) => id) {
    const url = this.device?.pendingEndpoint;
    const id = this.device?.pendingFor;
    if (!url || id !== this.settings.llmProvider) return;
    const refused = checkEndpoint(url);
    this.askingEndpoint ||= ask(this.app, {
      title: `Use this address for ${labelOf(id)}?`, yes: "Use it", code: `${hostOf(url)}\n${url}`,
      before: `The ${labelOf(id)} address below came from the synced plugin data, not from this device. Task text and your ${labelOf(id)} API key are sent to it.`,
      after: `${refused.ok ? "" : `It will not be used even if you agree: ${refused.reason}. `}Use it only if you set it up yourself. Cancel goes back to the provider's own address.`,
    }).then((yes) => {
      if (yes) Object.assign(this.settings, { llmEndpoint: url, llmEndpointFor: id });
      delete this.device.pendingEndpoint;
      delete this.device.pendingFor;
      this.askingEndpoint = null;
      this.keepDevice();
    });
    await this.askingEndpoint;
  }

  // True once the person agreed to run `file` on this device. Asks once per path; requests made meanwhile wait for the answer.
  // A refusal holds for this session, until the command setting changes.
  async allowProgram(file) {
    if (this.device?.approved.includes(file)) return true;
    if (this.denied?.has(file)) return false;
    this.asking ||= new Map();
    if (!this.asking.has(file)) {
      this.asking.set(file, ask(this.app, {
        title: "Run this program?", yes: "Run", code: file,
        before: "This plugin is about to start this program for the LLM, on this device:",
        after: "Allow it only if you set it up yourself. You are asked again when the path changes.",
      }).then((yes) => {
        this.asking.delete(file);
        if (yes) {
          this.device.approved = [...this.device.approved.filter((p) => p !== file), file];
          this.keepDevice();
        } else {
          this.denied.add(file);
        }
        return yes;
      }));
    }
    return this.asking.get(file);
  }
};
