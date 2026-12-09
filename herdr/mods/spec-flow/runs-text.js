// The order, text and width rule of the earlier-run lines. Pure: no herdr or gpui import.
import { elapsed, runLabel, startTime, stageCount } from "./fmt.js";

const hasStart = (run) => typeof run.startMs === "number" && Number.isFinite(run.startMs);

// The runs before the last one, newest first by start time.
// A run with a blank start time keeps its place in the log among the others.
export function earlierRuns(runs) {
  const older = runs.slice(0, -1).reverse();
  const dated = older.filter(hasStart).sort((a, b) => b.startMs - a.startMs);
  return older.map((run) => (hasStart(run) ? dated.shift() : run));
}

// `start`, `count` and `total` are the three texts of the line, "" when blank; `label` is the screen-reader text.
export function runLine(run, now) {
  const start = startTime(run.startMs, now);
  const count = stageCount(run.stageCount);
  const total = elapsed(run.totalMs);
  return { start, count, total, label: runLabel({ start, stages: run.stageCount, total: run.totalMs }) };
}

const CHAR = 6.8;
const GLYPH = 11;
const CHEVRON = 12;
const GAPS = 6 * 3 + 2 * 8;
const CHROME = 26;

// The width in script px that one line needs for its border, glyph, start time, total and chevron, with no count.
// CHAR is a little over the average width of a 12 px digit or letter.
export function needed({ start, total }) {
  return (start ? GLYPH + 4 + start.length * CHAR : 0) + total.length * CHAR + CHEVRON + GAPS + CHROME;
}

// True when the start time and the total do not fit side by side: they take two lines.
// `width` is the line's width in window px, `zoom` the app's zoom; an unknown width keeps one line.
export function twoLines(width, zoom, line) {
  if (!Number.isFinite(width) || !line.start || !line.total) return false;
  return width / (zoom > 0 ? zoom : 1) < needed(line);
}
