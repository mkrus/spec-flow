// Made-up cards for demo mode. Pure: no herdr or gpui import.
// Each scenario stands in for the space, the store and what a load finds: { space, cards, all }.
// `states` are agent states by card id, `off` the cards with the log off, `runs` the runs with no card,
// and `banners` and `loading` are as board-notices.js draws them.
// `menu` is a card whose menu is open, `dialog` a dialog and its card, and `adding` a run in its Add step.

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

const STATES = {
  d3: "waiting", d4: "working", d5: "working", d6: "finished", d7: "finished", d8: "session ended", d9: "session ended", e2: "idle",
};

const HOUR = 3600000;

const run = (session, hoursAgo, column, title, folder, word, machine = null) => ({
  session, column, title, word, machine, live: word !== "session ended",
  folder: /^[~/]/.test(folder) ? folder : `${SPACE.folder}/${folder}`, mtimeMs: Date.now() - hoursAgo * HOUR, seen: {},
});

const RUNS = [
  run("r1", 2, "building", "Pagination for the harvest log", "moss-garden", "working"),
  run("r2", 70, "planning", "Try SQLite full-text search", "lantern-api", "session ended"),
  run("r3", 96, "built", null, "paper-kite", "session ended"),
  run("r4", 100, "planned", "Keyboard shortcuts help", "paper-kite", "idle"),
  run("r5", 150, "done", "Trim the release archive", "moss-garden", "session ended"),
  run("r6", 26, "built", "Cache the avatar images", "/srv/postbox", "session ended"),
];

const scenarioOf = (more) => ({ space: SPACE, cards: CARDS, all: false, states: STATES, runs: RUNS, ...more });

const SCENARIOS = [
  scenarioOf({}),
  scenarioOf({ all: true }),
  scenarioOf({ cards: [], runs: [] }),
  scenarioOf({ menu: "d2" }),
  scenarioOf({ menu: "d6" }),
  scenarioOf({ dialog: ["edit", "d1"] }),
  scenarioOf({ dialog: ["edit", "d6"] }),
  scenarioOf({ dialog: ["delete", "d1"] }),
  scenarioOf({ dialog: ["remove", "d9"] }),
  scenarioOf({ off: ["d3", "d5"], states: { ...STATES, d3: "idle" } }),
  scenarioOf({ loading: true, states: Object.fromEntries(Object.keys(STATES).map((id) => [id, "state unknown"])) }),
  scenarioOf({
    banners: [{ project: "lantern-api", reason: "the log is over 1 MiB" }, { machine: "attic-box" }],
    states: { ...STATES, e2: "state unknown" },
  }),
  scenarioOf({ adding: 0 }),
  scenarioOf({ dialog: ["remove", "d9"], states: { ...STATES, d9: "state unknown" } }),
  scenarioOf({ dialog: ["back", "d6", "planned"], states: { ...STATES, d6: "state unknown" } }),
];

// Scenario `n`, from 1 up; past the last it is the last.
export const boardScenario = (n) => SCENARIOS[Math.min(n, SCENARIOS.length) - 1];
