// Line differences, used to undo one change without touching what happened after it.
import { splitLines } from "./markdown";

const MAX_CELLS = 4e6; // above this the changed middle is treated as one block

// What turns the lines a into b: [{from, to, lines}] = replace a[from..to) with `lines`.
export function diff(a, b) {
  let start = 0, m = a.length, n = b.length;
  while (start < m && start < n && a[start] === b[start]) start++;
  while (m > start && n > start && a[m - 1] === b[n - 1]) { m--; n--; }
  const rows = m - start, cols = n - start;
  if (!rows && !cols) return [];
  if (rows * cols > MAX_CELLS) return [{ from: start, to: m, lines: b.slice(start, n) }];
  const w = cols + 1;
  const common = new Uint32Array((rows + 1) * w); // longest common run of lines from (i, j) on
  for (let i = rows - 1; i >= 0; i--) {
    for (let j = cols - 1; j >= 0; j--) {
      common[i * w + j] = a[start + i] === b[start + j] ? common[(i + 1) * w + j + 1] + 1 : Math.max(common[(i + 1) * w + j], common[i * w + j + 1]);
    }
  }
  const hunks = [];
  let open = null;
  for (let i = 0, j = 0; i < rows || j < cols;) {
    if (i < rows && j < cols && a[start + i] === b[start + j]) { open = null; i++; j++; continue; }
    if (!open) hunks.push((open = { from: start + i, to: start + i, lines: [] }));
    if (j >= cols || (i < rows && common[(i + 1) * w + j] >= common[i * w + j + 1])) { i++; open.to++; }
    else open.lines.push(b[start + j++]);
  }
  return hunks;
}

// Takes the change before → after out of `now`, keeping later edits. Null if the same lines were edited since.
export function takeBack(before, after, now) {
  if (now === after) return before;
  const { lines, nl } = splitLines(now);
  const base = splitLines(after).lines;
  const since = diff(base, lines);
  const same = (x, y) => x.from === y.from && x.to === y.to && x.lines.join("\n") === y.lines.join("\n");
  const undo = diff(base, splitLines(before).lines).filter((u) => !since.some((s) => same(s, u))); // already taken back
  if (undo.some((u) => since.some((s) => u.from < s.to && s.from < u.to))) return null;
  const out = [...base];
  for (const h of [...undo, ...since].sort((x, y) => x.from - y.from || x.to - y.to).reverse()) out.splice(h.from, h.to - h.from, ...h.lines);
  return out.join(nl);
}
