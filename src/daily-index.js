// Daily-note paths and dates, kept up to date from vault events, so finding daily notes does not walk the vault.
// `order` numbers every Markdown file the way the vault lists them (new and renamed files go last), so results
// come out in the same order as from app.vault.getMarkdownFiles().

export class DailyIndex {
  constructor() {
    this.key = null; // the daily-notes settings the index was built for; null: not built yet
    this.order = new Map(); // path of every Markdown file → its place in the vault's order
    this.days = new Map(); // path of a daily note → {file, d}, in the vault's order
    this.next = 0;
  }

  // From the vault's Markdown files; `dateOf(file)` is the note's date, or null when it is not a daily note.
  build(files, key, dateOf) {
    this.order.clear();
    this.days.clear();
    this.next = 0;
    for (const file of files) this.add(file, dateOf);
    this.key = key;
  }

  add(file, dateOf) {
    if (file.extension !== "md") return;
    this.days.delete(file.path);
    if (!this.order.has(file.path)) this.order.set(file.path, this.next++);
    const d = dateOf(file);
    if (d) this.days.set(file.path, { file, d });
  }

  remove(path) {
    this.order.delete(path);
    this.days.delete(path);
  }

  // Rebuilt from the vault at the next lookup (a whole folder moved or went away).
  invalidate() { this.key = null; }

  place(path) { return this.order.get(path); }
}
