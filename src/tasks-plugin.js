// Finishing a task through the Tasks plugin, so its own dates, repeat rules and statuses apply.
import { getField, parseLine } from "./markdown";

const DATES = ["scheduled", "due", "start"];

// The lines Tasks writes for a finished `task`, or null when the built-in way has to do it:
// Tasks is off or failed, ignored the line (global filter, other format), or would lose the repeat.
export function finishWithTasks(app, file, task, markers) {
  let text;
  try {
    const api = app.plugins?.plugins?.["obsidian-tasks-plugin"]?.apiV1; // private: may be gone after an update
    if (!api?.executeToggleTaskDoneCommand) return null;
    text = api.executeToggleTaskDoneCommand(task.raw, file.path);
  }
  catch (error) { console.warn("Rollover Plus Next: the Tasks plugin could not finish the task", error); return null; }
  if (typeof text !== "string") return null;

  const lines = text ? text.split("\n") : [];
  const parsed = lines.map((l, i) => parseLine(l, i, markers));
  const done = parsed.find((t) => t?.status === "done");
  const next = parsed.find((t) => t?.status === "todo");
  const deletes = /\[onCompletion::\s*delete|🏁\s*delete/iu.test(task.body);
  if (!done && !deletes) return null;
  if (task.repeat && !(next && DATES.some((d) => getField(next.body, d)))) return null;
  if (done && !next && !done.completion && !done.body.includes("✅")) return null;
  return lines;
}
