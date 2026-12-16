// Names in the graph in the user's language. Underneath, tags and actions stay English, so links and corrections are kept.
import { Notice } from "obsidian";
import { count } from "./defaults";
import { buildGraph } from "./graph-data";
import { runParallel } from "./regenerate";

const WORDS_PER_REQUEST = 60;

// [id, English word] of what can be translated. Tags typed in a note and tasks without a label stay as written.
function wordOf({ id, type, label, meta = {} }) {
  if (type === "Action") return [id, label]; // apart from nouns: "book" a table, read a "book"
  const word = type === "Task" ? meta.short : /^(?:cat|topic):/.test(id) ? label : null;
  return word ? [`word:${word.toLowerCase()}`, word] : null;
}

export const withGraphNames = (Base) => class extends Base {
  graphLanguage() {
    const language = this.settings.graphLanguage.trim();
    return /^(?:english|en)?$/i.test(language) ? null : language;
  }

  // The translated name of a node, or null.
  nameOf(node) {
    const word = wordOf(node), language = this.graphLanguage()?.toLowerCase();
    const key = word && language && `${language}|${word[0]}`;
    return key && Object.hasOwn(this.state.names, key) ? this.state.names[key].name : null;
  }

  // all = again for every name; otherwise only new ones.
  async renameGraph({ all = false } = {}) {
    const language = this.graphLanguage();
    if (!language) return this.refreshGraph();
    if (!this.llm.enabled) return all && new Notice("Turn on an LLM in the Rollover Plus Next settings to rename the graph.");
    if (this.renaming) return all && new Notice("Already renaming.");
    const words = new Map();
    for (const node of buildGraph(this.state).nodes) {
      if (node.type === "Task" && !this.llm.allows({ title: node.label, key: node.id.slice("task:".length), path: node.meta.path, source: node.meta.source })) continue; // its short name too
      if (wordOf(node) && (all || !this.nameOf(node))) words.set(...wordOf(node));
    }
    if (!words.size) return all && new Notice("Nothing to rename.");
    if (all && !await this.llm.approve([...words.values()], "name")) return;
    this.renaming = true;
    if (all) void this.commitGraph("before renaming everything");
    try {
      const { cleared } = this.state, list = [...words];
      let renamed = 0;
      const jobs = Array.from({ length: Math.ceil(list.length / WORDS_PER_REQUEST) }, (_, i) => async () => {
        const part = list.slice(i * WORDS_PER_REQUEST, (i + 1) * WORDS_PER_REQUEST);
        const names = await this.llm.translate(part.map(([id, word]) => (id.startsWith("action:") ? `${word} (verb)` : word)), language);
        if (this.state.cleared !== cleared) return;
        names.forEach((name, n) => {
          if (!name) return;
          this.state.names[`${language.toLowerCase()}|${part[n][0]}`] = { name, at: Date.now() };
          renamed++;
        });
      });
      await runParallel(jobs, 3);
      if (renamed) this.stateChanged();
      if (all) new Notice(renamed < list.length ? `Renamed ${renamed} of ${count(list.length, "name")}. The others stay in English.` : `Renamed ${count(renamed, "name")}.`);
    } finally { this.renaming = false; }
  }
};
