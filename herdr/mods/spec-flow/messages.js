import { div, svg } from "gpui-kit";
import { v_flex } from "gpui-base";
import { theme } from "herdr";

const MESSAGES = {
  none: ["No agent in this tab", "Open a Claude agent in this tab to see its run."],
  other: ["No spec-flow log for this agent", "Spec flow reads the logs of Claude agents."],
  loading: ["Looking for this agent's log", "The panel shows the run when it finds the session."],
};

// A centered glyph, a bold title and a help line.
export function message(key) {
  const [title, help] = MESSAGES[key];
  const t = theme();
  return v_flex().size_full().items_center().justify_center().gap(6).p(16)
    .child(svg("mods/spec-flow/message.svg").size(24).flex_none().text_color(t.muted))
    .child(div().text_size(13).font_bold().text_color(t.foreground).text_center().child(title))
    .child(div().text_size(12).text_color(t.muted).text_center().child(help));
}
