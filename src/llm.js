// Optional LLM: short JSON answers only. Every failure returns null, and callers keep the offline result.
import { Platform, requestUrl } from "obsidian";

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
const MAX_TOKENS = 2048; // thinking models spend part of this before the short JSON answer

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
const clean = (value) => String(value ?? "").replace(/[%[\]]/g, "").replace(/\s+/g, " ").trim().slice(0, 40).trim() || null;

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
      execFile(s.llmCliCommand || preset.cli, args, { timeout: 30000 }, (error, stdout) =>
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
    const effect = clean(j?.effect);
    return priority || effect ? { priority, effect } : null;
  }

  async winOutcome(title) {
    const s = this.settings();
    const style = (s.winTone === "custom" ? s.customWinPrompt : TONE_STYLE[s.winTone]) || TONE_STYLE.clinical;
    const j = await this.callJSON(
      `Return ONLY JSON {"outcome":"..."} with a 2-4 word concrete positive outcome in the EXACT SAME LANGUAGE as the task. Style: ${style}`,
      `Completed task: ${title}`,
    );
    return clean(j?.outcome);
  }
}
