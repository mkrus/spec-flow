import { View, div } from "gpui-kit";
import { h_flex, v_flex } from "gpui-base";
import { checking, theme, window } from "herdr";
import { followed, targets } from "./agents.js";
import { load } from "./load.js";
import { mark, statusOf } from "./marks.js";
import { message } from "./messages.js";
import { Source } from "./source.js";
import { OVER_TEXT, pickerHeading, pickerRow, sessionsControl } from "./picker.js";
import { arrange, viewKey } from "./state.js";
import { errorStrip, note } from "./strip.js";

const CHECK_MS = 500;
const RETRY_MS = 10000;
const FIXED_CAP = "40%";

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

// The note, the error line and the sessions row stay above the list, capped, and scroll inside the cap.
const fixedRows = (...rows) => {
  const here = rows.filter(Boolean);
  if (here.length === 0) return null;
  return div().id("fixed").flex_none().max_h(FIXED_CAP).overflow_y_scrollbar().child(v_flex().p(8).pb(0).gap(6).children(here));
};

const list = (...children) => div().id("list").size_full().overflow_y_scrollbar().child(v_flex().p(8).gap(6).children(children));

export default class SpecFlow extends View {
  init(_props, cx) {
    if (checking()) return;
    this.source = new Source();
    this.key = null;
    this.view = null;
    this.run = null;
    this.chosen = new Map();
    this.picking = false;
    this.focus = cx.focus_handle();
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
    this.picking = false;
    for (const k of [...this.chosen.keys()]) if (k !== key && k.startsWith(`${now.tab},`)) this.chosen.delete(k);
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

  choose(id, cx) {
    this.chosen.set(this.view.key, id);
    this.picking = false;
    this.focus.focus();
    cx.notify();
  }

  // Escape closes the picker only when Close shows.
  onKey(e, cx) {
    const view = this.view;
    if (e.keystroke !== "escape" || view?.kind !== "sessions") return;
    if (!arrange(view.items, this.chosen.get(view.key), this.picking).close) return;
    this.picking = false;
    this.focus.focus();
    cx.notify();
  }

  render(cx) {
    const t = theme();
    const now = followed();
    let body;
    let fixed = null;
    if (now.kind !== "claude") {
      body = message(now.kind, cx);
    } else {
      const view = this.view?.key === viewKey(now.tab, targets(now.agents)) ? this.view : null;
      if (!view) body = message("loading", cx);
      else if (view.kind === "message") {
        body = message(view.key, cx);
        if (view.note) fixed = fixedRows(note(cx, t));
      } else if (view.kind === "error") body = list(errorStrip("Could not read the log. Trying again.", t));
      else {
        const items = view.kind === "sessions" ? view.items : [{ id: "", view }];
        const a = arrange(items, this.chosen.get(view.key), this.picking);
        const shown = a.shown?.view;
        const close = a.close ? (_e, cx) => { this.picking = false; this.focus.focus(); cx.notify(); } : null;
        const open = (_e, cx) => { this.picking = true; this.focus.focus(); cx.notify(); };
        const bar = a.picker ? pickerHeading(t, close) : a.control ? sessionsControl(items.length, t, open) : null;
        fixed = fixedRows(!a.picker && shown?.note ? note(cx, t) : null, null, bar);
        if (a.picker) {
          const at = Date.now();
          body = list(...items.map((i) => pickerRow(i, i.id === a.shown?.id, at, t, (_e, cx) => this.choose(i.id, cx))));
        } else if (shown.kind === "over") body = list(errorStrip(OVER_TEXT, t));
        else body = list(...shown.model.last.boxes.map((b) => firstBox(b, t)));
      }
    }
    return v_flex().id("root").size_full()
      .when(this.focus, (el) => el.track_focus(this.focus).on_key_down((e, cx) => this.onKey(e, cx)))
      .when(fixed, (el) => el.child(fixed))
      .child(div().flex_1().min_h(0).child(body));
  }
}
