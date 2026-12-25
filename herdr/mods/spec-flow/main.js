import { View, div } from "gpui-kit";
import { ScrollHandle, v_flex } from "gpui-base";
import { checking, nextCommand, props, settings, theme, window } from "herdr";
import { followed, targets } from "./agents.js";
import { otherAgents } from "./agents-view.js";
import { BuildDialog, CardDialog, ConfirmDialog, LandDialog, ResumeDialog, SendDialog } from "./board-dialogs.js";
import { Board } from "./board-view.js";
import { foldable } from "./box-text.js";
import { folded, initial, moved, settled, step } from "./follow.js";
import { stageBox } from "./boxes.js";
import { COUNT, scenario } from "./demo.js";
import { load } from "./load.js";
import { statusOf } from "./marks.js";
import { message } from "./messages.js";
import { lcars } from "./look.js";
import { Refresh } from "./refresh.js";
import { Source } from "./source.js";
import { earlierRun, earlierGroup } from "./runs-view.js";
import { earlierRuns } from "./runs-text.js";
import { OVER_TEXT, pickerHeading, pickerRow, sessionsControl } from "./picker.js";
import { arrange, clockShown, viewKey } from "./state.js";
import { errorStrip, note } from "./strip.js";
import { waitToggle } from "./wait-toggle.js";

const FIXED_CAP = "40%";
const CLOCK_MS = 5000;
const TOP_GAP = 2;
const OLD_VIEW_TEXT = "Could not read the log. This view may be old. Trying again.";
const NO_VIEW_TEXT = "Could not read the log. Trying again.";

// The note, the error line and the sessions row stay above the list, capped, and scroll inside the cap.
// The waiting toggle, when it shows, is pinned above them and counts toward the cap.
const fixedRows = (toggle, ...rows) => {
  const here = rows.filter(Boolean);
  if (!toggle) {
    if (here.length === 0) return null;
    return div().id("fixed").flex_none().max_h(FIXED_CAP).overflow_y_scroll().child(v_flex().p(8).pb(0).gap(6).children(here));
  }
  return v_flex().id("fixed").flex_none().max_h(FIXED_CAP)
    .child(div().flex_none().px(8).pt(4).child(toggle))
    .when(here.length > 0, (el) => el.child(div().id("fixed-rest").min_h(0).overflow_y_scroll().child(v_flex().px(8).pt(6).gap(6).children(here))));
};

// The children of the scroll area are a spacer, then the boxes, so `scroll_to_item(i + 1)` reaches box i.
// The spacer and the gap make the 8 px above the first box, and `scroll_to_item(0)` shows them.
// Each child keeps its height, since a box clips its content and a flex child that clips could shrink.
const list = (scroll, onSize, ...children) => v_flex().id("list").size_full().overflow_y_scrollbar().px(8).pb(8).gap(6)
  .track_scroll(scroll).on_size_change(onSize)
  .child(div().flex_none().h(TOP_GAP))
  .children(children.filter(Boolean).map((c) => c.flex_none()));

export default class SpecFlow extends View {
  init(_props, cx) {
    if (checking()) return;
    // The board tab and its dialogs are copies of this mod too; their props say so.
    const p = props() ?? {};
    const Dialog = p.dialog === "resume" ? ResumeDialog : p.dialog === "build" ? BuildDialog : p.dialog === "send" ? SendDialog : p.dialog === "land" ? LandDialog : ["delete", "remove", "back"].includes(p.dialog) ? ConfirmDialog : CardDialog;
    this.sub = p.dialog ? new Dialog(p) : p.board ? new Board() : null;
    if (this.sub) {
      this.sub.init(cx);
      return;
    }
    this.source = new Source();
    this.view = null;
    this.failed = false;
    this.chosen = new Map();
    // The waiting toggle; off until clicked, and never stored.
    this.waits = false;
    this.picking = false;
    this.demo = null;
    // A box is open only for this load of the mod; a demo scenario may start with its done boxes open.
    this.open = new Set();
    this.openRuns = new Set();
    this.runsWidth = null;
    this.scroll = ScrollHandle.new();
    this.pin = initial();
    this.look = null;
    this.armed = false;
    this.onSize = (_size, cx) => this.layoutMoved(cx);
    this.focus = cx.focus_handle();
    this.refresh = new Refresh({
      snapshot: () => this.snapshot(),
      clear: () => {
        this.view = null;
        this.failed = false;
        this.pin = initial();
      },
      begin: (snap) => this.begin(snap),
      load: (cx, snap) => load(cx, this.demo?.source ?? this.source, snap.taken),
      show: (cx, result) => this.show(cx, result),
    });
    this.refresh.start(cx);
    cx.timer.every(CLOCK_MS, (cx) => {
      if (window()?.visible !== false && this.ticks()) cx.notify();
    });
    cx.spawn(async (cx) => {
      for (;;) {
        const name = String(await nextCommand()).split(".").pop();
        const c = /^demo(\d*)$/.exec(name);
        if (c) this.setDemo(c[1] === "" ? (this.demo ? 0 : 1) : Number(c[1]));
        else if (name === "focus") this.focus.focus();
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
    if (this.watchLook()) this.refresh?.cx?.notify();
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
    return clockShown(view.items, this.chosen.get(view.key), this.picking, (id, b) => this.open.has(`${view.key}|${id}|${b.id}`), Date.now(), this.waits);
  }

  fold(key, want, cx) {
    if (want) this.open.add(key);
    else this.open.delete(key);
    this.pin = folded(this.pin);
    cx.notify();
  }

  foldRun(key, want, cx) {
    if (want) this.openRuns.add(key);
    else this.openRuns.delete(key);
    this.pin = folded(this.pin);
    cx.notify();
  }

  // What is on the list for the tab now: the loaded view of the current view key, or null.
  listed(now) {
    if (now.kind !== "claude") return null;
    return this.view?.key === viewKey(now.tab, now.taken) ? this.view : null;
  }

  // The shown log, or null while a picker, a message, an error or nothing is on the list.
  shownLog() {
    const view = this.listed(this.follow());
    if (view?.kind !== "sessions") return null;
    const a = arrange(view.items, this.chosen.get(view.key), this.picking);
    if (a.picker || a.shown?.view.kind !== "log") return null;
    return { view, item: a.shown };
  }

  // Runs the follow rules for a new line in the shown log or a session change, and asks for the scroll they give.
  // Box i is child i + 1 of the list, after the spacer; child 0 is the top.
  followStep() {
    const shown = this.shownLog();
    let input = null;
    if (shown) {
      const { view, item } = shown;
      const boxes = item.view.model.last?.boxes ?? [];
      const at = boxes.map((b) => statusOf(b) === "active");
      const first = at.indexOf(true);
      input = {
        session: `${view.key}|${item.id}`,
        sig: `${item.c.entry.size}|${item.c.entry.mtimeMs}`,
        active: boxes.filter((_b, i) => at[i]).map((b) => b.id),
        index: first < 0 ? -1 : first + 1,
        offset: this.scroll.offset().y,
      };
    }
    const r = step(this.pin, input);
    this.pin = r.s;
    if (r.reveal !== null) this.scroll.scroll_to_item(r.reveal);
    if (r.record) this.armed = false;
  }

  // The list's size changed: the layout may have clamped the offset.
  layoutMoved(cx) {
    this.pin = moved(this.pin);
    this.armed = false;
    cx.notify();
  }

  // A zoom, text size or LCARS change can clamp the offset too. True when the look changed.
  watchLook() {
    const s = settings();
    const look = `${s.zoom}|${s.font_size}|${s.ui_font_size}|${lcars()}`;
    const first = this.look === null;
    if (look === this.look) return false;
    this.look = look;
    // `pin` is unset during a check, where `init` returns early.
    if (first || !this.pin) return false;
    this.pin = moved(this.pin);
    this.armed = false;
    return true;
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
    this.followStep();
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

  // Shows or hides the picker, and runs the follow rules for the list that comes back.
  setPicking(want, cx) {
    this.picking = want;
    this.focus.focus();
    this.followStep();
    cx.notify();
  }

  choose(id, cx) {
    this.chosen.set(this.view.key, id);
    this.setPicking(false, cx);
  }

  // Escape closes the picker only when Close shows.
  onKey(e, cx) {
    const view = this.view;
    if (e.keystroke !== "escape" || view?.kind !== "sessions") return;
    if (!arrange(view.items, this.chosen.get(view.key), this.picking).close) return;
    this.setPicking(false, cx);
  }

  // The earlier runs under the current run, folded until clicked.
  earlier(model, mine, key, id, at, t, cx) {
    const zoom = Number(settings().zoom) || 1;
    const group = earlierGroup(earlierRuns(model.runs), t, (run) => {
      const runKey = `${key}|${id}|${run.id}`;
      return earlierRun(run, t, cx, at, {
        width: this.runsWidth, zoom, open: this.openRuns.has(runKey), toggle: (want, cx) => this.foldRun(runKey, want, cx),
        boxOpen: (b) => this.open.has(mine(b)), foldBox: (b, want, cx) => this.fold(mine(b), want, cx), showWaits: this.waits,
      });
    });
    return group && div().id("earlier-runs").w_full().on_size_change((size, cx) => this.setRunsWidth(size.width, cx)).child(group);
  }

  render(cx) {
    if (this.sub) return this.sub.render(cx);
    const t = theme();
    const now = this.follow();
    this.watchLook();
    // The pending offset is read in the second render after a request or a layout change.
    // The first render draws the change and its layout runs it, and starts a timer that fires once and asks for the second.
    // Only a render starts it, so at most two renders follow each request, and a step adopts the offset until the read.
    if (this.pin?.pending) {
      if (this.armed) this.pin = settled(this.pin, this.scroll.offset().y);
      else {
        this.armed = true;
        cx.timer.after(0, (cx) => cx.notify());
      }
    }
    let body;
    let fixed = null;
    if (now.kind !== "claude") {
      body = message(now.kind, cx);
    } else {
      const old = this.failed ? errorStrip(OLD_VIEW_TEXT, t) : null;
      const view = this.listed(now);
      if (!view) body = message("loading", cx);
      else if (view.kind === "message") {
        body = message(view.text, cx);
        fixed = fixedRows(null, view.note ? note(cx, t) : null, old);
      } else if (view.kind === "error") body = list(this.scroll, this.onSize, errorStrip(NO_VIEW_TEXT, t));
      else {
        const items = view.items;
        const a = arrange(items, this.chosen.get(view.key), this.picking);
        const shown = a.shown?.view;
        const close = a.close ? (_e, cx) => this.setPicking(false, cx) : null;
        const open = (_e, cx) => this.setPicking(true, cx);
        const bar = a.picker ? pickerHeading(t, close) : a.control ? sessionsControl(items.length, t, open) : null;
        const toggle = !a.picker && shown?.kind === "log" && shown.model.last.boxes.length > 0
          ? waitToggle(this.waits, t, (want, cx) => { this.waits = want; cx.notify(); }) : null;
        fixed = fixedRows(toggle, !a.picker && shown?.note ? note(cx, t) : null, old, bar);
        if (a.picker) {
          const at = Date.now();
          body = list(this.scroll, this.onSize, ...items.map((i) => pickerRow(i, i.id === a.shown?.id, at, t, (_e, cx) => this.choose(i.id, cx))));
        } else if (shown.kind === "over") body = list(this.scroll, this.onSize, errorStrip(OVER_TEXT, t));
        else {
          const at = Date.now();
          const last = shown.model.last;
          const mine = (b) => `${view.key}|${a.shown.id}|${b.id}`;
          body = list(this.scroll, this.onSize, ...last.boxes.map((b) => stageBox(b, t, cx, at, this.open.has(mine(b)), (want, cx) => this.fold(mine(b), want, cx), this.waits)),
            otherAgents(last.others, at, t, cx, "last"), this.earlier(shown.model, mine, view.key, a.shown.id, at, t, cx));
        }
      }
    }
    return v_flex().id("root").size_full()
      .when(lcars(), (el) => el.font_family("Antonio"))
      .when(this.focus, (el) => el.track_focus(this.focus).on_key_down((e, cx) => this.onKey(e, cx)))
      .when(fixed, (el) => el.child(fixed))
      .child(div().flex_1().min_h(0).child(body));
  }
}
