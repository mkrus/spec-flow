import { div } from "gpui-kit";
import { Button, h_flex } from "gpui-base";
import { lcars, sized } from "./look.js";

const TRACK_W = 30;
const TRACK_H = 16;
const KNOB = 12;

// The track and knob: the knob at the left on an empty `dim` track when off, at the right on an `accent` track when on.
const indicator = (on, t) => div().flex_none().w(TRACK_W).h(TRACK_H).rounded(TRACK_H / 2).flex().items_center()
  .px((TRACK_H - KNOB) / 2).when(on, (el) => el.justify_end()).bg(on ? t.accent : "#00000000").border(1).border_color(on ? t.accent : t.dim)
  .child(div().flex_none().w(KNOB).h(KNOB).rounded(KNOB / 2).bg(on ? t.surface : t.dim));

// Up to 8 px of space, which shrinks with the label as the panel narrows.
const spacer = () => div().w(8).flex_shrink(1).min_w_0();

// The text wraps between its words only, to two lines at most. A word wider than the panel is cut.
const label = (t) => h_flex().min_w_0().flex_wrap().justify_end().gap_x(3).line_height(lcars() ? "18px" : "14px")
  .text_size(sized(12)).text_color(t.muted)
  .children(["Waiting", "time"].map((word) => div().max_w_full().min_w_0().whitespace_nowrap().overflow_x_hidden().child(word)));

// The waiting switch: no frame at rest, and no wider than its text and switch.
// It is a tab stop. On focus, the button's transparent 2 px border becomes the ring around it.
export function waitToggle(on, t, onChange) {
  // LCARS has no padding above and below, to fit the footer's 28 px.
  const look = lcars();
  return Button.new("waits").min_w_0().max_w_full().min_h(look ? 28 : 32).px(2).py(look ? 0 : 2).rounded(8).border(2).border_color("#00000000").focus((s) => s.border_color(t.foreground))
    .accessibility_label(`Waiting time, ${on ? "on" : "off"}`).on_click((_e, cx) => onChange(!on, cx))
    .child(h_flex().flex_1().min_w_0().min_h(look ? 24 : 28).items_center().rounded(6)
      .hover((s) => s.bg(t.hover)).active((s) => s.bg(t.selected))
      .child(spacer())
      .child(label(t))
      .child(spacer())
      .child(indicator(on, t))
      .child(spacer()));
}
