// "cancel <task>" / "move <task> to friday" typed as a checkbox: edits a held (future) task.
import { whenToIso, takeBang } from "./dates";

const CANCEL_RE = /^(?:cancel|drop|delete|remove|отменить|отмени|удали|удалить|скасувати|скасуй|видали|anuluj|usuń|בטל|cancelar|cancela|absagen|annuler|annule)\s+(.+)$/iu;
// Greedy first group: "move notes to folder to friday" splits at the last "to".
const MOVE_RES = [
  /^(?:move|reschedule|postpone|shift)\s+(.+)\s+(?:to|for|until)\s+(.+)$/iu,
  /^(?:перенести|перенеси|отложить|отложи|відклади)\s+(.+)\s+(?:на|до)\s+(.+)$/iu,
  /^(?:przenieś|przesuń)\s+(.+)\s+na\s+(.+)$/iu,
  /^(?:mover|mueve|posponer)\s+(.+)\s+(?:al|a|para)\s+(.+)$/iu,
  /^(?:verschiebe|verschieben)\s+(.+)\s+auf\s+(.+)$/iu,
  /^(?:déplacer|déplace|reporter|reporte)\s+(.+)\s+(?:au|à)\s+(.+)$/iu,
  /^העבר\s+(.+)\s+ל(.+)$/u,
];

// {mode: "cancel", query} | {mode: "move", query, date, priority?} | null. A `!` marker at the start or end
// (UX-19) is not part of the words; a move also sets that priority.
export function detectCommand(raw, today, languages) {
  const { text, priority } = takeBang(String(raw).normalize("NFC")); // "usuń" typed as u+s+u+n+combining accent
  const cancel = text.match(CANCEL_RE);
  if (cancel) return { mode: "cancel", query: cancel[1].trim() };
  for (const re of MOVE_RES) {
    const m = text.match(re);
    const date = m && whenToIso(m[2], today, languages);
    if (date) return { mode: "move", query: m[1].trim(), date, ...(priority && { priority }) };
  }
  return null;
}

// Words are split on anything that is not a Unicode letter, mark or digit (\b only knows ASCII), so RU/UK/PL/HE work.
const words = (s) => String(s).normalize("NFC").toLowerCase().split(/[^\p{L}\p{M}\p{N}]+/u).filter((w) => w.length >= 2);
// Inflected forms may fit: after a shared stem of 4+ letters (all of the shorter word, or all but its last letter)
// the longer one may run on by up to 2 letters (врача/врач, raportu/raport). This also fits plan/plant, so such a
// fit is only offered in a list, never acted on directly. A shorter start ("gym" of "gymnastics") never fits.
const sameStem = (a, b) => {
  const [s, l] = a.length <= b.length ? [a, b] : [b, a];
  let p = 0;
  while (p < s.length && s[p] === l[p]) p++;
  return p >= Math.max(4, s.length - 1) && l.length - p <= 2;
};

// Every task sharing more than half of the query's words, best first, as {item, exact}. exact: every query word
// is a whole word of the task, so nothing rests on an ending or on a partial share. Exactly half is not enough: "cancel gym membership" must not cancel a task called "gym".
export function fitTasks(query, items) {
  const q = words(query);
  const share = (title, same) => q.filter((a) => title.some((b) => same(a, b))).length / (q.length || 1);
  return items
    .map((item) => {
      const title = words(item.title);
      return { item, score: share(title, (a, b) => a === b || sameStem(a, b)), exact: q.length > 0 && share(title, (a, b) => a === b) === 1 };
    })
    .filter((x) => x.score > 0.5)
    .sort((a, b) => b.score - a.score || b.exact - a.exact)
    .map(({ item, exact }) => ({ item, exact }));
}

export const matchTasks = (query, items) => fitTasks(query, items).map((x) => x.item);

// The task a command may change without asking: the only fit, by whole words. Otherwise null (the caller asks).
export function matchTask(query, items) {
  const found = fitTasks(query, items);
  return found.length === 1 && found[0].exact ? found[0].item : null;
}
