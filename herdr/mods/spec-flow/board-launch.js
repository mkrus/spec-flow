// Starts a card's Claude session in a new tab that does not take focus.
// The shell scripts run on the card's machine and only read.

import { exec, shared, spaces } from "herdr";
import {
  awaiting, begin, chooseSpace, claudeCommand, expandHome, featureTask, launchArgv, madeTab, refused, resumeId, resumeRefusal, spaceArgs,
  tabName, update,
} from "./board-launch-rules.js";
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
  `grep -q '^- Progress log: on[[:space:]]*$' "$1/.claude/agent-profile.md" 2>/dev/null && echo log`,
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

// Starts a new planning session for a card ("plan"), or resumes its latest one ("resume").
// `here` is the board's space. `log` is what the board knows of the progress log, and `noFolder` that the machine has none.
export async function launch(cx, { cardId, kind, here, log, noFolder }) {
  const card = cardOf(cardId);
  if (!card || awaiting(card)) return;
  const id = kind === "plan" ? uuid() : resumeId(card);
  if (!id) return;
  const button = kind === "plan" ? "Plan" : "Resume session";
  if (!onCard(cardId, (c) => begin(c, { id, kind, at: Date.now(), log, button }))) return;
  cx.notify();
  const stop = (reason, detail) => {
    onCard(cardId, (c) => refused(c, id, reason, detail));
    cx.notify();
  };
  try {
    const list = spaces().map((s) => ({ id: s.id, ...spaceOf(s.id) }));
    const space = chooseSpace(list, here, card);
    const command = claudeCommand(shared("space-patrol"), space);
    const dir = command.env.CLAUDE_CONFIG_DIR ?? "";
    const r = await exec("sh", ["-c", PREFLIGHT, "sh", card.folder, command.run[0], dir, kind === "resume" ? id : ""],
      { on: card.machine || null, timeout: PREFLIGHT_MS });
    const [answer, ...lines] = String(r.stdout).split("\n");
    if (answer === "folder" || answer === "claude") return stop(answer);
    if (answer !== "ok") return stop("other", "the check of the machine gave no answer");
    const value = (key) => lines.find((l) => l.startsWith(`${key} `))?.slice(key.length + 1);
    const home = value("home") ?? "";
    const env = { ...command.env };
    if (kind === "resume") {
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
    const tail = kind === "plan" ? ["--session-id", id] : ["--resume", id];
    const tab = await open(space, card, launchArgv({ run: command.run, env }, home, tail), kind === "plan" ? featureTask(card) : null);
    onCard(cardId, (c) => update(c, id, { tab }));
    cx.notify();
  } catch (e) {
    stop("other", String(e?.message ?? e).split("\n")[0]);
  }
}
