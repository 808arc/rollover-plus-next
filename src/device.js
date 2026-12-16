// What only this device decides: the LLM address and key.
// None of it is in data.json, so a synced file from another device cannot change where task text and keys go.
// Keys are kept in Obsidian's secret storage where it has one (1.11.4+); otherwise in this device's store, unencrypted.
import { Modal, Notice } from "obsidian";
import { DEFAULTS } from "./defaults";
import { checkEndpoint } from "./endpoint";

// llmApiKeys: {provider: key}, each key only ever sent to its own provider. llmEndpointFor: the provider llmEndpoint was set for.
// llmApiKey: older versions kept one key for all providers, kept here only so it never goes back into data.json.
// llmParkedKey: that key, when no provider was chosen at the upgrade; the first provider picked in settings gets it.
export const DEVICE_ONLY = ["llmEndpoint", "llmEndpointFor", "llmApiKeys", "llmApiKey", "llmParkedKey"];
const TEXT_ONLY = ["llmEndpoint", "llmParkedKey"];
// Settings of the command-line bridge, removed in SEC-07. Dropped wherever they turn up: data.json, a sync, this device.
export const RETIRED = ["llmBridgeMode", "llmCliCommand"];
const RETIRED_DEVICE = ["llmCliCommand", "approved"]; // the command and the programs approved to run
const DEVICE_KEY = "rollover-plus-next-device";

// Secrets are named rollover-plus-next-<tag>-<name>; Obsidian takes lowercase letters, digits and dashes only.
// The tag is this vault's, kept in the device record, in case Obsidian shares one secret storage between vaults.
const ID = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const secretId = (tag, name) => (ID.test(`${tag}-${name}`) ? `rollover-plus-next-${tag}-${name}` : "");
const newTag = () => Math.random().toString(36).slice(2, 10) || "vault"; // a name, not a secret
const PARKED = "parked-key";
const keyName = (provider) => `key-${provider}`;

const without = (o, keys) => Object.fromEntries(Object.entries(o).filter(([k]) => !keys.includes(k)));
// data.json without what stays on this device, also out of the 1.0 `settings` block that is saved back with it.
export const withoutDevice = (settings) => {
  const out = without(settings, DEVICE_ONLY);
  if (out.settings && typeof out.settings === "object") out.settings = without(out.settings, [...DEVICE_ONLY, ...RETIRED]);
  return out;
};

// Asks one yes/no question. Closing the window answers `closed`: no, unless the question says otherwise.
// calm: the yes button is the usual one, not the red warning one.
class AskModal extends Modal {
  constructor(app, { title, before, code, after, yes, no = "Cancel", calm = false, closed = false }, done) {
    super(app);
    Object.assign(this, { title, before, code, after, yes, no, calm, closed, done });
  }
  onOpen() {
    this.titleEl?.setText(this.title);
    const el = this.contentEl;
    el.createEl("p", { text: this.before });
    if (this.code) el.createEl("pre").createEl("code", { text: this.code });
    if (this.after) el.createEl("p", { text: this.after });
    const row = el.createDiv({ cls: "modal-button-container" });
    row.createEl("button", { text: this.no }).addEventListener("click", () => this.answer(false));
    row.createEl("button", { text: this.yes, cls: this.calm ? "mod-cta" : "mod-warning" }).addEventListener("click", () => this.answer(true));
  }
  answer(yes) {
    const done = this.done;
    this.done = null;
    done?.(yes);
    this.close();
  }
  onClose() {
    this.contentEl.empty();
    this.answer(this.closed); // closed without a choice
  }
}
const ask = (app, question) => new Promise((resolve) => new AskModal(app, question, resolve).open());
// {provider: key} with text keys only, as own properties (a provider named __proto__ stays a plain entry).
export const keysOf = (keys) => Object.fromEntries(Object.entries(keys && typeof keys === "object" ? keys : {}).filter(([, v]) => typeof v === "string" && v));
// The key that may go to `provider`: its own, or none.
export const keyFor = (keys, provider) => (keys && Object.hasOwn(keys, provider) && typeof keys[provider] === "string" ? keys[provider] : "");
const hostOf = (url) => { try { return new URL(url).host; } catch { return String(url); } };
const withKey = (keys, provider, key) => keysOf(Object.fromEntries([...Object.entries(keysOf(keys)), [provider, key]]));
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

export const withDevice = (Base) => class extends Base {
  deviceStore() {
    const app = this.app;
    if (app.loadLocalStorage && app.saveLocalStorage) return { load: (k) => app.loadLocalStorage(k), save: (k, v) => app.saveLocalStorage(k, v) };
    return null; // Obsidian before 1.8.7: still kept in data.json, but never taken over from a sync while running
  }

  // Obsidian's secret storage (1.11.4+), or null.
  secretStore() {
    const secrets = this.app.secretStorage;
    return secrets && typeof secrets.getSecret === "function" && typeof secrets.setSecret === "function" ? secrets : null;
  }

  // Where API keys are kept: "secret" (Obsidian's secret storage), "device" (this device, unencrypted), "synced" (data.json).
  keyHome() {
    if (!this.deviceStore()) return "synced";
    return this.secretStore() ? "secret" : "device";
  }

  // A secret by name; "" when there is none or it cannot be read. An unreadable one stays listed in the record (sealed).
  readSecret(tag, name) {
    const id = typeof tag === "string" && secretId(tag, name);
    try { const v = id && this.secretStore()?.getSecret(id); return typeof v === "string" ? v : ""; }
    catch { return ""; }
  }

  // Writes a secret; true only if it reads back the same.
  writeSecret(tag, name, value) {
    const id = secretId(tag, name), secrets = this.secretStore();
    if (!id || !secrets) return false;
    try {
      secrets.setSecret(id, value);
      return (secrets.getSecret(id) || "") === value;
    } catch (error) {
      console.warn("Rollover Plus Next: secret not saved", error);
      return false;
    }
  }

  // The device record as stored: each key that reads back from the secret storage is left out of it.
  // secretKeys: providers whose key is a secret; secretParked: the parked key is.
  // A listed secret that is not in memory may just not have been readable this session: it stays, untouched.
  // Only one the person cleared (clearedKeys, parkedCleared) is emptied, and leaves the list once that worked.
  sealed(device) {
    const record = { ...device };
    if (!this.secretStore()) return record; // stays as it was; keys already in secrets come back with a newer Obsidian
    const tag = typeof device.secretTag === "string" && ID.test(device.secretTag) ? device.secretTag : newTag();
    const listed = Array.isArray(device.secretKeys) ? device.secretKeys : [];
    const cleared = Array.isArray(device.clearedKeys) ? device.clearedKeys : [];
    const plain = {}, inSecrets = [], stillCleared = [];
    for (const [provider, key] of Object.entries(keysOf(device.llmApiKeys))) {
      if (this.writeSecret(tag, keyName(provider), key)) inSecrets.push(provider);
      else plain[provider] = key;
    }
    for (const provider of listed) {
      if (inSecrets.includes(provider)) continue;
      if (!cleared.includes(provider)) inSecrets.push(provider); // not read this session: kept as it is
      else if (!this.writeSecret(tag, keyName(provider), "")) { inSecrets.push(provider); stillCleared.push(provider); }
    }
    const parked = typeof device.llmParkedKey === "string" ? device.llmParkedKey : "";
    let secretParked = Boolean(parked) && this.writeSecret(tag, PARKED, parked);
    let parkedCleared = false;
    if (!parked && device.secretParked) {
      secretParked = !device.parkedCleared || !this.writeSecret(tag, PARKED, "");
      parkedCleared = secretParked && Boolean(device.parkedCleared);
    }
    return {
      ...record, secretTag: tag, llmApiKeys: plain, secretKeys: inSecrets, clearedKeys: stillCleared,
      llmParkedKey: secretParked && parked ? "" : parked, secretParked, parkedCleared,
    };
  }

  // The device record with the keys from the secret storage put back. A key also in the record is newer (typed on an older Obsidian).
  // A key the person cleared is not read back, even if its secret could not be emptied yet.
  unsealed(record) {
    const tag = record.secretTag;
    const cleared = Array.isArray(record.clearedKeys) ? record.clearedKeys : [];
    const listed = (Array.isArray(record.secretKeys) ? record.secretKeys : []).filter((p) => !cleared.includes(p));
    const fromSecrets = Object.fromEntries(listed.map((p) => [p, this.readSecret(tag, keyName(p))]));
    const parked = typeof record.llmParkedKey === "string" && record.llmParkedKey ? record.llmParkedKey
      : record.secretParked && !record.parkedCleared ? this.readSecret(tag, PARKED) : "";
    return { ...record, llmApiKeys: keysOf({ ...keysOf(fromSecrets), ...keysOf(record.llmApiKeys) }), llmParkedKey: parked };
  }

  // Takes this device's values. The first time, the ones data.json had (they leave it with the next save);
  // an address that is not a provider's own waits until the person confirms it (`pendingEndpoint`), for the provider chosen then (`pendingFor`).
  // `preset`: the chosen provider's own address; none for offline.
  loadDevice(saved = {}, preset = "") {
    const store = this.deviceStore();
    const raw = store?.load(DEVICE_KEY);
    const first = !raw || typeof raw !== "object";
    let local = first ? null : this.unsealed(raw);
    if (first) {
      local = Object.fromEntries(DEVICE_ONLY.map((k) => [k, this.settings[k]]));
      const legacy = saved.settings?.llmApiKey; // 1.0 kept it in its settings block; 5.3 to 5.6 copied it out, newer ones did not
      if (!(typeof local.llmApiKey === "string" && local.llmApiKey) && typeof legacy === "string") local.llmApiKey = legacy;
      const endpoint = local.llmEndpoint;
      if (typeof endpoint === "string" && endpoint && endpoint !== preset) Object.assign(local, { llmEndpoint: "", pendingEndpoint: endpoint, pendingFor: this.settings.llmProvider });
      delete local.llmEndpointFor; // data.json does not say which provider an address is for: the one it was checked against is
    }
    const retired = RETIRED_DEVICE.some((k) => k in local);
    this.device = Object.fromEntries(Object.entries(local).filter(([k]) => !RETIRED_DEVICE.includes(k)));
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
    // Keys found in synced data.json: anyone who can write that file could have put them there. Each is used only once
    // the person agrees (confirmKey). Before 1.8.7 data.json is where this device keeps them, so they are not asked about.
    if (first && store) {
      this.device.unconfirmedKeys = Object.keys(this.settings.llmApiKeys);
      this.device.parkedUnconfirmed = Boolean(this.settings.llmParkedKey);
    }
    const plain = !first && this.secretStore() // keys to move into secrets, or cleared ones to empty there
      && (Object.keys(keysOf(raw.llmApiKeys)).length || raw.llmParkedKey || raw.clearedKeys?.length || (raw.parkedCleared && raw.secretParked));
    if (retired || first || plain || "llmApiKey" in local || typeof local.llmEndpointFor !== "string" || local.pendingFor !== this.device.pendingFor) this.keepDevice();
    if (this.deviceStore() && DEVICE_ONLY.some((k) => k in saved)) this.saveSoon(); // out of data.json
  }

  // What data.json holds while this device cannot keep its own values: the settings as they were, a waiting address included.
  deviceFallback() {
    return { ...this.settings, ...(this.device?.pendingEndpoint && !this.settings.llmEndpoint && { llmEndpoint: this.device.pendingEndpoint }) };
  }

  // Saves this device's values. True only if they can be read back, so data.json keeps them otherwise.
  keepDevice() {
    if (!this.device) return false;
    if (this.settings.llmEndpoint) { delete this.device.pendingEndpoint; delete this.device.pendingFor; } // typed by hand
    for (const k of DEVICE_ONLY) this.device[k] = this.settings[k];
    this.warnPlainKeys();
    const store = this.deviceStore();
    if (!store) return false;
    try {
      const record = this.sealed(this.device); // secrets first: the plain copy leaves only with a record that reads back
      store.save(DEVICE_KEY, record);
      if (!same(store.load(DEVICE_KEY), record)) return false;
      if ("secretTag" in record) {
        const { secretTag, secretKeys, clearedKeys, secretParked, parkedCleared } = record;
        Object.assign(this.device, { secretTag, secretKeys, clearedKeys, secretParked, parkedCleared });
      }
      return true;
    } catch (error) {
      console.warn("Rollover Plus Next: device settings not saved", error); // storage full
      return false;
    }
  }

  // Once per device (per session before 1.8.7): keys are kept unencrypted when Obsidian has no secret storage.
  warnPlainKeys() {
    const home = this.keyHome();
    if (home === "secret" || this.device.plainKeysWarned || (home === "synced" && !this.settings.llm)) return;
    if (!Object.keys(keysOf(this.settings.llmApiKeys)).length && !this.settings.llmParkedKey) return;
    this.device.plainKeysWarned = true;
    new Notice(home === "synced"
      ? "Rollover Plus Next: Your LLM API key is saved unencrypted in the plugin's data.json, which syncs with the vault. Update Obsidian to keep it on this device only."
      : "Rollover Plus Next: Your LLM API key is saved unencrypted on this device. Update Obsidian to 1.11.4 or later to keep it in its secret storage.");
  }

  // This provider's key needs no question (any more).
  trustKey(provider) {
    if (this.device?.unconfirmedKeys) this.device.unconfirmedKeys = this.device.unconfirmedKeys.filter((p) => p !== provider);
  }

  // The person removed this provider's key: its secret is emptied with the next save, also if it was not readable now.
  clearKey(provider) {
    this.settings.llmApiKeys = keysOf(without(keysOf(this.settings.llmApiKeys), [provider]));
    this.trustKey(provider);
    if (this.device) this.device.clearedKeys = [...new Set([...(this.device.clearedKeys || []), provider])];
  }

  // What the API key field does with each change. A key from synced data.json stays unconfirmed while the person only edits it
  // (it still starts or ends as it did); a key typed into an emptied field, or a different one pasted over it, is theirs.
  // The key from synced data is remembered for the session, also after the field is emptied: put back (Ctrl+Z, a paste) or
  // only edited, it is asked about again.
  keyTyped(provider, value) {
    const s = this.settings, d = this.device;
    this.plantedKeys ||= {};
    if (d?.unconfirmedKeys?.includes(provider)) this.plantedKeys[provider] ||= keyFor(s.llmApiKeys, provider);
    if (!value) return this.clearKey(provider);
    if (d?.clearedKeys) d.clearedKeys = d.clearedKeys.filter((p) => p !== provider);
    const was = this.plantedKeys[provider];
    if (was && d) {
      const edited = value.startsWith(was.slice(0, -4)) || value.endsWith(was.slice(-4));
      if (!edited) this.trustKey(provider);
      else if (!d.unconfirmedKeys?.includes(provider)) d.unconfirmedKeys = [...(d.unconfirmedKeys || []), provider];
    }
    s.llmApiKeys = withKey(s.llmApiKeys, provider, value);
  }

  // The key from before SEC-02 goes to the first provider the person picks that has none. One from synced data.json still waits for a yes.
  giveParkedKey(provider) {
    const s = this.settings;
    if (!s.llmParkedKey || keyFor(s.llmApiKeys, provider)) return;
    s.llmApiKeys = withKey(s.llmApiKeys, provider, s.llmParkedKey);
    s.llmParkedKey = "";
    if (this.device?.secretParked) this.device.parkedCleared = true; // now under the provider
    if (this.device?.parkedUnconfirmed) this.device.unconfirmedKeys = [...(this.device.unconfirmedKeys || []), provider];
    if (this.device) this.device.parkedUnconfirmed = false;
  }

  // A key that came from synced data.json is used only once the person agrees; Remove takes it off this device.
  // Closing the window decides nothing: this request goes without the key, and the next one asks again.
  async confirmKey(labelOf = (id) => id) {
    const id = this.settings.llmProvider;
    if (!this.device?.unconfirmedKeys?.includes(id)) return;
    const key = keyFor(this.settings.llmApiKeys, id);
    if (!key) return this.trustKey(id);
    this.askingKey ||= ask(this.app, {
      title: "Use this API key?", yes: "Use it", no: "Remove", calm: true, closed: null,
      before: `This device found an API key for ${labelOf(id)} ending in ••••${key.slice(-4)} in the plugin's synced settings. `
        + "If you added it, use it. If you don't recognise it, remove it.",
    }).then((yes) => {
      if (yes === false && keyFor(this.settings.llmApiKeys, id) === key) this.clearKey(id);
      else if (yes) this.trustKey(id);
      this.askingKey = null;
      this.keepDevice();
    });
    await this.askingKey;
  }

  // An address taken over from data.json is used only once the person agrees; until then nothing is sent.
  // It is for the provider chosen when it came; another provider never uses it, so it is not asked about then.
  // labelOf: provider id → name shown in the question.
  // The key is confirmed after it, the same way (confirmKey).
  // Returns what one request uses, read at one moment: provider, its address set here (or "" for its own), model and key.
  // A key still unconfirmed then, for whichever provider is chosen by then, is left out.
  async confirmEndpoint(labelOf = (id) => id) {
    await this.confirmAddress(labelOf);
    await this.confirmKey(labelOf);
    const s = this.settings, provider = s.llmProvider;
    return {
      provider, model: s.llmModel,
      endpoint: s.llmEndpointFor === provider ? s.llmEndpoint : "",
      key: this.device?.unconfirmedKeys?.includes(provider) ? "" : keyFor(s.llmApiKeys, provider),
    };
  }

  async confirmAddress(labelOf) {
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

  // SEC-07: the command-line bridge is gone. Its settings leave data.json. Once per device (a synced data.json from an
  // older version may still say "cli"): a provider that used it goes on through its local HTTP bridge, and the person is told.
  // This device's address is changed only if it has none or had one for this same bridge provider.
  // provider: the chosen provider's {label, endpoint, bridge}.
  retireCliBridge(saved, provider) {
    for (const k of RETIRED) delete this.settings[k];
    if (this.device && !this.device.cliBridgeRetired) {
      const s = this.settings;
      if (saved.llmBridgeMode === "cli" && provider?.bridge) {
        if (!s.llmEndpoint || s.llmEndpointFor === s.llmProvider) Object.assign(s, { llmEndpoint: provider.endpoint, llmEndpointFor: s.llmProvider });
        const name = provider.label.replace(/\s*\(.*\)$/, "");
        if (s.llm) {
          new Notice(`Rollover Plus Next: The command-line bridge was removed for safety. ${name} now uses its local HTTP bridge at ${hostOf(provider.endpoint)}; `
            + "or choose Anthropic / an OpenAI-compatible provider in Settings → LLM.", 0);
        }
      }
      this.device.cliBridgeRetired = true;
      this.keepDevice();
    }
    if (RETIRED.some((k) => k in saved)) this.saveSoon(); // out of data.json
  }
};
