// The board's banners above the columns, and the list of runs with no card below them.

import { div, svg } from "gpui-kit";
import { h_flex, v_flex } from "gpui-base";
import { COLUMNS, projectName } from "./board-cards.js";
import { control } from "./control.js";
import { age } from "./fmt.js";
import { agentMark, mark } from "./marks.js";

const SHOWN = 3;

export const textButton = (label, t) => div().px(8).min_h(24).flex().items_center().rounded(6).border(1).border_color(t.input).bg(t.raised)
  .hover((s) => s.bg(t.hover)).text_size(12).text_color(t.foreground).child(label);

const strip = (bad, sign, text, t) => h_flex().flex_none().flex_wrap().items_center().gap(8).mx(12).mb(8).px(10).py(4)
  .rounded(6).border(1).border_color(bad ? t.blocked : t.border).bg(t.surface)
  .child(sign)
  .child(div().flex_1().min_w(0).text_size(12).child(text));

// `found` is { loading, banners }: a banner is { machine } for one that cannot be reached, else { project, reason }.
export function banners(found, retry, t) {
  if (found.loading) {
    const sign = svg("mods/spec-flow/clock.svg").size(14).flex_none().text_color(t.accent);
    return [strip(false, sign, "Reading the progress logs and sessions… Cards show as stored.", t)];
  }
  return found.banners.map((b, i) => {
    const [text, label, name] = b.machine
      ? [`${b.machine} is not reachable. The state of its cards is unknown. The board tries again.`, "Retry now", `Retry now: ${b.machine}`]
      : [`Could not read the progress log of ${b.project}: ${b.reason}. Its cards may be out of date.`, "Retry", `Retry reading the log of ${b.project}`];
    return strip(true, mark("warning", t), text, t).child(control(`retry-${i}`, name, t, (_e, cx) => retry(cx), textButton(label, t)));
  });
}

// `on` holds { add(run), showAll(want, cx), hide(want, cx) }.
export function tray(runs, { all, hidden }, on, t) {
  if (runs.length === 0) return null;
  const button = (id, label, name, onClick) => control(id, name, t, onClick, textButton(label, t));
  const head = h_flex().items_center().gap(8).px(10).py(2).font_semibold()
    .child(div().child("Not on the board"))
    .child(div().text_color(t.muted).child(String(runs.length)))
    .child(div().flex_1())
    .child(hidden
      ? button("runs-hide", "Show", "Show the runs not on the board", (_e, cx) => on.hide(false, cx))
      : button("runs-hide", "Hide", "Hide the runs not on the board", (_e, cx) => on.hide(true, cx)));
  const box = v_flex().id("runs").flex_none().mx(12).mb(8).rounded(8).border(1).border_color(t.border).bg(t.surface)
    .role("list").accessibility_label("Not on the board").child(head);
  if (hidden) return box;
  const row = (r) => {
    const project = projectName(r, null);
    const column = COLUMNS.find(([id]) => id === r.column)[1];
    const since = age(r.mtimeMs, Date.now());
    return h_flex().flex_wrap().items_center().gap(8).px(10).py(2).border_t(1).border_color(t.border)
      .child(agentMark(r.word, t))
      .child(div().min_w(0).font_semibold().child(r.title ?? projectName({ folder: r.folder }, null)))
      .child(div().flex_1().min_w(160).text_size(12).text_color(t.muted).child([project, column, since, r.word].join(" · ")))
      .child(button(`add-${r.session}`, "Add…", `Add ${r.title ?? project}`, () => on.add(r)));
  };
  const rows = box.children((all ? runs : runs.slice(0, SHOWN)).map(row));
  if (runs.length <= SHOWN) return rows;
  const [label, name] = all
    ? [`Show ${SHOWN}`, `Show ${SHOWN} runs not on the board`]
    : [`Show all ${runs.length}`, `Show all ${runs.length} runs not on the board`];
  return rows.child(h_flex().px(10).py(2).border_t(1).border_color(t.border)
    .child(button("runs-all", label, name, (_e, cx) => on.showAll(!all, cx))));
}
