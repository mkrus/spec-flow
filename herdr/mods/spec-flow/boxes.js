import { div, svg } from "gpui-kit";
import { Accordion, AccordionHeader, AccordionItem, AccordionPanel, AccordionTrigger, h_flex, v_flex } from "gpui-base";
import { agentList } from "./agents-view.js";
import { boxText, foldable, showsAgents, subjectStyle } from "./box-text.js";
import { frameBody, frameHead } from "./lcars.js";
import { lcars, sized } from "./look.js";
import { mark, statusOf } from "./marks.js";

const SUBJECT_SIZE = 13;
const LINE = 1.35;
const SUBJECT_LINES = 2;
// An LCARS spine's color by status; the mark still tells the status by its shape.
const SPINES = { pending: "ansi5", active: "accent", done: "ansi6", skipped: "ansi5", noEnd: "blocked" };

export const chevron = (open, t) => div().flex_none().child(svg(`mods/spec-flow/chevron-${open ? "down" : "right"}.svg`).size(12).flex_none().text_color(t.foreground));

// The time slot. With a waiting figure it has two lines: the work time, then `waiting` and its time.
function timeColumn(text, t) {
  const slot = div().flex_none().whitespace_nowrap().text_size(sized(12)).text_color(lcars() ? t.ansi11 : t.muted).child(text.tag);
  if (!text.wait) return slot;
  return v_flex().flex_none().items_end()
    .child(slot)
    .child(h_flex().flex_none().gap(4).whitespace_nowrap().text_size(sized(12))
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
      .when(text.round, (el) => el.child(div().text_size(sized(12)).text_color(t.muted).child(`round ${text.round}`)))
      .when(text.end, (el) => el.child(div().text_size(sized(12)).text_color(t.muted).child(text.end))))
    .when(text.tag, (el) => el.child(timeColumn(text, t)))
    .when(chevronOpen !== null, (el) => el.child(chevron(chevronOpen, t)));
}

// The LCARS header: the mark and the subject in a gap of the top bar, and any end line under them.
// With no rows under it, the subject is one line with an ellipsis.
function frameTitle(box, status, text, t, shown) {
  const color = t[SPINES[status]];
  const under = (line) => div().text_size(13).text_color(t.muted).child(line);
  // The title shrinks and wraps, so the end cap stays in the panel.
  return v_flex().min_w(0).items_end()
    .child(h_flex().max_w_full().items_start().gap(5).px(2)
      .child(h_flex().flex_none().h(18).items_center().child(mark(status, t)))
      .child(div().min_w(0).when(shown, (el) => el.max_h(38).overflow_hidden()).when(!shown, (el) => el.truncate())
        .line_height(1.05).text_size(17).font_bold().text_color(color).child(String(box.subject).toUpperCase())))
    .when(text.end, (el) => el.child(under(text.end)));
}

// A tab stop that announces open or closed. The 2 px ring is its own border, 2 px outside the header inside it.
// `flush` drops the space inside the ring, so an LCARS header meets the frame under it.
// Its hover dims it, since a fill would show behind the title.
export function foldTrigger(id, label, head, t, toggle, flush) {
  return AccordionTrigger.new(id).w_full().min_h(flush ? 0 : 28).p(flush ? 0 : 2).rounded(8).border(2).border_color("#00000000")
    .focus((s) => s.border_color(t.foreground)).accessibility_label(label).on_change((want, cx) => toggle(want, cx))
    .child(head.w_full().hover((s) => (flush ? s.opacity(0.85) : s.bg(t.hover))));
}

// One stage box. Only a done box with agents folds: an accordion item, whose header is a tab stop.
// An active box has a 1 px `accent` edge, and any other box the plain `border`.
// In the LCARS look the box is an elbow frame in its status color, with the subject in its top bar.
// `open` is whether the folding box shows its agents; `toggle(want, cx)` runs on a click or key, with the state the header asks for.
// `showWaits` is the waiting toggle.
export function stageBox(box, t, cx, now, open, toggle, showWaits) {
  const status = statusOf(box);
  const text = boxText(box, status, now, showWaits);
  const folds = foldable(box, status);
  const look = lcars();
  const color = look ? t[SPINES[status]] : null;
  const agents = box.agents.length > 0 ? agentList(box.agents, now, t, cx, box.id) : null;
  const shown = agents && (folds ? open : showsAgents(status));
  const head = look
    ? v_flex().child(frameHead(t, {
      color, title: frameTitle(box, status, text, t, Boolean(shown)), open: folds ? open : null, body: Boolean(shown), round: text.round,
      time: text.wait ? `WAITING ${text.wait} \u00b7 ${text.tag}` : text.tag,
    }))
    : header(box, status, text, t, folds ? open : null);
  const rows = look && agents ? frameBody(t, { color, rows: agents }) : agents;
  const body = folds
    ? [Accordion.new(`fold-group-${box.id}`).child(AccordionItem.new().open(open)
      .header(AccordionHeader.new(foldTrigger(`fold-${box.id}`, text.label, head, t, toggle, look)))
      .panel(AccordionPanel.new().child(rows)))]
    : [head.id(`head-${box.id}`).accessibility_label(text.label).when(look, (el) => el.border(2).border_color("#00000000")), showsAgents(status) && rows].filter(Boolean);
  const id = `box-${box.id}`;
  const edge = status === "active" ? t.accent : t.border;
  if (look) return v_flex().id(id).children(body);
  return v_flex().id(id).rounded(8).border(1).border_color(edge).bg(t.surface).overflow_hidden().children(body);
}
