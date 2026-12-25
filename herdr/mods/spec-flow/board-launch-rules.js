// The rules of a launch: the space, the command, and what a card's launch record becomes.
// Pure: no herdr or gpui import.
//
// `card.launch` holds { id, kind: "plan" | "resume" | "build", at, from, to, log, button } of the last launch, and also
// `tab` and `dir` (the Claude config folder of the command), `appeared` and `seenAt`, `failed` and `detail`,
// `dismissed` (its text is hidden) and `stopped` (a move by hand ended it).
// A build with `prior` uses a session that the card had, and `after` counts the log lines read before it.
// `sending` is set while the command is on its way to a live session.
// `card.land` holds { id, kind: "land", at, log, button } of the card's land session, with `tab`, `dir`, `appeared`,
// `seenAt`, `failed`, `detail` and `dismissed` as in a launch. It goes when the session ends.
// `log` is false when the log can give no land event, so the card moves to `Done` at once.
// A land that is typed into the card's live session has a record only when the send failed.

import { COLUMNS, columnOf, dismiss, fresh, without } from "./board-cards.js";
export { dismiss };

export const WAIT_MS = 60000;
// Longer than the calls of one send. A record still `sending` after it was left by a board copy that went away.
export const STALE_MS = 45000;
// `hc send` can wait about 3 s for quiet, and about 5 s more for a turn. One still running after this waits for a draft.
const SEND_LIMIT_MS = 10000;
const GET_MS = 8000;
const NAME_CHARS = 40;

const order = (column) => COLUMNS.findIndex(([id]) => id === column);
const sessions = (card) => (Array.isArray(card.sessions) ? card.sessions : []);

// The space that takes a launch, or null when the card's machine has none and one must be made.
// `spaces` are { id, machine, folder } in Herdr's order, and `current` is the board's space.
export function chooseSpace(spaces, current, { machine, folder }) {
  const here = spaces.filter((s) => s.machine === (machine ?? null));
  // An empty folder stands for the machine's home, which holds any path.
  const holds = here.filter((s) => folder === s.folder || folder.startsWith(s.folder.endsWith("/") ? s.folder : `${s.folder}/`));
  const best = Math.max(-1, ...holds.map((s) => s.folder.length));
  const matches = holds.filter((s) => s.folder.length === best);
  const own = (list) => list.find((s) => s.id === current);
  return (own(matches) ?? matches[0] ?? own(here) ?? here[0])?.id ?? null;
}

// { run, env } of the Claude command for a space, by space-patrol's `profileFor` and `spaceRun`.
// `data` is its stored value. A null `space` is a space that is not made yet.
export function claudeCommand(data, space) {
  const profiles = Array.isArray(data?.profiles) ? data.profiles : [];
  const profile = profiles.find((p) => p.id === data.of?.[space]) ?? profiles.find((p) => p.id === data?.active) ?? profiles[0];
  const def = profile?.agent?.run?.length ? profile.agent.run : ["claude"];
  const own = data?.spaceAgents?.[space]?.run?.claude;
  const run = own?.length ? own : def[0] === "claude" ? def : ["claude"];
  const env = Object.fromEntries(Object.entries(profile?.agent?.env ?? {}).filter(([k]) => k).map(([k, v]) => [k, String(v)]));
  return { run, env };
}

export const expandHome = (value, home) => (value === "~" || value.startsWith("~/") ? home + value.slice(1) : value);

// Tab commands take no env, so it goes in front through env(1). A leading `~` is the home of the launch's machine.
export function launchArgv({ run, env }, home, tail) {
  const pairs = Object.entries(env).map(([k, v]) => `${k}=${expandHome(v, home)}`);
  const [program, ...args] = run;
  return [...(pairs.length ? ["env", ...pairs] : []), expandHome(program, home), ...args, ...tail];
}

// The arguments of `space.new` for a card. An empty machine is this computer.
export const spaceArgs = (card, argv, task) =>
  ({ machine: card.machine ?? "", folder: card.folder, tab: tabName(card.title), argv, ...(task && { task }), focus: false });

// A tab's name: the title's first characters, whole ones, with no space at the end.
export const tabName = (title) => [...title].slice(0, NAME_CHARS).join("").trim();

export const featureTask = (card) => `/spec-flow:feature ${card.title}${card.description ? `\n\n${card.description}` : ""}`;

// A branch from a log goes into a command only as one word that is no option.
export const buildTask = (branch) => (/^[^-\s]\S*$/.test(branch ?? "") ? `/spec-flow:build ${branch}` : "/spec-flow:build");

// The branch that `land` gets, or null when it must ask.
export const landBranch = (branch) => (buildTask(branch) === "/spec-flow:build" ? null : branch);

export const landTask = (branch) => (landBranch(branch) ? `/spec-flow:land ${branch}` : "/spec-flow:land");

// The first entry of `git worktree list --porcelain`.
export const parseCheckout = (stdout) => /^worktree (.+)$/m.exec(String(stdout ?? ""))?.[1] ?? null;

// Why a live session gets no text now, by its agent's status, or null when it is free.
export const busyWord = (status) => (["idle", "done", "error"].includes(status) ? null : status === "blocked" ? "needs you" : "busy");

// A stopped call may have typed its text, so its words claim nothing.
export function busyText(word, stopped, button = "Build") {
  if (stopped) return `${word}. Show the session to check what was typed, and press ${button} when it is free.`;
  return `${word}. Nothing was sent. Show the session, ${word === "busy" ? `and press ${button} when it is free` : `answer, then press ${button}`}.`;
}

// What `hc` says went wrong: the message of its JSON line on stderr, else the first line it printed.
export function hcError({ stderr, stdout }) {
  const text = String(stderr || stdout || "").trim();
  try {
    const message = JSON.parse(text)?.error?.message;
    if (message) return message;
  } catch {}
  return text.split("\n")[0] || "hc gave no answer";
}

// Types `text` into a terminal only while its agent is free: "sent", "busy" or "needs you", or "stopped"
// for a call that may or may not have typed. Throws with `hc`'s reason.
// `run(args, timeout)` runs `hc`, and gives null when it stopped the call, which cancels a send that still waits.
// A send that waits for the owner's draft is stopped, and types nothing later.
// `--if` cannot name `done`, so a finished session is sent with `--if idle` first, and plain after that refusal.
export async function typeWhenFree(run, address, text) {
  const state = async () => {
    const r = await run(["get", address, "--json"], GET_MS);
    if (r?.code !== 0) throw new Error(r ? hcError(r) : "hc did not answer");
    return JSON.parse(r.stdout)?.status?.state;
  };
  const outcome = async (r) => {
    if (!r) return "stopped";
    if (r.code === 0) return "sent";
    // Exit 9 is a session that waits for an answer, and 10 one whose status is not the one asked for.
    if (r.code === 9) return "needs you";
    if (r.code === 10) return "busy";
    throw new Error(hcError(r));
  };
  const before = await state();
  const guarded = ["send", address, text, "--if", "idle"];
  if (busyWord(before)) return busyWord(before);
  const first = await run(guarded, SEND_LIMIT_MS);
  if (before === "idle" || first?.code !== 10) return outcome(first);
  const now = await state();
  if (busyWord(now)) return busyWord(now);
  return outcome(await run(["send", address, text], SEND_LIMIT_MS));
}

// What a press of `Build` does: `busy` for a live session that is not free, `confirm` before typing into a free one,
// `send` when that was confirmed, `ask` to offer a resume or a new session, or `launch` one of those.
// `presence` is as `cardState` gives it, and `live` is { session, status } of the live session or null.
// `choice` is a dialog's answer, or null: { send } names the confirmed session, and { prior, said } is the build dialog's,
// with `prior` for the resume and `said` the presence that it showed.
export function buildStep(card, { presence, live }, choice) {
  if (live) {
    if (busyWord(live.status)) return { do: "busy" };
    return { do: choice?.send === live.session ? "send" : "confirm" };
  }
  if (choice && !choice.send) {
    // An unknown state must be shown before a session starts.
    if (presence === "unknown" && choice.said !== "unknown") return { do: "ask" };
    return { do: "launch", prior: choice.prior };
  }
  return presence === "ended" && sessions(card).length === 0 ? { do: "launch", prior: false } : { do: "ask" };
}

// What a confirmed land does: `busy`, `send` into the confirmed live session, `confirm` again when the live session
// is not the one that the confirm named, or `launch` a new one. `confirmed` is that session, or null for a new tab.
export function landStep(live, confirmed) {
  if (live && busyWord(live.status)) return "busy";
  if ((live?.session ?? null) !== confirmed) return "confirm";
  return live ? "send" : "launch";
}

// True while a launch waits for its session.
export const awaiting = (card) => Boolean(card.launch && !card.launch.appeared && !card.launch.failed && !card.launch.stopped);

// True while a card shows `starting`: it moved for new work, and the log does not say so yet.
export const starting = (card) => {
  const l = card.launch;
  return Boolean(l && l.to !== l.from && l.log && !l.failed && !l.stopped);
};

// True while a new session that the board has not seen can still start, so the card's state is not known.
// Without `tabs`, the launch's tab counts as open.
export function mayStart(card, tabs) {
  const l = card.launch;
  return awaiting(card) || starting(card) || Boolean(l && fresh(l) && !l.appeared && l.tab && (!tabs || tabs.has(l.tab)));
}

// The card with a new launch. A new session joins the card's sessions only once it shows.
// With `sent`, the command goes to a live session, so no session is waited for.
export function begin(card, { id, kind, at, log, button, prior, sent }) {
  if (!sent && awaiting(card)) return card;
  const from = columnOf(card);
  const to = { plan: "planning", build: "building" }[kind] ?? from;
  const more = { ...(prior && { prior, after: card.seen?.[id] ?? 0 }), ...(sent && { appeared: true, seenAt: at, sending: true }) };
  return { ...dismiss(card), column: to, launch: { id, kind, at, from, to, log, button, ...more } };
}

// The command of launch `id` arrived.
export function sent(card, id, at) {
  if (card.launch?.id !== id) return card;
  const { sending, ...launch } = card.launch;
  return { ...card, launch: { ...launch, seenAt: at } };
}

// Nothing was typed for launch `id`, so the card goes back with no record.
export const unsent = (card, id) => (card.launch?.id === id && card.launch.sending ? without(back(card, {})) : card);

// The session that a resume takes: the card's latest, or null.
export const resumeId = (card) => sessions(card).at(-1) ?? null;

// Changes the launch of a card, when it is still the launch `id`.
export const update = (card, id, more) => (card.launch?.id === id ? { ...card, launch: { ...card.launch, ...more } } : card);

const back = (card, more) => ({
  ...card,
  column: columnOf(card) === card.launch.to ? card.launch.from : columnOf(card),
  launch: { ...card.launch, ...more },
});

// A launch that started nothing, as with a missing folder or a command that Herdr refuses.
export const refused = (card, id, failed, detail) =>
  (card.launch?.id === id && !card.launch.stopped ? back(card, { failed, ...(detail && { detail }) }) : card);

// The new tab's id, by what `herdr-app do` printed. Throws with its reason when it made nothing.
export function madeTab(code, stdout) {
  let made = null;
  try {
    made = JSON.parse(stdout);
  } catch {}
  if (code !== 0 || !made || made.error) throw new Error(made?.error ?? "Herdr did not make the tab");
  return made.tab;
}

// Why a resume must not start, by what the check of the session found, or null.
export const resumeRefusal = (state) =>
  (state === "alive" ? "the session is live" : state === null ? "the machine did not answer" : null);

// True while the card's land is on its way or its session is open.
export const landPending = (card) => Boolean(card.land && !card.land.failed);

// True when the card takes a new land. Without `tabs`, the tab of a late session counts as open.
export function landable(card, tabs = null) {
  const l = card.land;
  if (columnOf(card) !== "built" || landPending(card)) return false;
  return !l || l.failed !== "timeout" || Boolean(tabs && !tabs.has(l.tab));
}

// The card with a new land, which starts only where `landable` allows.
export function beginLand(card, { id, at, log }, tabs) {
  if (!landable(card, tabs)) return card;
  return { ...dismiss(card), column: log ? "built" : "done", land: { id, kind: "land", at, log, button: "Land…" } };
}

export const updateLand = (card, id, more) => (card.land?.id === id ? { ...card, land: { ...card.land, ...more } } : card);

// A card that the land moved goes back.
const landBack = (card, more) =>
  ({ ...card, column: !card.land.log && columnOf(card) === "done" ? "built" : columnOf(card), land: { ...card.land, ...more } });

export const refusedLand = (card, id, failed, detail) =>
  (card.land?.id === id && !card.land.failed ? landBack(card, { failed, ...(detail && { detail }) }) : card);

const noLand = ({ land, ...card }) => card;

// What a load found makes of the card's land, as `settle` does for a launch.
export function settleLand(card, found) {
  let l = card.land;
  if (!l) return card;
  let next = card;
  if (!l.appeared) {
    if (found.session !== "alive" && found.session !== "dead" && !found.logged) {
      if (l.failed || found.session === null || found.at - l.at < WAIT_MS) return card;
      return landBack(card, { failed: "timeout" });
    }
    // A late session ties, and a card with no event to wait for moves on again.
    const { failed, dismissed, ...rest } = l;
    l = { ...rest, appeared: true, seenAt: found.at };
    next = { ...card, land: l, ...(failed && !l.log && columnOf(card) === "built" && { column: "done" }) };
  }
  return found.session !== null && found.session !== "alive" && found.at > l.seenAt ? noLand(next) : next;
}

// What a load found makes of the card's launch, or the same card. Twice changes nothing.
// `found` holds `session`: "alive", "dead" (a session file whose process is gone), "none", or null when unknown;
// `at`, when it was asked; `logged`, a log for the session; and `marked`, the log has the column mark.
export function settle(card, found) {
  let l = card.launch;
  if (!l) return card;
  if (l.sending) {
    if (found.at - l.at < STALE_MS) return card;
    // The copy that sent it went away, so only the log can say that the command arrived.
    const { sending, ...rest } = l;
    l = rest;
    card = { ...card, launch: l };
    if (!found.marked) return back(card, { failed: "lost" });
  }
  const seen = found.session === "alive" || (fresh(l) && (found.session === "dead" || found.logged));
  let next = card;
  if (!l.appeared) {
    if (seen) {
      // A late session moves the card forward again.
      if (l.failed === "timeout" && !l.stopped) {
        const { failed, dismissed, ...rest } = l;
        l = rest;
        if (order(l.to) > order(columnOf(card))) next = { ...next, column: l.to };
      }
      l = { ...l, appeared: true, seenAt: found.at };
      next = { ...next, launch: l };
      if (fresh(l) && !sessions(card).includes(l.id)) next.sessions = [...sessions(card), l.id];
    } else {
      // Judged by when the session was asked for, so a slow load fails no launch.
      if (l.failed || l.stopped || found.session === null || found.at - l.at < WAIT_MS) return card;
      return back(card, { failed: "timeout" });
    }
  }
  if (l.stopped || l.kind === "resume" || !l.log || found.marked) return without(next);
  const gone = found.session !== null && found.session !== "alive" && found.at > l.seenAt;
  if (gone && !l.failed) return back(next, { failed: "ended" });
  return next;
}

// The record whose failure the card shows: the launch's, else the land's.
// A dismissed launch failure gives way to a failed land.
const failedOf = (card) => {
  const l = card.launch;
  return l?.failed && !l.stopped && !(l.dismissed && card.land?.failed) ? l : card.land;
};

// The record whose tab `Show tab` or `Show land tab` shows, or null. `tabs` holds the ids of the open tabs.
export const showTab = (card, tabs) => {
  const l = failedOf(card);
  if (l?.failed !== "timeout" || !tabs.has(l.tab)) return null;
  return l.kind === "land" && columnOf(card) !== "built" ? null : l;
};

// Whether a load still asks for the launch's session.
export const watching = (card, tabs) => {
  const l = card.launch;
  if (!l) return false;
  if (l.stopped || l.failed === "timeout") return tabs.has(l.tab);
  return !l.failed;
};

// The card's error, or null. `folder` is how the card shows its folder.
export function errorText(card, folder, tabs) {
  const l = failedOf(card);
  if (!l?.failed || l.dismissed || l.stopped) return null;
  const press = `then press ${l.button}.`;
  if (l.failed === "folder") {
    const edit = columnOf(card) === "backlog" ? " or edit the card to change it," : "";
    return `Folder not found: ${folder}. Restore it,${edit} ${press}`;
  }
  if (l.failed === "claude") return `claude was not found on ${card.machine ?? "this Mac"}. Install it or fix the Claude command of the space, ${press}`;
  if (l.failed === "lost") return `The board cannot tell whether the command was typed. Show the session, or press ${l.button}.`;
  if (l.failed === "ended") return `The session ended before its first stage task. Resume it to read why, or press ${l.button}.`;
  if (l.failed === "timeout") {
    if (l.kind !== "land") return "No Claude session after 60 seconds. The tab may wait at a prompt.";
    return `The land session did not appear in 60 seconds.${tabs.has(l.tab) ? " Its tab is open." : ""}`;
  }
  return `The launch failed: ${l.detail}. Press ${l.button} to try again.`;
}
