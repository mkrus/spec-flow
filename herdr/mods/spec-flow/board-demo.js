// Made-up cards for demo mode. Pure: no herdr or gpui import.
// Each scenario stands in for the space and the store: { space, cards, all }.
// `menu` is a card whose menu is open, and `dialog` a dialog and its card.

const SPACE = { machine: null, folder: "~/Code" };

const card = (id, column, title, folder, machine = null) => ({
  id, column, title, description: "", folder: /^[~/]/.test(folder) ? folder : `${SPACE.folder}/${folder}`, machine,
});

const CARDS = [
  card("d1", "backlog", "Export invoices as CSV", "paper-kite"),
  card("d2", "backlog", "Rate limit the public search endpoint #42", "lantern-api"),
  card("d3", "planning", "Offline drafts for the note editor", "paper-kite"),
  card("d4", "planning", "Seed catalog import", "moss-garden"),
  card("d5", "building", "Webhook retry queue", "lantern-api"),
  card("d6", "built", "Dark mode for the printable report", "moss-garden"),
  card("d7", "built", "Audit log filters", "lantern-api"),
  card("d8", "done", "Session cookie expiry fix", "lantern-api"),
  card("d9", "done", "Supercalifragilisticexpialidocious_rename_of_the_workspace_switcher", "paper-kite"),
  card("e1", "backlog", "Weekly digest email", "/srv/postbox"),
  card("e2", "building", "Tide chart on the station page", "/srv/tidepool", "attic-box"),
];

const SCENARIOS = [
  { space: SPACE, cards: CARDS, all: false },
  { space: SPACE, cards: CARDS, all: true },
  { space: SPACE, cards: [], all: false },
  { space: SPACE, cards: CARDS, all: false, menu: "d2" },
  { space: SPACE, cards: CARDS, all: false, menu: "d6" },
  { space: SPACE, cards: CARDS, all: false, dialog: ["edit", "d1"] },
  { space: SPACE, cards: CARDS, all: false, dialog: ["edit", "d6"] },
  { space: SPACE, cards: CARDS, all: false, dialog: ["delete", "d1"] },
  { space: SPACE, cards: CARDS, all: false, dialog: ["remove", "d6"] },
];

// Scenario `n`, from 1 up; past the last it is the last.
export const boardScenario = (n) => SCENARIOS[Math.min(n, SCENARIOS.length) - 1];
