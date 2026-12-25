// What the board shows of its cards. Pure: no herdr or gpui import.

export const COLUMNS = [
  ["backlog", "Backlog"],
  ["planning", "Planning"],
  ["planned", "Planned"],
  ["building", "Building"],
  ["built", "Built"],
  ["done", "Done"],
];

export const columnOf = (card) => (COLUMNS.some(([id]) => id === card.column) ? card.column : "backlog");

export const trimFolder = (folder) => String(folder ?? "").trim().replace(/(?!^)\/+$/, "");

const within = (folder, base) => folder === base || folder.startsWith(base.endsWith("/") ? base : `${base}/`);

// `space` is { machine, folder }. An empty folder stands for the machine's home, which holds any path.
export const inSpace = (card, space) => (card.machine ?? null) === space.machine && within(card.folder, space.folder);

// The space's cards, or with `all` only the ones it hides.
export const visible = (cards, space, all) => cards.filter((c) => inSpace(c, space) !== all);

// `folder` with this computer's home as `~`.
export function shortFolder(folder, machine, home) {
  if (machine || !home || !within(folder, home)) return folder;
  return `~${folder.slice(home.length)}`;
}

export function projectName(card, home) {
  const folder = shortFolder(card.folder, card.machine, home);
  const name = folder.split("/").filter(Boolean).at(-1) ?? folder;
  return card.machine ? `${name} on ${card.machine}` : name;
}

// The changes to the list of cards. Each returns a new list, and leaves an entry it cannot read in place.

export const without = ({ launch, ...card }) => card;

// True when a launch started a new session, and not one that the card had.
export const fresh = (launch) => launch.kind !== "resume" && !launch.prior;

// A move by hand ends the launch's text and `starting`. A new session that may still show stays on record.
// It also drops the land's record, since a move is refused while the board knows that session is open.
export function byHand({ land, ...card }) {
  const l = card.launch;
  if (!l) return card;
  const mayShow = fresh(l) && !l.appeared && (!l.failed || l.failed === "timeout");
  return mayShow ? { ...card, launch: { ...l, stopped: true } } : without(card);
}

// After 60 seconds with a tab the record stays, for `Show tab` and a late session.
function hide(card, key) {
  const l = card[key];
  if (!l?.failed) return card;
  if (l.failed === "timeout") return l.dismissed ? card : { ...card, [key]: { ...l, dismissed: true } };
  const { [key]: gone, ...rest } = card;
  return rest;
}

// Hides the launch's and the land's error.
export const dismiss = (card) => hide(hide(card, "launch"), "land");

const swap = (cards, id, change) => cards.map((c) => (c?.id === id ? change(c) : c));

// Swaps a Backlog card with the one above (`step` -1) or below (1) it among `shown`, the ids in view.
export function moveStep(cards, id, step, shown) {
  const column = shown.filter((s) => cards.some((c) => c?.id === s && columnOf(c) === "backlog"));
  const other = column[column.indexOf(id) + step];
  const a = cards.findIndex((c) => c?.id === id);
  const b = cards.findIndex((c) => c?.id === other);
  if (!column.includes(id) || !other || a < 0 || b < 0) return cards;
  const next = [...cards];
  [next[a], next[b]] = [next[b], dismiss(next[a])];
  return next;
}

// The columns before the card's own, the nearest first.
export const earlier = (card) => COLUMNS.slice(0, COLUMNS.findIndex(([id]) => id === columnOf(card))).reverse();

// Moves a card back only. It starts and stops nothing.
export const moveBack = (cards, id, column) =>
  swap(cards, id, (c) => (earlier(c).some(([e]) => e === column) ? byHand({ ...c, column }) : c));

// A move by hand with the log off.
export const moveTo = (cards, id, column) => swap(cards, id, (c) => byHand({ ...c, column }));

// Outside `Backlog` only the description changes. A Backlog card keeps its title when the new one is empty.
export const editCard = (cards, id, { title, description, folder }) =>
  swap(cards, id, (c) => (columnOf(c) === "backlog" && title && folder !== undefined
    ? { ...c, title, description, folder }
    : { ...c, description }));

export const removeCard = (cards, id) => cards.filter((c) => c?.id !== id);

// Removes the Done cards among `shown`, the ids in view. A card whose land session is open stays.
export const clearDone = (cards, shown) =>
  cards.filter((c) => !(c && shown.includes(c.id) && columnOf(c) === "done" && !(c.land && !c.land.failed)));
