// Corrections to tags by hand. They are stored as `fixed` next to what the LLM said, and always win over it.
import { classify, linkOf, resolveTopic, topicPath } from "./categories";

export const withTagEdits = (Base) => class extends Base {
  // An edited task keeps its tags, and tasks related to it stay related.
  renameLinks(from, to) {
    const { links } = this.state;
    if (from === to) return;
    const at = Date.now();
    if (Object.hasOwn(links, from) && !Object.hasOwn(links, to)) links[to] = { ...links[from], at };
    for (const [key, link] of Object.entries(links)) {
      if (key === to || !link.related?.includes(from)) continue;
      links[key] = { ...link, at, related: [...new Set(link.related.map((k) => (k === from ? to : k)))].filter((k) => k !== key) };
    }
  }

  // values: any of {area, spends, subjects}
  fixTask(key, title, values) {
    const { links } = this.state;
    const link = Object.hasOwn(links, key) ? links[key] : { ...classify(title), related: [], at: Date.now() };
    const { fixed, ...said } = link;
    links[key] = { ...said, fixed: { ...fixed, ...values, at: Date.now() } };
    this.tagsChanged();
  }

  // Up to two subjects: adding a third replaces the oldest.
  toggleSubject(key, title, id, area) {
    const { links, topics } = this.state;
    const now = (linkOf(links, key)?.subjects || []).map((s) => resolveTopic(s, topics));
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
    const { parent } = { ...topics[into], ...topics[into].fixed };
    if (parent && resolveTopic(parent, topics) === id) this.moveTopic(into, this.placeOf(id)); // the narrower one takes its place
    this.fixTopic(id, { alias: into, parent: null, area: place.area });
  }

  splitTopic(id) {
    this.fixTopic(id, { parent: null, area: topicPath(id, this.state.topics).area });
  }

  placeOf(id) {
    const { parent, area } = { ...this.state.topics[id], ...this.state.topics[id].fixed };
    return parent ? { parent } : { area };
  }

  fixTopic(id, values) {
    const { fixed, ...said } = this.state.topics[id];
    this.state.topics[id] = { ...said, fixed: { ...values, at: Date.now() } };
    this.tagsChanged();
  }

  tagsChanged() {
    this.saveSoon();
    this.refresh();
  }
};
