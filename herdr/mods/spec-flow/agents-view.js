import { div } from "gpui-kit";
import { h_flex, v_flex } from "gpui-base";
import { agentText } from "./box-text.js";
import { caps } from "./lcars.js";
import { lcars, sized } from "./look.js";

const TEXT_SIZE = 12;
const LINE = 1.35;
const DESCRIPTION_LINES = 2;

// One agent: the type in monospace on one line, the description under it, the time and a word at the right.
// gpui-kit has no line clamp, so the description is clipped at two line heights, with no ellipsis.
export function agentRow(row, now, t, cx, key) {
  const text = agentText(row, now);
  const look = lcars();
  const size = sized(TEXT_SIZE);
  const type = div().truncate().text_size(size);
  return h_flex().id(`agent-${key}`).items_start().gap(8).py(4).accessibility_label(text.label)
    .child(v_flex().flex_1().min_w(0)
      .child(look ? type.font_bold().text_color(t.ansi5).child(text.type.toUpperCase())
        : type.font_family(cx.theme().typography.mono).text_color(t.foreground).child(text.type))
      .when(text.description, (el) => el.child(div().max_h(DESCRIPTION_LINES * size * LINE).overflow_hidden().line_height(LINE)
        .text_size(size).text_color(t.muted).child(text.description))))
    .when(text.time || text.word, (el) => el.child(v_flex().flex_none().items_end().pt(1)
      .when(text.time, (el) => el.child(div().text_size(size).text_color(look ? t.ansi11 : t.foreground).child(text.time)))
      .when(text.word, (el) => el.child(div().text_size(size).text_color(t.muted).child(text.word)))));
}

// The rows of one box, under its header, indented past the mark.
export function agentList(rows, now, t, cx, key) {
  return v_flex().when(!lcars(), (el) => el.border_t(1).border_color(t.border)).pl(lcars() ? 14 : 32).pr(10).pt(4).pb(6)
    .children(rows.map((r, i) => agentRow(r, now, t, cx, `${key}-${i}`)));
}

// The group of agents that no box owns.
export function otherAgents(rows, now, t, cx, key) {
  if (rows.length === 0) return null;
  return v_flex().gap(2)
    .child(lcars() ? caps("Other agents", 15).px(2).pt(8).text_color(t.accent)
      : div().px(2).pt(8).text_size(TEXT_SIZE).font_semibold().text_color(t.muted).child("Other agents"))
    .child(v_flex().px(2).children(rows.map((r, i) => agentRow(r, now, t, cx, `${key}-o${i}`))));
}
