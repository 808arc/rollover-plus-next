// Line differences, used to undo one change without touching what happened after it.
import { splitLines } from "./markdown";

const MAX_CELLS = 4e6; // above this the changed middle is treated as one block

export interface DiffHunk {
  from: number;
  to: number;
  lines: string[];
}

// What turns the lines a into b: [{from, to, lines}] = replace a[from..to) with `lines`.
export function diff(a: readonly string[], b: readonly string[]): DiffHunk[] {
  let start = 0;
  let m = a.length;
  let n = b.length;
  while (start < m && start < n && a[start] === b[start]) start++;
  while (m > start && n > start && a[m - 1] === b[n - 1]) { m--; n--; }
  const rows = m - start;
  const cols = n - start;
  if (!rows && !cols) return [];
  if (rows * cols > MAX_CELLS) {
    const sliced = b.slice(start, n);
    return [{ from: start, to: m, lines: sliced }];
  }
  const w = cols + 1;
  const common = new Uint32Array((rows + 1) * w); // longest common run of lines from (i, j) on
  for (let i = rows - 1; i >= 0; i--) {
    for (let j = cols - 1; j >= 0; j--) {
      const aVal = a[start + i];
      const bVal = b[start + j];
      const nextDiag = common[(i + 1) * w + j + 1] ?? 0;
      const nextDown = common[(i + 1) * w + j] ?? 0;
      const nextRight = common[i * w + j + 1] ?? 0;
      const val = aVal === bVal ? nextDiag + 1 : Math.max(nextDown, nextRight);
      const cell = common[i * w + j];
      if (cell !== undefined) {
        common[i * w + j] = val;
      }
    }
  }
  const hunks: DiffHunk[] = [];
  let open: DiffHunk | null = null;
  for (let i = 0, j = 0; i < rows || j < cols;) {
    const aVal = a[start + i];
    const bVal = b[start + j];
    if (i < rows && j < cols && aVal !== undefined && bVal !== undefined && aVal === bVal) {
      open = null;
      i++;
      j++;
      continue;
    }
    if (!open) {
      open = { from: start + i, to: start + i, lines: [] };
      hunks.push(open);
    }
    const downVal = common[(i + 1) * w + j] ?? 0;
    const rightVal = common[i * w + j + 1] ?? 0;
    if (j >= cols || (i < rows && downVal >= rightVal)) {
      i++;
      open.to++;
    } else {
      const line = b[start + j++];
      if (line !== undefined) {
        open.lines.push(line);
      }
    }
  }
  return hunks;
}

interface SplitResult {
  lines: string[];
  nl: string;
}
const splitLinesTyped = (content: string): SplitResult => (splitLines as unknown as (c: string) => SplitResult)(content);

// Takes the change before → after out of `now`, keeping later edits. Null if the same lines were edited since.
export function takeBack(before: string, after: string, now: string): string | null {
  if (now === after) return before;
  const nowSplit = splitLinesTyped(now);
  const lines = nowSplit.lines;
  const nl = nowSplit.nl;
  const afterSplit = splitLinesTyped(after);
  const base = afterSplit.lines;
  const since = diff(base, lines);
  const same = (x: DiffHunk, y: DiffHunk) => x.from === y.from && x.to === y.to && x.lines.join("\n") === y.lines.join("\n");
  const beforeSplit = splitLinesTyped(before);
  const beforeLines = beforeSplit.lines;
  const undo = diff(base, beforeLines).filter((u) => !since.some((s) => same(s, u))); // already taken back
  if (undo.some((u) => since.some((s) => u.from < s.to && s.from < u.to))) return null;
  const out = [...base];
  const combined = [...undo, ...since].sort((x, y) => x.from - y.from || x.to - y.to).reverse();
  for (const h of combined) {
    out.splice(h.from, h.to - h.from, ...h.lines);
  }
  return out.join(nl);
}
