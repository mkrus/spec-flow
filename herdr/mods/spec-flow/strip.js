import { div } from "gpui-kit";
import { h_flex } from "gpui-base";
import { sized } from "./look.js";
import { mark } from "./marks.js";

export const COMMAND = "/spec-flow:progress-log on";

// The command is plain monospace text in one no-wrap element, so it moves whole to its own line.
export function command(cx, color) {
  return div().flex_none().whitespace_nowrap().text_size(12).font_family(cx.theme().typography.mono).text_color(color).child(COMMAND);
}

// One bordered row, with no fill so it does not read as a control.
export function note(cx, t) {
  return h_flex().flex_wrap().items_center().gap(4).px(10).py(8).rounded(8).border(1).border_color(t.border)
    .child(div().flex_none().whitespace_nowrap().text_size(sized(12)).text_color(t.foreground).child("Log is off:"))
    .child(command(cx, t.foreground));
}

// A strip with the warning triangle and its text.
export function errorStrip(text, t) {
  return h_flex().items_start().gap(8).px(10).py(8).rounded(6).border(1).border_color(t.blocked).bg(t.surface)
    .child(div().flex_none().pt(1).child(mark("warning", t)))
    .child(div().flex_1().min_w(0).text_size(sized(12)).text_color(t.foreground).child(text));
}
