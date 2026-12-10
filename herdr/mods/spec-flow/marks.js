import { svg } from "gpui-kit";

const MARKS = {
  pending: ["mark-pending.svg", "idle"],
  active: ["mark-active.svg", "working"],
  done: ["mark-done.svg", "done"],
  skipped: ["mark-skipped.svg", "idle"],
  noEnd: ["mark-noend.svg", "blocked"],
  warning: ["mark-warning.svg", "blocked"],
};

// A status is a shape, never only a color. The size is 14 px, whatever the text size.
export function mark(status, t) {
  const [file, role] = MARKS[status];
  return svg(`mods/spec-flow/${file}`).size(14).flex_none().text_color(t[role]);
}

// pending, active, done, skipped or noEnd: an open span in a session that is not live has no end.
export function statusOf(box) {
  if (box.skipped) return "skipped";
  if (box.status === "completed") return "done";
  if (box.status === "in_progress") return box.live ? "active" : "noEnd";
  return "pending";
}
