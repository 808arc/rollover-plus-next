// What a task is about. Rules that keep the tags meaningful:
// 1. A task has ONE area, from this fixed list. Nothing else can become an area, whatever the LLM answers.
// 2. Expenses is not an area but a separate yes/no: does doing this task itself pay for something?
//    "pay rent" does, "clean the apartment" does not. Unsure = no.
// 3. The only fixed parent is Expenses -> Finances. An area never belongs to Expenses, only a task does.
// 4. The user's own #tag/subtag always wins and is kept as written.
// 5. Below the areas grow subjects (#phone, #netflix, #mom), found by the LLM. Each has one broader subject
//    or sits right under one area, so every subject leads up to the fixed list.

const START = "(?:^|[^\\p{L}])";
const END = "(?=[^\\p{L}]|$)";
const rule = (stems, whole = "") => new RegExp(`${START}(?:${stems}${whole && `|(?:${whole})${END}`})`, "iu");

// First match wins, so the more specific areas come first.
const AREA_RULES = [
  ["Shelter", rule("mortgage|apartment|landlord|аренд|оренд|квартплат|czynsz|alquiler|miete", "rent|lease|flat")],
  ["Utilities", rule("utilit|electric|water bill|gas bill|internet|wifi|phone bill|электрич|интернет|коммунал|prąd")],
  ["Food", rule("grocer|supermarket|breakfast|lunch|dinner|cook|jedzenie|zakupy|продукт|обед|ужин|завтрак", "food|milk|bread|еда|еду|market")],
  ["Commute", rule("subway|transit|taxi|parking|commute|проезд|метро|бензин|такси", "metro|uber|fuel|train|bus|gas")],
  ["Treats", rule("coffee|matcha|dessert|concert|кофе|десерт|подарок|кино", "kawa|treat|cake|movie|game|gift")],
  ["Finances", rule("budget|invest|savings|налог|бюджет|вклад", "bank|tax|taxes|банк")],
  ["Work", rule("architecture|client|career|portfolio|review|deploy|oauth|slide|invoice|report|inbox|клиент|отчёт|отчет", "deck|code|pr|api")],
  ["Home", rule("plant|monstera|clean|laundry|полить|монстер|уборк|убрать", "dishes")],
  ["Health", rule("stretch|hydration|dentist|doctor|workout|siłown|лікар|врач|зуб|трениров", "gym|run|walk|water|sleep|спать|уснуть")],
  ["Learning", rule("learn|study|course|учить|выучить|курс|лекци", "book|read")],
  ["Personal", rule("family|friend|hiking|passport|маме|позвон|друз", "call|mom|dad")],
];
export const AREAS = AREA_RULES.map(([name]) => name);
// What a finished task in an area did for you, while there is no better text.
export const AREA_BUFFS = {
  Shelter: "Home secured", Utilities: "Bills under control", Food: "Food sorted", Commute: "Travel sorted", Treats: "Joy added", Finances: "Finances in order",
  Work: "Work moved forward", Home: "Home improved", Health: "Health improved", Learning: "Knowledge gained", Personal: "Life in order",
};

const SPENDS = new RegExp(`${START}(?:(?:pay|buy|purchase|renew|subscribe)${END}(?! attention)|grocer|supermarket|оплат|заплат|купи|покуп|сплат|придбат|zapłac|kupić|zakupy|comprar|pagar|kaufen|bezahl|acheter|payer${END})`, "iu");

// A guess from the words alone: {area: name | null, spends}
export function classify(text) {
  const src = String(text || "");
  return { area: AREA_RULES.find(([, re]) => re.test(src))?.[0] || null, spends: SPENDS.test(src) };
}

// The editable part of what the LLM is told about tags (setting `graphPrompt`).
export const GRAPH_PROMPT = `Task graph. Wiki-style.
area: 1, from list. Unsure = none.
spends: true only if doing task = paying or buying. pay rent, buy milk, renew domain = true. clean apartment, cook dinner, plan budget, send invoice = false.
subjects: 1-2 per task. Thing, person, place. English, lowercase, singular noun or name. No actions, no areas, nothing not in task. pay phone bill = phone. cancel netflix = netflix. Tool or way of doing = no subject: call mom = mom, not phone. Reuse known.
parent: broader subject. Always look for one. mom < family, netflix < subscription, laptop < device. Truly none = null.
action: the verb. call, buy, pay, book, send, clean, cook, fix, plan, read, write. Other only if none fits. buy and purchase = buy. No verb (gym, dentist) = null.
short: graph label. 1-3 words, no articles, not just the subject. cook the dinner before friday = cook dinner.
related: real link only. Same project, person, goal, or one leads to other. None = [].`;
// The part that is always added, whatever the setting says. The answer is checked below as well.
export const graphRules = (prompt, list = "subjects") => `${prompt?.trim() || GRAPH_PROMPT}
Areas, no others: ${AREAS.join(", ")}, none.
Top-level "${list}": each subject once, with parent and area.
"short": max 3 words. "action": one verb, base form, or null.
short, action, subjects and parents are ALWAYS English, whatever language the task is in. позвонить маме = same answer as call mom: action call, subject mom, short call mom. Names in Latin letters: Львів = lviv.
`;
// Every answer is checked against the rules above. What breaks them is sent back once (see llm.js), and never stored.
const ENGLISH = /^(?:[^\p{L}]|\p{Script=Latin})*$/u;
const english = (value) => (typeof value === "string" && ENGLISH.test(value) ? value : null);
export const checkShort = english;
export function checkAction(value, subjects = []) {
  const verb = english(value)?.trim().toLowerCase();
  return verb && /^\p{L}{2,16}$/u.test(verb) && verb !== "none" && verb !== "null" && !subjects.includes(verb) ? verb : null;
}
// What is wrong with an answer, in words the model can act on.
export function graphFaults(answer) {
  const items = answer?.tasks || answer?.wins || [answer];
  const topics = [answer?.topics, answer?.subjects].flatMap((list) => (Array.isArray(list) ? list.filter((t) => t && typeof t === "object") : []));
  const faults = new Set();
  const foreign = (where, values) => values.forEach((v) => { if (typeof v === "string" && english(v) === null) faults.add(`${where}"${v}" is not English`); });
  for (const item of Array.isArray(items) ? items : []) {
    const where = item?.n ? `n ${item.n}: ` : "";
    foreign(where, [item?.short, item?.action, ...(Array.isArray(item?.subjects) ? item.subjects : [])]);
    if (typeof item?.action === "string" && /\S\s+\S/.test(item.action)) faults.add(`${where}action "${item.action}" is not one verb`);
  }
  for (const { name, parent } of topics) foreign("", [name, parent]);
  return [...faults].slice(0, 30);
}
export const checkArea = (answer) => ({
  area: AREAS.find((a) => a.toLowerCase() === String(answer?.area ?? "").trim().toLowerCase()) || null,
  spends: answer?.spends === true,
});

// Subjects: {id: {parent: id | null, area, at, fixed}}. `fixed` is what the user set by hand, here and in links.
// It is kept apart, so nothing the LLM answers later can replace it. A merged subject has fixed.alias.
const RESERVED = new Set([...AREAS, "Expenses", "General", "None", "Task", "Thing", "Other"].map((a) => a.toLowerCase()));
export function subjectId(name) {
  const id = String(name ?? "").normalize("NFC").toLowerCase().replace(/^\s*(?:#|the |an? )/u, "").replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-+|-+$/g, "");
  return /\p{L}/u.test(id) && id.length <= 24 && id.split("-").length <= 3 && !RESERVED.has(id) ? id : null;
}
export const checkSubjects = (names) => [...new Set((Array.isArray(names) ? names : []).map((name) => subjectId(english(name))).filter(Boolean))].slice(0, 2);
export function checkTopics(list) {
  const topics = {};
  for (const t of Array.isArray(list) ? list : []) {
    const id = subjectId(english(t?.name)), parent = subjectId(english(t?.parent)), { area } = checkArea(t);
    if (!id || !area) continue; // a subject without a place is not a tag
    topics[id] ||= { parent: parent === id ? null : parent, area };
    if (parent && parent !== id) topics[parent] ||= { parent: null, area };
  }
  return topics;
}
// A link or subject as it counts now: what the user corrected goes over what the LLM said.
export const entryOf = (map, key) => (map && Object.hasOwn(map, key) ? { ...map[key], ...map[key].fixed } : null);
// The subject another one was merged into, or the subject itself.
export function resolveTopic(id, topics) {
  const seen = new Set();
  for (let next; !seen.has(id) && (next = entryOf(topics, id)?.alias); id = next) seen.add(id);
  return id;
}
// {area, chain, fixed} of a subject, chain from general to specific; fixed = placed by hand.
// Stops at a loop, which two devices could create together.
export function topicPath(id, topics = {}) {
  const chain = [];
  let at = resolveTopic(id, topics), fixed = at !== id, area = null;
  for (let t; at && (t = entryOf(topics, at)) && !chain.includes(at) && chain.length < 5; at = t.parent && resolveTopic(t.parent, topics)) {
    chain.unshift(at);
    area = t.area;
    fixed ||= Boolean(t.fixed);
  }
  return chain.length ? { area, chain, ...(fixed && { fixed }) } : null;
}

export const ownTag = (title) => String(title).match(/(?:^|\s)#([^\s#]*\p{L}[^\s#]*)/u)?.[1].replace(/^\/+|[/.,;:!?]+$/gu, "").split(/\/+/u) || null;
export const linkOf = (links, key) => { const l = entryOf(links, key); return l?.area !== undefined ? l : null; };

// Known subjects written in a title, longest first: "fix desktop phone" names #phone.
function namedSubjects(title, topics) {
  const words = String(title).toLowerCase().replace(/(?:^|\s)#\S+/gu, " ").match(/[\p{L}\p{N}]+/gu) || [];
  const found = [];
  for (let i = 0; i < words.length; i++) {
    for (let n = 3; n > 0; n--) {
      const id = words.slice(i, i + n).join("-");
      const name = [id, id.replace(/s$/, "")].find((x) => Object.hasOwn(topics, x));
      if (!name) continue;
      found.push(name);
      i += n - 1;
      break;
    }
  }
  return found;
}
// What a task is about: what the LLM said and what its title names, or only what the user chose.
export function subjectsOf(title, key, links, topics = {}) {
  const link = linkOf(links, key);
  const all = [...(link?.subjects || []), ...(link?.fixed?.subjects ? [] : namedSubjects(title, topics))];
  return [...new Set(all.map((id) => resolveTopic(id, topics)))].filter((id) => Object.hasOwn(topics, id));
}

// {path, area, spends, own}. path runs from general to specific: ["Finances", "Expenses", "Utilities", "phone"]; empty = no tag.
export function categorize(title, key, links, topics) {
  const own = ownTag(title);
  if (own) return { path: own, area: own.at(-1), spends: own.some((p) => /^expenses?$/iu.test(p)), own: true };
  const { area: guess, spends, fixed } = linkOf(links, key) || classify(title);
  const about = subjectsOf(title, key, links, topics).map((id) => topicPath(id, topics)).filter(Boolean);
  const area = fixed?.area !== undefined ? guess : about.find((t) => t.fixed)?.area || guess || about[0]?.area || null; // tasks follow a subject moved by hand
  const subject = about.find((t) => t.area === area)?.chain || about[0]?.chain.slice(-1) || [];
  const money = spends ? ["Finances", "Expenses"] : [];
  return { path: [...money, ...(area && !(spends && area === "Finances") ? [area] : []), ...subject], area, spends, own: false };
}
