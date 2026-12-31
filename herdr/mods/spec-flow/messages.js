import { div, svg } from "gpui-kit";
import { h_flex, v_flex } from "gpui-base";
import { theme } from "herdr";
import { caps } from "./lcars.js";
import { lcars, sized } from "./look.js";
import { command } from "./strip.js";

// A help line is text, or text followed by the command.
const MESSAGES = {
  none: ["No agent in this tab", "Open a Claude agent in this tab to see its run."],
  other: ["No spec-flow log for this agent", "Spec flow reads the logs of Claude and Vibe agents."],
  loading: ["Looking for this agent's log", "The panel shows the run when it finds the session."],
  logOff: ["The progress log is off", { before: "Turn it on with" }],
  noFolder: ["No progress folder", "Not installed, data folder gone, or nothing logged yet."],
  noLog: ["No log for this session yet", "The panel shows it when spec-flow logs its first line."],
  noStage: ["No spec-flow run in this session", "Start a spec-flow stage and it shows here."],
};

function help(line, cx, t) {
  if (typeof line === "string") return div().text_size(sized(12)).text_color(t.muted).text_center().child(line);
  return h_flex().flex_wrap().items_center().justify_center().gap(4)
    .child(div().flex_none().whitespace_nowrap().text_size(sized(12)).text_color(t.muted).child(line.before))
    .child(command(cx, t.muted));
}

// A centered glyph, a bold title and a help line. The LCARS title is a label in the accent color.
export function message(key, cx) {
  const [title, line] = MESSAGES[key];
  const t = theme();
  return v_flex().size_full().items_center().justify_center().gap(6).p(16)
    .child(svg("mods/spec-flow/message.svg").size(24).flex_none().text_color(t.muted))
    .child(lcars() ? caps(title, 17).text_color(t.accent).text_center()
      : div().text_size(13).font_bold().text_color(t.foreground).text_center().child(title))
    .child(help(line, cx, t));
}
