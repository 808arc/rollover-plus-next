import { moment } from "obsidian";
import { DATE_LANGUAGES } from "./date-words";

export const ISO = "YYYY-MM-DD";
export const isoOf = (m = moment()) => m.format(ISO);
export const minuteOf = (ts) => moment(ts).format(`${ISO} HH:mm`);
// When it happened, to the minute; only the day if the clock does not agree with it (another time zone, old data).
export const stamp = ({ ts, day }) => (minuteOf(ts).startsWith(day) ? minuteOf(ts) : day);
export const LOG_CAP = 5000;
export const count = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;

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
  tasksHandover: true, // finish tasks through the Tasks plugin when it is on
  splitSubtasks: true,
  eventLog: true,
  queueLimit: 4,
  queueSort: "priority", // or newest, oldest, custom: the button at the top of the queue
  winSort: "newest", // or oldest
  taskFile: "RolloverPlus/Tasks.md", // blank = tasks live under today's Tasks heading
  exportFolder: "RolloverPlus",
  undoToast: true,
  implicitDates: true,
  dateLanguages: DATE_LANGUAGES,
  futureCommands: true, // on for new installs (DAT-02b); a saved value is kept as it is
  completionStamp: true,
  smartPriority: false,
  dashboard: true,
  winsPanel: true,
  queueRotation: true,
  swipeGestures: true,
  inlineEditing: true,
  dropTasks: true,
  completeParent: true,
  winPhrases: true,
  graphTime: true, // Trail starts with the time nodes shown
  graphLanguage: "English", // any language, by name
  winSeconds: 30, // until the next win comes up; 0 = never
  winsPaused: false, // the pause button at the top of the wins
  keepWins: true, // the block also shows wins from earlier days
  tonePhrases: false,
  graphView: true,
  llm: false, // off = no network requests at all
  llmProvider: "offline",
  llmEndpoint: "",
  llmEndpointFor: "", // the provider llmEndpoint was set for; another provider uses its own address
  llmApiKeys: {}, // {provider: key}, on this device only
  llmParkedKey: "", // a key from before SEC-02 with no provider chosen; the first one picked in settings gets it
  llmModel: "",
  winTone: "clinical",
  graphPrompt: "", // empty = GRAPH_PROMPT in categories.js
  llmExcludedFolders: "", // comma list; tasks in these folders are never sent to the LLM
  llmExcludedTags: "", // comma list; tasks with these tags are never sent. #private always counts
  customWinPrompt: "2-4 word concrete positive outcome in the same language as the task",
};
