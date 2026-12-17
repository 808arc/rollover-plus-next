// Optional LLM: short JSON answers only. Every failure returns null, and callers keep the offline result.
import { Modal, Notice, requestUrl } from "obsidian";
import { count } from "./defaults";
import { keyFor } from "./device";
import { RefusedAddress, checkEndpoint } from "./endpoint";
import { checkArea, checkSubjects, checkTopics, entryOf, graphRules, resolveTopic, checkAction, checkShort, graphFaults } from "./categories";

export const PROVIDERS = {
  offline: { label: "Offline (no LLM)" },
  anthropic: { label: "Anthropic Claude API", endpoint: "https://api.anthropic.com/v1/messages", model: "claude-haiku-5-5" },
  gemini: { label: "Google Gemini API", endpoint: "https://generativelanguage.googleapis.com/v1beta/models", model: "gemini-3.8-flash" },
  openai: { label: "OpenAI API", endpoint: "https://api.openai.com/v1/chat/completions", model: "gpt-4o-mini" },
  openrouter: { label: "OpenRouter", endpoint: "https://openrouter.ai/api/v1/chat/completions", model: "anthropic/claude-haiku-5.5" },
  ollama: { label: "Local Ollama / llama.cpp", endpoint: "http://127.0.0.1:11434/v1/chat/completions", model: "gemma3:4b" },
  "claude-code": { label: "Claude Code (local bridge)", endpoint: "http://127.0.0.1:8787/v1/chat/completions", model: "claude-sonnet-5-5", bridge: true },
  "google-antigravity": { label: "Google Antigravity (local bridge)", endpoint: "http://127.0.0.1:8899/v1/chat/completions", model: "gemini-3.8-flash", bridge: true },
  "custom-openai": { label: "Custom OpenAI-compatible", endpoint: "http://127.0.0.1:8080/v1/chat/completions", model: "local-model" },
};

export const WIN_TONES = { clinical: "Plain", rpg: "RPG / gamified", warm: "Warm / encouraging", custom: "Custom prompt" };
const TONE_STYLE = {
  clinical: "plain and calm",
  rpg: "RPG, gamified; game words are fine here (e.g. '+20 XP · Rent quest cleared')",
  warm: "kind and encouraging (e.g. 'Rent's paid, you can relax now')",
};
const PRIORITIES = ["highest", "high", "medium", "low", "lowest"];
const BUSY = [429, 503, 529]; // rate limit or overload: worth another try
const MAX_RETRIES = 3;
const MAX_PAUSE = 60000;
const MAX_TOKENS = 8192; // thinking models spend part of this before the short JSON answer

// A fixed phrase per tone, for wins without an effect when no LLM is used.
export function tonePhrase(title, tone) {
  const ru = /[а-яё]/iu.test(title);
  if (tone === "rpg") return ru ? "+20 XP · Квест закрыт" : "+20 XP · Quest Cleared";
  if (tone === "warm") return ru ? "Отличный шаг вперёд" : "Steady progress made";
  return ru ? "Задача закрыта" : "Open loop closed";
}

export function parseJSON(text) {
  try { return JSON.parse(String(text || "").match(/\{[\s\S]*\}/)?.[0] || "null"); } catch { return null; }
}
// Text that is safe inside a task line: no field, comment or line break characters.
const clean = (value, max = 40) => String(value ?? "").replace(/[%[\]]/g, "").replace(/\s+/g, " ").trim().slice(0, max).trim() || null;
const words = (s) => s.match(/\S*[\p{L}\p{N}]\S*/gu) || [];
// Models ignore length limits now and then: keep the first clause if it fits, otherwise the first words.
export function short(value, maxWords, maxChars, cutting = true) {
  const text = clean(value, 400)?.replace(/[\s.;,]+$/u, "");
  const fits = (s) => words(s).length <= maxWords && s.length <= maxChars;
  if (!text || fits(text)) return text || null;
  const clause = text.split(/[,;:.!?—–]\s/u)[0].trim();
  if (words(clause).length > 1 && fits(clause)) return clause;
  if (!cutting) return null;
  let cut = "";
  for (const part of text.split(" ")) {
    const next = cut ? `${cut} ${part}` : part;
    if (!fits(next)) break;
    cut = next;
  }
  cut = cut.replace(/(?:\s+(?:\p{L}{1,2}|the|and|for|with|для|или|без|при))+$/iu, "").replace(/[^\p{L}\p{N})]+$/u, ""); // no dangling "of the"
  return cut || text.slice(0, maxChars).trim();
}
const phrase = (value) => short(value, 6, 40, false); // a little more than asked for; half a phrase says nothing
// The same without a full stop or capitals, to see whether an answer only repeats the task.
const plain = (s) => String(s ?? "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
const buffOf = (value, title) => (plain(value) === plain(title) ? null : phrase(value));
const VOICE = "A buff: what got better in the person's life, 2-4 words and at most 32 characters. NOT the task in other words. "
  + "Plain words a person would say, no metaphors, no full stop. Only what truly follows: a big claim needs a big task. "
  + '("gym" -> "Health improved"; "pay off the car loan" -> "Secured big financial goal"; "pay rent" -> "Home secured for a month"; "позвонить маме" -> "Ближе к маме"; "send invoice" -> "Money on its way"). ';
// What the model is told about subjects it may reuse.
const knownTopics = (topics = {}) => {
  const list = Object.keys(topics).filter((id) => resolveTopic(id, topics) === id).slice(-200).map((id) => {
    const { parent } = entryOf(topics, id);
    return parent ? `${id} (${resolveTopic(parent, topics)})` : id;
  });
  return list.length ? `Known subjects: ${list.join(", ")}. ` : "";
};
const checkTask = (t) => {
  const subjects = checkSubjects(t?.subjects);
  return { ...checkArea(t), subjects, action: checkAction(t?.action, subjects), short: short(checkShort(t?.short), 3, 24) || "" };
};
const numbered = (titles) => titles.map((t, i) => `${i + 1}. ${t}`).join("\n");

// Tags in a text, lower case, without what closes them: "(#Private)," → "#private". Fails closed: a "#" after any
// character that is not a letter, digit, "_" or "/" starts a tag here ("(#private)", "[[x|#private]]", "\"#private\""),
// even where Obsidian might not count it as one.
// The closing characters are dropped one by one from the end: linear, where a regex would be quadratic on a long run.
const TAG_CHAR = /[\p{L}\p{N}_\-/]/u;
const tagEnd = (tag) => {
  const chars = Array.from(tag);
  while (chars.length && !TAG_CHAR.test(chars[chars.length - 1])) chars.pop();
  return chars.join("");
};
const tagsOf = (title) => [...String(title ?? "").matchAll(/(?:^|[^\p{L}\p{N}_/])(#[^\s#]+)/gu)].map((m) => tagEnd(m[1]).toLowerCase());
const listOf = (value) => String(value ?? "").split(/[,\n]/).map((x) => x.trim()).filter(Boolean);
export const PRIVATE_TAG = "#private";

// The one check before task text goes into any LLM request. False for a task tagged #private (always, nested tags too),
// a task with a tag from Excluded tags, a subtask of such a task at any depth (`above`: the texts of the items it sits in),
// one whose note (`path`, or where it came from, `source`) is in Excluded folders, one whose note has such a tag in its
// frontmatter (`noteTags`), or one that was left out where it was captured (`private`).
export function sendable(task, settings = {}) {
  if (task?.private) return false;
  const tags = [PRIVATE_TAG, ...listOf(settings.llmExcludedTags).map((t) => `#${t.replace(/^#+/, "").toLowerCase()}`)];
  const texts = [task?.title, ...(Array.isArray(task?.above) ? task.above : [])];
  const own = [...texts.flatMap(tagsOf), ...(Array.isArray(task?.noteTags) ? task.noteTags : []).map((t) => `#${String(t).replace(/^#+/, "").toLowerCase()}`)];
  if (own.some((t) => tags.some((x) => t === x || t.startsWith(`${x}/`)))) return false;
  const folders = listOf(settings.llmExcludedFolders).map((f) => f.replace(/^\/+|\/+$/g, "").toLowerCase()).filter(Boolean);
  const paths = [task?.path, task?.source].flat().filter((p) => typeof p === "string").map((p) => p.replace(/^\/+/, "").toLowerCase());
  return !paths.some((p) => folders.some((f) => p === f || p.startsWith(`${f}/`)));
}
// Task key → keys of what it sits inside, from the log and the wins: `parent`, `above`, and its key before an edit.
export function ancestry(state) {
  const up = new Map();
  const add = (key, keys) => {
    if (!key) return;
    if (!up.has(key)) up.set(key, new Set());
    for (const k of keys) if (typeof k === "string" && k && k !== key) up.get(key).add(k);
  };
  for (const x of [...(state?.events || []), ...(state?.wins || [])]) {
    add(x?.key, [x?.parent, ...(Array.isArray(x?.above) ? x.above : [])]);
    if (x?.type === "edited") add(x.key, [x.was]);
  }
  return up;
}
// The tags in a note's frontmatter (`tags:` or `tag:`, a list or a comma/space list), without "#"; [] when there is none.
export function noteTagsOf(app, path) {
  const file = typeof path === "string" && app?.vault?.getAbstractFileByPath?.(path);
  const front = file && app.metadataCache?.getFileCache?.(file)?.frontmatter;
  const raw = front ? [front.tags, front.tag].flat() : [];
  return raw.flatMap((t) => (typeof t === "string" ? t.split(/[,\s]+/) : [])).map((t) => t.replace(/^#+/, "").toLowerCase()).filter(Boolean);
}

// Where a logged path is now: follows the renames of notes and folders recorded since (`state.renamed`), each later than the one before.
export function currentPath(path, renamed = {}) {
  let p = path, at = 0;
  for (let step = 0; step < 50 && typeof p === "string"; step++) {
    const next = Object.entries(renamed)
      .filter(([from, r]) => r?.at > at && typeof r.to === "string" && (p === from || p.startsWith(`${from}/`)))
      .sort((x, y) => x[1].at - y[1].at)[0];
    if (!next) break;
    const [from, r] = next;
    p = r.to + p.slice(from.length);
    at = r.at;
  }
  return p;
}
const LEFT_OUT = "(left out)"; // in place of a line that is not sent, so the numbers stay the same

// Before one action sends more than one task: how many, the first lines, and Send / Cancel. Closing it is Cancel.
class SendPreview extends Modal {
  constructor(app, lines, noun, done) {
    super(app);
    Object.assign(this, { lines, noun, done });
  }

  onOpen() {
    const { contentEl, lines, noun } = this;
    this.titleEl?.setText(`Send ${count(lines.length, noun)} to the LLM?`);
    contentEl.createEl("p", { text: `${count(lines.length, noun)} would go to the LLM provider. Tasks tagged #private, in an excluded folder or with an excluded tag are left out.` });
    const list = contentEl.createEl("ul", { cls: "rp-send-preview" });
    for (const line of lines.slice(0, 5)) list.createEl("li", { text: line });
    if (lines.length > 5) contentEl.createEl("p", { text: `And ${lines.length - 5} more.` });
    const buttons = contentEl.createDiv({ cls: "modal-button-container" });
    buttons.createEl("button", { text: "Send", cls: "mod-cta" }).addEventListener("click", () => this.answer(true));
    buttons.createEl("button", { text: "Cancel" }).addEventListener("click", () => this.answer(false));
  }

  answer(send) {
    const { done } = this;
    if (!done) return; // answered already
    this.done = null;
    done(send);
    this.close();
  }

  onClose() {
    this.contentEl.empty();
    this.answer(false);
  }
}

// A bridge that never answers must not keep a request, and with it a regeneration, open forever.
function within(ms, promise) {
  let timer;
  const late = new Promise((_, reject) => { timer = window.setTimeout(() => reject(new Error(`no answer after ${ms / 1000} s`)), ms); });
  return Promise.race([promise, late]).finally(() => window.clearTimeout(timer));
}

export class LLM {
  constructor(settings, device = {}) {
    this.settings = settings; // () => current settings
    this.confirmEndpoint = device.confirmEndpoint || (async () => {}); // an address from synced data waits for the person
    this.app = device.app;
    this.state = device.state || (() => null); // the log, to find what a subtask sits inside
    this.warnedAt = 0;
    this.refusedHosts = new Set(); // hosts already named in a notice this session
    this.timeout = 120000; // per request; nothing in the app waits for it, and a local model can be slow
    this.pausedUntil = 0; // shared by all requests, so parallel ones back off together
  }

  // Whether this task's text may go into a request: see `sendable`.
  // Also checks the note a task was moved from (`state.origins`), where its notes are now after a rename, and their frontmatter tags.
  allows(task) {
    const key = task?.key ?? (task?.title == null ? null : String(task.title).toLowerCase());
    const state = this.state() || {};
    const above = this.ancestorsOf(key); // also the keys it had before an edit
    // The origins of the task and of everything above it: a subtask comes from where its parent came from.
    const origins = [key, ...above].map((k) => (k && state.origins && Object.hasOwn(state.origins, k) ? state.origins[k] : null)).filter(Boolean);
    const logged = [task?.path, task?.source, ...origins.flatMap((o) => [o.from, o.also])].flat().filter((p) => typeof p === "string" && p);
    const paths = [...new Set([...logged, ...logged.map((p) => currentPath(p, state.renamed))])];
    const noteTags = [...origins.flatMap((o) => o.tags || []), ...paths.flatMap((p) => noteTagsOf(this.app, p))];
    return sendable({ ...task, path: paths, source: null, noteTags, private: task?.private || origins.some((o) => o.private),
      above: [...(task?.above || []), ...above] }, this.settings());
  }

  // Every key above `key`, at any depth. The map is built again only when the log or the wins change.
  ancestorsOf(key) {
    const state = this.state();
    if (!key || !state) return [];
    const { events = [], wins = [] } = state;
    const stamp = `${events.length}|${events.at(-1)?.ts}|${wins.length}|${wins.at(-1)?.ts}`;
    if (this.up?.events !== events || this.up.wins !== wins || this.up.stamp !== stamp) this.up = { events, wins, stamp, map: ancestry(state) };
    const seen = new Set(), todo = [key];
    while (todo.length) for (const k of this.up.map.get(todo.pop()) || []) if (!seen.has(k) && k !== key) { seen.add(k); todo.push(k); }
    return [...seen];
  }

  // True when the person lets one action send `lines`. One line goes without asking; more get a preview first.
  async approve(lines, noun = "task") {
    if (lines.length <= 1) return true;
    const send = await this.preview(lines, noun);
    if (!send) new Notice("Nothing was sent.");
    return send;
  }

  preview(lines, noun) {
    if (!this.app) return Promise.resolve(false);
    return new Promise((resolve) => new SendPreview(this.app, lines, noun, resolve).open());
  }

  sleep(ms) { return new Promise((resolve) => window.setTimeout(resolve, ms)); }

  get enabled() {
    const s = this.settings();
    return Boolean(s.llm && s.llmProvider !== "offline" && PROVIDERS[s.llmProvider]);
  }

  async callJSON(system, user) {
    if (!this.enabled) return null;
    // Address and key are confirmed first; the request then uses exactly what the confirmation returned, read at one moment,
    // so a sync that switches the provider meanwhile cannot pair a key with another provider or an unconfirmed key.
    const sent = await this.confirmEndpoint();
    const s = this.settings();
    const provider = sent?.provider ?? s.llmProvider;
    const preset = PROVIDERS[provider];
    if (!preset?.endpoint) return null; // switched to offline meanwhile
    // An address or key set for one provider never goes to another, e.g. after data.json synced a new provider.
    const endpoint = (sent ? sent.endpoint : s.llmEndpointFor === provider && s.llmEndpoint) || preset.endpoint;
    const key = sent ? sent.key : keyFor(s.llmApiKeys, provider);
    const model = (sent ? sent.model : s.llmModel) || preset.model;
    try {
      if (provider === "anthropic") {
        const json = await this.post(endpoint, { "x-api-key": key, "anthropic-version": "2023-06-01" },
          { model, max_tokens: MAX_TOKENS, system, messages: [{ role: "user", content: user }] });
        return parseJSON(json.content?.find((b) => b.type === "text")?.text); // a thinking block can come first
      }
      if (provider === "gemini") {
        const json = await this.post(`${endpoint.replace(/\/$/, "")}/${model}:generateContent`, { "x-goog-api-key": key }, {
          contents: [{ parts: [{ text: `${system}\n\n${user}` }] }],
          generationConfig: { responseMimeType: "application/json", maxOutputTokens: MAX_TOKENS },
        });
        return parseJSON(json.candidates?.[0]?.content?.parts?.map((p) => p.text || "").join(""));
      }
      const body = { model, messages: [{ role: "system", content: system }, { role: "user", content: user }] };
      if (provider === "openai" || provider === "openrouter") body.response_format = { type: "json_object" };
      if (provider === "ollama") body.think = false;
      const json = await this.post(endpoint, key ? { Authorization: `Bearer ${key}` } : {}, body);
      return parseJSON(json.choices?.[0]?.message?.content);
    } catch (error) {
      if (error instanceof RefusedAddress && !this.refusedHosts.has(error.host)) {
        this.refusedHosts.add(error.host);
        new Notice(`Rollover Plus Next: LLM request ${error.message}. Nothing was sent; the offline result is used.`, 10000);
      }
      if (Date.now() - this.warnedAt > 60000) {
        this.warnedAt = Date.now();
        console.warn(`Rollover Plus Next: LLM unavailable, using the offline result. ${error?.message || error}`);
      }
      return null;
    }
  }

  // For answers that build the graph: one that breaks the rules goes back once, with a list of what is wrong.
  async graphJSON(system, user) {
    const first = await this.callJSON(system, user);
    const faults = first ? graphFaults(first) : [];
    if (!faults.length) return first;
    const second = await this.callJSON(system, `${user}\n\nYour last answer broke the rules:\n- ${faults.join("\n- ")}\nReturn the whole answer again, corrected.`);
    return second && graphFaults(second).length < faults.length ? second : first; // what is still wrong is dropped by the checks
  }

  // The one place requests are sent. The address is checked first, so a refused one never gets the key or the task text.
  // requestUrl follows redirects itself and does not report where it ended up; only a 3xx it hands back can be checked here.
  async post(address, headers, body) {
    const target = checkEndpoint(address);
    if (!target.ok) throw new RefusedAddress(target);
    for (let tries = 0; ; tries++) {
      for (let left; (left = this.pausedUntil - Date.now()) > 0;) await this.sleep(left + Math.random() * 1000); // not all at once
      const res = await within(this.timeout, requestUrl({
        url: target.href, method: "POST", throw: false, headers: { "Content-Type": "application/json", ...headers }, body: JSON.stringify(body),
      }));
      if (res.status >= 300 && res.status < 400) { // not followed: the key would go along to wherever it points
        const location = Object.entries(res.headers || {}).find(([k]) => k.toLowerCase() === "location")?.[1];
        let next = null;
        try { next = location && checkEndpoint(new URL(location, target.href).href); } catch { /* no usable Location */ }
        if (next && !next.ok) throw new RefusedAddress(next);
        throw new Error(`HTTP ${res.status} redirect not followed`);
      }
      if (res.status < 400) return res.json || {};
      const asked = Number(Object.entries(res.headers || {}).find(([k]) => k.toLowerCase() === "retry-after")?.[1]) * 1000 || 0;
      if (!BUSY.includes(res.status) || tries >= MAX_RETRIES || asked > MAX_PAUSE) throw new Error(`HTTP ${res.status}`);
      this.pausedUntil = Math.max(this.pausedUntil, Date.now() + (asked || 2000 * 2 ** tries));
    }
  }

  // {priority, effect, area, spends, subjects, topics} for a new task, or null
  // paths: the notes the task is in or came from, for Excluded folders.
  // above: the items it was typed inside.
  async label(title, today, topics, paths = [], above = []) {
    if (!this.allows({ title, path: paths, above })) return null;
    const j = await this.graphJSON(
      'Return ONLY JSON {"priority":"highest"|"high"|"medium"|"low"|"lowest"|null,"effect":string|null,"short":string,"action":string|null,"area":string,"spends":boolean,"subjects":[string]} plus "topics":[{"name":string,"parent":string|null,"area":string}]. '
      + `effect = what can be said once the task is done, in the SAME language as the task. ${VOICE}`
      + graphRules(this.settings().graphPrompt, "topics") + knownTopics(topics) + `Today: ${today}.`,
      `Task: ${title}`,
    );
    const priority = PRIORITIES.includes(j?.priority) ? j.priority : null;
    const effect = buffOf(j?.effect, title);
    return j ? { priority, effect, ...checkTask(j), topics: checkTopics(j.topics) } : null;
  }

  // tasks: [{title, path, file, times, steps}] → {wins: [{outcome, buff, area, spends, subjects}] in the same order, topics}, or null.
  // path = known tags, general to specific; file = the note it was finished in. A left-out task gets no answer.
  async describeWins(all, topics) {
    const kept = all.map((t, i) => [t, i]).filter(([t]) => this.allows({ title: t.title, path: t.file, key: t.key }));
    if (!kept.length) return null;
    const tasks = kept.map(([t]) => ({ ...t, steps: this.steps(t.steps) }));
    const s = this.settings();
    const style = (s.winTone === "custom" ? s.customWinPrompt : TONE_STYLE[s.winTone]) || TONE_STYLE.clinical;
    const j = await this.graphJSON(
      'The user finished these tasks. Return ONLY JSON {"wins":[{"n":number,"short":string,"action":string|null,"area":string,"spends":boolean,"subjects":[string],"outcome":string,"buff":string}],"subjects":[{"name":string,"parent":string|null,"area":string}]}, one wins entry per task. '
      + graphRules(s.graphPrompt) + knownTopics(topics)
      + `outcome = ${VOICE}Brackets hold what the graph knows: tags from general to specific, how often it was done, the steps it had. A vague task is explained by its steps (buy; steps: milk, eggs = groceries). Base the buff on them: what is done often builds up, many steps make a bigger win. Tasks with the same tags still get different buffs. `
      + "buff = one more plain sentence, at most 8 words and 60 characters: why it was worth doing, what the person can now enjoy, feel or stop worrying about. Warm, not a report "
      + '("pay rent" -> "Nothing to worry about until next month"). Only what clearly follows from the task. '
      + `Write outcome and buff in the EXACT SAME LANGUAGE as each task. Style: ${style}`,
      numbered(tasks.map((t) => {
        const facts = [t.path?.join(" > "), t.times > 1 && `done ${t.times} times`, t.steps?.length && `steps: ${t.steps.slice(0, 8).join(", ")}`].filter(Boolean).join("; ");
        return facts ? `${t.title} [${facts}]` : t.title;
      })),
    );
    if (!Array.isArray(j?.wins)) return null;
    const byNumber = new Map(j.wins.map((w) => [Number(w?.n), w]));
    const wins = all.map(() => ({ ...checkTask(null), outcome: null, buff: null }));
    tasks.forEach((t, i) => { wins[kept[i][1]] = { ...checkTask(byNumber.get(i + 1)), outcome: buffOf(byNumber.get(i + 1)?.outcome, t.title), buff: short(byNumber.get(i + 1)?.buff, 8, 60) }; });
    return { wins, topics: checkTopics(j.subjects) };
  }

  // Titles of a win's steps ([{title, depth}] or titles) that may be sent: a left-out step takes the steps inside it along.
  steps(steps) {
    if (!steps) return steps;
    const kept = [];
    let hidden = Infinity; // depth of the left-out step whose steps are being skipped
    for (const step of steps) {
      const { title, depth = 0 } = typeof step === "string" ? { title: step } : step || {};
      if (depth > hidden) continue;
      hidden = Infinity;
      if (this.allows({ title })) kept.push(title);
      else hidden = depth;
    }
    return kept;
  }

  // Pairs of lines that mean the same, as [[index, index]], or null
  async duplicates(lines) {
    const shown = lines.map((line) => this.allows({ title: line }));
    const j = await this.callJSON(
      'These are tags and tasks of one person. Find duplicates: two lines of the same kind that mean exactly the same in other words or another language. Return ONLY JSON {"same":[[number,number]]}, [] if there are none. '
      + "luggage = baggage, renew passport = extend passport. NOT duplicates: broader and narrower (doctor, dentist), related (rent, garage rent), another occasion or object (January budget, December budget). Unsure = leave out.",
      numbered(lines.map((line, i) => (shown[i] ? line : LEFT_OUT))),
    );
    if (!Array.isArray(j?.same)) return null;
    return j.same.filter((p) => Array.isArray(p) && p.length === 2).map((p) => p.map((n) => Number(n) - 1)).filter(([x, y]) => x !== y && shown[x] && shown[y]).slice(0, 30);
  }

  // Names for graph nodes, in the same order; null where there is no usable answer. What is missing is asked for once more.
  async translate(words, language) {
    const names = words.map(() => null);
    for (let tries = 0; tries < 2 && names.includes(null); tries++) {
      const j = await this.callJSON(
        `Translate these labels of a task graph into ${JSON.stringify(language)}. Return ONLY JSON {"names":[{"n":number,"name":string}]}, one entry per line, same numbers. `
        + "name = the everyday word, at most 4 words, no articles, no notes in brackets. (verb) = an action: use the form a to-do list uses. Names of people, places and companies: as usually written in that language.",
        words.map((word, i) => (names[i] ? null : `${i + 1}. ${word}`)).filter(Boolean).join("\n"),
      );
      for (const { n, name } of Array.isArray(j?.names) ? j.names.filter(Boolean) : []) if (words[n - 1]) names[n - 1] ||= short(String(name ?? "").replace(/\(.*?\)/g, ""), 4, 32);
    }
    return names;
  }

  // For titles[from … from + size - 1]: {tasks: [{area, spends, subjects, related: [index]} | null], topics}, or null
  async connect(titles, from, size, topics) {
    const j = await this.graphJSON(
      `Return ONLY JSON {"tasks":[{"n":number,"short":string,"action":string|null,"area":string,"spends":boolean,"subjects":[string],"related":[number]}],"subjects":[{"name":string,"parent":string|null,"area":string}]} for tasks ${from + 1} to ${from + size} only. `
      + graphRules(this.settings().graphPrompt) + knownTopics(topics)
      + '"related": up to 3 numbers from the whole list.',
      numbered(titles),
    );
    if (!Array.isArray(j?.tasks)) return null;
    const byNumber = new Map(j.tasks.map((t) => [Number(t?.n), t]));
    const tasks = Array.from({ length: size }, (_, i) => {
      const t = byNumber.get(from + i + 1);
      if (!t) return null;
      const related = [...new Set((Array.isArray(t.related) ? t.related.slice(0, 3) : []).map((n) => Number(n) - 1))].filter((n) => n in titles && n !== from + i);
      return { ...checkTask(t), related };
    });
    return { tasks, topics: checkTopics(j.subjects) };
  }
}
