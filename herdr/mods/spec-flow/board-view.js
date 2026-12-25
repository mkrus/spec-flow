import { div } from "gpui-kit";
import { Scrollbar, h_flex, v_flex } from "gpui-base";
import { focused, home, nextCommand, openOverlay, panes, run, spaces, theme } from "herdr";
import { COLUMNS, columnOf, projectName, shortFolder, visible } from "./board-cards.js";
import { boardScenario } from "./board-demo.js";
import { board, boardPanes, claimPane, isBoardPane, spaceOf } from "./board-store.js";
import { control } from "./control.js";

const COLUMN_W = 184;
// A new tab shows in `focused()` and `panes()` only a while after it opens.
const SETTLE_MS = 800;
const TRIES = 5;
const DIALOG_W = 420;

const heading = (name, count, t) => h_flex().items_center().gap(6).min_h(28).px(3)
  .child(div().font_semibold().child(name))
  .child(div().text_color(t.muted).child(String(count)));

const empty = (t) => div().py(18).px(6).rounded(8).border(1).border_dashed().border_color(t.dim)
  .text_size(12).text_color(t.muted).text_center().child("No cards");

const cardBox = (card, name, t) => v_flex().id(`card-${card.id}`).flex_none().min_w(0).overflow_hidden().p(8).gap(5)
  .rounded(8).border(1).border_color(t.border).bg(t.raised)
  .role("group").accessibility_label(`${card.title}, ${projectName(card, home())}, ${name}`)
  .child(div().min_w(0).font_semibold().child(card.title))
  .child(div().min_w(0).text_size(12).text_color(t.muted).child(projectName(card, home())));

const column = ([id, name], cards, firstRun, t) => v_flex().id(`col-${id}`).flex_1().min_w(COLUMN_W).p(6).gap(6)
  .rounded(8).border(1).border_color(t.border).bg(t.surface)
  .role("list").accessibility_label(name)
  .child(heading(name, cards.length, t))
  .children(cards.map((c) => cardBox(c, name, t)))
  .when(cards.length === 0, (el) => el.child(empty(t)))
  .when(firstRun && id === "backlog", (el) => el.child(div().px(3).text_size(12).text_color(t.muted).child("Add a card to start.")));

// This mod's pane in the shown tab that a board copy is in: a claimed one first, so a split panel is not taken.
function ownPane(tab) {
  const here = panes().filter((p) => p.tab === tab && p.mod === "spec-flow");
  return here.find((p) => isBoardPane(p.pane)) ?? here.find((p) => p.pane === focused()?.pane) ?? (here.length === 1 ? here[0] : null);
}

// The board tab: a plain object that the mod's view draws, so it re-renders with the view.
export class Board {
  init(cx) {
    this.all = false;
    this.demo = null;
    this.pane = null;
    this.focus = cx.focus_handle();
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

  setDemo(n) {
    this.demo = n === 0 ? null : boardScenario(n);
    this.all = Boolean(this.demo?.all);
  }

  // Finds this copy's pane, which a mod tab's props do not name.
  // Call it only on a signal that the copy is drawn: a hidden copy would take a pane of the shown tab.
  place(cx) {
    if (this.pane || this.placing) return;
    this.placing = true;
    const first = focused()?.tab;
    const found = ownPane(first);
    const fresh = Boolean(found) && !isBoardPane(found.pane);
    cx.spawn(async (cx) => {
      for (let i = 0; i < TRIES && !this.pane; i++) {
        await cx.sleep(SETTLE_MS);
        const tab = focused()?.tab;
        const mine = ownPane(tab);
        // A new tab can show late: then the first reading had no unclaimed pane, and this one has.
        // Any other change of the shown tab is the owner moving away, so the next signal tries again.
        if (tab !== first && (fresh || !mine || isBoardPane(mine.pane))) break;
        if (mine) this.take(mine, cx);
      }
      this.placing = false;
    });
  }

  // A space has one board: a new copy that finds another one closes itself and shows that one.
  take(mine, cx) {
    this.pane = mine.pane;
    const space = spaces().find((s) => s.tabs.some((t) => t.id === mine.tab));
    const other = !isBoardPane(mine.pane) && boardPanes(space)[0];
    if (other) {
      run("tab.select", { id: other.tab });
      // A terminal split into this tab keeps running.
      if (panes().filter((p) => p.tab === mine.tab).length === 1) run("tab.close", { id: mine.tab });
      else run("pane.close", { pane: mine.pane });
    } else claimPane(mine.pane);
    cx.notify();
  }

  // The space of this copy's pane, or the shown space while the copy has not found its pane.
  spaceId() {
    const tab = panes().find((p) => p.pane === this.pane)?.tab;
    return spaces().find((s) => s.tabs.some((t) => t.id === tab))?.id ?? focused()?.space;
  }

  addCard(space) {
    openOverlay({
      mod: "spec-flow", kind: "dialog", modal: true, width: DIALOG_W,
      props: { dialog: "add", folder: space.folder, machine: space.machine, demo: Boolean(this.demo) },
    });
  }

  setAll(all, cx) {
    this.all = all;
    cx.notify();
  }

  toolbar(space, t) {
    const segment = (id, label, on, all) => control(id, label, t, (_e, cx) => this.setAll(all, cx),
      div().px(10).min_h(24).flex().items_center().rounded(4)
        .when(on, (el) => el.bg(t.selected).font_semibold()).hover((s) => s.bg(t.hover))
        .text_size(12).text_color(t.foreground).child(label)).selected(on);
    const folder = space.folder ? shortFolder(space.folder, space.machine, home()) : "home";
    return h_flex().flex_none().flex_wrap().items_center().gap(10).px(12).py(8)
      .child(h_flex().flex_wrap().rounded(8).border(1).border_color(t.input).role("group").accessibility_label("Cards shown")
        .child(segment("view-space", `This space · ${folder}`, !this.all, false))
        .child(segment("view-all", "All", this.all, true)))
      .child(div().flex_1())
      .child(control("add-card", "Add card…", t, () => this.addCard(space),
        div().px(10).min_h(24).flex().items_center().rounded(6).bg(t.solid)
          .text_size(12).font_semibold().text_color(t.solid_foreground).child("Add card…")));
  }

  render() {
    const t = theme();
    const space = this.demo?.space ?? spaceOf(this.spaceId());
    const cards = this.demo?.cards ?? board().cards;
    const shown = visible(cards, space, this.all);
    const columns = COLUMNS.map((c) => column(c, shown.filter((card) => columnOf(card) === c[0]), cards.length === 0, t));
    return v_flex().id("board").size_full().bg(t.chrome).text_size(13).text_color(t.foreground)
      .track_focus(this.focus)
      .on_size_change((_size, cx) => this.place(cx))
      .on_mouse_down("left", (_e, cx) => this.place(cx))
      .child(this.toolbar(space, t))
      .child(div().flex_1().min_h(0).child(v_flex().id("board-scroll").size_full().overflow_y_scrollbar()
        // A scrollbar of its own, since `overflow_x_scrollbar` sizes the columns by their text.
        .child(div().relative().flex_none().w_full()
          .child(h_flex().id("columns").w_full().items_stretch().gap(8).px(12).pb(12).overflow_x_scroll().children(columns))
          .child(Scrollbar.horizontal("columns").absolute().inset_0()))));
  }
}
