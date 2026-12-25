// The rules of a launch: the space, the command, and what a card's launch record becomes.
// Pure: no herdr or gpui import.
//
// `card.launch` holds { id, kind: "plan" | "resume", at, from, to, log, button } of the last launch, and also
// `tab` and `dir` (the Claude config folder of the command), `appeared` and `seenAt`, `failed` and `detail`,
// `dismissed` (its text is hidden) and `stopped` (a move by hand ended it).

import { COLUMNS, columnOf, dismiss, without } from "./board-cards.js";
export { dismiss };

export const WAIT_MS = 60000;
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

// True while a launch waits for its session.
export const awaiting = (card) => Boolean(card.launch && !card.launch.appeared && !card.launch.failed && !card.launch.stopped);

// True while a card shows `starting`.
export const starting = (card) => Boolean(card.launch?.kind === "plan" && card.launch.log && !card.launch.failed && !card.launch.stopped);

// True while a new session that the board has not seen can still start, so the card's state is not known.
// Without `tabs`, the launch's tab counts as open.
export function mayStart(card, tabs) {
  const l = card.launch;
  return awaiting(card) || starting(card) || Boolean(l?.kind === "plan" && !l.appeared && l.tab && (!tabs || tabs.has(l.tab)));
}

// The card with a new launch. The new session joins the card's sessions only once it shows.
export function begin(card, { id, kind, at, log, button }) {
  if (awaiting(card)) return card;
  const from = columnOf(card);
  const to = kind === "plan" ? "planning" : from;
  return { ...card, column: to, launch: { id, kind, at, from, to, log, button } };
}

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

// What a load found makes of the card's launch, or the same card. Twice changes nothing.
// `found` holds `session`: "alive", "dead" (a session file whose process is gone), "none", or null when unknown;
// `at`, when it was asked; `logged`, a log for the session; and `marked`, the log has the column mark.
export function settle(card, found) {
  let l = card.launch;
  if (!l) return card;
  const seen = found.session === "alive" || (l.kind === "plan" && (found.session === "dead" || found.logged));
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
      if (l.kind === "plan" && !sessions(card).includes(l.id)) next.sessions = [...sessions(card), l.id];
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

// The tab that `Show tab` shows, or null. `tabs` holds the ids of the open tabs.
export const showTab = (card, tabs) => {
  const l = card.launch;
  return l?.failed === "timeout" && !l.stopped && tabs.has(l.tab) ? l.tab : null;
};

// Whether a load still asks for the launch's session.
export const watching = (card, tabs) => {
  const l = card.launch;
  if (!l) return false;
  if (l.stopped || l.failed === "timeout") return tabs.has(l.tab);
  return !l.failed;
};

// The card's error, or null. `folder` is how the card shows its folder.
export function errorText(card, folder) {
  const l = card.launch;
  if (!l?.failed || l.dismissed || l.stopped) return null;
  const press = `then press ${l.button}.`;
  if (l.failed === "folder") {
    const edit = columnOf(card) === "backlog" ? " or edit the card to change it," : "";
    return `Folder not found: ${folder}. Restore it,${edit} ${press}`;
  }
  if (l.failed === "claude") return `claude was not found on ${card.machine ?? "this Mac"}. Install it or fix the Claude command of the space, ${press}`;
  if (l.failed === "ended") return `The session ended before its first stage task. Resume it to read why, or press ${l.button}.`;
  if (l.failed === "timeout") return "No Claude session after 60 seconds. The tab may wait at a prompt.";
  return `The launch failed: ${l.detail}. Press ${l.button} to try again.`;
}
