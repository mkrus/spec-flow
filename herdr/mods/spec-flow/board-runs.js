// Joins the cards with what the load found: card moves, agent states and the runs with no card.
// Pure: no herdr or gpui import.
//
// `facts` holds, with "" as this computer's machine:
//   logs: [{ machine, session, project, mtimeMs, run }], where `run` is from `readLog`, or null when the log was not read
//   lands: machine -> [{ branch, checkout, at }]
//   checkouts: `machine|folder` -> the main checkout of the folder
//   titles: `machine|session` -> the Claude session title
//   sessions: agent address -> session id, for the agents whose probe found one
//   machines: set of the machines looked at
//   unreachable, probeFailed: sets of machines
//   launches: launch id -> { session, at }, as `settle` takes them
//   noFolder: set of machines with no progress folder; off: set of `machine|folder` with the log off
//   errors: [{ machine, project, reason }], where `project` is null when the logs of this computer could not be listed

import { COLUMNS, columnOf, inSpace, trimFolder } from "./board-cards.js";
import { dismiss, landPending, mayStart, settle, settleLand } from "./board-launch-rules.js";

export const DAYS_MS = 7 * 24 * 60 * 60 * 1000;

const order = (column) => COLUMNS.findIndex(([id]) => id === column);
export const at = (machine, rest) => `${machine ?? ""}|${rest}`;

export const sessionsOf = (card) => (Array.isArray(card.sessions) ? card.sessions : []);

// The session ids a card holds, also that of a launch not yet seen.
export const takenBy = (card) => (card.launch ? [...sessionsOf(card), card.launch.id] : sessionsOf(card));

// The newest log of a session on a machine.
export function logOf(logs, machine, session) {
  return logs.filter((l) => (l.machine ?? "") === (machine ?? "") && l.session === session)
    .sort((a, b) => b.mtimeMs - a.mtimeMs)[0] ?? null;
}

// The latest session that names a branch gives it.
export function branchOf(card, logs) {
  for (const session of [...sessionsOf(card)].reverse()) {
    const branch = logOf(logs, card.machine, session)?.run?.branch;
    if (branch) return branch;
  }
  return null;
}

// The earliest first line among the card's sessions with a readable log, or null.
export function firstOf(card, logs) {
  const times = sessionsOf(card).map((s) => logOf(logs, card.machine, s)?.run?.first).filter((t) => typeof t === "number");
  return times.length > 0 ? Math.min(...times) : null;
}

// The time of the newest land of `branch` in `folder` that is later than `after`, or null.
function landOf(facts, machine, folder, branch, after) {
  const checkout = facts.checkouts.get(at(machine, folder));
  if (!branch || !checkout || after === null) return null;
  const times = (facts.lands.get(machine ?? "") ?? [])
    .filter((l) => l.branch === branch && trimFolder(l.checkout) === trimFolder(checkout) && l.at > after)
    .map((l) => l.at);
  return times.length > 0 ? Math.max(...times) : null;
}

// The card as its logs leave it, or the same card. A column mark only moves a card forward.
// `seen` holds, per session, the lines read up to the last mark, and `landed` the last land read,
// so a correction by hand holds until a new mark.
export function advance(card, facts) {
  let column = columnOf(card);
  let changed = false;
  const seen = { ...card.seen };
  const forward = (next) => {
    if (order(next) > order(column)) column = next;
  };
  for (const session of sessionsOf(card)) {
    const run = logOf(facts.logs, card.machine, session)?.run;
    for (const mark of run?.marks ?? []) {
      if (mark.line < (seen[session] ?? 0)) continue;
      forward(mark.column);
      seen[session] = mark.line + 1;
      changed = true;
    }
  }
  const first = firstOf(card, facts.logs);
  const after = card.landed !== undefined && first !== null ? Math.max(first, card.landed) : first;
  const landed = landOf(facts, card.machine, card.folder, branchOf(card, facts.logs), after);
  if (landed !== null) {
    forward("done");
    changed = true;
  }
  if (!changed) return card;
  const next = { ...card, column, seen, ...(landed !== null && { landed }) };
  // A move by the log clears a launch error.
  return column !== columnOf(card) ? dismiss(next) : next;
}

// Every card after `advance`, or the same list when none changed. An entry it cannot read stays.
export function advanceAll(cards, facts) {
  const next = cards.map((c) => (c?.id && typeof c.folder === "string" ? advance(c, facts) : c));
  return next.some((c, i) => c !== cards[i]) ? next : cards;
}

// Every card after `settle` and `settleLand`, by what the load found of its sessions.
export function settleAll(cards, facts) {
  const landed = (c) => {
    const asked = c?.land && facts.launches.get(c.land.id);
    return asked ? settleLand(c, { ...asked, logged: Boolean(logOf(facts.logs, c.machine, c.land.id)) }) : c;
  };
  const next = cards.map(landed).map((c) => {
    const l = c?.launch;
    const asked = l && facts.launches.get(l.id);
    if (!asked) return c;
    const run = logOf(facts.logs, c.machine, l.id);
    const marked = Boolean(run?.run?.marks.some((m) => m.line >= (l.after ?? 0) && order(m.column) >= order(l.to)));
    return settle(c, { ...asked, logged: Boolean(run), marked });
  });
  return next.some((c, i) => c !== cards[i]) ? next : cards;
}

export const STATES = { working: "working", blocked: "waiting", done: "finished", idle: "idle" };

// The state of a session and the agent that runs it: { word, agent, presence }.
// `presence` is "live", "ended", or "unknown" when no load can tell whether the session runs.
// `agents` are Herdr's, each with its `machine`. `facts` is null while the first load runs.
export function agentState(facts, agents, machine, session) {
  const key = machine ?? "";
  const unknown = { word: "state unknown", agent: null, presence: "unknown" };
  if (!facts || !facts.machines.has(key) || facts.unreachable.has(key) || facts.probeFailed.has(key)) return unknown;
  const here = agents.filter((a) => (a.machine ?? "") === key);
  const agent = here.filter((a) => facts.sessions.get(a.address) === session).sort((a, b) => (b.seq ?? 0) - (a.seq ?? 0))[0];
  if (agent) return { word: STATES[agent.status] ?? "state unknown", agent, presence: "live" };
  // An agent with no known session can be the one that runs it.
  if (here.some((a) => !facts.sessions.has(a.address))) return unknown;
  return { word: "session ended", agent: null, presence: "ended" };
}

// The card's pending or open land session, or null: { shown, word, address, unknown }.
// `shown` when the card has its line and button, and `unknown` when its machine gives no answer.
export function landState(card, facts, agents) {
  if (!landPending(card)) return null;
  const { agent } = agentState(facts, agents, card.machine, card.land.id);
  const key = card.machine ?? "";
  // Only its session file says that it ended, so a session with no agent here does not read as ended.
  return {
    shown: Boolean(card.land.appeared || agent),
    word: agent ? STATES[agent.status] ?? "state unknown" : "state unknown",
    address: agent?.address ?? null,
    unknown: !facts || !facts.machines.has(key) || facts.unreachable.has(key),
  };
}

// The latest session of the card that an agent runs: { session, agent }, or null.
export function liveSession(card, facts, agents) {
  for (const session of [...sessionsOf(card)].reverse()) {
    const { agent } = agentState(facts, agents, card.machine, session);
    if (agent) return { session, agent };
  }
  return null;
}

// The card shows its latest session. It is live when any of its sessions is, else unknown when any is.
// While a launch runs, or its tab may still start a session, no card reads as ended.
// `tabs` holds the ids of the open tabs; without it, the launch's tab counts as open.
export function cardState(card, facts, agents, tabs = null) {
  const sessions = sessionsOf(card);
  const states = sessions.map((s) => agentState(facts, agents, card.machine, s));
  const presence = ["live", "unknown", "ended"].find((p) => states.some((s) => s.presence === p)) ?? "ended";
  const state = states.length > 0 ? { ...states.at(-1), presence } : { word: null, agent: null, presence };
  if (!mayStart(card, tabs) || state.presence === "live") return state;
  return { word: state.word && "state unknown", agent: null, presence: "unknown" };
}

// The runs that have no card, newest first: those of the last 7 days with a column mark.
// `gone` holds the sessions of removed cards.
export function offered(cards, gone, facts, now) {
  const taken = new Set([...cards.flatMap(takenBy), ...gone]);
  const newest = new Map();
  for (const log of facts.logs) {
    const key = at(log.machine, log.session);
    if (!newest.has(key) || newest.get(key).mtimeMs < log.mtimeMs) newest.set(key, log);
  }
  return [...newest.values()]
    .filter((l) => !taken.has(l.session) && l.project && l.run?.marks.length > 0 && now - l.mtimeMs <= DAYS_MS)
    .sort((a, b) => b.mtimeMs - a.mtimeMs)
    .map((l) => {
      const landed = landOf(facts, l.machine, l.project, l.run.branch, l.run.first);
      const column = landed !== null ? "done"
        : l.run.marks.map((m) => m.column).reduce((a, b) => (order(b) > order(a) ? b : a));
      return {
        session: l.session,
        machine: l.machine || null,
        folder: trimFolder(l.project),
        title: facts.titles.get(at(l.machine, l.session)) || null,
        column,
        mtimeMs: l.mtimeMs,
        seen: { [l.session]: l.run.marks.at(-1).line + 1 },
        ...(landed !== null && { landed }),
      };
    });
}

// A space's board lists its own runs, and `all` the others, from this computer and each machine with a space.
export const runsInView = (runs, space, all, spaceMachines) => runs.filter((r) => {
  const own = inSpace({ folder: r.folder, machine: r.machine }, space);
  return all ? !own && (r.machine === null || spaceMachines.includes(r.machine)) : own;
});
