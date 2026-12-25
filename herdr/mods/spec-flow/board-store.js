// The board's cards, in Herdr's shared store, and the space the board stands in.
// `spec-flow.board` holds { cards: [{ id, title, description, folder, machine, column, added }] }.
// The order of `cards` is the order in a column. A reader keeps the keys it does not know.

import { home, panes, setShared, shared, spaces } from "herdr";
import { trimFolder } from "./board-cards.js";

const KEY = "spec-flow.board";
// The pane ids that board copies claimed as their own, which tells a board from a panel pane.
const PANES = "spec-flow.board-panes";

export function board() {
  const stored = shared(KEY);
  const cards = Array.isArray(stored?.cards) ? stored.cards.filter((c) => c?.id && typeof c.folder === "string") : [];
  return { ...stored, cards };
}

// Appends to the stored list, so an entry that `board()` skips stays. False when the store is not one it can add to.
export function addCard({ title, description, folder, machine }) {
  const stored = shared(KEY) ?? {};
  const cards = stored.cards ?? [];
  if (typeof stored !== "object" || Array.isArray(stored) || !Array.isArray(cards)) return false;
  const id = `c${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
  setShared(KEY, { ...stored, cards: [...cards, { id, title, description, folder, machine, column: "backlog", added: Date.now() }] });
  return true;
}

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
