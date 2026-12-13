import { div, svg } from "gpui-kit";
import { Accordion, AccordionHeader, AccordionItem, AccordionPanel, AccordionTrigger, h_flex, v_flex } from "gpui-base";
import { agentList } from "./agents-view.js";
import { boxText, foldable, showsAgents, subjectStyle } from "./box-text.js";
import { mark, statusOf } from "./marks.js";

const SUBJECT_SIZE = 13;
const LINE = 1.35;
const SUBJECT_LINES = 2;

export const chevron = (open, t) => div().flex_none().child(svg(`mods/spec-flow/chevron-${open ? "down" : "right"}.svg`).size(12).flex_none().text_color(t.foreground));

// The time slot. With a waiting figure it has two lines: the work time, then `waiting` and its time.
function timeColumn(text, t) {
  const slot = div().flex_none().whitespace_nowrap().text_size(12).text_color(t.muted).child(text.tag);
  if (!text.wait) return slot;
  return v_flex().flex_none().items_end()
    .child(slot)
    .child(h_flex().flex_none().gap(4).whitespace_nowrap().text_size(12)
      .child(div().text_color(t.muted).child("waiting"))
      .child(div().text_color(t.foreground).font_semibold().child(text.wait)));
}

// The header: mark, subject over its round and the end line, then the time or `skipped`, then a chevron if the box folds.
// gpui-kit has no line clamp, so the subject is clipped at two line heights, with no ellipsis.
function header(box, status, text, t, chevronOpen) {
  const { color, bold } = subjectStyle(box, status, t);
  return h_flex().items_center().gap(8).px(10).py(6).min_h(34)
    .child(div().flex_none().child(mark(status, t)))
    .child(v_flex().flex_1().min_w(0)
      .child(div().max_h(SUBJECT_LINES * SUBJECT_SIZE * LINE).overflow_hidden().line_height(LINE).text_size(SUBJECT_SIZE).text_color(color)
        .when(bold, (el) => el.font_bold()).child(box.subject))
      .when(text.round, (el) => el.child(div().text_size(12).text_color(t.muted).child(`round ${text.round}`)))
      .when(text.end, (el) => el.child(div().text_size(12).text_color(t.muted).child(text.end))))
    .when(text.tag, (el) => el.child(timeColumn(text, t)))
    .when(chevronOpen !== null, (el) => el.child(chevron(chevronOpen, t)));
}

// A tab stop that announces open or closed. The 2 px ring is its own border, 2 px outside the header inside it.
export function foldTrigger(id, label, head, t, toggle) {
  return AccordionTrigger.new(id).w_full().min_h(28).p(2).rounded(8).border(2).border_color("#00000000")
    .focus((s) => s.border_color(t.foreground)).accessibility_label(label).on_change((want, cx) => toggle(want, cx))
    .child(head.w_full().hover((s) => s.bg(t.hover)));
}

// One stage box. Only a done box with agents folds: an accordion item, whose header is a tab stop.
// An active box has a 1 px `accent` edge, and any other box the plain `border`.
// `open` is whether the folding box shows its agents; `toggle(want, cx)` runs on a click or key, with the state the header asks for.
// `showWaits` is the waiting toggle.
export function stageBox(box, t, cx, now, open, toggle, showWaits) {
  const status = statusOf(box);
  const text = boxText(box, status, now, showWaits);
  const folds = foldable(box, status);
  const head = header(box, status, text, t, folds ? open : null);
  const rows = box.agents.length > 0 ? agentList(box.agents, now, t, cx, box.id) : null;
  const edge = v_flex().id(`box-${box.id}`).rounded(8).border(1).border_color(status === "active" ? t.accent : t.border).bg(t.surface).overflow_hidden();
  if (folds) {
    return edge.child(Accordion.new(`fold-group-${box.id}`).child(AccordionItem.new().open(open)
      .header(AccordionHeader.new(foldTrigger(`fold-${box.id}`, text.label, head, t, toggle)))
      .panel(AccordionPanel.new().child(rows))));
  }
  return edge.child(head.id(`head-${box.id}`).accessibility_label(text.label))
    .when(showsAgents(status) && rows, (el) => el.child(rows));
}
