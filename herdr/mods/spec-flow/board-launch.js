// Starts a card's Claude session in a new tab that does not take focus.
// The shell scripts run on the card's machine and only read.

import { exec, shared, spaces } from "herdr";
import {
  awaiting, begin, beginLand, buildStep, buildTask, busyWord, chooseSpace, claudeCommand, expandHome, featureTask, landable, landStep, landTask,
  launchArgv, madeTab, parseCheckout, refused, refusedLand, resumeId, resumeRefusal, sent, spaceArgs, tabName, typeWhenFree, unsent, update, updateLand,
} from "./board-launch-rules.js";
import { columnOf, dismiss, moveTo } from "./board-cards.js";
import { board, changeCards, spaceOf } from "./board-store.js";
import { FUNCTIONS } from "./source.js";

const CALL_MS = 8000;
const PREFLIGHT_MS = 20000;
const MAKE_MS = 30000;

// The config folders, and the one the launch's command names.
const FOLDERS = [
  ...FUNCTIONS,
  "folders() {",
  "  configs",
  '  case $1 in "") return ;; "~"*) set -- "$HOME${1#?}" ;; esac',
  '  (cd "$1" 2>/dev/null && pwd -P)',
  "}",
];

// Args: session id, extra config folder. Prints `alive` or `dead` for each session file that holds the id, then `ok`.
// A file that is being written can miss once, so an empty answer is asked again.
const SESSION = [
  ...FOLDERS,
  "look() {",
  '  folders "$2" | while IFS= read -r c; do',
  '    for f in "$c"/sessions/*.json; do',
  `      grep -q -F "\\"sessionId\\":\\"$1\\"" "$f" 2>/dev/null || continue`,
  "      p=${f##*/}",
  '      kill -0 "${p%.json}" 2>/dev/null && echo alive || echo dead',
  "    done",
  "  done",
  "}",
  'out=$(look "$1" "$2")',
  '[ -n "$out" ] || { sleep 1; out=$(look "$1" "$2"); }',
  'printf "%s\\nok\\n" "$out"',
].join("\n");

// Args: folder, program, extra config folder, and the session id to resume or nothing.
// The program is looked up in a login shell, as the new tab starts it.
const PREFLIGHT = [
  ...FOLDERS,
  '[ -d "$1" ] || { echo folder; exit 0; }',
  'p=$2; case $p in "~"|"~/"*) p=$HOME${p#?} ;; esac',
  // In the environment, since fish has no "$1".
  `SPEC_FLOW_PROGRAM=$p "\${SHELL:-/bin/sh}" -lic 'command -v "$SPEC_FLOW_PROGRAM"' </dev/null >/dev/null 2>&1 || { echo claude; exit 0; }`,
  "echo ok",
  'printf "home %s\\n" "$HOME"',
  'profile=$1/.spec-flow/agent-profile.md; [ -f "$profile" ] || profile=$1/.claude/agent-profile.md',
  `grep -q '^- Progress log: on[[:space:]]*$' "$profile" 2>/dev/null && echo log`,
  '[ -n "$4" ] || exit 0',
  'printf "default %s\\n" "$(cd "$HOME/.claude" 2>/dev/null && pwd -P)"',
  'folders "$3" | while IFS= read -r c; do',
  '  for f in "$c"/projects/*/"$4".jsonl; do [ -f "$f" ] && printf "dir %s\\n" "$c"; done',
  "done",
  "exit 0",
].join("\n");

export const parseSession = (stdout) => {
  const lines = String(stdout ?? "").split("\n");
  if (!lines.includes("ok")) return null;
  return lines.includes("alive") ? "alive" : lines.includes("dead") ? "dead" : "none";
};

// "alive", "dead", "none", or null when the machine does not answer.
export async function sessionState(machine, id, dir) {
  const r = await exec("sh", ["-c", SESSION, "sh", id, dir ?? ""], { on: machine || null, timeout: CALL_MS }).catch(() => null);
  return r?.code === 0 ? parseSession(r.stdout) : null;
}

const uuid = () => "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
  const n = Math.floor(Math.random() * 16);
  return (c === "x" ? n : (n % 4) + 8).toString(16);
});

const onCard = (cardId, change) => changeCards((cards) => {
  const next = cards.map((c) => (c?.id === cardId ? change(c) : c));
  return next.some((c, i) => c !== cards[i]) ? next : cards;
});

const cardOf = (cardId) => board().cards.find((c) => c.id === cardId);

// Makes the tab, in `space` or in a new space on the card's machine, without focus, and gives its id.
// The app's CLI prints the ids of what it made, which `run` does not give.
async function open(space, card, argv, task) {
  const command = space ? "tab.new" : "space.new";
  const args = space
    ? { space, name: tabName(card.title), folder: card.folder, argv, ...(task && { task }), focus: false }
    : spaceArgs(card, argv, task);
  const r = await exec("herdr-app", ["do", command, JSON.stringify(args)], { timeout: MAKE_MS });
  return madeTab(r.code, r.stdout);
}

const BUTTONS = { plan: "Plan", resume: "Resume session", build: "Build" };

// `exec` rejects a call that it stops at its timeout.
const runHc = (args, timeout) => exec("hc", args, { timeout })
  .catch((e) => (/took longer than .* was stopped/.test(String(e?.message ?? e)) ? null : { code: -1, stderr: String(e?.message ?? e) }));

// Moves the card, then types the build command into a free live session, and puts the card back when it cannot.
// Gives what `typeWhenFree` said when the card went back for a session that is not free, else null.
async function send(cx, cardId, { session, agent }, branch, log, moved) {
  const made = { id: session, kind: "build", at: Date.now(), log, button: BUTTONS.build, prior: true, sent: true };
  if (!onCard(cardId, (c) => begin(c, made))) return null;
  moved();
  cx.notify();
  let outcome = null;
  try {
    outcome = await typeWhenFree(runHc, agent.address, buildTask(branch));
    onCard(cardId, (c) => (outcome === "sent" ? sent(c, session, Date.now()) : unsent(c, session)));
  } catch (e) {
    const why = String(e?.message ?? e).split("\n")[0];
    onCard(cardId, (c) => refused(sent(c, session, Date.now()), session, "other", why));
  }
  cx.notify();
  return outcome === "sent" ? null : outcome;
}

// What `Build` does for a card in `Planned`. `sessions` is the board's Sessions, and `choice` the dialog's answer.
// Gives { ask: presence } or { confirm: { session, address } } when the owner must answer first,
// { busy: address, word, stopped } when the session did not take the command, or null.
// `look` gives Herdr's Claude agents, their targets and the open tabs, and `moved` is called when a send moves the card.
export async function build(cx, { cardId, choice, sessions, look, branch, log, here, noFolder, moved = () => {} }) {
  const card = cardOf(cardId);
  if (!card || columnOf(card) !== "planned") return null;
  // The last launch's error goes, also when this one sends nothing.
  onCard(cardId, dismiss);
  const { agents, targets, tabs } = look();
  const found = await sessions.look(card, agents, targets, tabs).catch(() => ({ presence: "unknown", live: null }));
  const now = cardOf(cardId);
  if (!now || columnOf(now) !== "planned") return null;
  const live = found.live && { ...found.live, status: found.live.agent.status };
  const step = buildStep(now, { presence: found.presence, live }, choice);
  if (step.do === "ask") return { ask: found.presence };
  if (step.do === "confirm") return { confirm: { session: live.session, address: live.agent.address } };
  if (step.do === "launch") {
    await launch(cx, { cardId, kind: "build", prior: step.prior, branch, here, log, noFolder });
    return null;
  }
  const said = step.do === "busy" ? busyWord(live.status) : await send(cx, cardId, live, branch, log, moved);
  if (!said) return null;
  const stopped = said === "stopped";
  return { busy: live.agent.address, word: stopped ? "busy" : said, stopped };
}

// Chooses the space and the Claude command, and checks on the card's machine that `folder` and the program are there.
// `resume` is the session to find, or "".
async function preflight(card, here, folder, resume) {
  const list = spaces().map((s) => ({ id: s.id, ...spaceOf(s.id) }));
  const space = chooseSpace(list, here, card);
  const command = claudeCommand(shared("space-patrol"), space);
  const dir = command.env.CLAUDE_CONFIG_DIR ?? "";
  const r = await exec("sh", ["-c", PREFLIGHT, "sh", folder, command.run[0], dir, resume],
    { on: card.machine || null, timeout: PREFLIGHT_MS });
  const [answer, ...lines] = String(r.stdout).split("\n");
  const value = (key) => lines.find((l) => l.startsWith(`${key} `))?.slice(key.length + 1);
  return { space, command, dir, answer, lines, value };
}

const NO_ANSWER = "the check of the machine gave no answer";

// Starts a new planning session for a card ("plan"), resumes its latest one ("resume"), or starts its build ("build"),
// in a new session or with `prior` in its latest one. `branch` is the feature branch for the build, or null.
// `here` is the board's space. `log` is what the board knows of the progress log, and `noFolder` that the machine has none.
export async function launch(cx, { cardId, kind, here, log, noFolder, prior = false, branch = null }) {
  const card = cardOf(cardId);
  if (!card || awaiting(card)) return;
  const resumes = kind === "resume" || prior;
  const id = resumes ? resumeId(card) : uuid();
  if (!id) return;
  if (!onCard(cardId, (c) => begin(c, { id, kind, at: Date.now(), log, button: BUTTONS[kind], prior }))) return;
  cx.notify();
  const stop = (reason, detail) => {
    onCard(cardId, (c) => refused(c, id, reason, detail));
    cx.notify();
  };
  try {
    const { space, command, dir, answer, lines, value } = await preflight(card, here, card.folder, resumes ? id : "");
    if (answer === "folder" || answer === "claude") return stop(answer);
    if (answer !== "ok") return stop("other", NO_ANSWER);
    const home = value("home") ?? "";
    const env = { ...command.env };
    if (resumes) {
      const why = resumeRefusal(await sessionState(card.machine, id, dir));
      if (why) return stop("other", why);
      // Claude resumes from the config folder that holds the session. The default folder is named by no variable.
      const from = value("dir");
      if (from === value("default")) delete env.CLAUDE_CONFIG_DIR;
      else if (from) env.CLAUDE_CONFIG_DIR = from;
    }
    // The card may have been moved or removed during the check.
    const now = cardOf(cardId);
    if (now?.launch?.id !== id || now.launch.stopped) return;
    onCard(cardId, (c) => update(c, id, {
      at: Date.now(), log: lines.includes("log") && !noFolder,
      ...(env.CLAUDE_CONFIG_DIR && { dir: expandHome(env.CLAUDE_CONFIG_DIR, home) }),
    }));
    const tail = resumes ? ["--resume", id] : ["--session-id", id];
    const task = kind === "plan" ? featureTask(card) : kind === "build" ? buildTask(branch) : null;
    const tab = await open(space, card, launchArgv({ run: command.run, env }, home, tail), task);
    onCard(cardId, (c) => update(c, id, { tab }));
    cx.notify();
  } catch (e) {
    stop("other", String(e?.message ?? e).split("\n")[0]);
  }
}

// Types the land command into a free live session. Gives what `typeWhenFree` said, or "failed" with the reason on the card.
async function sendLand(cx, cardId, { agent }, branch, log) {
  try {
    const outcome = await typeWhenFree(runHc, agent.address, landTask(branch));
    if (outcome === "sent") changeCards((cards) => (log ? cards.map((c) => (c?.id === cardId ? dismiss(c) : c)) : moveTo(cards, cardId, "done")));
    cx.notify();
    return outcome;
  } catch (e) {
    const id = uuid();
    const why = String(e?.message ?? e).split("\n")[0];
    // With no open tabs given, the confirm has already checked that the card takes a land.
    onCard(cardId, (c) => refusedLand(beginLand(c, { id, at: Date.now(), log }, new Set()), id, "other", why));
    cx.notify();
    return "failed";
  }
}

// Lands a card's branch: types into the card's live session, else starts one in a new tab in the project's main checkout.
// With no `branch`, `land` asks for it. `log` is true when the log can give the land event.
// `session` is the live session that the confirm named, or null. `look` is as for `build`.
// Gives { confirm: true } when the owner must answer again, { sent: address }, { busy: address, word, stopped } or null.
export async function land(cx, { cardId, session, sessions, look, branch, log, here }) {
  const card0 = cardOf(cardId);
  const { agents, targets, tabs } = look();
  if (!card0 || !landable(card0, tabs)) return null;
  const found = await sessions.look(card0, agents, targets, tabs).catch(() => ({ live: null }));
  const live = found.live && { ...found.live, status: found.live.agent.status };
  const step = landStep(live, session);
  if (step === "confirm") return { confirm: true };
  if (step !== "launch") {
    const said = step === "busy" ? busyWord(live.status) : await sendLand(cx, cardId, live, branch, log);
    if (said === "failed") return null;
    if (said === "sent") return { sent: live.agent.address };
    const stopped = said === "stopped";
    return { busy: live.agent.address, word: stopped ? "busy" : said, stopped };
  }
  const id = uuid();
  onCard(cardId, (c) => beginLand(c, { id, at: Date.now(), log }, tabs));
  const card = cardOf(cardId);
  if (card?.land?.id !== id) return;
  cx.notify();
  const stop = (reason, detail) => {
    onCard(cardId, (c) => refusedLand(c, id, reason, detail));
    cx.notify();
  };
  try {
    const git = await exec("git", ["-C", card.folder, "worktree", "list", "--porcelain"], { on: card.machine || null, timeout: CALL_MS });
    const checkout = git.code === 0 ? parseCheckout(git.stdout) : null;
    const { space, command, answer, value } = await preflight(card, here, checkout ?? card.folder, "");
    if (answer === "folder" || answer === "claude") return stop(answer);
    if (answer !== "ok") return stop("other", NO_ANSWER);
    if (!checkout) return stop("other", "git found no main checkout");
    // The card may have been moved or removed during the check.
    if (cardOf(cardId)?.land?.id !== id) return;
    const home = value("home") ?? "";
    const dir = command.env.CLAUDE_CONFIG_DIR;
    onCard(cardId, (c) => updateLand(c, id, { at: Date.now(), ...(dir && { dir: expandHome(dir, home) }) }));
    const argv = launchArgv(command, home, ["--session-id", id]);
    const tab = await open(space, { ...card, folder: checkout }, argv, landTask(branch));
    onCard(cardId, (c) => updateLand(c, id, { tab }));
    cx.notify();
  } catch (e) {
    stop("other", String(e?.message ?? e).split("\n")[0]);
  }
  return null;
}
