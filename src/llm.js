// Optional LLM: short JSON answers only. Every failure returns null, and callers keep the offline result.
import { Platform, requestUrl } from "obsidian";
import { CATEGORIES } from "./graph-data";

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

export const WIN_TONES = { clinical: "Clinical / minimal", rpg: "RPG / gamified", warm: "Warm / encouraging", custom: "Custom prompt" };
const TONE_STYLE = {
  clinical: "Clinical/Minimal (e.g. 'Shelter secured', 'Loop closed')",
  rpg: "RPG/Gamified (e.g. '+15 Stamina · Provisioned', '+20 XP · Quest Cleared')",
  warm: "Warm/Encouraging (e.g. 'Future you is grateful', 'Steady progress made')",
};
const PRIORITIES = ["highest", "high", "medium", "low", "lowest"];
const MAX_TOKENS = 4096; // thinking models spend part of this before the short JSON answer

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
export function short(value, maxWords, maxChars) {
  const text = clean(value, 400)?.replace(/[\s.;,]+$/u, "");
  const fits = (s) => words(s).length <= maxWords && s.length <= maxChars;
  if (!text || fits(text)) return text || null;
  const clause = text.split(/[,;:.!?—–]\s/u)[0].trim();
  if (words(clause).length > 1 && fits(clause)) return clause;
  let cut = "";
  for (const part of text.split(" ")) {
    const next = cut ? `${cut} ${part}` : part;
    if (!fits(next)) break;
    cut = next;
  }
  cut = cut.replace(/(?:\s+(?:\p{L}{1,2}|the|and|for|with|для|или|без|при))+$/iu, "").replace(/[^\p{L}\p{N})]+$/u, ""); // no dangling "of the"
  return cut || text.slice(0, maxChars).trim();
}
const phrase = (value) => short(value, 4, 32);
const numbered = (titles) => titles.map((t, i) => `${i + 1}. ${t}`).join("\n");

export class LLM {
  constructor(settings) {
    this.settings = settings; // () => current settings
    this.warnedAt = 0;
  }

  get enabled() {
    const s = this.settings();
    return Boolean(s.llm && s.llmProvider !== "offline" && PROVIDERS[s.llmProvider]);
  }

  async callJSON(system, user) {
    if (!this.enabled) return null;
    const s = this.settings();
    const preset = PROVIDERS[s.llmProvider];
    const endpoint = s.llmEndpoint || preset.endpoint;
    const model = s.llmModel || preset.model;
    try {
      if (preset.cli && s.llmBridgeMode === "cli") return parseJSON(await this.runCli(s, preset, `${system}\n\n${user}\nRespond ONLY with valid JSON.`));
      if (s.llmProvider === "anthropic") {
        const json = await this.post(endpoint, { "x-api-key": s.llmApiKey, "anthropic-version": "2023-06-01" },
          { model, max_tokens: MAX_TOKENS, system, messages: [{ role: "user", content: user }] });
        return parseJSON(json.content?.find((b) => b.type === "text")?.text); // a thinking block can come first
      }
      if (s.llmProvider === "gemini") {
        const json = await this.post(`${endpoint.replace(/\/$/, "")}/${model}:generateContent`, { "x-goog-api-key": s.llmApiKey }, {
          contents: [{ parts: [{ text: `${system}\n\n${user}` }] }],
          generationConfig: { responseMimeType: "application/json", maxOutputTokens: MAX_TOKENS },
        });
        return parseJSON(json.candidates?.[0]?.content?.parts?.map((p) => p.text || "").join(""));
      }
      const body = { model, messages: [{ role: "system", content: system }, { role: "user", content: user }] };
      if (s.llmProvider === "openai" || s.llmProvider === "openrouter") body.response_format = { type: "json_object" };
      if (s.llmProvider === "ollama") body.think = false;
      const json = await this.post(endpoint, s.llmApiKey ? { Authorization: `Bearer ${s.llmApiKey}` } : {}, body);
      return parseJSON(json.choices?.[0]?.message?.content);
    } catch (error) {
      if (Date.now() - this.warnedAt > 60000) {
        this.warnedAt = Date.now();
        console.warn(`Rollover Plus Next: LLM unavailable, using the offline result. ${error?.message || error}`);
      }
      return null;
    }
  }

  async post(url, headers, body) {
    const res = await requestUrl({
      url, method: "POST", throw: false, headers: { "Content-Type": "application/json", ...headers }, body: JSON.stringify(body),
    });
    if (res.status >= 400) throw new Error(`HTTP ${res.status}`);
    return res.json || {};
  }

  runCli(s, preset, prompt) {
    if (!Platform.isDesktopApp) throw new Error("The CLI runner works on desktop only");
    const { execFile } = require("child_process"); // loaded only here: mobile has no Node
    const args = [preset.cli === "claude" ? "-p" : "--prompt", prompt];
    return new Promise((resolve, reject) => {
      execFile(s.llmCliCommand || preset.cli, args, { timeout: 120000 }, (error, stdout) =>
        // error.message would repeat the prompt, and with it the task text
        (error ? reject(new Error(`CLI failed (${error.code ?? error.signal})`)) : resolve(stdout)));
    });
  }

  // {priority, effect} for a new task, or null
  async label(title, today) {
    const j = await this.callJSON(
      'Return ONLY JSON {"priority":"highest"|"high"|"medium"|"low"|"lowest"|null,"effect":string|null}. '
      + "effect = 2-4 word concrete outcome of finishing the task, in the SAME language as the task "
      + `(e.g. "eat lunch" -> "hunger eliminated"; "оплатить аренду" -> "жильё оплачено"). Today: ${today}.`,
      `Task: ${title}`,
    );
    const priority = PRIORITIES.includes(j?.priority) ? j.priority : null;
    const effect = phrase(j?.effect);
    return priority || effect ? { priority, effect } : null;
  }

  // tasks: [{title, tag}] → [{outcome, buff, tag}] in the same order, or null
  async describeWins(tasks) {
    const s = this.settings();
    const style = (s.winTone === "custom" ? s.customWinPrompt : TONE_STYLE[s.winTone]) || TONE_STYLE.clinical;
    const j = await this.callJSON(
      'The user finished these tasks. Return ONLY JSON {"wins":[{"n":number,"tag":string,"outcome":string,"buff":string}]}, one entry per task. '
      + `tag = the area of life the task belongs to: repeat the one given in brackets, or if there is none choose from ${CATEGORIES.join(", ")}. `
      + "outcome = concrete positive outcome, 2-4 words, at most 30 characters, about that area rather than the chore itself "
      + '(e.g. "pay rent [Shelter]" -> "Shelter secured"; "оплатить аренду [Shelter]" -> "Жильё оплачено"). '
      + "buff = what finishing it keeps giving the person, written like a buff description in a game, 3-8 words, at most 60 characters "
      + '(e.g. "pay rent" -> "No housing worries this month"; "уснуть пораньше" -> "Ясная голова и больше сил с утра"). '
      + `Only claim what follows from the task. Write outcome and buff in the EXACT SAME LANGUAGE as each task. Style: ${style}`,
      numbered(tasks.map((t) => (t.tag ? `${t.title} [${t.tag}]` : t.title))),
    );
    if (!Array.isArray(j?.wins)) return null;
    const byNumber = new Map(j.wins.map((w) => [Number(w?.n), w]));
    return tasks.map((_, i) => ({ tag: clean(byNumber.get(i + 1)?.tag, 20), outcome: phrase(byNumber.get(i + 1)?.outcome), buff: short(byNumber.get(i + 1)?.buff, 8, 60) }));
  }

  // Categories and related tasks for titles[from … from + size - 1]: [{categories, related: [index]} | null], or null
  async connect(titles, from, size) {
    const j = await this.callJSON(
      `You organise a person's tasks into a graph. Return ONLY JSON {"tasks":[{"n":number,"categories":[string],"related":[number]}]} for tasks ${from + 1} to ${from + size} only. `
      + `categories = 1-2 of: ${CATEGORIES.join(", ")}. Invent a one-word English category only if none fits. Add Expenses when the task costs money. `
      + "related = up to 3 numbers from the whole list with a real link: same project, person, goal, or one leads to the other. Use [] if there is none.",
      numbered(titles),
    );
    if (!Array.isArray(j?.tasks)) return null;
    const byNumber = new Map(j.tasks.map((t) => [Number(t?.n), t]));
    return Array.from({ length: size }, (_, i) => {
      const t = byNumber.get(from + i + 1);
      const list = (v, max) => (Array.isArray(v) ? v.slice(0, max) : []);
      const categories = [...new Set(list(t?.categories, 2).map((c) => clean(c, 20)).filter(Boolean))];
      const related = [...new Set(list(t?.related, 3).map((n) => Number(n) - 1))].filter((n) => n in titles && n !== from + i);
      return categories.length ? { categories, related } : null;
    });
  }
}
