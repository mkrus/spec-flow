import { div, svg } from "gpui-kit";
import { h_flex, v_flex } from "gpui-base";
import { control } from "./control.js";
import { age } from "./fmt.js";
import { caps, pill, spineCard } from "./lcars.js";
import { lcars, sized } from "./look.js";
import { mark } from "./marks.js";

export const OVER_TEXT = "This log is over 1 MiB, so it is not shown.";

const folderName = (project) => String(project ?? "").split("/").filter(Boolean).at(-1) ?? "";

// The row that opens the picker again.
export function sessionsControl(count, t, onClick) {
  return control("sessions", `Sessions, ${count} candidates, choose another`, t, onClick,
    lcars() ? pill(t, `Sessions ${count}`) : h_flex().items_center().gap(6).px(10).py(4).min_h(24).rounded(6).border(1).border_color(t.border)
      .child(svg("mods/spec-flow/chevrons.svg").size(12).flex_none().text_color(t.foreground))
      .child(div().text_size(12).text_color(t.foreground).child(`Sessions ${count}`)));
}

// The heading row; `onClose` is null when the picker is the first view.
export function pickerHeading(t, onClose) {
  return h_flex().items_center().justify_between().gap(8)
    .child(lcars() ? caps("Choose a session", 17).min_w(0).text_color(t.accent)
      : div().min_w(0).text_size(13).font_bold().text_color(t.foreground).child("Choose a session"))
    .when(onClose, (el) => el.child(control("close", "Close the session list", t, onClose,
      lcars() ? pill(t, "Close")
        : div().px(10).py(4).min_h(24).flex().items_center().rounded(6).border(1).border_color(t.border).text_size(12).text_color(t.foreground).child("Close"))));
}

// One row of the picker. `item` is { id, c, subject }; `current` marks the session shown now.
export function pickerRow(item, current, now, t, onClick) {
  const { entry, over } = item.c;
  const folder = folderName(entry.project);
  const look = lcars();
  const ago = age(entry.mtimeMs, now);
  const here = current && div().flex_none().text_size(sized(12)).text_color(t.muted).child("current");
  const head = (...lead) => h_flex().items_center().gap(6)
    .children(lead)
    .child(div().flex_1().min_w(0).truncate().text_size(sized(13)).font_bold()
      .text_color(look ? (current ? t.accent : t.ansi4) : t.foreground).child(look ? folder.toUpperCase() : folder))
    .child(div().flex_none().text_size(sized(12)).text_color(look ? t.ansi11 : t.muted).child(ago));
  const body = over
    ? v_flex().gap(2).child(head(div().flex_none().child(mark("warning", t))).when(current, (el) => el.child(here)))
      .child(div().text_size(sized(12)).text_color(t.foreground).child(OVER_TEXT))
    : v_flex().gap(2).child(head())
      .child(h_flex().items_center().gap(6)
        .child(div().flex_1().min_w(0).truncate().text_size(sized(12)).text_color(t.foreground)
          .child(look ? String(item.subject ?? "").toUpperCase() : item.subject ?? ""))
        .when(current, (el) => el.child(here)));
  const label = [folder, over ? OVER_TEXT : item.subject, current ? "current" : "", ago].filter(Boolean).join(", ");
  const face = lcars()
    ? spineCard(t, {
      id: `pick-card-${item.id}`, color: current ? t.accent : t.ansi4,
      rows: [div().px(10).py(8).hover((s) => s.bg(t.hover)).child(body)],
    }).w_full()
    : div().w_full().px(10).py(8).rounded(8).border(1).border_color(t.border).hover((s) => s.bg(t.hover)).child(body);
  return control(`pick-${item.id}`, label, t, onClick, face).w_full();
}
