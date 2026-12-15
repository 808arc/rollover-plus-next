# Step 09: Task file mode
Labels: step, feat · Branch: `step/09-task-file`

## Port verbatim
- `DEFAULTS` += `taskFile: "RolloverPlus/Tasks.md"`.
- Replace stubs with reference bodies: `taskFilePath`, `queueFile`.
- Reference versions of: `modify` listener condition, `isCaptureFile` (task-file line), `rolloverToToday`, `autoRollover`, `renderQueue` first line, `moveToQueue` (target/dest/notice).

## Gate
`node tools/gate.js 9` → 8 `task file…` tests.
