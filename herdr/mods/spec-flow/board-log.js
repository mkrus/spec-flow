// What a progress log says to the board: the column marks, the feature branch and the land events.
// Pure: no herdr or gpui import.

import { readTs, parseLines } from "./log.js";

const PLANNING = new Set(["clarify", "specify", "review-spec", "design", "review-design", "plan", "review-plan", "hand-over"]);

const isObject = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
const textOf = (v) => (typeof v === "string" && v !== "" ? v : null);

// The column that a stage task in this state stands for, or null.
function stageColumn(stage, status) {
  if (status === "in_progress") return PLANNING.has(stage) ? "planning" : stage === "build" ? "building" : null;
  return stage === "hand-over" && status === "completed" ? "planned" : null;
}

// The land events in `text`, as [{ branch, checkout, at }]. A land mark is one line that holds all it says.
export function lands(text) {
  return parseLines(text).flatMap((line) => {
    const meta = isObject(line.metadata) ? line.metadata : {};
    const at = readTs(line);
    const land = { branch: textOf(meta.branch), checkout: textOf(meta.checkout), at };
    return meta.mark === "land" && land.branch && land.checkout && at !== null ? [land] : [];
  });
}

// { lines, project, first, branch, marks: [{ line, column }] } of one log.
// `line` counts the lines that are JSON objects, so it stays as the log grows.
export function readLog(text) {
  const lines = parseLines(text);
  const tasks = new Map();
  const marks = [];
  let project = null;
  let first = null;
  let branch = null;
  lines.forEach((line, at) => {
    project ??= textOf(line.project);
    first ??= readTs(line);
    if (line.event !== "task_create" && line.event !== "task_update") return;
    const id = String(line.task_id ?? "");
    const meta = isObject(line.metadata) ? line.metadata : {};
    // A line with no task id still carries its own mark.
    const task = tasks.get(id) ?? { stage: null, status: "pending", mark: null };
    if (id !== "") tasks.set(id, task);
    const before = stageColumn(task.stage, task.status);
    for (const key of ["stage", "mark"]) if (key in meta) task[key] = textOf(meta[key]);
    if (typeof line.status === "string") task.status = line.status;
    const after = stageColumn(task.stage, task.status);
    if (after && after !== before) marks.push({ line: at, column: after });
    if (meta.mark === "build-end") marks.push({ line: at, column: "built" });
    if (!task.mark && textOf(meta.branch)) branch = meta.branch;
  });
  return { lines: lines.length, project, first, branch, marks };
}
