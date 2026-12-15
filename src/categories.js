// What a task is about. Rules that keep the tags meaningful:
// 1. A task has ONE area, from this fixed list. Nothing else can become an area, whatever the LLM answers.
// 2. Expenses is not an area but a separate yes/no: does doing this task itself pay for something?
//    "pay rent" does, "clean the apartment" does not. Unsure = no.
// 3. The only fixed parent is Expenses -> Finances. An area never belongs to Expenses, only a task does.
// 4. The user's own #tag/subtag always wins and is kept as written.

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

const SPENDS = new RegExp(`${START}(?:(?:pay|buy|purchase|renew|subscribe)${END}(?! attention)|grocer|supermarket|оплат|заплат|купи|покуп|сплат|придбат|zapłac|kupić|zakupy|comprar|pagar|kaufen|bezahl|acheter|payer${END})`, "iu");

// A guess from the words alone: {area: name | null, spends}
export function classify(text) {
  const src = String(text || "");
  return { area: AREA_RULES.find(([, re]) => re.test(src))?.[0] || null, spends: SPENDS.test(src) };
}

// What the LLM is told, and how its answer is checked.
export const AREA_PROMPT = `area = the ONE part of life the task is about, from this list only: ${AREAS.join(", ")}; "none" if unsure. `
  + "spends = true only if doing the task itself pays for or buys something (pay rent, buy milk, renew a domain); "
  + "false if it only involves things that cost money (clean the apartment, cook dinner, plan the budget, send an invoice). ";
export const checkArea = (answer) => ({
  area: AREAS.find((a) => a.toLowerCase() === String(answer?.area ?? "").trim().toLowerCase()) || null,
  spends: answer?.spends === true,
});

export const ownTag = (title) => String(title).match(/(?:^|\s)#([^\s#]*\p{L}[^\s#]*)/u)?.[1].replace(/^\/+|[/.,;:!?]+$/gu, "").split(/\/+/u) || null;
export const linkOf = (links, key) => (links && Object.hasOwn(links, key) && links[key].area !== undefined ? links[key] : null);

// {path, area, spends, own}. path runs from general to specific: ["Finances", "Expenses", "Shelter"]; empty = no tag.
export function categorize(title, key, links) {
  const own = ownTag(title);
  if (own) return { path: own, area: own.at(-1), spends: own.some((p) => /^expenses?$/iu.test(p)), own: true };
  const { area, spends } = linkOf(links, key) || classify(title);
  const money = spends ? ["Finances", "Expenses"] : [];
  return { path: [...money, ...(area && !(spends && area === "Finances") ? [area] : [])], area, spends, own: false };
}
