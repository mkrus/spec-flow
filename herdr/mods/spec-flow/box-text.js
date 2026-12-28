// The text and style of a stage box and an agent row. Pure: no herdr or gpui import.
import { agentElapsed, boxTimes } from "./log.js";
import { elapsed, label } from "./fmt.js";

const STATE_WORDS = {
  pending: "pending",
  active: "in progress",
  done: "completed",
  skipped: "skipped",
  noEnd: "no end recorded",
};

// The subject's color and weight: bold when active, muted when pending or skipped.
// A box with no end shows the style it had before its span opened.
export function subjectStyle(box, status, t) {
  if (status === "active") return { color: t.foreground, bold: true };
  if (status === "noEnd") return { color: box.spans.length > 0 ? t.foreground : t.muted, bold: false };
  if (status === "done") return { color: t.foreground, bold: false };
  return { color: t.muted, bold: false };
}

// `status` comes from marks.js `statusOf`; `now` is the clock in ms.
// `round` is a string or null. `tag` is the time slot's text: `skipped`, the box's time, or "".
// `end` is the line `no end recorded` under the subject, or "". `label` is the screen-reader text.
// `tag` and `label` hold the box's work time: its spans less its waits.
// A live box counts its open span against `now`; any other box counts its closed spans.
// `wait` is the waiting figure's time, or "" when it does not show.
// It shows with `showWaits` for a box with both times readable and a waiting time of at least 1 second.
export function boxText(box, status, now, showWaits) {
  const times = boxTimes(box, now);
  const ms = times?.work ?? null;
  const waiting = showWaits && ms !== null && times.waiting !== null && times.waiting >= 1000 ? times.waiting : null;
  const round = box.round === null || box.round === undefined || box.round === "" ? null : String(box.round);
  return {
    round,
    tag: status === "skipped" ? "skipped" : elapsed(ms),
    wait: waiting === null ? "" : elapsed(waiting),
    end: status === "noEnd" ? STATE_WORDS.noEnd : "",
    label: label({ text: box.subject, state: STATE_WORDS[status], round, time: ms, wait: waiting }),
  };
}

// Only a completed box with agents folds. No other box takes a click or a tab stop.
export const foldable = (box, status) => status === "done" && box.agents.length > 0;

// An active box, or one with no end, always lists its agents.
export const showsAgents = (status) => status === "active" || status === "noEnd";

const AGENT_WORDS = { "no-start": "no start recorded", "no-end": "no end recorded", running: "running", stopped: "" };

// What an agent row shows: `type`, `description` (null when absent), `time`, and `word` under the time.
// A row with no start or no end has no time. `label` is the screen-reader text.
export function agentText(row, now) {
  const ms = agentElapsed(row, now);
  const word = AGENT_WORDS[row.state] ?? "";
  const text = [row.type, row.description].filter(Boolean).join(", ");
  return { type: row.type ?? "", description: row.description ?? null, time: elapsed(ms), word, label: label({ text, state: word, round: null, time: ms }) };
}

const ticksNow = (times, showWaits) => times?.ticks === true || (showWaits === true && times?.covered === true);

// True while a clock on screen ticks: a live active box that no open wait covers, or one whose waiting figure may tick, or a running agent whose row shows.
// `isOpen(box)` says whether a done box is open. Its agents show only then.
export function ticking(run, isOpen, now, showWaits) {
  const running = (rows) => rows.some((r) => r.state === "running");
  const shows = (b) => b.status === "in_progress" || (b.status === "completed" && isOpen(b));
  return run.boxes.some((b) => (b.status === "in_progress" && ticksNow(boxTimes(b, now), showWaits)) || (shows(b) && running(b.agents))) || running(run.others);
}
