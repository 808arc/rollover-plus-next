// Optional LLM: short JSON answers only. Every failure returns null, and callers keep the offline result.
import { Notice, Platform, requestUrl } from "obsidian";
import { keyFor, resolveCommand } from "./device";
import { RefusedAddress, checkEndpoint } from "./endpoint";
import { checkArea, checkSubjects, checkTopics, entryOf, graphRules, resolveTopic, checkAction, checkShort, graphFaults } from "./categories";

export const PROVIDERS = {
  offline: { label: "Offline (no LLM)" },
  anthropic: { label: "Anthropic Claude API", endpoint: "https://api.anthropic.com/v1/messages", model: "claude-haiku-5-5" },
  gemini: { label: "Google Gemini API", endpoint: "https://generativelanguage.googleapis.com/v1beta/models", model: "gemini-3.8-flash" },
  openai: { label: "OpenAI API", endpoint: "https://api.openai.com/v1/chat/completions", model: "gpt-4o-mini" },
  openrouter: { label: "OpenRouter", endpoint: "https://openrouter.ai/api/v1/chat/completions", model: "anthropic/claude-haiku-5.5" },
  ollama: { label: "Local Ollama / llama.cpp", endpoint: "http://127.0.0.1:11434/v1/chat/completions", model: "gemma3:4b" },
  "claude-code": { label: "Claude Code (local bridge or CLI)", endpoint: "http://127.0.0.1:8787/v1/chat/completions", model: "claude-sonnet-5-5", cli: "claude" },
  "google-antigravity": { label: "Google Antigravity (local bridge or CLI)", endpoint: "http://127.0.0.1:8899/v1/chat/completions", model: "gemini-3.8-flash", cli: "antigravity" },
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

// A bridge that never answers must not keep a request, and with it a regeneration, open forever.
function within(ms, promise) {
  let timer;
  const late = new Promise((_, reject) => { timer = setTimeout(() => reject(new Error(`no answer after ${ms / 1000} s`)), ms); });
  return Promise.race([promise, late]).finally(() => clearTimeout(timer));
}

export class LLM {
  constructor(settings, device = {}) {
    this.settings = settings; // () => current settings
    this.allowProgram = device.allowProgram || (async () => false); // (full path) => whether it may run on this device
    this.confirmEndpoint = device.confirmEndpoint || (async () => {}); // an address from synced data waits for the person
    this.warnedAt = 0;
    this.refusedHosts = new Set(); // hosts already named in a notice this session
    this.timeout = 120000; // per request; nothing in the app waits for it, and a local model can be slow
    this.pausedUntil = 0; // shared by all requests, so parallel ones back off together
  }

  sleep(ms) { return new Promise((resolve) => setTimeout(resolve, ms)); }

  get enabled() {
    const s = this.settings();
    return Boolean(s.llm && s.llmProvider !== "offline" && PROVIDERS[s.llmProvider]);
  }

  async callJSON(system, user) {
    if (!this.enabled) return null;
    const cli = PROVIDERS[this.settings().llmProvider].cli && this.settings().llmBridgeMode === "cli";
    if (!cli) await this.confirmEndpoint(); // before the address is read
    const s = this.settings();
    const preset = PROVIDERS[s.llmProvider];
    // An address or key set for one provider never goes to another, e.g. after data.json synced a new provider.
    const endpoint = (s.llmEndpointFor === s.llmProvider && s.llmEndpoint) || preset.endpoint;
    const key = keyFor(s.llmApiKeys, s.llmProvider);
    const model = s.llmModel || preset.model;
    try {
      if (preset.cli && s.llmBridgeMode === "cli") return parseJSON(await this.runCli(s, preset, `${system}\n\n${user}\nRespond ONLY with valid JSON.`));
      if (s.llmProvider === "anthropic") {
        const json = await this.post(endpoint, { "x-api-key": key, "anthropic-version": "2023-06-01" },
          { model, max_tokens: MAX_TOKENS, system, messages: [{ role: "user", content: user }] });
        return parseJSON(json.content?.find((b) => b.type === "text")?.text); // a thinking block can come first
      }
      if (s.llmProvider === "gemini") {
        const json = await this.post(`${endpoint.replace(/\/$/, "")}/${model}:generateContent`, { "x-goog-api-key": key }, {
          contents: [{ parts: [{ text: `${system}\n\n${user}` }] }],
          generationConfig: { responseMimeType: "application/json", maxOutputTokens: MAX_TOKENS },
        });
        return parseJSON(json.candidates?.[0]?.content?.parts?.map((p) => p.text || "").join(""));
      }
      const body = { model, messages: [{ role: "system", content: system }, { role: "user", content: user }] };
      if (s.llmProvider === "openai" || s.llmProvider === "openrouter") body.response_format = { type: "json_object" };
      if (s.llmProvider === "ollama") body.think = false;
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

  async runCli(s, preset, prompt) {
    if (!Platform.isDesktopApp) throw new Error("The CLI runner works on desktop only");
    const file = resolveCommand(s.llmCliCommand || preset.cli);
    if (!file) throw new Error("CLI not found");
    if (!(await this.allowProgram(file))) throw new Error("CLI not allowed on this device");
    const { execFile } = require("child_process"); // loaded only here: mobile has no Node
    const args = [preset.cli === "claude" ? "-p" : "--prompt", prompt];
    return new Promise((resolve, reject) => {
      execFile(file, args, { timeout: this.timeout }, (error, stdout) =>
        // error.message would repeat the prompt, and with it the task text
        (error ? reject(new Error(`CLI failed (${error.code ?? error.signal})`)) : resolve(stdout)));
    });
  }

  // {priority, effect, area, spends, subjects, topics} for a new task, or null
  async label(title, today, topics) {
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

  // tasks: [{title, path, times, steps}] → {wins: [{outcome, buff, area, spends, subjects}] in the same order, topics}, or null.
  // path = known tags, general to specific
  async describeWins(tasks, topics) {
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
    const wins = tasks.map((t, i) => ({ ...checkTask(byNumber.get(i + 1)), outcome: buffOf(byNumber.get(i + 1)?.outcome, t.title), buff: short(byNumber.get(i + 1)?.buff, 8, 60) }));
    return { wins, topics: checkTopics(j.subjects) };
  }

  // Pairs of lines that mean the same, as [[index, index]], or null
  async duplicates(lines) {
    const j = await this.callJSON(
      'These are tags and tasks of one person. Find duplicates: two lines of the same kind that mean exactly the same in other words or another language. Return ONLY JSON {"same":[[number,number]]}, [] if there are none. '
      + "luggage = baggage, renew passport = extend passport. NOT duplicates: broader and narrower (doctor, dentist), related (rent, garage rent), another occasion or object (January budget, December budget). Unsure = leave out.",
      numbered(lines),
    );
    if (!Array.isArray(j?.same)) return null;
    return j.same.filter((p) => Array.isArray(p) && p.length === 2).map((p) => p.map((n) => Number(n) - 1)).filter(([x, y]) => x !== y && x in lines && y in lines).slice(0, 30);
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
