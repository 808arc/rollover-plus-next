# Step 03: One task parser
Labels: step, refactor · Branch: `step/03-single-parser`
Modules: `src/markdown.js`

## Port verbatim from `reference/src/`
`splitLines`, `markdownMask`, `headingLevels`, `fieldRe`, `getField`, `setField`, `getEffect`, `stripMeta`, `PRIORITY_RANK`, `rank`, `TASK_RE`, `parseLine`, `parseTasks`, `flatTasks`, `formatLine`.
Add at the bottom: `RolloverPlusPlugin.helpers = { parseTasks, parseLine };` (step 11 reaches the reference list).

## Replace
- `getTodoBlocksFromContent` → build blocks from `parseTasks` (open top-level tasks; `{startLine: t.line, endLine: rolloverChildren ? t.end : t.line, lines}`), so existing rollover code keeps working.
- `extractTemplateHeadings` / heading lookups use `headingLevels`.

## Remove
`class TodoParser`, `getTodoBlocks`, `getMarkdownLineMask`.

## Gate
`node tools/gate.js 3` → `parseTasks: blocks, children, fences, frontmatter` passes.
