// Corrections to tags by hand. They are stored as `fixed` next to what the LLM said, and always win over it.
import { classify, entryOf, resolveTopic, subjectsOf, topicPath } from "./categories";

export const withTagEdits = (Base) => class extends Base {
  // An edited task keeps its tags, and tasks related to it stay related.
  renameLinks(from, to) {
    const { links } = this.state;
    if (from === to) return;
    this.invalidateGraph(); // with event logging off, a rename can refresh without logging
    const at = Date.now();
    if (Object.hasOwn(links, from) && !Object.hasOwn(links, to)) links[to] = { ...links[from], short: undefined, action: undefined, at }; // they were for the old text
    for (const link of Object.values(links)) if (link.fixed?.same === from) link.fixed = { ...link.fixed, same: to, at };
    for (const [key, link] of Object.entries(links)) {
      if (key === to || !link.related?.includes(from)) continue;
      links[key] = { ...link, at, related: [...new Set(link.related.map((k) => (k === from ? to : k)))].filter((k) => k !== key) };
    }
  }

  // values: any of {area, spends, subjects, same}
  fixTask(key, title, values) {
    void this.commitGraph("before correcting a task");
    const { links } = this.state;
    const link = Object.hasOwn(links, key) ? links[key] : { ...classify(title), related: [], at: Date.now() };
    const { fixed, ...said } = link;
    links[key] = { ...said, fixed: { ...fixed, ...values, at: Date.now() } };
    this.stateChanged();
  }

  // Up to two subjects: adding a third replaces the oldest.
  toggleSubject(key, title, id, area) {
    const { links, topics } = this.state;
    const now = subjectsOf(title, key, links, topics);
    if (!Object.hasOwn(topics, id)) topics[id] = { parent: null, area, at: Date.now(), fixed: { parent: null, area, at: Date.now() } };
    this.fixTask(key, title, { subjects: now.includes(id) ? now.filter((s) => s !== id) : [...now, id].slice(-2) });
  }

  // Into a broader subject (`parent`), or right under an area.
  moveTopic(id, { parent = null, area = topicPath(parent, this.state.topics)?.area }) {
    if (!area || topicPath(parent, this.state.topics)?.chain.includes(id)) return; // never below itself
    this.fixTopic(id, { parent, area });
  }

  // `id` becomes another name for `into`; tasks and narrower subjects follow.
  mergeTopic(id, into) {
    const { topics } = this.state;
    const place = topicPath(into, topics);
    if (!place || resolveTopic(into, topics) === id) return;
    const { parent } = entryOf(topics, into);
    if (parent && resolveTopic(parent, topics) === id) { // the narrower one takes its place
      const old = entryOf(topics, id);
      this.moveTopic(into, old.parent ? { parent: old.parent } : { area: old.area });
    }
    this.fixTopic(id, { alias: into, parent: null, area: place.area });
  }

  splitTopic(id) {
    this.keepBoth(`topic:${id}`, `topic:${resolveTopic(id, this.state.topics)}`); // not proposed again
    this.fixTopic(id, { parent: null, area: topicPath(id, this.state.topics).area });
  }

  fixTopic(id, values) {
    void this.commitGraph("before correcting a tag");
    const { fixed, ...said } = this.state.topics[id];
    this.state.topics[id] = { ...said, fixed: { ...values, at: Date.now() } };
    this.stateChanged();
  }
};
