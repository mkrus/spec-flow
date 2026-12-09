import { div } from "gpui-kit";
import { h_flex, v_flex } from "gpui-base";
import { boxText, subjectStyle } from "./box-text.js";
import { mark, statusOf } from "./marks.js";

const SUBJECT_SIZE = 13;
const LINE = 1.35;
const SUBJECT_LINES = 2;

// One stage box: mark, subject over its round, and the time or `skipped` at the right.
// gpui-kit has no line clamp, so the subject is clipped at two line heights, with no ellipsis.
// The label holds the full text.
export function stageBox(box, t) {
  const status = statusOf(box);
  const { color, bold } = subjectStyle(box, status, t);
  const text = boxText(box, status);
  return h_flex().id(`box-${box.id}`).items_center().gap(8).px(10).py(6).min_h(34).rounded(8).border(1).border_color(t.border).bg(t.surface)
    .accessibility_label(text.label)
    .child(div().flex_none().child(mark(status, t)))
    .child(v_flex().flex_1().min_w(0)
      .child(div().max_h(SUBJECT_LINES * SUBJECT_SIZE * LINE).overflow_hidden().line_height(LINE).text_size(SUBJECT_SIZE).text_color(color)
        .when(bold, (el) => el.font_bold()).child(box.subject))
      .when(text.round, (el) => el.child(div().text_size(12).text_color(t.muted).child(`round ${text.round}`))))
    .when(text.tag, (el) => el.child(div().flex_none().text_size(12).text_color(t.muted).child(text.tag)));
}
