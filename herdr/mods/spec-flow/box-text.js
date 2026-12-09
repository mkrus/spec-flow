// The text and style of a stage box. Pure: no herdr or gpui import.
import { elapsed as closedTime } from "./log.js";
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

// `status` comes from marks.js `statusOf`.
// `round` is a string or null. `tag` is the time slot's text: `skipped`, the closed spans' time, or "".
// `label` is the screen-reader text.
// The open span's time is not counted yet.
export function boxText(box, status) {
  const ms = closedTime({ ...box, open: null }, 0);
  const round = box.round === null || box.round === undefined || box.round === "" ? null : String(box.round);
  const state = STATE_WORDS[status];
  return {
    round,
    tag: status === "skipped" ? "skipped" : elapsed(ms),
    label: label({ text: box.subject, state, round, time: ms }),
  };
}
