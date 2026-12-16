// Minimal in-memory Obsidian mock for smoke tests (jsdom DOM + vault + workspace).
const { JSDOM } = require("jsdom");
const moment = require("moment");

const dom = new JSDOM("<!doctype html><html><head></head><body></body></html>", { pretendToBeVisual: true });
global.window = dom.window;
global.document = dom.window.document;
// Obsidian (Electron, and the mobile web view) has Web Crypto on window; jsdom does not: use Node's.
if (!dom.window.crypto?.subtle) Object.defineProperty(dom.window, "crypto", { value: globalThis.crypto, configurable: true });
global.HTMLElement = dom.window.HTMLElement;
global.getComputedStyle = dom.window.getComputedStyle;
global.requestAnimationFrame = (f) => setTimeout(f, 16);
global.cancelAnimationFrame = (id) => clearTimeout(id);
// In Obsidian, window.setTimeout and the global setTimeout are the same function. Forward jsdom's window timers to
// the globals, so a test that stubs a global timer (or clears one with the global clear*) still reaches the plugin.
for (const name of ["setTimeout", "clearTimeout", "setInterval", "clearInterval", "requestAnimationFrame", "cancelAnimationFrame"]) {
  dom.window[name] = (...args) => global[name](...args);
}

// Obsidian DOM helpers
function create(parent, tag, o = {}) {
  if (typeof o === "string") o = { cls: o };
  const el = document.createElement(tag);
  if (o.cls) (Array.isArray(o.cls) ? o.cls : String(o.cls).split(" ")).filter(Boolean).forEach((c) => el.classList.add(c));
  if (o.text !== undefined) el.textContent = o.text;
  if (o.type) el.setAttribute("type", o.type);
  if (o.href) el.setAttribute("href", o.href);
  if (o.attr) for (const [k, v] of Object.entries(o.attr)) el.setAttribute(k, v);
  parent.appendChild(el);
  return el;
}
for (const P of [dom.window.Node.prototype]) {
  P.createEl = function (tag, o) { return create(this, tag, o); };
  P.createDiv = function (o) { return create(this, "div", o); };
  P.createSpan = function (o) { return create(this, "span", o); };
  P.empty = function () { while (this.firstChild) this.removeChild(this.firstChild); };
}
const EP = dom.window.Element.prototype;
EP.toggleClass = function (c, v) { this.classList.toggle(c, !!v); };
EP.addClass = function (...c) { this.classList.add(...c); };
EP.removeClass = function (...c) { this.classList.remove(...c); };
EP.setText = function (t) { this.textContent = t; };
EP.toggle = function (show) { this.style.display = show ? "" : "none"; }; // Obsidian's HTMLElement.toggle
dom.window.HTMLCanvasElement.prototype.getContext = () => new Proxy({}, { get: () => () => {} });

const notices = [];
class Notice { constructor(msg) { notices.push(typeof msg === "string" ? msg : msg.textContent); } hide() {} }
class TAbstractFile {}
class TFile extends TAbstractFile {
  constructor(path) { super(); this.path = path; this.name = path.split("/").pop(); this.extension = this.name.split(".").pop(); this.basename = this.name.replace(/\.md$/, ""); }
}
class TFolder extends TAbstractFile { constructor(path) { super(); this.path = path; this.children = []; } }

function makeVault() {
  const files = new Map();
  const folders = new Map([["", new TFolder("")]]);
  const handlers = {};
  const vault = {
    files,
    on(ev, cb) { (handlers[ev] ||= []).push(cb); return { ev, cb }; },
    emit(ev, ...a) { (handlers[ev] || []).forEach((h) => h(...a)); },
    getAbstractFileByPath(p) { return files.get(p)?.file || folders.get(p) || null; },
    getMarkdownFiles() { return [...files.values()].map((e) => e.file).filter((f) => f.extension === "md"); },
    getRoot() { return folders.get(""); },
    async read(f) { return files.get(f.path).content; },
    async cachedRead(f) { return files.get(f.path).content; },
    async modify(f, c) { files.get(f.path).content = c; vault.emit("modify", f); },
    async process(f, fn) { const e = files.get(f.path); e.content = fn(e.content); vault.emit("modify", f); return e.content; },
    async create(p, c) {
      const f = new TFile(p); files.set(p, { file: f, content: c });
      const dir = p.split("/").slice(0, -1).join("/");
      (folders.get(dir) || folders.get("")).children.push(f);
      vault.emit("create", f);
      return f;
    },
    async createFolder(p) { const f = new TFolder(p); folders.set(p, f); folders.get("").children.push(f); vault.emit("create", f); return f; },
    // As in Obsidian: the file keeps its object, its path changes, and it goes to the end of the vault's order.
    // A folder moves its files, with one event for each of them and one for the folder.
    async rename(f, p) {
      const old = f.path;
      if (f instanceof TFolder) {
        for (const e of [...files.values()].filter((x) => x.file.path.startsWith(`${old}/`))) await vault.rename(e.file, p + e.file.path.slice(old.length));
        folders.delete(old); f.path = p; folders.set(p, f);
      } else {
        const e = files.get(old); files.delete(old);
        Object.assign(f, new TFile(p)); files.set(p, e);
        for (const d of folders.values()) d.children = d.children.filter((x) => x !== f);
        (folders.get(p.split("/").slice(0, -1).join("/")) || folders.get("")).children.push(f);
      }
      vault.emit("rename", f, old);
    },
    // A folder takes its files with it, with one event for each of them and one for the folder.
    async delete(f) {
      if (f instanceof TFolder) {
        for (const e of [...files.values()].filter((x) => x.file.path.startsWith(`${f.path}/`))) await vault.delete(e.file);
        folders.delete(f.path);
      } else files.delete(f.path);
      for (const d of folders.values()) d.children = d.children.filter((x) => x !== f);
      vault.emit("delete", f);
    },
    set(p, c) { if (files.has(p)) files.get(p).content = c; else vault.create(p, c); },
    get(p) { return files.get(p)?.content; },
  };
  return vault;
}
class Vault { static recurseChildren(root, cb) { cb(root); (root.children || []).forEach((c) => Vault.recurseChildren(c, cb)); } }

function makeApp(dailyFolder = "Journal") {
  const vault = makeVault();
  const wsHandlers = {};
  const app = {
    vault,
    metadataCache: { getFirstLinkpathDest: () => null },
    workspace: {
      on(ev, cb) { (wsHandlers[ev] ||= []).push(cb); return { ev, cb }; },
      emit(ev, ...a) { (wsHandlers[ev] || []).forEach((h) => h(...a)); },
      onLayoutReady(cb) { setTimeout(cb, 0); },
      getActiveFile: () => null,
      getLeavesOfType: () => [],
      getLeaf: () => ({ setViewState: async () => {} }),
      revealLeaf() {},
    },
    internalPlugins: { getPluginById: (id) => (id === "daily-notes" ? { enabled: true, instance: { options: { folder: dailyFolder, format: "YYYY-MM-DD" } } } : null) },
    plugins: { getPlugin: () => null, enabledPlugins: new Set() },
  };
  return app;
}

// App.secretStorage (Obsidian 1.11.4+), as obsidian.d.ts 1.16.0 declares it: setSecret(id, secret) throws on an id that is not
// lowercase letters, digits and dashes; getSecret(id) gives the value or null; listSecrets() the ids. No delete.
// Not part of makeApp: a test adds it to stand for a newer Obsidian.
function makeSecretStorage() {
  const secrets = new Map();
  return {
    secrets,
    setSecret(id, secret) {
      if (typeof id !== "string" || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(id)) throw new Error(`Invalid secret id: ${id}`);
      secrets.set(id, String(secret));
    },
    getSecret(id) { return secrets.has(id) ? secrets.get(id) : null; },
    listSecrets() { return [...secrets.keys()]; },
    on() { return {}; }, off() {}, trigger() {},
  };
}

class Component { registerEvent() {} registerDomEvent(el, ev, cb) { el.addEventListener(ev, cb); } register() {} addChild() {} }
class Plugin extends Component {
  constructor(app, manifest) { super(); this.app = app; this.manifest = manifest; this._data = null; this.processors = {}; this.commands = []; this.views = {}; }
  async loadData() { return this._data; }
  async saveData(d) { this._data = JSON.parse(JSON.stringify(d)); }
  registerMarkdownCodeBlockProcessor(name, fn) { this.processors[name] = fn; }
  registerView(t, f) { this.views[t] = f; }
  addRibbonIcon() { return document.createElement("div"); }
  addCommand(c) { this.commands.push(c); return c; }
  addSettingTab(t) { this.settingTab = t; }
}
class ItemView extends Component {
  constructor(leaf) { super(); this.leaf = leaf; this.containerEl = document.createElement("div"); this.containerEl.createDiv(); this.containerEl.createDiv(); }
}
class PluginSettingTab { constructor(app, plugin) { this.app = app; this.plugin = plugin; this.containerEl = document.createElement("div"); } }
class Modal { constructor(app) { this.app = app; this.contentEl = document.createElement("div"); } open() {} close() {} }

// Chainable Setting mock that executes component callbacks with chainable stubs.
function chain(extra = {}) {
  const obj = new Proxy(extra, {
    get(t, k) {
      if (k in t) return t[k];
      if (k === "inputEl") return (t.inputEl = document.createElement("input"));
      if (k === "buttonEl") return (t.buttonEl = document.createElement("button"));
      if (k === "onChange") return (fn) => { t.changed = fn; return obj; };
      if (k === "setValue") return (v) => { t.value = v; return obj; };
      if (k === "addOptions") return (o) => { t.options = { ...t.options, ...o }; return obj; };
      return () => obj;
    },
  });
  return obj;
}
class Setting {
  constructor(el) { this.settingEl = el.createDiv({ cls: "setting-item" }); this.descEl = this.settingEl.createDiv(); }
  setName(n) { this.settingEl.dataset.name = typeof n === "string" ? n : ""; return this; }
  // The description is kept in data-desc, the control (with its onChange) on settingEl.control.
  setDesc(d) { this.settingEl.dataset.desc = typeof d === "string" ? d : d?.textContent ?? ""; return this; }
  setHeading() { this.settingEl.classList.add("setting-item-heading"); return this; } setClass() { return this; }
  add(f) { const c = chain(); f(c); this.settingEl.control ||= c; return this; }
  addToggle(f) { return this.add(f); } addText(f) { return this.add(f); }
  addTextArea(f) { return this.add(f); } addDropdown(f) { return this.add(f); }
  addButton(f) { f(chain()); return this; } addExtraButton(f) { f(chain()); return this; }
}

const obsidian = {
  Plugin, PluginSettingTab, Setting, Notice, Modal, ItemView, TFile, TFolder, TAbstractFile, Vault, Component,
  MarkdownView: class {}, moment, Platform: { isDesktop: true, isMobile: false },
  normalizePath: (p) => p.replace(/\/+/g, "/").replace(/^\/|\/$/g, ""),
  setIcon: (el, name) => { el.dataset.icon = name; },
  requestUrl: async () => ({ status: 500, json: null }),
};

module.exports = { obsidian, makeApp, makeSecretStorage, notices };
