import { div } from "gpui-kit";
import { Input, InputState, Textarea, TextareaState, h_flex, v_flex } from "gpui-base";
import { closeOverlay, home, pickFolder, theme } from "herdr";
import { shortFolder, trimFolder } from "./board-cards.js";
import { addCard } from "./board-store.js";
import { control } from "./control.js";

// The add dialog, in an overlay copy of the mod. It writes the card to the store itself.
// Its props are { folder, machine, demo, overlay }; in demo mode nothing is stored.
export class AddDialog {
  constructor(props) {
    this.props = props;
    this.folder = trimFolder(props.folder);
  }

  init(cx) {
    this.title = InputState.new({ placeholder: "A title, or an issue such as #42" });
    this.title.on("change", (_e, cx) => cx.notify());
    this.title.on("submit", (_e, cx) => this.add(cx));
    this.description = TextareaState.new({ placeholder: "What should it do?", rows: 4 });
    // A remote folder is typed, since the picker reads this computer only.
    this.typed = this.props.machine ? InputState.new({ value: this.folder }) : null;
    this.typed?.on("change", (_e, cx) => cx.notify());
    this.typed?.on("submit", (_e, cx) => this.add(cx));
    this.cancel = cx.focus_handle();
    this.cancel.focus();
    cx.timer.after(0, () => this.cancel.focus());
  }

  values() {
    return {
      title: this.title.value().trim(),
      description: this.description.value().trim(),
      folder: trimFolder(this.typed ? this.typed.value() : this.folder),
      machine: this.props.machine ?? null,
    };
  }

  // Why the card cannot be added, or null.
  refusal({ title, folder }) {
    if (!title) return "Enter a title to add the card.";
    if (this.typed && !folder.startsWith("/")) return "Enter the full folder path, from /, to add the card.";
    return null;
  }

  close() {
    closeOverlay(this.props.overlay);
  }

  add(cx) {
    const card = this.values();
    if (this.refusal(card)) return;
    if (!this.props.demo && !addCard(card)) {
      this.failed = true;
      cx.notify();
      return;
    }
    this.close();
  }

  async choose(cx) {
    const path = await pickFolder({ prompt: "Choose" });
    if (!path) return;
    this.folder = trimFolder(path);
    cx.notify();
  }

  render() {
    const t = theme();
    const refusal = this.refusal(this.values());
    const reason = refusal ?? (this.failed ? "The stored board cannot be read, so the card was not added." : null);
    const field = (label, child) => v_flex().gap(3)
      .child(div().text_size(12).text_color(t.muted).child(label)).child(child);
    const framed = (el) => el.px(9).rounded(6).border(1).border_color(t.input).bg(t.surface);
    const button = (label, extra) => extra(div().px(12).min_h(26).flex().items_center().rounded(6).border(1).text_size(12).child(label));
    const plain = (el) => el.border_color(t.input).bg(t.raised).text_color(t.foreground).hover((s) => s.bg(t.hover));
    const folderLabel = this.typed ? `Folder on ${this.props.machine}` : "Folder";
    const folder = this.typed
      ? framed(Input.new(this.typed).accessibility_label(folderLabel).min_h(30))
      : h_flex().items_center().gap(6)
        .child(framed(div().flex_1().min_w(0).min_h(30).flex().items_center())
          .child(div().min_w(0).truncate().child(shortFolder(this.folder, null, home()))))
        .child(control("choose", "Choose… a folder", t, (_e, cx) => { cx.spawn((cx) => this.choose(cx)); }, button("Choose…", plain)));
    const add = refusal
      // Off: no tab stop, and a dashed edge.
      ? div().id("add-off").role("button").accessibility_label("Add to Backlog").disabled(true).p(2).border(2).border_color("#00000000")
        .child(button("Add to Backlog", (el) => el.border_dashed().border_color(t.dim).text_color(t.dim)))
      : control("add", "Add to Backlog", t, (_e, cx) => this.add(cx),
        button("Add to Backlog", (el) => el.border_color(t.solid).bg(t.solid).font_semibold().text_color(t.solid_foreground)));
    return v_flex().id("add-card").w_full().p(16).gap(10).rounded(8).bg(t.popover).text_size(13).text_color(t.foreground)
      .role("dialog").accessibility_label("Add card")
      .on_key_down((e, cx) => {
        if (e.key !== "escape") return;
        this.close();
        cx.stop_propagation();
      })
      .child(div().text_size(15).font_semibold().child("Add card"))
      .child(field("Title (required)", framed(Input.new(this.title).accessibility_label("Title (required)").min_h(30))))
      .child(field("Description", framed(Textarea.new(this.description).accessibility_label("Description").h(84).py(5))))
      .child(field(folderLabel, folder))
      .when(reason, (el) => el.child(div().text_size(12).text_color(t.muted).child(reason)))
      .child(h_flex().justify_end().gap(4)
        .child(control("cancel", "Cancel", t, () => this.close(), button("Cancel", plain)).track_focus(this.cancel))
        .child(add));
  }
}
