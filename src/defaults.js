import { moment } from "obsidian";

export const ISO = "YYYY-MM-DD";
export const isoOf = (m = moment()) => m.format(ISO);
export const LOG_CAP = 5000;

export const DEFAULTS = {
  dailyNoteFolder: "",
  rolloverOnFileCreate: false, // upstream key name, kept for saved settings
  automaticRolloverSource: "yesterday",
  rolloverToTodaySource: "previous-note",
  lastAutomaticRollover: null,
  sourceHeading: "none",
  templateHeading: "### ⭐ Tasks:",
  deleteOnComplete: true,
  removeEmptyTodos: true,
  rolloverChildren: true,
  doneStatusMarkers: "xX-",
  holdScheduled: true,
  prioritySort: true,
  typeToSchedule: true,
  moveToQueue: true,
  captureFolders: "",
  recurringTasks: true,
  splitSubtasks: true,
  eventLog: true,
  queueLimit: 4,
  taskFile: "RolloverPlus/Tasks.md", // blank = tasks live under today's Tasks heading
  exportFolder: "RolloverPlus",
};
