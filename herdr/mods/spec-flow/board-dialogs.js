import { div } from "gpui-kit";
import { Input, InputState, Textarea, TextareaState, h_flex, v_flex } from "gpui-base";
import { closeOverlay, home, pickFolder, theme } from "herdr";
import { columnOf, editCard, removeCard, shortFolder, trimFolder } from "./board-cards.js";
import { addCard, askFocus, changeCards } from "./board-store.js";
import { control } from "./control.js";

// The board's dialogs, each in an overlay copy of the mod. Each writes the store itself.
// Their props are { dialog, demo, overlay } and what each one needs; in demo mode nothing is stored.

const button = (label, extra) => extra(div().px(12).min_h(26).flex().items_center().rounded(6).border(1).text_size(12).child(label));
const plain = (t) => (el) => el.border_color(t.input).bg(t.raised).text_color(t.foreground).hover((s) => s.bg(t.hover));
const primary = (t) => (el) => el.border_color(t.solid).bg(t.solid).font_semibold().text_color(t.solid_foreground);
const muted = (text, t) => div().text_size(12).text_color(t.muted).child(text);

// Focus starts on `Cancel`, and `Escape` closes.
class Dialog {
  constructor(props) {
    this.props = props;
  }

  init(cx) {
    this.cancel = cx.focus_handle();
    this.cancel.focus();
    cx.timer.after(0, () => this.cancel.focus());
  }

  close() {
    closeOverlay(this.props.overlay);
  }

  frame(name, t, body, action) {
    return v_flex().id("board-dialog").w_full().p(16).gap(10).rounded(8).bg(t.popover).text_size(13).text_color(t.foreground)
      .role("dialog").accessibility_label(name)
      .on_key_down((e, cx) => {
        if (e.key !== "escape") return;
        this.close();
        cx.stop_propagation();
      })
      .child(div().text_size(15).font_semibold().child(name))
      .children(body.filter(Boolean))
      .child(h_flex().justify_end().gap(4)
        .child(control("cancel", "Cancel", t, () => this.close(), button("Cancel", plain(t))).track_focus(this.cancel))
        .child(action));
  }
}

// Adds a card, or edits one. Outside `Backlog` the editor changes only the description.
// Add takes { folder, machine, opener }, and edit takes { card }.
export class CardDialog extends Dialog {
  constructor(props) {
    super(props);
    this.card = props.card ?? null;
    this.short = Boolean(this.card) && columnOf(this.card) !== "backlog";
    this.machine = (this.card ? this.card.machine : props.machine) ?? null;
    this.folder = trimFolder(this.card ? this.card.folder : props.folder);
  }

  init(cx) {
    super.init(cx);
    const card = this.card;
    this.title = InputState.new({ placeholder: "A title, or an issue such as #42", value: card?.title ?? "" });
    this.title.on("change", (_e, cx) => cx.notify());
    this.title.on("submit", (_e, cx) => this.save(cx));
    this.description = TextareaState.new({ placeholder: "What should it do?", rows: 4, value: card?.description ?? "" });
    // A remote folder is typed, since the picker reads this computer only.
    this.typed = this.machine && !this.short ? InputState.new({ value: this.folder }) : null;
    this.typed?.on("change", (_e, cx) => cx.notify());
    this.typed?.on("submit", (_e, cx) => this.save(cx));
  }

  values() {
    const description = this.description.value().trim();
    if (this.short) return { description };
    return {
      title: this.title.value().trim(),
      description,
      folder: trimFolder(this.typed ? this.typed.value() : this.folder),
      machine: this.machine,
    };
  }

  // Why the card cannot be saved, or null.
  refusal({ title, folder }) {
    if (this.short) return null;
    const doing = this.card ? "save" : "add";
    if (!title) return `Enter a title to ${doing} the card.`;
    if (this.typed && !folder.startsWith("/")) return `Enter the full folder path, from /, to ${doing} the card.`;
    return null;
  }

  // False when the store cannot be changed.
  store(values) {
    if (this.card) return changeCards((cards) => editCard(cards, this.card.id, values));
    const id = addCard(values);
    if (id) askFocus(this.props.opener, id);
    return Boolean(id);
  }

  save(cx) {
    const values = this.values();
    if (this.refusal(values)) return;
    if (!this.props.demo && !this.store(values)) {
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

  folderField(t) {
    const label = this.typed ? `Folder on ${this.machine}` : "Folder";
    const input = this.typed
      ? framed(Input.new(this.typed).accessibility_label(label).min_h(30), t)
      : h_flex().items_center().gap(6)
        .child(framed(div().flex_1().min_w(0).min_h(30).flex().items_center(), t)
          .child(div().min_w(0).truncate().child(shortFolder(this.folder, null, home()))))
        .child(control("choose", "Choose… a folder", t, (_e, cx) => { cx.spawn((cx) => this.choose(cx)); }, button("Choose…", plain(t))));
    return field(label, input, t);
  }

  render() {
    const t = theme();
    const refusal = this.refusal(this.values());
    const unreadable = this.card ? "saved" : "added";
    const reason = refusal ?? (this.failed ? `The stored board cannot be read, so the card was not ${unreadable}.` : null);
    const verb = this.card ? "Save" : "Add to Backlog";
    const action = refusal
      // Off: no tab stop, and a dashed edge.
      ? div().id("save-off").role("button").accessibility_label(verb).disabled(true).p(2).border(2).border_color("#00000000")
        .child(button(verb, (el) => el.border_dashed().border_color(t.dim).text_color(t.dim)))
      : control("save", verb, t, (_e, cx) => this.save(cx), button(verb, primary(t)));
    const description = field("Description", framed(Textarea.new(this.description).accessibility_label("Description").h(84).py(5), t), t);
    const folder = shortFolder(this.folder, this.machine, home());
    const body = this.short
      ? [muted(this.machine ? `${folder} on ${this.machine}` : folder, t), description]
      : [
        field("Title (required)", framed(Input.new(this.title).accessibility_label("Title (required)").min_h(30), t), t),
        description,
        this.folderField(t),
      ];
    const name = !this.card ? "Add card" : this.short ? this.card.title : "Edit card";
    return this.frame(name, t, [...body, reason && muted(reason, t)], action);
  }
}

const field = (label, child, t) => v_flex().gap(3).child(muted(label, t)).child(child);
const framed = (el, t) => el.px(9).rounded(6).border(1).border_color(t.input).bg(t.surface);

const ASKS = {
  delete: ["Delete this card?", "Delete card", (title) => `“${title}” and its description are deleted.`],
  remove: ["Remove this card?", "Remove card", (title) => `“${title}” leaves the board. The branch and the log stay. Its run is not offered again.`],
};

// Asks before a card is deleted or removed. Its props are { card }.
export class ConfirmDialog extends Dialog {
  confirm(cx) {
    if (!this.props.demo && !changeCards((cards) => removeCard(cards, this.props.card.id))) {
      this.failed = true;
      cx.notify();
      return;
    }
    this.close();
  }

  render() {
    const t = theme();
    const [name, verb, text] = ASKS[this.props.dialog];
    return this.frame(name, t,
      [div().child(text(this.props.card.title)), this.failed && muted("The stored board cannot be read, so the card stays.", t)],
      control("confirm", verb, t, (_e, cx) => this.confirm(cx), button(verb, plain(t))));
  }
}
