import { View, div } from "gpui-kit";
import { v_flex } from "gpui-base";
import { checking, nextCommand, settings, theme, window } from "herdr";
import { followed, targets } from "./agents.js";
import { otherAgents } from "./agents-view.js";
import { foldable } from "./box-text.js";
import { stageBox } from "./boxes.js";
import { COUNT, scenario } from "./demo.js";
import { load } from "./load.js";
import { statusOf } from "./marks.js";
import { message } from "./messages.js";
import { Refresh } from "./refresh.js";
import { Source } from "./source.js";
import { earlierRun, earlierGroup } from "./runs-view.js";
import { earlierRuns } from "./runs-text.js";
import { OVER_TEXT, pickerHeading, pickerRow, sessionsControl } from "./picker.js";
import { arrange, clockShown, viewKey } from "./state.js";
import { errorStrip, note } from "./strip.js";

const FIXED_CAP = "40%";
const CLOCK_MS = 5000;
const OLD_VIEW_TEXT = "Could not read the log. This view may be old. Trying again.";
const NO_VIEW_TEXT = "Could not read the log. Trying again.";

// The note, the error line and the sessions row stay above the list, capped, and scroll inside the cap.
const fixedRows = (...rows) => {
  const here = rows.filter(Boolean);
  if (here.length === 0) return null;
  return div().id("fixed").flex_none().max_h(FIXED_CAP).overflow_y_scroll().child(v_flex().p(8).pb(0).gap(6).children(here));
};

const list = (...children) => div().id("list").size_full().overflow_y_scrollbar().child(v_flex().p(8).gap(6).children(children.filter(Boolean)));

export default class SpecFlow extends View {
  init(_props, cx) {
    if (checking()) return;
    this.source = new Source();
    this.view = null;
    this.failed = false;
    this.chosen = new Map();
    this.picking = false;
    this.demo = null;
    // A box is open only for this load of the mod; a demo scenario may start with its done boxes open.
    this.open = new Set();
    this.openRuns = new Set();
    this.runsWidth = null;
    this.focus = cx.focus_handle();
    this.refresh = new Refresh({
      snapshot: () => this.snapshot(),
      clear: () => {
        this.view = null;
        this.failed = false;
      },
      begin: (snap) => this.begin(snap),
      load: (cx, snap) => load(cx, this.demo?.source ?? this.source, snap.taken),
      show: (cx, result) => this.show(cx, result),
    });
    this.refresh.start(cx);
    cx.timer.every(CLOCK_MS, (cx) => {
      if (window()?.visible === true && this.ticks()) cx.notify();
    });
    cx.spawn(async (cx) => {
      for (;;) {
        const c = /^demo(\d*)$/.exec(String(await nextCommand()).split(".").pop());
        if (c) this.setDemo(c[1] === "" ? (this.demo ? 0 : 1) : Number(c[1]));
        cx.notify();
      }
    });
  }

  // `demo` toggles demo mode; `demoN` shows scenario N. The panel then ignores Herdr's agents and files.
  setDemo(n) {
    this.demo = n === 0 ? null : scenario(Math.min(n, COUNT), Date.now()) ?? this.demo;
  }

  // What the panel follows now: { tab, kind, agents, taken, sig }.
  // Demo mode answers from demo.js, so every state shows whatever tab has focus.
  follow() {
    if (this.demo) return this.demo;
    const now = followed();
    if (now.kind !== "claude") return { ...now, taken: [], sig: "" };
    return { ...now, taken: targets(now.agents), sig: now.agents.map((a) => `${a.address}:${a.status}`).join(",") };
  }

  // What the panel follows now, or null when no Claude agent is in the tab.
  snapshot() {
    const now = this.follow();
    if (now.kind !== "claude") return null;
    return { tab: now.tab, taken: now.taken, key: viewKey(now.tab, now.taken), sig: now.sig };
  }

  // A new view key: the old picker state and the other choices of this tab go.
  begin({ tab, key }) {
    this.picking = false;
    this.failed = false;
    for (const k of [...this.chosen.keys()]) if (k !== key && k.startsWith(`${tab},`)) this.chosen.delete(k);
    if (!this.demo) return;
    this.picking = this.demo.picking;
    if (this.demo.choose) this.chosen.set(key, this.demo.choose);
  }

  // True while the shown view has a clock on screen that ticks.
  ticks() {
    const view = this.view;
    if (view?.kind !== "sessions") return false;
    return clockShown(view.items, this.chosen.get(view.key), this.picking, (id, b) => this.open.has(`${view.key}|${id}|${b.id}`));
  }

  fold(key, want, cx) {
    if (want) this.open.add(key);
    else this.open.delete(key);
    cx.notify();
  }

  foldRun(key, want, cx) {
    if (want) this.openRuns.add(key);
    else this.openRuns.delete(key);
    cx.notify();
  }

  // The width the earlier-run lines have, in window px.
  setRunsWidth(width, cx) {
    if (this.runsWidth === width) return;
    this.runsWidth = width;
    cx.notify();
  }

  // A good read replaces the view. A failed one keeps a good view of the same key and flags it.
  show(cx, { ok, loaded, snap }) {
    if (ok) {
      if ((this.demo?.unfold || this.demo?.openRuns) && this.view?.key !== snap.key) this.unfoldAll(loaded.view, snap.key);
      this.view = { ...loaded.view, key: snap.key };
      this.failed = loaded.warn;
    } else if (this.view?.key === snap.key && this.view.kind !== "error") {
      this.failed = true;
    } else {
      this.view = { kind: "error", key: snap.key };
      this.failed = false;
    }
    cx.notify();
  }

  unfoldAll(view, key) {
    if (view.kind !== "sessions") return;
    for (const i of view.items) {
      if (i.view.kind !== "log") continue;
      const runs = this.demo.unfold ? i.view.model.runs : [];
      for (const r of runs) for (const b of r.boxes) if (foldable(b, statusOf(b))) this.open.add(`${key}|${i.id}|${b.id}`);
      if (this.demo.openRuns) for (const r of i.view.model.runs) this.openRuns.add(`${key}|${i.id}|${r.id}`);
    }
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

  // The earlier runs under the current run, folded until clicked.
  earlier(model, mine, key, id, at, t, cx) {
    const zoom = Number(settings().zoom) || 1;
    const group = earlierGroup(earlierRuns(model.runs), t, (run) => {
      const runKey = `${key}|${id}|${run.id}`;
      return earlierRun(run, t, cx, at, {
        width: this.runsWidth, zoom, open: this.openRuns.has(runKey), toggle: (want, cx) => this.foldRun(runKey, want, cx),
        boxOpen: (b) => this.open.has(mine(b)), foldBox: (b, want, cx) => this.fold(mine(b), want, cx),
      });
    });
    return group && div().id("earlier-runs").w_full().on_size_change((size, cx) => this.setRunsWidth(size.width, cx)).child(group);
  }

  render(cx) {
    const t = theme();
    const now = this.follow();
    let body;
    let fixed = null;
    if (now.kind !== "claude") {
      body = message(now.kind, cx);
    } else {
      const old = this.failed ? errorStrip(OLD_VIEW_TEXT, t) : null;
      const view = this.view?.key === viewKey(now.tab, now.taken) ? this.view : null;
      if (!view) body = message("loading", cx);
      else if (view.kind === "message") {
        body = message(view.text, cx);
        fixed = fixedRows(view.note ? note(cx, t) : null, old);
      } else if (view.kind === "error") body = list(errorStrip(NO_VIEW_TEXT, t));
      else {
        const items = view.items;
        const a = arrange(items, this.chosen.get(view.key), this.picking);
        const shown = a.shown?.view;
        const close = a.close ? (_e, cx) => { this.picking = false; this.focus.focus(); cx.notify(); } : null;
        const open = (_e, cx) => { this.picking = true; this.focus.focus(); cx.notify(); };
        const bar = a.picker ? pickerHeading(t, close) : a.control ? sessionsControl(items.length, t, open) : null;
        fixed = fixedRows(!a.picker && shown?.note ? note(cx, t) : null, old, bar);
        if (a.picker) {
          const at = Date.now();
          body = list(...items.map((i) => pickerRow(i, i.id === a.shown?.id, at, t, (_e, cx) => this.choose(i.id, cx))));
        } else if (shown.kind === "over") body = list(errorStrip(OVER_TEXT, t));
        else {
          const at = Date.now();
          const last = shown.model.last;
          const mine = (b) => `${view.key}|${a.shown.id}|${b.id}`;
          body = list(...last.boxes.map((b) => stageBox(b, t, cx, at, this.open.has(mine(b)), (want, cx) => this.fold(mine(b), want, cx))),
            otherAgents(last.others, at, t, cx, "last"), this.earlier(shown.model, mine, view.key, a.shown.id, at, t, cx));
        }
      }
    }
    return v_flex().id("root").size_full()
      .when(this.focus, (el) => el.track_focus(this.focus).on_key_down((e, cx) => this.onKey(e, cx)))
      .when(fixed, (el) => el.child(fixed))
      .child(div().flex_1().min_h(0).child(body));
  }
}
