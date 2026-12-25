import { div } from "gpui-kit";
import { Input, InputState, Textarea, TextareaState, h_flex, v_flex } from "gpui-base";
import { closeOverlay, home, pickFolder, run, spaces, theme } from "herdr";
import { claudeAgents, targets } from "./agents.js";
import { COLUMNS, columnOf, editCard, moveBack, removeCard, shortFolder, trimFolder } from "./board-cards.js";
import { Sessions } from "./board-sessions.js";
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
    this.closed = true;
    closeOverlay(this.props.overlay);
  }

  // `first` stands before `Cancel`.
  frame(name, t, body, action, first) {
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
        .when(first, (el) => el.child(first))
        .child(control("cancel", "Cancel", t, () => this.close(), button("Cancel", plain(t))).track_focus(this.cancel))
        .child(action));
  }
}

// Adds a card, or edits one. Outside `Backlog` the editor changes only the description.
// Add takes { folder, machine, opener }, and also { run } for a run with no card. Edit takes { card }.
export class CardDialog extends Dialog {
  constructor(props) {
    super(props);
    this.card = props.card ?? null;
    this.from = props.run ?? null;
    this.short = Boolean(this.card) && columnOf(this.card) !== "backlog";
    this.machine = (this.card ? this.card.machine : props.machine) ?? null;
    this.folder = trimFolder(this.card ? this.card.folder : props.folder);
  }

  init(cx) {
    super.init(cx);
    const card = this.card;
    this.title = InputState.new({ placeholder: "A title, or an issue such as #42", value: card?.title ?? this.from?.title ?? "" });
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
    const run = this.from && {
      column: this.from.column, sessions: [this.from.session], seen: this.from.seen,
      ...(this.from.landed && { landed: this.from.landed }),
    };
    const id = addCard({ ...values, ...run });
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
    const verb = this.card ? "Save" : `Add to ${columnName(this.from?.column ?? "backlog")}`;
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
        // A run is added with its title and folder only.
        !this.from && description,
        this.folderField(t),
      ];
    const name = this.from ? verb : !this.card ? "Add card" : this.short ? this.card.title : "Edit card";
    return this.frame(name, t, [...body, reason && muted(reason, t)], action);
  }
}

const field = (label, child, t) => v_flex().gap(3).child(muted(label, t)).child(child);
const framed = (el, t) => el.px(9).rounded(6).border(1).border_color(t.input).bg(t.surface);

const columnName = (column) => COLUMNS.find(([id]) => id === column)[1];

const ASKS = {
  delete: ["Delete this card?", "Delete card", (title) => `“${title}” and its description are deleted.`],
  remove: ["Remove this card?", "Remove card", (title) => `“${title}” leaves the board. The branch and the log stay. Its run is not offered again.`],
  back: ["Move this card back?", "Move back", (title, column) => `“${title}” moves back to ${columnName(column)}. Nothing starts or stops.`],
};

const MAY_RUN = "The board cannot tell the state of its session, which may still run.";

// Asks before a card is deleted, removed or moved back. Its props are { card, presence }, and `column` and `opener` for a move back.
// It asks again for the session's state before it acts: a live session is refused, and an unknown one must be shown first.
export class ConfirmDialog extends Dialog {
  constructor(props) {
    super(props);
    this.presence = props.presence;
    this.sessions = new Sessions();
    this.checking = false;
  }

  async confirm(cx) {
    if (this.checking) return;
    const { card, column, demo, dialog } = this.props;
    if (!demo) {
      this.checking = true;
      cx.notify();
      const agents = claudeAgents();
      const tabs = new Set(spaces().flatMap((s) => s.tabs.map((t) => t.id)));
      const { presence } = await this.sessions.look(card, agents, targets(agents), tabs).catch(() => ({ presence: "unknown" }));
      // `Cancel` or `Escape` during the check stops the change.
      if (this.closed) return;
      this.checking = false;
      const unsaid = presence === "unknown" && this.presence !== "unknown";
      this.presence = presence;
      cx.notify();
      if (presence === "live" || unsaid) return;
      const change = dialog === "back" ? (cards) => moveBack(cards, card.id, column) : (cards) => removeCard(cards, card.id);
      if (!changeCards(change)) {
        this.failed = true;
        cx.notify();
        return;
      }
      if (dialog === "back") askFocus(this.props.opener, card.id);
    }
    this.close();
  }

  render() {
    const t = theme();
    const [name, verb, text] = ASKS[this.props.dialog];
    const notice = this.checking ? "Checking the session…"
      : this.failed ? "The stored board cannot be read, so the card stays."
      : this.presence === "live" ? "The session is live, so the card stays."
      : null;
    return this.frame(name, t,
      [div().child(text(this.props.card.title, this.props.column)), this.presence === "unknown" && div().child(MAY_RUN), notice && muted(notice, t)],
      control("confirm", verb, t, (_e, cx) => { cx.spawn((cx) => this.confirm(cx)); }, button(verb, plain(t))));
  }
}

const code = (text, t) => div().min_w(0).font_family("monospace").text_size(12).child(text);

// Asks before a card's branch is landed. Its props are { card, branch, log, target, opener }, where `log` is true when
// the log gives the land event, and `branch` is then the one to land. `target` is { session, address } of the live
// session that takes the command, or null for a new tab. The board copy does the send or the launch.
export class LandDialog extends Dialog {
  land() {
    const { card, demo, opener, branch, log, target } = this.props;
    if (!demo) askFocus(opener, card.id, "land", { branch, log, session: target?.session ?? null });
    this.close();
  }

  show() {
    const { demo, target } = this.props;
    this.close();
    if (!demo) run("agent.focus", { terminal: target.address });
  }

  render() {
    const t = theme();
    const { card, branch, log, target } = this.props;
    const row = (label, value) => h_flex().items_start().gap(8).child(div().flex_none().w(64).child(muted(label, t)))
      .child(div().flex_1().min_w(0).child(value));
    const on = card.machine ? ` on ${card.machine}` : "";
    const body = [
      v_flex().gap(3)
        .child(row("Card", div().font_semibold().child(card.title)))
        .child(row("Machine", card.machine ? `${card.machine} (remote)` : "this Mac"))
        .child(row("Folder", code(shortFolder(card.folder, card.machine, home()), t)))
        .when(log, (el) => el.child(row("Branch", code(branch, t))))
        .child(row("Push", "Land pushes to the remote. The board cannot undo this.")),
      div().child(target
        ? "The card's session gets the command and can ask you questions. Unsent text in it is sent along."
        : "A new tab opens in the background and can ask you questions. Choose Show land session on the card to answer."),
      muted(log ? `Runs /spec-flow:land ${branch}${on}.` : "Land will ask for the branch. The card moves to Done at once.", t),
    ];
    return this.frame(`Land “${card.title}”?`, t, body,
      control("land", "Land and push", t, () => this.land(), button("Land and push", primary(t))),
      target && control("show", "Show session", t, () => this.show(), button("Show session", plain(t))));
  }
}

// Offers to resume a card's ended session. Its props are { card, opener }. The board copy does the launch.
export class ResumeDialog extends Dialog {
  resume() {
    const { card, demo, opener } = this.props;
    if (!demo) askFocus(opener, card.id, "resume");
    this.close();
  }

  render() {
    const t = theme();
    return this.frame("Resume the session?", t, [div().child(`The session of “${this.props.card.title}” has ended.`)],
      control("resume", "Resume session", t, () => this.resume(), button("Resume session", primary(t))));
  }
}

// Offers a session for a build, when no live one can take it. Its props are { card, presence, opener }.
// The board copy does the launch.
export class BuildDialog extends Dialog {
  choose(start) {
    const { card, demo, opener, presence } = this.props;
    if (!demo) askFocus(opener, card.id, start, presence);
    this.close();
  }

  render() {
    const t = theme();
    const { card, presence } = this.props;
    const text = presence === "unknown" ? MAY_RUN : `The session of “${card.title}” has ended.`;
    const offer = (id, label, start, look) => control(id, label, t, () => this.choose(start), button(label, look(t)));
    const resume = card.sessions?.length > 0;
    const action = h_flex().gap(4)
      .child(offer("new", "New session", "new", resume ? plain : primary))
      .when(resume, (el) => el.child(offer("continue", "Resume session", "continue", primary)));
    return this.frame("Start the build", t, [div().child(text)], action);
  }
}

// Asks before the build command is typed into a live session. Its props are { card, session, address, opener }.
// The board copy does the send, and checks the session again before it types.
export class SendDialog extends Dialog {
  send() {
    const { card, demo, opener, session } = this.props;
    if (!demo) askFocus(opener, card.id, "send", session);
    this.close();
  }

  show() {
    const { demo, address } = this.props;
    this.close();
    if (!demo) run("agent.focus", { terminal: address });
  }

  render() {
    const t = theme();
    const text = `Unsent text in the session of “${this.props.card.title}” is sent along with the command.`;
    return this.frame("Send the build command?", t, [div().child(text)],
      control("send", "Send", t, () => this.send(), button("Send", primary(t))),
      control("show", "Show session", t, () => this.show(), button("Show session", plain(t))));
  }
}
