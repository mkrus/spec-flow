// Finds what the board needs to know of logs and agents. Every call only reads, on the card's machine.

import { exec } from "herdr";
import { inBatches } from "./load.js";
import { sessionState } from "./board-launch.js";
import { landPending, parseCheckout, watching } from "./board-launch-rules.js";
import { lands, readLog } from "./board-log.js";
import { DAYS_MS, at, branchOf, cardState, firstOf, liveSession, logOf, offered, sessionsOf, takenBy } from "./board-runs.js";
import { trimFolder } from "./board-cards.js";
import { FUNCTIONS, Source } from "./source.js";
import { parseLines } from "./log.js";
import { LIMIT, profileOn } from "./state.js";

const CALL_MS = 8000;

// The land lines of every log, also of those over the read limit.
const LANDS = [
  ...FUNCTIONS,
  "all=$(configs)",
  "while IFS= read -r c; do",
  '  [ -n "$c" ] || continue',
  '  d=$(progress "$c")',
  `  [ -d "$d" ] && find "$d" -maxdepth 1 -name '*.jsonl' -exec grep -h -F '"mark":"land"' {} +`,
  "done <<EOF",
  "$all",
  "EOF",
  "exit 0",
].join("\n");

// The title lines of a session's transcript.
const TITLES = [
  ...FUNCTIONS,
  "all=$(configs)",
  "while IFS= read -r c; do",
  '  for f in "$c"/projects/*/"$1".jsonl; do',
  '    [ -f "$f" ] || continue',
  `    grep -E '"type":"(custom-title|agent-name|ai-title)"' "$f" | tail -20`,
  "    exit 0",
  "  done",
  "done <<EOF",
  "$all",
  "EOF",
  "exit 0",
].join("\n");

// A title the user set, else the agent's name, else the title Claude made, as space-patrol picks it. Null when none.
export function parseTitle(stdout) {
  const found = {};
  for (const line of parseLines(stdout)) found[line.type] = line.customTitle ?? line.agentName ?? line.aiTitle ?? found[line.type];
  return found["custom-title"] || found["agent-name"] || found["ai-title"] || null;
}

// The card's launch and land records that `keep` takes, each with the card's machine.
// `keep` gets each as a card's `launch`, as `awaiting` and `watching` read it.
export const recordsOf = (card, keep) => [card.launch, card.land]
  .filter((record) => record && keep({ launch: record }))
  .map((record) => ({ machine: card.machine, record }));

export class Sessions {
  constructor() {
    this.source = new Source();
    this.titles = new Map();
    // Per machine: the land events, and the listing they were read at.
    this.lands = new Map();
  }

  async run(machine, command, args) {
    const r = await exec(command, args, { on: machine || null, timeout: CALL_MS });
    return r.code === 0 ? r.stdout : null;
  }

  async title(log) {
    const key = at(log.machine, log.session);
    const seen = this.titles.get(key);
    if (seen && seen.mtimeMs === log.mtimeMs) return seen.title;
    const title = parseTitle(await this.run(log.machine, "sh", ["-c", TITLES, "sh", log.session]).catch(() => null));
    this.titles.set(key, { mtimeMs: log.mtimeMs, title });
    return title;
  }

  // The facts that board-runs.js reads. `targets` come from agents.js `targets()`, and `machines` are the ones to look at.
  async load(cx, { cards, gone, targets, machines, now, tabs }) {
    const facts = {
      logs: [], lands: new Map(), checkouts: new Map(), titles: new Map(), sessions: new Map(), machines: new Set(),
      launches: new Map(),
      unreachable: new Set(), probeFailed: new Set(), noFolder: new Set(), off: new Set(), errors: [],
    };
    await Promise.all(machines.map((machine) => this.machine(cx, facts, machine, { cards, targets, now, tabs })));

    const landed = (machine, branch) => (facts.lands.get(machine ?? "") ?? []).some((l) => l.branch === branch);
    const folders = new Map();
    for (const card of cards) {
      const branch = branchOf(card, facts.logs);
      if (branch && firstOf(card, facts.logs) !== null && landed(card.machine, branch)) {
        folders.set(at(card.machine, card.folder), [card.machine, card.folder]);
      }
    }
    for (const log of facts.logs) {
      if (log.project && log.run?.branch && landed(log.machine, log.run.branch)) {
        folders.set(at(log.machine, trimFolder(log.project)), [log.machine, trimFolder(log.project)]);
      }
    }
    // A missing folder or one outside git has no main checkout, so no land ties to it.
    await inBatches([...folders], async ([key, [machine, folder]]) => {
      const out = await this.run(machine, "git", ["-C", folder, "worktree", "list", "--porcelain"]).catch(() => null);
      const checkout = parseCheckout(out);
      if (checkout) facts.checkouts.set(key, checkout);
    });

    await inBatches(offered(cards, gone, facts, now), async (r) => {
      const title = await this.title(logOf(facts.logs, r.machine, r.session));
      if (title) facts.titles.set(at(r.machine, r.session), title);
    });

    const projects = new Map(cards.map((c) => [at(c.machine, c.folder), c]));
    await inBatches([...projects], async ([key, card]) => {
      if (facts.unreachable.has(card.machine ?? "")) return;
      try {
        if (!profileOn(await this.source.profile(cx, card.machine || null, card.folder))) facts.off.add(key);
      } catch {}
    });
    return facts;
  }

  // The land events of a machine, searched again only when a log changed.
  async landsOf(machine, listing) {
    const stamp = JSON.stringify(listing.files.map((f) => [f.path, f.size, f.mtimeMs]));
    const seen = this.lands.get(machine);
    if (seen?.stamp === stamp) return seen.lands;
    const text = await this.run(machine, "sh", ["-c", LANDS, "sh"]);
    const found = lands(text);
    if (text !== null) this.lands.set(machine, { stamp, lands: found });
    return found;
  }

  // Which sessions the agents of one machine run.
  async probe(facts, machine, targets) {
    const here = targets.filter((t) => (t.machine ?? "") === machine && t.pid);
    const probe = await this.source.probe(machine || null, here.map((t) => t.pid));
    if (probe.failed) facts.probeFailed.add(machine);
    for (const t of here) {
      const session = probe.found.get(t.pid)?.sessionId;
      if (session) facts.sessions.set(t.key, session);
    }
  }

  // Fills `launches` with what each machine says of a session, for `records` as `recordsOf` gives them.
  async ask(launches, records) {
    await inBatches(records, async ({ machine, record }) => {
      const at = Date.now();
      launches.set(record.id, { session: await sessionState(machine, record.id, record.dir), at });
    });
  }

  // { presence, live } of one card, asked anew: "live", "ended" or "unknown", and its live session or null.
  // `agents` are Herdr's Claude agents, each with its `machine`.
  async look(card, agents, targets, tabs) {
    const machine = card.machine ?? "";
    const facts = { sessions: new Map(), machines: new Set([machine]), unreachable: new Set(), probeFailed: new Set() };
    // A machine with no agent is not probed, so ask whether it answers at all.
    if (machine) await exec("true", [], { on: machine, timeout: CALL_MS }).catch(() => facts.unreachable.add(machine));
    if (!facts.unreachable.has(machine)) await this.probe(facts, machine, targets);
    let { presence } = cardState(card, facts, agents, tabs);
    // An open land session counts as a live one.
    if (landPending(card) && presence !== "live") {
      const state = facts.unreachable.has(machine) ? null : await sessionState(card.machine, card.land.id, card.land.dir);
      if (state === "alive" || (state === "none" && !card.land.appeared)) presence = "live";
      else if (state === null) presence = "unknown";
    }
    return { presence, live: liveSession(card, facts, agents) };
  }

  async machine(cx, facts, machine, { cards, targets, now, tabs }) {
    const on = machine || null;
    const mine = cards.filter((c) => (c.machine ?? "") === machine);
    const fail = (project, reason) => {
      if (!facts.errors.some((e) => e.machine === machine && e.project === project)) facts.errors.push({ machine, project, reason });
    };
    facts.machines.add(machine);
    // Asked before the logs are read, so a session that is gone has written all its lines.
    await this.ask(facts.launches, mine.flatMap((c) => recordsOf(c, (r) => watching(r, tabs))));
    let listing;
    try {
      listing = await this.source.list(on);
      facts.lands.set(machine, await this.landsOf(machine, listing));
    } catch (e) {
      // `exec` rejects for a machine it cannot reach.
      if (machine) facts.unreachable.add(machine);
      else fail(null, e?.message ?? String(e));
      return;
    }
    if (!listing.exists) facts.noFolder.add(machine);
    await this.probe(facts, machine, targets);

    const carded = new Set(mine.flatMap(takenBy));
    const wanted = listing.files.filter((f) => carded.has(f.session) || now - f.mtimeMs <= DAYS_MS);
    await inBatches(wanted, async (entry) => {
      const log = { machine, session: entry.session, project: entry.project, mtimeMs: entry.mtimeMs, run: null };
      facts.logs.push(log);
      let reason = null;
      if (entry.size > LIMIT) reason = "the log is over 1 MiB";
      else {
        try {
          const text = await this.source.log(cx, on, entry);
          if (text === null) reason = "a listed log could not be read";
          else log.run = this.source.model(on, entry.path, text, false, () => readLog(text));
        } catch (e) {
          reason = e?.message ?? String(e);
        }
      }
      if (!reason) return;
      const card = mine.find((c) => sessionsOf(c).includes(entry.session));
      if (card) fail(card.folder, reason);
    });
  }
}
