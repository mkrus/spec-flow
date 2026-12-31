// Finds and reads the session logs. Every call is read only and runs through `exec` or `readTextFile`,
// on the agent's machine when `machine` is set. The parsers and scripts are pure; only `Source` calls Herdr.

import { exec, readTextFile } from "herdr";

const CALL_MS = 8000;
const ID = /^[A-Za-z0-9_-]+$/;
const FILE = /^[A-Za-z0-9_-]+\.jsonl$/;
const RS = "\x1e";
const US = "\x1f";

const isObject = (v) => v !== null && typeof v === "object" && !Array.isArray(v);

// Shell functions for both scripts. `configs` prints each config folder once, by real path:
// `$CLAUDE_CONFIG_DIR` as Herdr's environment sees it, `~/.claude`, then each `~/.claude-*`.
// `progress` prints the progress folder of a config folder.
// `vibeHome` prints Mistral Vibe's folder, and `vibeFolders` its progress folders, one per plugin data folder.
export const FUNCTIONS = [
  "configs() {",
  "  seen=",
  '  for d in ${CLAUDE_CONFIG_DIR:+"$CLAUDE_CONFIG_DIR"} "$HOME/.claude" "$HOME"/.claude-*; do',
  '    d=$(cd "$d" 2>/dev/null && pwd -P) || continue',
  '    case "$seen" in *"|$d|"*) continue ;; esac',
  '    seen="$seen|$d|"',
  '    printf "%s\\n" "$d"',
  "  done",
  "}",
  'progress() { printf "%s" "${CLAUDE_CODE_PLUGIN_CACHE_DIR:-$1/plugins}/data/spec-flow-spec-flow/progress"; }',
  'vibeHome() { printf "%s" "${VIBE_HOME:-$HOME/.vibe}"; }',
  "vibeFolders() {",
  '  for d in "$(vibeHome)"/plugin-data/*/spec-flow/progress; do',
  '    [ -d "$d" ] && printf "%s\\n" "$d"',
  "  done",
  "}",
];

// For each pid with a session: `RS pid US progress-folder US <json>`.
// A Claude session file comes from the first config folder that has one, and the progress folder is that folder's.
// Without one, a Vibe session is the newest main-session lock held by the pid or by a child of it.
export const PROBE = [
  ...FUNCTIONS,
  "all=$(configs)",
  'for pid in "$@"; do',
  "  case $pid in ''|*[!0-9]*) continue ;; esac",
  "  found=",
  "  while IFS= read -r c; do",
  '    [ -n "$c" ] && [ -f "$c/sessions/$pid.json" ] && { found=$c; break; }',
  "  done <<EOF",
  "$all",
  "EOF",
  '  if [ -z "$found" ]; then',
  '    locks="$(vibeHome)/logs/session/active"',
  '    for name in $(cd "$locks" 2>/dev/null && ls -t | grep "\\.lock\\.json$"); do',
  "      f=$locks/$name; sid=${name%.lock.json}",
  '      case $sid in child-*) continue ;; esac',
  `      lp=$(sed -n 's/.*"process_id":\\([0-9]*\\).*/\\1/p' "$f")`,
  '      [ -n "$lp" ] || continue',
  '      [ "$lp" = "$pid" ] || [ "$(ps -o ppid= -p "$lp" 2>/dev/null | tr -d " ")" = "$pid" ] || continue',
  "      p=",
  "      while IFS= read -r d; do",
  '        [ -n "$d" ] && [ -f "$d/$sid.jsonl" ] && { p=$d; break; }',
  "      done <<EOF",
  "$(vibeFolders)",
  "EOF",
  '      [ -n "$p" ] && real=$(cd "$p" 2>/dev/null && pwd -P) && p=$real',
  '      printf "\\036%s\\037%s\\037{\\"sessionId\\":\\"%s\\"}\\n" "$pid" "$p" "$sid"',
  "      break",
  "    done",
  "    continue",
  "  fi",
  '  p=$(progress "$found")',
  '  real=$(cd "$p" 2>/dev/null && pwd -P) && p=$real',
  '  printf "\\036%s\\037%s\\037" "$pid" "$p"',
  '  cat "$found/sessions/$pid.json" 2>/dev/null',
  '  printf "\\n"',
  "done",
].join("\n");

// `ok`, then one block per progress folder that exists: FS (0x1C) and the folder,
// one `size seconds name` line per log from one `stat`, a line holding only GS (0x1D), and then `name US first-line RS` per log.
// It lists only `*.jsonl`, so the hook's `.state` files stay out. Where GNU `stat` fails, the BSD form runs.
export const LIST = [
  ...FUNCTIONS,
  "all=$(configs)",
  "seen=",
  'printf "ok\\n"',
  "while IFS= read -r c; do",
  '  [ -n "$c" ] || continue',
  '  d=$(cd "$c" 2>/dev/null && pwd -P) || continue',
  '  case "$seen" in *"|$d|"*) continue ;; esac',
  '  seen="$seen|$d|"',
  "  (",
  '    cd "$d" || exit 0',
  '    printf "\\034%s\\n" "$d"',
  "    set -- *.jsonl",
  '    if [ -e "$1" ]; then',
  '      out=$(stat -c "%s %Y %n" -- "$@" 2>/dev/null)',
  '      [ -n "$out" ] || out=$(stat -f "%z %m %N" -- "$@" 2>/dev/null)',
  '      printf "%s\\n" "$out"',
  "    fi",
  '    printf "\\035\\n"',
  '    if [ -e "$1" ]; then',
  '      for f in "$@"; do',
  "        line=",
  '        IFS= read -r line 2>/dev/null < "$f"',
  '        printf "%s\\037%s\\036\\n" "$f" "$line"',
  "      done",
  "    fi",
  "  )",
  "done <<EOF",
  '$(printf "%s\\n" "$all" | while IFS= read -r c; do [ -n "$c" ] && printf "%s\\n" "$(progress "$c")"; done; vibeFolders)',
  "EOF",
].join("\n");

// The pids that may go to the probe: digits only.
export const probePids = (list) => list.map(String).filter((p) => /^\d+$/.test(p));

// Map pid -> { sessionId, cwd, progress }. A pid with no readable file is left out.
// `progress` is the progress folder of the session file's config folder, which may not exist.
export function parseProbe(stdout) {
  const found = new Map();
  for (const piece of String(stdout ?? "").split(RS).slice(1)) {
    const at = piece.indexOf(US);
    const at2 = at < 0 ? -1 : piece.indexOf(US, at + 1);
    if (at2 < 0) continue;
    let file;
    try {
      file = JSON.parse(piece.slice(at2 + 1).trim());
    } catch {
      continue;
    }
    if (!isObject(file)) continue;
    const sessionId = typeof file.sessionId === "string" && ID.test(file.sessionId) ? file.sessionId : null;
    const cwd = typeof file.cwd === "string" && file.cwd !== "" ? file.cwd : null;
    const progress = piece.slice(at + 1, at2) || null;
    found.set(piece.slice(0, at), { sessionId, cwd, progress });
  }
  return found;
}

function firstProject(line) {
  try {
    const first = JSON.parse(line);
    return isObject(first) && typeof first.project === "string" && first.project !== "" ? first.project : null;
  } catch {
    return null;
  }
}

// { exists, dirs, files: [{ session, file, dir, path, size, mtimeMs, project }] }, with `dirs` in search order.
// A log with no `stat` line, or no first line, is left out. Its first line pairs with its `stat` line by name.
export function parseListing(stdout) {
  const text = String(stdout ?? "");
  const eol = text.indexOf("\n");
  const head = eol < 0 ? text : text.slice(0, eol);
  if (head !== "ok") throw new Error("The listing gave no header");
  const dirs = [];
  const files = [];
  for (const block of text.slice(eol + 1).split("\x1c").slice(1)) {
    const dirEnd = block.indexOf("\n");
    if (dirEnd < 0) continue;
    const dir = block.slice(0, dirEnd);
    dirs.push(dir);
    for (const f of parseFolder(block.slice(dirEnd + 1))) files.push({ ...f, dir, path: `${dir}/${f.file}` });
  }
  return { exists: dirs.length > 0, dirs, files };
}

// The logs of one folder's block, after its folder line.
function parseFolder(body) {
  const rest = "\n" + body;
  const mark = rest.indexOf("\n\x1d\n");
  const statText = mark < 0 ? "" : rest.slice(1, mark);
  const recordText = mark < 0 ? "" : rest.slice(mark + 3);

  const firsts = new Map();
  for (const piece of recordText.split(RS)) {
    const record = piece.replace(/^\n/, "");
    const at = record.indexOf(US);
    if (at < 0) continue;
    const line = record.slice(at + 1);
    if (line.trim() === "") continue;
    firsts.set(record.slice(0, at), firstProject(line));
  }

  const files = [];
  for (const row of statText.split("\n")) {
    const m = /^(\d+) (\d+) (.+)$/.exec(row);
    if (!m || !FILE.test(m[3]) || !firsts.has(m[3])) continue;
    files.push({ session: m[3].slice(0, -6), file: m[3], size: Number(m[1]), mtimeMs: Number(m[2]) * 1000, project: firsts.get(m[3]) });
  }
  return files;
}

// A read has no timeout option, so it races a sleep. A late result is ignored.
async function within(cx, promise) {
  const late = Symbol("late");
  const done = await Promise.race([promise, cx.sleep(CALL_MS).then(() => late)]);
  if (done === late) throw new Error("The call timed out");
  return done;
}

export class Source {
  constructor() {
    this.logs = new Map();
  }

  // `{ found, failed }`: `found` maps pid -> { sessionId, cwd, progress } for the pids of one machine.
  // `failed` is true when the call rejects, times out or exits nonzero; a pid with no file is not a failure.
  async probe(machine, pids) {
    const list = probePids(pids);
    if (list.length === 0) return { found: new Map(), failed: false };
    try {
      const r = await exec("sh", ["-c", PROBE, "sh", ...list], { on: machine, timeout: CALL_MS });
      return r.code === 0 ? { found: parseProbe(r.stdout), failed: false } : { found: new Map(), failed: true };
    } catch {
      return { found: new Map(), failed: true };
    }
  }

  // The listing of one machine. It throws when the call fails.
  async list(machine) {
    const r = await exec("sh", ["-c", LIST, "sh"], { on: machine, timeout: CALL_MS });
    if (r.code !== 0) throw new Error("The listing failed");
    const listing = parseListing(r.stdout);
    const here = `${machine ?? ""}|`;
    const now = new Set(listing.files.map((f) => here + f.path));
    for (const key of this.logs.keys()) if (key.startsWith(here) && !now.has(key)) this.logs.delete(key);
    return listing;
  }

  // A log's text, read again only when its size or time changed. Null when the file is gone.
  async log(cx, machine, entry) {
    const key = `${machine ?? ""}|${entry.path}`;
    const seen = this.logs.get(key);
    if (seen && seen.size === entry.size && seen.mtimeMs === entry.mtimeMs) return seen.text;
    const text = await within(cx, readTextFile(entry.path, { on: machine }));
    if (text === null) {
      this.logs.delete(key);
      return null;
    }
    this.logs.set(key, { size: entry.size, mtimeMs: entry.mtimeMs, text });
    return text;
  }

  // The model of a log's cached text, built once per text and live flag.
  // It lives on the log's entry, so it goes when `list` drops the log.
  model(machine, path, text, live, build) {
    const seen = this.logs.get(`${machine ?? ""}|${path}`);
    if (!seen || seen.text !== text) return build();
    seen.models ??= new Map();
    if (!seen.models.has(live)) seen.models.set(live, build());
    return seen.models.get(live);
  }

  // A project's profile text, or null when it has none. A failed read throws.
  async profile(cx, machine, folder) {
    const read = (dir) => within(cx, readTextFile(`${folder}/${dir}/agent-profile.md`, { on: machine }));
    return (await read(".spec-flow")) ?? read(".claude");
  }
}
