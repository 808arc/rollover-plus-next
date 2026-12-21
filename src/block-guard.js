// Live Preview: the cursor skips the ```rollover-plus``` block and typing cannot change it.
// Source mode stays free, so the block can still be edited or removed there.
import { EditorSelection, EditorState } from "@codemirror/state";
import { editorLivePreviewField } from "obsidian";

// The fences Obsidian's Live Preview renders: three or more ` or ~. The closing one starts with the same
// indent and characters as the opening one, and may be longer.
const OPEN = /^( {0,3}(?:~~~+|```+))[ \t]*rollover-plus(?:-next)?(?![\w/+#-])[^`]*$/;
const INSIDE = /^\s*(limit:.*)?$/i;
const CLOSE = /^( {0,3}(?:~~~+|```+)) *$/;
const REACH = 20; // a longer block is not ours

// The closed block that contains or touches `pos`, as {from, to}, or null.
export function blockAt(doc, pos) {
  const at = doc.lineAt(pos).number;
  let top = at, fence;
  for (; !(fence = OPEN.exec(doc.line(top).text)?.[1]); top--) {
    const { text } = doc.line(top);
    if (top === 1 || at - top > REACH || !(INSIDE.test(text) || (top === at && CLOSE.test(text)))) return null;
  }
  for (let n = top + 1; n <= doc.lines && n - top <= REACH; n++) {
    const { text, to } = doc.line(n);
    if (CLOSE.exec(text)?.[1].startsWith(fence)) return n >= at ? { from: doc.line(top).from, to } : null;
    if (!INSIDE.test(text)) return null;
  }
  return null;
}

// True when an edit would leave a damaged block. Removing the whole block by selecting it is allowed.
function damages(tr) {
  const { doc } = tr.startState;
  let bad = false;
  tr.changes.iterChanges((from, to, _a, _b, inserted) => {
    for (const b of [blockAt(doc, from), blockAt(doc, to)]) {
      if (!b || (from <= b.from && to >= b.to && from < to)) continue;
      const text = inserted.toString();
      if (from === to && ((to === b.from && text.endsWith("\n")) || (from === b.to && text.startsWith("\n")))) continue;
      bad = true;
    }
  });
  return bad;
}

// Where a cursor that landed in the block goes: past it in the direction it was moving.
function outside(doc, block, was) {
  const above = block.from > 0 ? block.from - 1 : null;
  const below = block.to < doc.length ? block.to + 1 : null;
  return was > block.to ? above ?? below : below ?? above;
}

export const blockGuard = (livePreview = (state) => state.field(editorLivePreviewField, false)) =>
  EditorState.transactionFilter.of((tr) => {
    if (!livePreview(tr.startState)) return tr;
    if (tr.docChanged && ["input", "delete", "move"].some((e) => tr.isUserEvent(e)) && damages(tr)) return [];
    if (!tr.selection) return tr;
    const doc = tr.newDoc;
    const was = tr.docChanged ? tr.changes.mapPos(tr.startState.selection.main.head) : tr.startState.selection.main.head;
    let moved = false, append = false;
    const ranges = tr.newSelection.ranges.map((r) => {
      const block = blockAt(doc, r.head);
      if (!block || r.anchor < block.from || r.anchor > block.to) return r; // selecting across the block is fine
      const to = outside(doc, block, was);
      // Nothing below the block: going there (arrow down, a click under it) starts a new last line.
      if (block.to === doc.length && was <= block.to && tr.isUserEvent("select")) append = true;
      else if (to === null) return r; // the block is the whole note
      moved = true;
      return EditorSelection.cursor(append ? doc.length + 1 : to);
    });
    if (!moved) return tr;
    const changes = append ? { from: doc.length, insert: "\n" } : undefined;
    return [tr, { changes, selection: EditorSelection.create(ranges, tr.newSelection.mainIndex), sequential: true }];
  });

// A note opens with the cursor at its start, which may be the block: move it out, or leave the editor.
export function leaveBlock(cm, livePreview = (state) => state.field(editorLivePreviewField, false)) {
  const inside = () => blockAt(cm.state.doc, cm.state.selection.main.head);
  if (!cm || !livePreview(cm.state) || !inside()) return;
  cm.dispatch({ selection: cm.state.selection });
  if (inside()) cm.contentDOM.blur();
}
