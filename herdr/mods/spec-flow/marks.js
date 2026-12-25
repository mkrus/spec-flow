import { svg } from "gpui-kit";

const MARKS = {
  pending: ["mark-pending.svg", "idle"],
  active: ["mark-active.svg", "working"],
  done: ["mark-done.svg", "done"],
  skipped: ["mark-skipped.svg", "idle"],
  noEnd: ["mark-noend.svg", "blocked"],
  warning: ["mark-warning.svg", "blocked"],
};

const AGENTS = {
  working: ["mark-active.svg", "working"],
  waiting: ["message.svg", "blocked"],
  finished: ["mark-done.svg", "done"],
  idle: ["mark-pending.svg", "idle"],
  "session ended": ["mark-skipped.svg", "idle"],
  "state unknown": ["mark-unknown.svg", "idle"],
};

const icon = ([file, role], t) => svg(`mods/spec-flow/${file}`).size(14).flex_none().text_color(t[role]);

// The mark of an agent's state on the board.
export const agentMark = (word, t) => icon(AGENTS[word], t);

// A status is a shape, never only a color. The size is 14 px, whatever the text size.
export function mark(status, t) {
  return icon(MARKS[status], t);
}

// pending, active, done, skipped or noEnd: an open span in a session that is not live has no end.
export function statusOf(box) {
  if (box.skipped) return "skipped";
  if (box.status === "completed") return "done";
  if (box.status === "in_progress") return box.live ? "active" : "noEnd";
  return "pending";
}
