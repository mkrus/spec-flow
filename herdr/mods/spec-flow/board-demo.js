// Made-up cards for demo mode. Pure: no herdr or gpui import.
// Each scenario stands in for the space, the store and what a load finds: { space, cards, all }.
// `states` are agent states by card id, `off` the cards with the log off, `busy` why a card's session got no text,
// `lands` the state of a card's land session by card id, `branches` the branch that a land confirm names,
// `runs` the runs with no card,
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

// A card after a launch: `starting` with no `failed`.
const launched = (c, failed) => ({
  ...c,
  launch: { id: `l-${c.id}`, kind: "plan", at: 0, from: "backlog", to: "planning", log: true, button: "Plan", tab: "demo-tab", ...(failed && { failed }) },
});

const LAUNCHES = [
  launched(card("f1", "planning", "Offline drafts for the note editor", "paper-kite")),
  launched(card("f2", "backlog", "Seed catalog import", "moss-garden"), "folder"),
  launched(card("f3", "backlog", "Tide alerts", "/srv/tidepool", "attic-box"), "claude"),
  launched(card("f4", "backlog", "Shared tags", "paper-kite"), "ended"),
  launched(card("f5", "backlog", "Recipe cards", "moss-garden"), "timeout"),
];

const PLANNED = [
  card("g1", "planned", "Keyboard help sheet", "paper-kite"),
  { ...card("g2", "planned", "Sorting for the plant list", "moss-garden"), sessions: ["s-g2"] },
  card("g3", "planned", "Saved searches", "lantern-api"),
  card("g4", "planned", "Offline map tiles", "paper-kite"),
  { ...card("g5", "building", "Shared tags", "paper-kite"), launch: { id: "l-g5", kind: "build", at: 0, from: "planned", to: "building", log: true, button: "Build" } },
];

const PLANNED_STATES = { g1: "working", g2: "session ended", g3: "waiting", g4: "idle", g5: "working" };

const landing = (c, more) => ({ ...c, land: { id: `n-${c.id}`, kind: "land", at: 0, log: true, button: "Land…", ...more } });

const LANDS = [
  landing(card("h1", "built", "Dark mode for the printable report", "moss-garden"), { appeared: true }),
  card("h2", "built", "Audit log filters", "lantern-api"),
  landing(card("h3", "built", "Sorting for the plant list", "moss-garden"), { failed: "timeout", tab: "demo-tab" }),
  landing(card("h4", "done", "Shared tags", "paper-kite"), { log: false, appeared: true }),
  card("h5", "built", "Tide chart on the station page", "/srv/tidepool", "attic-box"),
];

const landsOf = (more) => scenarioOf({
  cards: LANDS, runs: [], states: { h1: "finished", h2: "finished", h3: "finished", h4: "finished", h5: "session ended" },
  lands: { h1: "waiting", h4: "working" }, branches: { h2: "audit-log-filters", h5: "tide-chart" }, ...more,
});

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
  scenarioOf({ cards: LAUNCHES, all: false, states: { f1: "state unknown", f4: "session ended" }, runs: [] }),
  scenarioOf({ dialog: ["resume", "d8"] }),
  scenarioOf({ cards: PLANNED, runs: [], states: PLANNED_STATES, busy: { g1: "busy", g3: "needs you" } }),
  scenarioOf({ cards: PLANNED, runs: [], states: PLANNED_STATES, dialog: ["build", "g2"] }),
  scenarioOf({ cards: PLANNED, runs: [], states: PLANNED_STATES, dialog: ["send", "g4"] }),
  landsOf({}),
  landsOf({ menu: "h1" }),
  landsOf({ dialog: ["land", "h2"] }),
  landsOf({ dialog: ["land", "h5"] }),
  landsOf({ dialog: ["land", "h4"] }),
];

// Scenario `n`, from 1 up; past the last it is the last.
export const boardScenario = (n) => SCENARIOS[Math.min(n, SCENARIOS.length) - 1];
