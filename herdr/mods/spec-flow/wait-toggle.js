import { div } from "gpui-kit";
import { Button, h_flex } from "gpui-base";
import { sized } from "./look.js";

const TRACK_W = 30;
const TRACK_H = 16;
const KNOB = 12;

// The track and knob: the knob at the left on an empty `dim` track when off, at the right on an `accent` track when on.
const indicator = (on, t) => div().flex_none().w(TRACK_W).h(TRACK_H).rounded(TRACK_H / 2).flex().items_center()
  .px((TRACK_H - KNOB) / 2).when(on, (el) => el.justify_end()).bg(on ? t.accent : "#00000000").border(1).border_color(on ? t.accent : t.dim)
  .child(div().flex_none().w(KNOB).h(KNOB).rounded(KNOB / 2).bg(on ? t.surface : t.dim));

// The waiting switch: no frame at rest, text and switch right aligned in the row.
// The whole row is a tab stop. On focus, the button's transparent 2 px border becomes the ring around the row.
export function waitToggle(on, t, onChange) {
  return Button.new("waits").w_full().min_h(32).p(2).rounded(8).border(2).border_color("#00000000").focus((s) => s.border_color(t.foreground))
    .accessibility_label(`Waiting time, ${on ? "on" : "off"}`).on_click((_e, cx) => onChange(!on, cx))
    .child(h_flex().w_full().min_h(28).justify_end().items_center().gap(8).px(8).rounded(6)
      .hover((s) => s.bg(t.hover)).active((s) => s.bg(t.selected))
      .child(div().flex_none().whitespace_nowrap().text_size(sized(12)).text_color(t.muted).child("Waiting time"))
      .child(indicator(on, t)));
}
