import { div, svg } from "gpui-kit";
import { closeOverlay, focused, run, spaces } from "herdr";
import { boardPanes } from "./board-store.js";
import { control } from "./control.js";
import { lcars } from "./look.js";

// A new board claims its pane only a while after it opens, and `boardPanes` misses it until then.
const OPENING_MS = 1000;
// When this copy last opened a board in each space.
const openedAt = new Map();

// Shows the active space's board tab, or opens one. `overlay` is this copy's overlay id, which closes to show the board.
function openBoard(overlay) {
  const now = focused();
  const boards = boardPanes(spaces().find((s) => s.id === now?.space));
  if (overlay) closeOverlay(overlay);
  if (boards.some((p) => p.tab === now?.tab)) return;
  if (boards.length > 0) run("tab.select", { id: boards[0].tab });
  else if (Date.now() - (openedAt.get(now?.space) ?? 0) >= OPENING_MS) {
    openedAt.set(now?.space, Date.now());
    run("tab.new", { mod: "spec-flow", name: "Spec flow board", props: { board: true } });
  }
}

const boardButton = (t, overlay, look) => control("open-board", "Open board", t, () => openBoard(overlay),
  div().size(look ? 24 : 28).flex().items_center().justify_center().rounded(6).text_color(t.dim)
    .hover((s) => s.bg(t.hover).text_color(t.foreground)).active((s) => s.bg(t.selected).text_color(t.foreground))
    .child(svg("mods/spec-flow/board.svg").size(16).flex_none())).flex_none().p(look ? 0 : 2).ml(look ? 4 : 2).tooltip("Open board");

// The row at the bottom of the panel. It wraps upward, so the button keeps the bottom left and the toggle goes above it.
// In LCARS it has no line, and its 28 px controls end at the bottom edge, level with Space Patrol's bottom row.
export const footer = (t, toggle, overlay) => {
  const look = lcars();
  return div().flex_none().flex().flex_wrap_reverse().gap_x(8).gap_y(2).p(2)
    // With `flex_wrap_reverse`, the start of a line is its bottom.
    .when(look, (el) => el.pb(0).items_start())
    .when(!look, (el) => el.items_center().border_t_1().border_color(t.border))
    .child(boardButton(t, overlay, look))
    .when(toggle, (el) => el.child(div().flex().justify_end().flex_grow(1).flex_basis(110).min_w_0().child(toggle)));
};
