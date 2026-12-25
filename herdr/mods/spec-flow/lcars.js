// The LCARS look's shapes and type. Colors are theme() names.
// Space Patrol ships the Antonio font, and Herdr loads it for every mod.
import { div } from "gpui-kit";
import { v_flex, h_flex } from "gpui-base";

export const caps = (text, size) =>
  div().font_family("Antonio").font_bold().text_size(size).child(String(text).toUpperCase());

// A card with a spine in `color`. The spine lies under the body, so no color bleeds through the right corners.
export function spineCard(t, { id, color, edge = t.border, rows }) {
  return v_flex().id(id).relative()
    .child(div().absolute().top(0).bottom(0).left(0).w(30).rounded_l(14).bg(color))
    .child(v_flex().relative().ml(8).rounded_r(14).rounded_l(9).overflow_hidden().bg(t.surface)
      .border_t_1().border_r_1().border_b_1().border_color(edge).children(rows));
}

export const pill = (t, text) =>
  h_flex().px(12).min_h(24).items_center().rounded(12).bg(t.accent).text_color(t.accent_foreground).child(caps(text, 14));

const BAR = 18;
// GPUI limits a corner radius to half the shorter side, so a bar's curve is cut from a bigger shape.
const cut = (box, shape) => box.relative().overflow_hidden().child(shape.absolute().left(0));
const block = (color) => div().flex_none().h(BAR).bg(color);
const ink = (t, text) => h_flex().flex_none().h(BAR).items_center().whitespace_nowrap().text_size(15).font_bold().text_color(t.accent_foreground).child(text);

// A stage box's top bar: the fold triangle and review round, the title in a gap with no fill, and `time` in the end cap.
// `open` is null when the box does not fold. A folded bar ends round, and an open one starts the elbow.
// The title can be taller than the bar, so the elbow's spine runs down beside it to the body.
export function frameHead(t, { color, title, time, open, body, round }) {
  const glyph = open === null ? "" : open ? "▼" : "▶";
  // One slot of a fixed width, so the round ends at the same place with or without a triangle.
  const lead = () => h_flex().w(44).flex_none().justify_between().child(ink(t, glyph)).child(ink(t, round === null ? "" : `R${round}`));
  const width = round === null ? 36 : 64;
  const left = h_flex().flex_1().min_w(width).h(BAR).items_center();
  const elbow = () => v_flex().flex_1().min_w(width)
    .child(cut(h_flex().h(BAR).flex_none(), div().top(0).h(40).w(60).bg(color).rounded_tl(20))
      .child(div().absolute().left(40).right(0).top(0).h(BAR).bg(color)).child(div().absolute().left(10).top(0).child(lead())))
    // The elbow's inner corner, then the spine for as far down as the title goes.
    .child(v_flex().flex_1().min_h(12).pl(10).bg(color).child(div().flex_1().rounded_tl(12).bg(t.surface)));
  const bar = body ? elbow() : left.bg(color).rounded_l(BAR / 2).pl(10).child(lead());
  const cap = h_flex().flex_none().h(BAR).px(8).bg(color).rounded_r(BAR / 2).child(ink(t, time));
  return h_flex().when(!body, (el) => el.items_start()).when(body, (el) => el.items_stretch()).gap(4)
    .child(bar).child(title).child(body ? v_flex().flex_none().child(cap) : cap);
}

// The rows under an open bar, inside the elbow's spine and foot.
export function frameBody(t, { color, rows }) {
  // 2 px in from each side, as the header is inside its focus ring, and up over the ring so the spine meets the bar.
  return v_flex().mx(2).mt(-2)
    .child(h_flex().items_stretch().bg(color).child(div().w(10).flex_none())
      .child(v_flex().flex_1().min_w(0).rounded_bl(12).overflow_hidden().bg(t.surface).child(rows)))
    .child(cut(div().h(6).mr(40), div().bottom(0).h(16).w_full().bg(color).rounded_bl(8)));
}
