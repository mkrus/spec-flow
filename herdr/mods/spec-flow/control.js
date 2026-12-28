import { Button } from "gpui-base";

// A tab stop. The 2 px ring is the button's own border, 2 px outside the visible control inside it.
export function control(id, label, t, onClick, child) {
  return Button.new(id).min_h(28).p(2).rounded(8).border(2).border_color("#00000000").focus((s) => s.border_color(t.foreground))
    .accessibility_label(label).on_click(onClick).child(child);
}
