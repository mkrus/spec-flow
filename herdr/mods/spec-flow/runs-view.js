import { div, svg } from "gpui-kit";
import { Accordion, AccordionHeader, AccordionItem, AccordionPanel, h_flex, v_flex } from "gpui-base";
import { otherAgents } from "./agents-view.js";
import { chevron, foldTrigger, stageBox } from "./boxes.js";
import { caps, spineCard } from "./lcars.js";
import { lcars, sized } from "./look.js";
import { runLine, twoLines } from "./runs-text.js";

const TEXT_SIZE = 12;
const LINE = 1.35;

const glyph = (file, size, t) => svg(`mods/spec-flow/${file}`).size(size).flex_none().text_color(t.muted);

const startGroup = (line, t) => h_flex().flex_none().items_center().gap(4).whitespace_nowrap().text_size(sized(TEXT_SIZE)).text_color(lcars() ? t.ansi11 : t.foreground)
  .child(glyph("clock.svg", 11, t))
  .child(line.start);

const word = (text, t) => div().flex_none().whitespace_nowrap().text_size(sized(TEXT_SIZE)).text_color(lcars() ? t.ansi5 : t.muted).child(text);

// The line's face. One line: the start time, then the count and the total that wrap from the right,
// so the full line drops the count first. Two lines: the start time above the total.
// gpui-kit has no text measuring, so `twoLines` decides from the width the panel reports.
function face(line, two, t, open) {
  const body = two
    ? v_flex().flex_1().min_w(0).child(startGroup(line, t)).child(word(line.total, t))
    : h_flex().flex_1().min_w(0).items_center().gap(6)
      .when(line.start, (el) => el.child(startGroup(line, t)))
      .child(div().flex_1().min_w(0).h(sized(TEXT_SIZE) * LINE).overflow_hidden().flex().flex_row_reverse().flex_wrap().gap_x(8).line_height(LINE)
        .when(line.total, (el) => el.child(word(line.total, t)))
        .when(line.count, (el) => el.child(word(line.count, t))));
  return h_flex().items_center().gap(6).px(8).py(4).min_h(32).child(body).child(chevron(open, t));
}

// One earlier run: a line that opens its stage boxes and its "Other agents".
// `boxOpen(box)` says whether a done box is open; `foldBox` and `toggle` run on a click or key, with the state the header asks for.
export function earlierRun(run, t, cx, now, { width, zoom, open, toggle, boxOpen, foldBox, showWaits }) {
  const line = runLine(run, now);
  const head = face(line, twoLines(width, zoom, line), t, open);
  const boxes = run.boxes.map((b) => stageBox(b, t, cx, now, boxOpen(b), (want, cx) => foldBox(b, want, cx), showWaits));
  const others = otherAgents(run.others, now, t, cx, `run${run.id}`);
  const rows = v_flex().gap(6).px(8).pb(8).children(boxes).when(others, (el) => el.child(others));
  const body = Accordion.new(`run-group-${run.id}`).child(AccordionItem.new().open(open)
    .header(AccordionHeader.new(foldTrigger(`run-fold-${run.id}`, line.label, head, t, toggle)))
    .panel(AccordionPanel.new().child(rows)));
  const id = `run-${run.id}`;
  if (lcars()) return spineCard(t, { id, color: t.ansi4, rows: [body] });
  return v_flex().id(id).rounded(8).border(1).border_color(t.border).bg(t.surface).overflow_hidden().child(body);
}

// The group label and the lines, newest first.
export function earlierGroup(runs, t, build) {
  if (runs.length === 0) return null;
  return v_flex().gap(2)
    .child(lcars() ? caps("Earlier runs", 15).px(2).pt(8).text_color(t.accent)
      : div().px(2).pt(8).text_size(TEXT_SIZE).font_semibold().text_color(t.muted).child("Earlier runs"))
    .child(v_flex().gap(6).children(runs.map(build)));
}
