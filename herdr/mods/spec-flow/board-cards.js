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
