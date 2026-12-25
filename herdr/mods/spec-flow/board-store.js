// The board's cards, in Herdr's shared store, and the space the board stands in.
// `spec-flow.board` holds { cards: [{ id, title, description, folder, machine, column, added }], gone }.
// A card with a run also has `sessions`, its Claude session ids with the latest last, `seen` and `landed`.
// `gone` holds the sessions of removed cards, so their runs are not offered again.
// The order of `cards` is the order in a column. A reader keeps the keys it does not know.

import { home, panes, setShared, shared, spaces } from "herdr";
import { trimFolder } from "./board-cards.js";
import { sessionsOf, takenBy } from "./board-runs.js";

const KEY = "spec-flow.board";
// The pane ids that board copies claimed as their own, which tells a board from a panel pane.
const PANES = "spec-flow.board-panes";
// The last request from a dialog to its board copy: focus a card, and with `start` also start a session.
// "resume" resumes the card's session, "new" or "continue" starts its build, "send" types the build command,
// and "land" lands its branch, in its live session or in a new one.
const FOCUS = "spec-flow.board-focus";

export function board() {
  const stored = shared(KEY);
  const cards = Array.isArray(stored?.cards) ? stored.cards.filter((c) => c?.id && typeof c.title === "string" && typeof c.folder === "string") : [];
  return { ...stored, cards, gone: Array.isArray(stored?.gone) ? stored.gone : [] };
}

// Stores what `change` makes of the stored list, so an entry that `board()` skips stays.
// False when the store is not one it can change.
export function changeCards(change) {
  const stored = shared(KEY) ?? {};
  const cards = stored.cards ?? [];
  if (typeof stored !== "object" || Array.isArray(stored) || !Array.isArray(cards)) return false;
  const next = change(cards);
  if (next === cards) return true;
  const kept = new Set(next.map((c) => c?.id));
  const dropped = cards.filter((c) => c?.id && !kept.has(c.id)).flatMap(takenBy);
  setShared(KEY, { ...stored, cards: next, ...(dropped.length > 0 && { gone: [...(Array.isArray(stored.gone) ? stored.gone : []), ...dropped] }) });
  return true;
}

// The new card's id, or the id of the card that has the session, or null when the store cannot be changed.
// A card for a run also takes its `column`, `sessions`, `seen` and `landed`. A session that has a card gets no second one.
export function addCard({ title, description, folder, machine, column = "backlog", ...run }) {
  const id = `c${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
  const card = { id, title, description, folder, machine, column, added: Date.now(), ...run };
  let has = null;
  const stored = changeCards((cards) => {
    has = cards.find((c) => c?.id && sessionsOf(c).some((s) => sessionsOf(card).includes(s)));
    return has ? cards : [...cards, card];
  });
  return stored ? has?.id ?? id : null;
}

// Asks the board copy `opener` to focus a card's first button.
export const askFocus = (opener, id, start = null, said = null) => setShared(FOCUS, { opener, id, start, said, at: Date.now() });

export const focusRequest = () => shared(FOCUS);

// The live folder of a space's first terminal, by tab order.
function liveFolder(space, list) {
  for (const tab of [...(space.tabs ?? [])].sort((a, b) => a.index - b.index)) {
    const pane = list.find((p) => p.tab === tab.id && p.terminal && p.cwd);
    if (pane) return pane.cwd;
  }
  return null;
}

// { machine, folder } of a space, by the folder rule of space-patrol's `folderOf`.
// Its store is only read. An empty folder stands for the machine's home.
export function spaceOf(id) {
  const space = spaces().find((s) => s.id === id);
  const machine = space?.machine ?? null;
  const folder = (space && (shared("space-patrol")?.folders?.[space.id] || liveFolder(space, panes()) || space.folder))
    || (machine ? "" : home());
  return { machine, folder: trimFolder(folder) };
}

const claimed = () => {
  const ids = shared(PANES);
  return Array.isArray(ids) ? ids : [];
};

export const isBoardPane = (pane) => claimed().includes(pane);

export function claimPane(pane) {
  if (isBoardPane(pane)) return;
  const open = new Set(panes().map((p) => p.pane));
  setShared(PANES, [...claimed().filter((id) => open.has(id)), pane]);
}

// The board panes in a space's tabs, in tab order.
export function boardPanes(space) {
  const list = panes();
  return [...(space?.tabs ?? [])].sort((a, b) => a.index - b.index)
    .flatMap((tab) => list.filter((p) => p.tab === tab.id && isBoardPane(p.pane)));
}
