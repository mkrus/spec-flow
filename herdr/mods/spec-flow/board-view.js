import { div, svg } from "gpui-kit";
import { Popup, Scrollbar, h_flex, v_flex } from "gpui-base";
import { agents, focused, home, nextCommand, openOverlay, panes, run, spaces, theme, window } from "herdr";
import { claudeAgents, isClaude, targets } from "./agents.js";
import { COLUMNS, clearDone, columnOf, moveBack, moveStep, moveTo, projectName, shortFolder, visible } from "./board-cards.js";
import { boardScenario } from "./board-demo.js";
import { build, land, launch } from "./board-launch.js";
import {
  awaiting, begin, busyText, busyWord, dismiss, errorText, landBranch, landable, landPending, showTab, starting,
} from "./board-launch-rules.js";
import { menu, menuItems, nextItem } from "./board-menu.js";
import { banners, textButton, tray } from "./board-notices.js";
import { STATES, advanceAll, at, branchOf, cardState, landState, offered, runsInView, settleAll } from "./board-runs.js";
import { Sessions, recordsOf } from "./board-sessions.js";
import { board, boardPanes, changeCards, claimPane, focusRequest, isBoardPane, spaceOf } from "./board-store.js";
import { control } from "./control.js";
import { agentMark, mark } from "./marks.js";

const COLUMN_W = 184;
// A new tab shows in `focused()` and `panes()` only a while after it opens.
const SETTLE_MS = 800;
const TRIES = 5;
const DIALOG_W = 420;
// How long after a move or an add a "focus" command still means that card.
const PENDING_MS = 2000;
const TICK_MS = 1000;
const LOAD_MS = 5000;
const REMOTE_LOAD_MS = 10000;
// How often a waiting launch's session is asked for.
const ASK_MS = 2000;
// How long a press of `Build` waits for the first load, in steps of 200 ms.
const LOAD_STEPS = 150;
// The moves by hand with the log off, by the card's column.
const MARKS_BY_HAND = { planning: ["planned", "Mark planned"], building: ["built", "Mark built"] };

const heading = (name, count, t) => h_flex().items_center().gap(6).min_h(28).px(3)
  .child(div().font_semibold().child(name))
  .child(div().text_color(t.muted).child(String(count)));

const empty = (t) => div().py(18).px(6).rounded(8).border(1).border_dashed().border_color(t.dim)
  .text_size(12).text_color(t.muted).text_center().child("No cards");

// The title wraps at words only. A word wider than the column is cut, and the tooltip gives it all.
const title = (card) => h_flex().id(`title-${card.id}`).flex_wrap().min_w(0).gap_x(4).font_semibold().tooltip(card.title)
  .children(card.title.split(/\s+/).filter(Boolean).map((word) => div().max_w_full().min_w(0).truncate().child(word)));

// An icon button: a 28 px target with a 16 px icon.
const icon = (id, file, tip, label, t, onClick) => control(id, label, t, onClick,
  div().size(20).flex().items_center().justify_center().rounded(4).hover((s) => s.bg(t.hover))
    .child(svg(`mods/spec-flow/${file}`).size(16).text_color(t.foreground))).min_w(28).tooltip(tip);

// What `build` and `land` ask of Herdr before they type into a session.
const look = () => {
  const agents = claudeAgents();
  return { agents, targets: targets(agents), tabs: openTabs() };
};

// Why the session did not take the command. One text takes one weight, so each word is its own element, as in the title.
const busyNote = (card, { word, stopped, button }, t) => h_flex().items_start().gap(6).text_size(12).child(mark("warning", t))
  .child(h_flex().id(`busy-${card.id}`).flex_1().min_w(0).flex_wrap().gap_x(3).accessibility_label(busyText(word, stopped, button))
    .child(h_flex().child(div().font_semibold().child(word)).child("."))
    .children(busyText(word, stopped, button).slice(word.length + 2).split(" ").map((w) => div().child(w))));

const openTabs = () => new Set(spaces().flatMap((s) => s.tabs.map((tab) => tab.id)));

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
    // Names this copy to its add dialog.
    this.key = `b${Math.random().toString(36).slice(2, 9)}`;
    // The open menu, as { id, at }. The last one's button tracks `more`, to take the keyboard back.
    this.menu = null;
    this.lastMenu = null;
    this.more = cx.focus_handle();
    this.menuFocus = cx.focus_handle();
    // The menu that the press now under way shut, and the one whose button that press is on.
    this.shut = null;
    this.pressed = null;
    // The card whose first button tracks `first`, to take the keyboard after a move or an add.
    this.target = null;
    this.first = cx.focus_handle();
    this.aimed = 0;
    // A request from before this copy started is not its own.
    this.seen = focusRequest()?.at;
    // What the last load found; null until the first one ends.
    this.sessions = new Sessions();
    this.facts = null;
    this.loading = false;
    this.loadedAt = 0;
    this.askedAt = 0;
    this.loadedFor = null;
    this.showAll = false;
    this.hidden = false;
    // The cards whose `Build` is under way, and by card the live session that did not take it,
    // as { address, column, word, stopped, seq }.
    this.building = new Set();
    this.busy = new Map();
    // The sessions that this copy typed a land into, by card id.
    this.typed = new Map();
    cx.timer.after(0, (cx) => this.tick(cx));
    cx.timer.every(TICK_MS, (cx) => this.tick(cx));
    cx.spawn(async (cx) => {
      for (;;) {
        const name = String(await nextCommand()).split(".").pop();
        const c = /^demo(\d*)$/.exec(name);
        if (c) this.setDemo(c[1] === "" ? (this.demo ? 0 : 1) : Number(c[1]), cx);
        // Herdr sends it after a dialog closes, which can be after the card took the keyboard.
        else if (name === "focus") (this.pending() ? this.first : this.focus).focus();
        cx.notify();
      }
    });
  }

  // What a load looks at: the cards, the space, and the machines of both.
  wanted() {
    const { cards, gone } = board();
    const space = spaceOf(this.spaceId());
    const machines = new Set(["", space.machine ?? "", ...cards.map((c) => c.machine ?? "")]);
    if (this.all) for (const s of spaces()) machines.add(s.machine ?? "");
    const claude = agents().filter(isClaude);
    const sig = JSON.stringify([
      cards.map((c) => [c.id, c.machine, c.folder, c.sessions, c.launch?.id, c.land?.id]), [...machines], claude.map((a) => [a.address, a.status]),
    ]);
    return { cards, gone, machines: [...machines], claude, sig };
  }

  // Loads again when what it looks at changed, or the last load is old. A board out of sight waits.
  tick(cx) {
    if (this.demo || this.loading || window()?.visible === false) return;
    const tab = panes().find((p) => p.pane === this.pane)?.tab;
    const now = this.wanted();
    // A waiting launch is followed also when another tab is shown.
    const asked = now.cards.flatMap((c) => recordsOf(c, awaiting));
    if (!asked.length && this.facts && tab && focused()?.tab !== tab) return;
    const every = now.machines.some(Boolean) ? REMOTE_LOAD_MS : LOAD_MS;
    if (now.sig !== this.loadedFor || Date.now() - this.loadedAt >= every) this.load(cx, now);
    else if (asked.length && Date.now() - this.askedAt >= ASK_MS) this.ask(cx, asked);
  }

  // Between two loads, asks only for the sessions of the waiting launches.
  // Such a launch can only appear or time out, so the logs of the last load serve.
  ask(cx, records) {
    this.loading = true;
    this.askedAt = Date.now();
    cx.spawn(async (cx) => {
      try {
        const launches = new Map();
        await this.sessions.ask(launches, records);
        changeCards((all) => settleAll(all, { logs: this.facts?.logs ?? [], launches }));
      } finally {
        this.loading = false;
        cx.notify();
      }
    });
  }

  load(cx, { cards, gone, machines, claude, sig }) {
    this.loading = true;
    this.loadedFor = sig;
    this.loadedAt = Date.now();
    this.askedAt = this.loadedAt;
    cx.spawn(async (cx) => {
      try {
        const tabs = openTabs();
        this.facts = await this.sessions.load(cx, { cards, gone, machines, targets: targets(claude), now: Date.now(), tabs });
        const facts = this.facts;
        // Settled first, so a session seen now gives its marks at once.
        changeCards((all) => advanceAll(settleAll(all, facts), facts));
      } finally {
        this.loading = false;
        cx.notify();
      }
    });
  }

  retry(cx) {
    this.loadedAt = 0;
    this.tick(cx);
  }

  // What the board shows of the last load, or of the demo scenario.
  found(space, cards) {
    if (this.demo) {
      const d = this.demo;
      return {
        loading: Boolean(d.loading),
        state: (card) => {
          const word = d.states?.[card.id] ?? null;
          const live = Object.values(STATES).includes(word);
          const presence = live ? "live" : word === "state unknown" ? "unknown" : "ended";
          return { word, presence, agent: live ? { address: null } : null };
        },
        tabs: new Set(["demo-tab"]),
        land: (card) => (d.lands?.[card.id] ? { shown: true, word: d.lands[card.id], address: null } : null),
        off: (card) => Boolean(d.off?.includes(card.id)),
        busy: (card) => (d.busy?.[card.id] ? { word: d.busy[card.id] } : null),
        landing: () => false,
        manual: (card) => Boolean(d.off?.includes(card.id)),
        runs: runsInView(d.runs ?? [], space, this.all, ["attic-box"]),
        banners: d.banners ?? [],
      };
    }
    const facts = this.facts;
    const machines = spaces().map((s) => s.machine).filter(Boolean);
    const live = claudeAgents();
    const off = (card) => Boolean(facts?.off.has(at(card.machine, card.folder)));
    const tabs = openTabs();
    return {
      loading: !facts,
      tabs,
      state: (card) => cardState(card, facts, live, tabs),
      land: (card) => landState(card, facts, live),
      off,
      busy: (card) => this.busyOf(card, live),
      landing: (card) => this.landingIn(card, live),
      manual: (card) => off(card) || Boolean(facts?.noFolder.has(card.machine ?? "")),
      runs: facts
        ? runsInView(offered(cards, board().gone, facts, Date.now()), space, this.all, machines)
          .map((r) => ({ ...r, ...cardState({ machine: r.machine, sessions: [r.session] }, facts, live) }))
        : [],
      banners: facts ? [
        ...[...facts.unreachable].map((machine) => ({ machine })),
        ...facts.errors.map((e) => ({
          project: e.project ? projectName({ folder: e.project, machine: e.machine || null }, home()) : "this computer",
          reason: e.reason,
        })),
      ] : [],
    };
  }

  // Opens the Add step for a run with no card.
  addRun(found) {
    const title = found.title ?? projectName({ folder: found.folder, machine: null }, home());
    openOverlay({
      mod: "spec-flow", kind: "dialog", modal: true, width: DIALOG_W,
      props: {
        dialog: "add", folder: found.folder, machine: found.machine, opener: this.key, demo: Boolean(this.demo),
        run: { session: found.session, title, column: found.column, seen: found.seen, landed: found.landed },
      },
    });
  }

  // A click on a card does what its session, resume or edit icon does.
  show(card, state) {
    if (state.agent?.address) run("agent.focus", { terminal: state.agent.address });
    else if (state.word === "session ended") this.openDialog("resume", card, { opener: this.key });
    else if (!state.agent && state.word === null) this.openDialog("edit", card);
  }

  // Starts a card's session: "plan" a new one, or "resume" its latest.
  start(card, kind, cx) {
    if (this.demo) {
      const made = { id: "demo", kind, at: Date.now(), log: true, button: "Plan" };
      if (kind === "plan") this.change((cards) => cards.map((c) => (c.id === card.id ? begin(c, made) : c)), cx);
      return;
    }
    const facts = this.facts;
    cx.spawn(async (cx) => {
      await launch(cx, {
        cardId: card.id, kind, here: this.spaceId(),
        log: !facts?.off.has(at(card.machine, card.folder)), noFolder: Boolean(facts?.noFolder.has(card.machine ?? "")),
      });
    });
  }

  // Why the card's session did not take `Build` or `Land`, until its agent is free or the card moves.
  busyOf(card, live) {
    const held = this.busy.get(card.id);
    if (!held) return null;
    const agent = live.find((a) => a.address === held.address);
    // An agent that reads as free keeps the word until its status changes, as with an unfinished draft.
    const word = agent && (busyWord(agent.status) ?? (agent.seq === held.seq ? held.word : null));
    if (word && columnOf(card) === held.column) return { word, stopped: held.stopped, button: held.button };
    this.busy.delete(card.id);
    return null;
  }

  // Keeps the note that the session at `address` did not take a command.
  hold(card, column, button, { busy: address, word, stopped }) {
    const seq = claudeAgents().find((a) => a.address === address)?.seq;
    this.busy.set(card.id, { address, column, button, word, stopped, seq });
  }

  // True while the session that took the card's land still works on it.
  landingIn(card, live) {
    const held = this.typed.get(card.id);
    if (!held) return false;
    const agent = live.find((a) => a.address === held.address);
    if (agent && (busyWord(agent.status) || agent.seq === held.seq) && columnOf(card) === "built") return true;
    this.typed.delete(card.id);
    return false;
  }

  // Starts a card's build. `choice` is a dialog's answer, or null for a press of `Build`.
  build(card, choice, cx) {
    if (this.demo) {
      const made = { id: "demo", kind: "build", at: Date.now(), log: true, button: "Build" };
      this.change((cards) => cards.map((c) => (c.id === card.id ? begin(c, made) : c)), cx);
      return;
    }
    if (this.building.has(card.id)) return;
    this.building.add(card.id);
    this.busy.delete(card.id);
    cx.spawn(async (cx) => {
      try {
        // The first load gives the branch and the state of the log.
        for (let i = 0; !this.facts && i < LOAD_STEPS; i++) await cx.sleep(200);
        const facts = this.facts;
        const noFolder = Boolean(facts?.noFolder.has(card.machine ?? ""));
        const log = !facts?.off.has(at(card.machine, card.folder));
        let moved = false;
        const done = await build(cx, {
          cardId: card.id, choice, sessions: this.sessions, here: this.spaceId(), log: log && !noFolder, noFolder,
          branch: facts && log && !noFolder ? branchOf(card, facts.logs) : null,
          moved: () => {
            moved = true;
            this.focusCard(card.id, cx);
          },
          look,
        });
        // A dialog takes the keyboard, so no card does.
        if (done?.ask) return this.openDialog("build", card, { presence: done.ask, opener: this.key });
        if (done?.confirm) return this.openDialog("send", card, { ...done.confirm, opener: this.key });
        if (done?.busy) this.hold(card, "planned", "Build", done);
        // A card that the send moved took the keyboard then, so only one that went back takes it again.
        const now = board().cards.find((c) => c.id === card.id);
        if (!moved || (now && columnOf(now) === "planned")) this.focusCard(card.id, cx);
      } finally {
        this.building.delete(card.id);
        cx.notify();
      }
    });
  }

  // Opens the land confirm, with what the log says of the card and the session that takes the command.
  askLand(card, cx) {
    if (this.demo) {
      const [branch, log] = this.demo.branches?.[card.id] ? [this.demo.branches[card.id], true] : [null, false];
      const live = this.found(this.demo.space, this.demo.cards).state(card).agent;
      return this.openDialog("land", card, { branch, log, target: live && { session: "demo", address: null }, opener: this.key });
    }
    this.busy.delete(card.id);
    cx.spawn(async (cx) => {
      // The first load gives the branch and the state of the log.
      for (let i = 0; !this.facts && i < LOAD_STEPS; i++) await cx.sleep(200);
      const facts = this.facts;
      if (!facts) return;
      const { agents, targets, tabs } = look();
      const found = await this.sessions.look(card, agents, targets, tabs).catch(() => ({ live: null }));
      const status = found.live?.agent.status;
      if (found.live && busyWord(status)) {
        this.hold(card, "built", "Land", { busy: found.live.agent.address, word: busyWord(status) });
        return this.focusCard(card.id, cx);
      }
      const off = facts.off.has(at(card.machine, card.folder)) || facts.noFolder.has(card.machine ?? "");
      const branch = off ? null : landBranch(branchOf(card, facts.logs));
      const target = found.live && { session: found.live.session, address: found.live.agent.address };
      this.openDialog("land", card, { branch, log: Boolean(branch), target, opener: this.key });
    });
  }

  // Starts the land that its confirm was answered for.
  land(card, { branch, log, session }, cx) {
    if (this.building.has(card.id)) return;
    this.building.add(card.id);
    this.busy.delete(card.id);
    cx.spawn(async (cx) => {
      try {
        const done = await land(cx, { cardId: card.id, session, sessions: this.sessions, look, branch, log, here: this.spaceId() });
        if (done?.confirm) return this.askLand(card, cx);
        if (done?.busy) this.hold(card, "built", "Land", done);
        if (done?.sent) {
          const seq = claudeAgents().find((a) => a.address === done.sent)?.seq;
          this.typed.set(card.id, { address: done.sent, seq });
        }
      } finally {
        this.building.delete(card.id);
        cx.notify();
      }
    });
  }

  // Shows the land session, or its tab while no agent is known.
  showLand(card, session) {
    if (session.address) run("agent.focus", { terminal: session.address });
    else if (openTabs().has(card.land?.tab)) run("tab.select", { id: card.land.tab });
  }

  setDemo(n, cx) {
    this.demo = n === 0 ? null : boardScenario(n);
    this.menu = null;
    this.all = Boolean(this.demo?.all);
    const find = (id) => this.demo.cards.find((c) => c.id === id);
    if (this.demo?.menu) {
      const card = find(this.demo.menu);
      const shown = visible(this.demo.cards, this.demo.space, this.all).filter((c) => columnOf(c) === "backlog").map((c) => c.id);
      const found = this.found(this.demo.space, this.demo.cards);
      this.openMenu(card, menuItems(card, shown, found.state(card).presence === "live", false, found.land(card)), cx);
    }
    if (this.demo?.dialog) {
      const [dialog, id, column] = this.demo.dialog;
      const card = find(id);
      if (dialog === "land") this.askLand(card, cx);
      else this.openDialog(dialog, card, { column, presence: this.found(this.demo.space, this.demo.cards).state(card).presence });
    }
    if (this.demo?.adding !== undefined) this.addRun(this.demo.runs[this.demo.adding]);
  }

  // The cards that the board draws, and the space it stands in.
  inView() {
    const space = this.demo?.space ?? spaceOf(this.spaceId());
    const cards = this.demo?.cards ?? board().cards;
    return { space, cards, shown: visible(cards, space, this.all) };
  }

  // True while a move or an add still waits for its card's button to have the keyboard.
  pending() {
    return Date.now() - this.aimed < PENDING_MS && this.inView().shown.some((c) => c.id === this.target);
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
      props: { dialog: "add", folder: space.folder, machine: space.machine, opener: this.key, demo: Boolean(this.demo) },
    });
  }

  openDialog(dialog, card, more) {
    openOverlay({ mod: "spec-flow", kind: "dialog", modal: true, width: DIALOG_W, props: { dialog, card, ...more, demo: Boolean(this.demo) } });
  }

  // In demo mode the made-up cards change, and the store does not.
  change(change, cx) {
    if (this.demo) this.demo = { ...this.demo, cards: change(this.demo.cards) };
    else changeCards(change);
    cx.notify();
  }

  focusCard(id, cx) {
    this.aim(id, cx);
    cx.notify();
  }

  // Gives the card's first button the keyboard after the next render. `render` calls it, so it must not notify.
  aim(id, cx) {
    this.target = id;
    this.aimed = Date.now();
    // The button tracks the handle only after the render.
    cx.timer.after(0, () => this.first.focus());
  }

  // A press on a menu's button. The menu has seen it first, and shut itself if it was open.
  pressMenu(card) {
    this.pressed = this.shut === card.id ? card.id : null;
  }

  // What the menu's button does on a click. The press that shut its menu does not open it again.
  toggleMenu(card, items, cx) {
    const shut = this.pressed === card.id;
    this.pressed = null;
    if (shut) return;
    if (this.menu?.id === card.id) return this.closeMenu(true, cx);
    this.openMenu(card, items, cx);
  }

  openMenu(card, items, cx) {
    this.menu = { id: card.id, at: nextItem(items, -1, 1) };
    this.lastMenu = card.id;
    cx.notify();
    cx.timer.after(0, () => this.menuFocus.focus());
  }

  // `back` gives the keyboard back to the menu's button; a press outside gives it to what it lands on.
  closeMenu(back, cx) {
    if (!this.menu) return;
    if (back) this.more.focus();
    else {
      this.shut = this.menu.id;
      // The button under the press reads it before any timer runs.
      cx.timer.after(0, () => { this.shut = null; });
    }
    this.menu = null;
    cx.notify();
  }

  // Runs a menu item on a card. `shown` is the ids of the Backlog cards in view.
  // A move back asks first when the board cannot tell whether the session runs.
  act(card, item, shown, presence, cx) {
    this.closeMenu(true, cx);
    if (item.id === "edit") return this.openDialog("edit", card);
    if (item.id === "resume") return this.openDialog("resume", card, { opener: this.key });
    if (item.id === "delete" || item.id === "remove") return this.openDialog(item.id, card, { presence });
    if (item.id === "back" && presence === "unknown") return this.openDialog("back", card, { column: item.column, presence, opener: this.key });
    if (item.id === "back") this.change((cards) => moveBack(cards, card.id, item.column), cx);
    else this.change((cards) => moveStep(cards, card.id, item.id === "up" ? -1 : 1, shown), cx);
    this.focusCard(card.id, cx);
  }

  card(card, column, shown, found, t) {
    const state = found.state(card);
    const ended = state.word === "session ended";
    const landSession = found.land(card);
    const items = menuItems(card, shown, state.presence === "live", ended, landSession);
    // A land session on a machine that gives no answer makes the card's state unknown.
    const presence = landSession?.unknown && state.presence !== "live" ? "unknown" : state.presence;
    const open = this.menu?.id === card.id;
    const project = projectName(card, home());
    // A button's click is not a click on the card.
    const own = (act) => (e, cx) => {
      cx.stop_propagation();
      act(e, cx);
    };
    const hand = found.manual(card) ? MARKS_BY_HAND[columnOf(card)] : null;
    const button = (id, label, name, act) => control(`${id}-${card.id}`, name, t, own(act), textButton(label, t));
    // After a launch with no session, `Show tab` takes the place of the move button.
    const late = showTab(card, found.tabs);
    let move = null;
    if (late) {
      const label = late.kind === "land" ? "Show land tab" : "Show tab";
      move = button("tab", label, `${label} of ${card.title}`, () => run("tab.select", { id: late.tab }));
    } else if (columnOf(card) === "built") {
      if (landable(card, found.tabs)) move = button("move", "Land…", `Land ${card.title}`, (_e, cx) => this.askLand(card, cx));
    } else if (columnOf(card) === "backlog") {
      move = button("move", "Plan", `Plan: ${card.title}`, (_e, cx) => {
        this.start(card, "plan", cx);
        this.focusCard(card.id, cx);
      });
    } else if (columnOf(card) === "planned" && !awaiting(card)) {
      move = button("move", "Build", `Build: ${card.title}`, (_e, cx) => this.build(card, null, cx));
    } else if (hand) {
      move = button("move", hand[1], `${hand[1]}: ${card.title}`, (_e, cx) => {
        this.change((cards) => moveTo(cards, card.id, hand[0]), cx);
        this.focusCard(card.id, cx);
      });
    }
    const landing = found.landing(card) || (columnOf(card) === "built" && landPending(card) && card.land.log);
    const error = errorText(card, shortFolder(card.folder, card.machine, home()), found.tabs);
    const busy = found.busy(card);
    const session = Boolean(state.agent);
    const first = session
      ? icon(`session-${card.id}`, "session.svg", "Show session", `Show session of ${card.title}`, t, own(() => this.show(card, state)))
      : ended
        ? icon(`resume-${card.id}`, "resume.svg", "Resume session", `Resume session of ${card.title}`, t, own(() => this.show(card, state)))
        : icon(`edit-${card.id}`, "edit.svg", "Edit card", `Edit ${card.title}`, t, own(() => this.openDialog("edit", card)));
    if (this.target === card.id) (move || first).track_focus(this.first);
    const more = icon(`more-${card.id}`, "menu.svg", "More actions", `More actions for ${card.title}`, t, own((_e, cx) => this.toggleMenu(card, items, cx)))
      .on_mouse_down("left", () => this.pressMenu(card))
      .when(this.lastMenu === card.id, (el) => el.track_focus(this.more));
    const popup = Popup.new(`menu-of-${card.id}`, more).anchor("top_right").flex_none()
      .when(open, (el) => el.content(menu(items, {
        at: this.menu.at,
        handle: this.menuFocus,
        choose: (item, cx) => {
          if (item.id !== "show" && item.id !== "show-land") return this.act(card, item, shown, presence, cx);
          this.closeMenu(true, cx);
          if (item.id === "show") this.show(card, state);
          else this.showLand(card, landSession);
        },
        point: (at, cx) => {
          this.menu = { ...this.menu, at };
          cx.notify();
        },
        close: (back, cx) => this.closeMenu(back, cx),
      }, t)));
    const word = state.word ?? "No session";
    const clicks = session || ended || state.word === null;
    return v_flex().id(`card-${card.id}`).flex_none().min_w(0).overflow_hidden().p(8).gap(5)
      .rounded(8).border(1).border_color(t.border).bg(t.raised)
      .when(clicks, (el) => el.cursor_pointer().hover((s) => s.bg(t.hover).border_color(t.input)).on_click((_e, cx) => this.show(card, state)))
      .role("group").accessibility_label([card.title, project, column, state.word && `agent ${state.word}`].filter(Boolean).join(", "))
      .child(title(card))
      .child(div().min_w(0).text_size(12).text_color(t.muted).child(project))
      .child(h_flex().items_center().gap(6).text_size(12)
        .when(state.word, (el) => el.child(agentMark(state.word, t)))
        .child(div().text_color(state.word ? t.foreground : t.muted).child(word)))
      .when(starting(card), (el) => el.child(div().text_size(12).text_color(t.muted).child("starting")))
      .when(busy, (el) => el.child(busyNote(card, busy, t)))
      .when(columnOf(card) === "done" && landPending(card), (el) => el.child(div().min_w(0).text_size(12).text_color(t.muted)
        .child("Clear Done keeps this card while its land session is open.")))
      .when(landing || landSession?.shown, (el) => el.child(v_flex().gap(4).pt(5).border_t(1).border_color(t.border)
        .when(landing, (el) => el.child(h_flex().items_center().gap(6).text_size(12)
          .child(svg("mods/spec-flow/clock.svg").size(14).flex_none().text_color(t.accent))
          .child(div().font_semibold().child("landing"))))
        .when(landSession?.shown, (el) => el.child(h_flex().items_center().gap(6).text_size(12)
          .child(agentMark(landSession.word, t)).child(div().min_w(0).child(`land session: ${landSession.word}`)))
          .child(h_flex().child(button("land", "Show land session", `Show land session of ${card.title}`, () => this.showLand(card, landSession)))))))
      .when(error, (el) => el.child(v_flex().gap(4).px(6).py(4).rounded(6).border(1).border_color(t.blocked)
        .child(h_flex().items_start().gap(6).child(mark("warning", t)).child(div().flex_1().min_w(0).text_size(12).child(error)))
        .child(h_flex().justify_end().child(button("dismiss", "Dismiss", `Dismiss the launch error of ${card.title}`, (_e, cx) => {
          this.change((cards) => cards.map((c) => (c?.id === card.id ? dismiss(c) : c)), cx);
          this.focusCard(card.id, cx);
        })))))
      .when(found.off(card), (el) => el.child(div().min_w(0).text_size(12).text_color(t.muted).child("Log off. Run /spec-flow:progress-log on.")))
      .child(h_flex().flex_wrap().items_center().gap(4)
        .when(move, (el) => el.child(move))
        .child(h_flex().ml_auto().items_center().child(first).child(popup)));
  }

  column([id, name], shown, firstRun, found, t) {
    const cards = shown.filter((card) => columnOf(card) === id);
    const ids = cards.map((c) => c.id);
    const clear = id === "done" && cards.length > 0
      && control("clear-done", "Clear Done", t, (_e, cx) => this.change((all) => clearDone(all, ids), cx),
        div().px(6).min_h(20).flex().items_center().rounded(6).border(1).border_color(t.input).bg(t.raised)
          .hover((s) => s.bg(t.hover)).text_size(12).text_color(t.foreground).child("Clear Done"));
    return v_flex().id(`col-${id}`).flex_1().min_w(COLUMN_W).p(6).gap(6)
      .rounded(8).border(1).border_color(t.border).bg(t.surface)
      .role("list").accessibility_label(name)
      .child(heading(name, cards.length, t).when(clear, (el) => el.child(div().flex_1()).child(clear)))
      .children(cards.map((c) => this.card(c, name, id === "backlog" ? ids : [], found, t)))
      .when(cards.length === 0, (el) => el.child(empty(t)))
      .when(firstRun && id === "backlog", (el) => el.child(div().px(3).text_size(12).text_color(t.muted).child("Add a card to start.")));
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

  render(cx) {
    const t = theme();
    const request = focusRequest();
    if (request && request.opener === this.key && request.at !== this.seen) {
      this.seen = request.at;
      this.aim(request.id, cx);
      // `render` must not change the store, so the launch starts after it.
      const card = request.start && board().cards.find((c) => c.id === request.id);
      if (card) {
        cx.timer.after(0, (cx) => (request.start === "resume"
          ? this.start(card, "resume", cx)
          : request.start === "land" ? this.land(card, request.said, cx)
          : this.build(card, request.start === "send" ? { send: request.said } : { prior: request.start === "continue", said: request.said }, cx)));
      }
    }
    const { space, cards, shown } = this.inView();
    const found = this.found(space, cards);
    const columns = COLUMNS.map((c) => this.column(c, shown, cards.length === 0, found, t));
    const runs = tray(found.runs, { all: this.showAll, hidden: this.hidden }, {
      add: (r) => this.addRun(r),
      showAll: (want, cx) => { this.showAll = want; cx.notify(); },
      hide: (want, cx) => { this.hidden = want; cx.notify(); },
    }, t);
    return v_flex().id("board").size_full().bg(t.chrome).text_size(13).text_color(t.foreground)
      .track_focus(this.focus)
      .on_size_change((_size, cx) => this.place(cx))
      .on_mouse_down("left", (_e, cx) => this.place(cx))
      .child(this.toolbar(space, t))
      .children(banners(found, (cx) => this.retry(cx), t))
      .child(div().flex_1().min_h(0).child(v_flex().id("board-scroll").size_full().overflow_y_scrollbar()
        // A scrollbar of its own, since `overflow_x_scrollbar` sizes the columns by their text.
        .child(div().relative().flex_none().w_full()
          .child(h_flex().id("columns").w_full().items_stretch().gap(8).px(12).pb(12).overflow_x_scroll().children(columns))
          .child(Scrollbar.horizontal("columns").absolute().inset_0()))
        .when(runs, (el) => el.child(runs))));
  }
}
