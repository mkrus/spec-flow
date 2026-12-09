import { View, div } from "gpui-kit";
import { h_flex, v_flex } from "gpui-base";
import { checking, theme, window } from "herdr";
import { followed, targets } from "./agents.js";
import { load } from "./load.js";
import { mark, statusOf } from "./marks.js";
import { message } from "./messages.js";
import { Source } from "./source.js";
import { viewKey } from "./state.js";
import { errorStrip, note } from "./strip.js";

const CHECK_MS = 500;
const RETRY_MS = 10000;

// The subject's color and weight: bold when active, muted when pending or skipped.
// A box with no end shows the style it had before its span opened.
function subjectStyle(box, status, t) {
  if (status === "active") return { color: t.foreground, bold: true };
  if (status === "noEnd") return { color: box.spans.length > 0 ? t.foreground : t.muted, bold: false };
  if (status === "done") return { color: t.foreground, bold: false };
  return { color: t.muted, bold: false };
}

function firstBox(box, t) {
  const status = statusOf(box);
  const { color, bold } = subjectStyle(box, status, t);
  return h_flex().id(`box-${box.id}`).items_start().gap(8).px(10).py(8).rounded(8).border(1).border_color(t.border)
    .child(div().flex_none().pt(1).child(mark(status, t)))
    .child(div().flex_1().min_w(0).text_size(13).text_color(color).when(bold, (el) => el.font_bold()).child(box.subject));
}

const list = (...children) => div().id("list").size_full().overflow_y_scrollbar().child(v_flex().p(8).gap(6).children(children));

export default class SpecFlow extends View {
  init(_props, cx) {
    if (checking()) return;
    this.source = new Source();
    this.key = null;
    this.view = null;
    this.run = null;
    this.retryAt = Infinity;
    cx.timer.every(CHECK_MS, (cx) => this.check(cx));
    this.check(cx, true);
  }

  // Loads again when the tab or its agents change, and after a failure.
  // The timer skips it while the window is hidden; the first call in `init` does not.
  check(cx, first = false) {
    if (!first && window()?.visible === false) return;
    const now = followed();
    if (now.kind !== "claude") {
      this.key = null;
      this.view = null;
      return;
    }
    const taken = targets(now.agents);
    const key = viewKey(now.tab, taken);
    const retry = this.view?.kind === "error" && this.view.key === key && Date.now() >= this.retryAt;
    if (key === this.key && !retry) return;
    this.key = key;
    this.retryAt = Infinity;
    const mine = (this.run = {});
    cx.spawn(async (cx) => {
      let view;
      try {
        view = { ...(await load(cx, this.source, taken)), key };
      } catch {
        view = { kind: "error", key };
      }
      if (this.run !== mine) return;
      if (view.kind === "error") this.retryAt = Date.now() + RETRY_MS;
      this.view = view;
      cx.notify();
    });
  }

  render(cx) {
    const t = theme();
    const now = followed();
    let body;
    let above = false;
    if (now.kind !== "claude") {
      body = message(now.kind, cx);
    } else {
      const view = this.view?.key === viewKey(now.tab, targets(now.agents)) ? this.view : null;
      above = Boolean(view?.note);
      if (!view) body = message("loading", cx);
      else if (view.kind === "message") body = message(view.key, cx);
      else if (view.kind === "error") body = list(errorStrip("Could not read the log. Trying again.", t));
      else if (view.kind === "over") body = list(errorStrip("This log is over 1 MiB, so it is not shown.", t));
      else body = list(...view.model.last.boxes.map((b) => firstBox(b, t)));
    }
    return v_flex().size_full()
      .when(above, (el) => el.child(div().flex_none().p(8).pb(0).child(note(cx, t))))
      .child(div().flex_1().min_h(0).child(body));
  }
}
