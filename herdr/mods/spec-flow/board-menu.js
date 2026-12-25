// A card's menu: its items, and the surface that draws them. The board copy keeps which one is open.

import { div } from "gpui-kit";
import { v_flex } from "gpui-base";
import { columnOf, earlier } from "./board-cards.js";

// Items are { id, label, off }; null draws a line. `shown` is the ids of the Backlog cards in view.
// A card with a live session can be shown, and one whose session ended can be resumed.
// A live one is not moved back, removed or deleted, and the item says why. So is a card with an open land session.
// `land` is as `landState` gives it.
export function menuItems(card, shown, live, ended = false, land = null) {
  const own = live ? [{ id: "show", label: "Show session" }] : ended ? [{ id: "resume", label: "Resume session…" }] : [];
  const show = [...(land?.shown ? [{ id: "show-land", label: "Show land session" }] : []), ...own];
  const why = land && !land.unknown ? "land session is open" : live ? "session is live" : null;
  const unlessLive = (item) => (why ? { ...item, label: `${item.label} (${why})`, off: true } : item);
  if (columnOf(card) === "backlog") {
    const at = shown.indexOf(card.id);
    return [
      ...show,
      { id: "edit", label: "Edit…" },
      { id: "up", label: "Move up", off: at <= 0 },
      { id: "down", label: "Move down", off: at < 0 || at === shown.length - 1 },
      null,
      unlessLive({ id: "delete", label: "Delete…" }),
    ];
  }
  return [
    ...show,
    { id: "edit", label: "Edit description…" },
    null,
    ...earlier(card).map(([column, name]) => unlessLive({ id: "back", column, label: `Move back to ${name}` })),
    null,
    unlessLive({ id: "remove", label: "Remove…" }),
  ];
}

// The item `step` places from `at` that is not off, round the end.
export function nextItem(items, at, step) {
  for (let i = 1; i <= items.length; i++) {
    const n = (((at + step * i) % items.length) + items.length) % items.length;
    if (items[n] && !items[n].off) return n;
  }
  return at;
}

const chooses = (e) => e.key === "enter" || e.key === "space";

// `on` holds { at, handle, choose(item, cx), point(index, cx), close(back, cx) }.
export const menu = (items, on, t) => v_flex().id("card-menu").track_focus(on.handle)
  .min_w(200).p(4).mt(4).rounded(8).border(1).border_color(t.border).bg(t.popover).text_size(12).text_color(t.foreground)
  .role("menu").accessibility_label("Card actions")
  // The card under the menu takes clicks too.
  .on_click((_e, cx) => cx.stop_propagation())
  .on_mouse_down_out((_e, cx) => on.close(false, cx))
  .on_key_down((e, cx) => {
    if (e.key === "down") on.point(nextItem(items, on.at, 1), cx);
    else if (e.key === "up") on.point(nextItem(items, on.at, -1), cx);
    else if (e.key === "escape") on.close(true, cx);
    // Not stopped: Tab goes on from the menu's button.
    else if (e.key === "tab") return on.close(true, cx);
    else if (!chooses(e)) return;
    cx.stop_propagation();
  })
  // An item runs when the key is released: a button that takes the keyboard before then would click.
  .on_key_up((e, cx) => {
    if (!chooses(e)) return;
    on.choose(items[on.at], cx);
    cx.stop_propagation();
  })
  .children(items.map((item, i) => {
    if (!item) return div().my(4).h(1).bg(t.border);
    const row = div().id(`menu-${i}`).h(28).px(8).flex().items_center().rounded(6)
      .role("menu_item").accessibility_label(item.label).child(item.label);
    if (item.off) return row.disabled(true).text_color(t.dim);
    // A screen reader follows the active item, while the menu holds the keyboard.
    return row.when(i === on.at, (el) => el.bg(t.selected).aria_active_descendant()).hover((s) => s.bg(t.hover))
      .on_click((_e, cx) => {
        cx.stop_propagation();
        on.choose(item, cx);
      });
  }));
