#!/bin/bash
# Builds fixture logs and checks the chart that progress-chart.sh prints.
R="$(cd "$(dirname "$0")/.." && pwd)"; S=$R/scripts/progress-chart.sh
T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
fail=0
ok() { [ "$2" = "$3" ] || { echo "FAIL $1: got '$2', want '$3'"; fail=1; }; }
has() { printf '%s\n' "$2" | grep -qxF -- "$3" || { echo "FAIL $1: no line '$3'"; fail=1; }; }
hasnt() { printf '%s\n' "$2" | grep -qF -- "$3" && { echo "FAIL $1: found '$3'"; fail=1; }; }
P=/proj/main
# m <session> <time> <json fields>: one log line for project $P on 2026-03-01.
m() { printf '%s\n' "{\"ts\":\"2026-03-01T$2Z\",\"session\":\"$1\",\"project\":\"${PROJ:-$P}\",$3}" >> "$DATA/progress/$1.jsonl"; }
cr() { local md=; [ -n "$5" ] && md=",\"metadata\":{\"stage\":\"$5\"}"; m "$1" "$2" "\"event\":\"task_create\",\"task_id\":\"$3\",\"subject\":$(jq -Rn --arg s "$4" '$s')$md"; }
up() { local sj=; [ -n "$5" ] && sj=",\"subject\":$(jq -Rn --arg s "$5" '$s')"; m "$1" "$2" "\"event\":\"task_update\",\"task_id\":\"$3\",\"status\":\"$4\"$sj"; }
as() { local ty= st=; [ -n "$4" ] && ty=",\"agent_type\":\"$4\""; [ -n "$5" ] && st=",\"stamped_task_id\":\"$5\""; m "$1" "$2" "\"event\":\"subagent_start\",\"agent_id\":\"$3\"$ty$st"; }
ae() { m "$1" "$2" "\"event\":\"subagent_stop\",\"agent_id\":\"$3\""; }
fresh() { DATA=$T/$1; rm -rf "$DATA"; mkdir -p "$DATA/progress"; }
# chart <args>: sets out, err, rc.
chart() { out=$(CLAUDE_PLUGIN_DATA=$DATA bash "$S" "$@" 2>"$T/err"); rc=$?; err=$(cat "$T/err"); }

fresh main
# An older run, then the last run.
cr s1 09:00:00 1 "Old run" clarify; up s1 09:00:10 1 in_progress
cr s1 10:00:00 1 "Clarify the thing" clarify
cr s1 10:00:00 2 "Review commit" review
cr s1 10:00:05 3 "Odd task"
cr s1 10:02:00 4 "Never updated"
cr s1 10:02:30 5 "Design the UI"
up s1 10:04:00 5 completed "Design the UI (skipped)"
up s1 10:00:10 1 in_progress
as s1 10:00:12 a1 spec-flow:clarification 1
ae s1 10:02:17 a1
up s1 10:02:20 1 completed
up s1 10:02:20 2 in_progress "Review round 1"
up s1 10:03:00 2 in_progress "Review round 2"
up s1 10:03:30 2 completed
up s1 10:03:30 3 completed
as s1 10:03:31 a2 gp
ae s1 10:03:32 a2
as s1 10:03:33 a3 gp 99
ae s1 10:03:34 a3
as s1 10:03:35 a4 "" 1
up s1 10:05:00 1 in_progress "Clarify again"
up s1 10:05:10 1 completed
m s1 10:05:11 '"event":"agent_call","agent_id":"a1","agent_type":"gp","description":"SECRETDESC"'
echo 'not json' >> "$DATA/progress/s1.jsonl"
# A second session in the same run, with the same task id.
cr s2 11:00:00 1 "Second session task"
up s2 11:00:05 1 in_progress
m s2 11:04:05 '"event":"session_end"'
PROJ=/other/place cr s2 11:05:00 1 "Other project" clarify
PROJ=/other/place cr s3 12:00:00 9 "Other later"
chart "$P"
ok exit-0 "$rc:$err" "0:"
ok fences "$(printf '%s\n' "$out" | grep -c '^```')" 2
ok first-line "$(printf '%s\n' "$out" | head -n1)" '```mermaid'
has header "$out" "    dateFormat YYYY-MM-DD HH:mm:ss"
has header "$out" "    axisFormat %m-%d %H:%M"

# 5: project filter, and no old run (6).
hasnt project "$out" "Other"; hasnt span "$out" "Old run"
# 7, 8: second session, same task id.
has session2 "$out" "    section Second session task"
ok sections "$(printf '%s\n' "$out" | grep -c '^    section ')" 7
# 9, 10: rounds, and the label of the opening update.
has round1 "$out" "    40s Review round 1 :t3, 2026-03-01 10:02:20, 2026-03-01 10:03:00"
has round2 "$out" "    30s Review round 2 :t4, 2026-03-01 10:03:00, 2026-03-01 10:03:30"
has section-latest "$out" "    section Review round 2"
# 9: a reopened task gives a second bar.
has reopen "$out" "    10s Clarify again :t2, 2026-03-01 10:05:00, 2026-03-01 10:05:10"
has first-seg "$out" "    2m 10s Clarify the thing :t1, 2026-03-01 10:00:10, 2026-03-01 10:02:20"
# 11, 12: completed with no start, and a never-updated task.
has implicit "$out" "    0s Odd task :t5, 2026-03-01 10:03:30, 2026-03-01 10:03:30"
has never "$out" "    1h 2m 5s Never updated :t6, 2026-03-01 10:02:00, 2026-03-01 11:04:05"
has skipped "$out" "    0s Design the UI (skipped) :t7, 2026-03-01 10:04:00, 2026-03-01 10:04:00"
# 13: stamped, unstamped and unknown stamp agents.
has agent-stamped "$out" "    2m 5s spec-flow clarification :a1, 2026-03-01 10:00:12, 2026-03-01 10:02:17"
has agent-open "$out" "    1h 0m 30s agent :a4, 2026-03-01 10:03:35, 2026-03-01 11:04:05"
hasnt agent-open-wrong "$out" "agent :a4, 2026-03-01 10:03:35, 2026-03-01 10:05"
has agents-sec "$out" "    section Agents"
has agent-none "$out" "    1s gp :a2, 2026-03-01 10:03:31, 2026-03-01 10:03:32"
has agent-unknown "$out" "    1s gp :a3, 2026-03-01 10:03:33, 2026-03-01 10:03:34"
ok agents-last "$(printf '%s\n' "$out" | grep '^    section ' | tail -n1)" "    section Agents"
# a1 sits under its task: its line comes before the next section.
ok agent-in-task "$(printf '%s\n' "$out" | awk '/section Clarify again/{s=1;next} /section /{s=0} s&&/:a1,/' | wc -l | tr -d ' ')" 1
# 14: no description, no path.
hasnt secret "$out" SECRETDESC; hasnt path "$out" "$P"; hasnt proj "$out" proj
# 15: open bars and the note, with identical runs.
after() { printf '%s\n' "$1" | sed -n '/^```$/,$p' | sed -n 2p; }
ok note "$(after "$out")" "Open at the end of the log: agent, Never updated, Second session task."
first=$out; chart "$P"; ok same-twice "$out" "$first"
# 27, 28: any working folder, trailing slash.
ok abs-from-root "$(cd / && CLAUDE_PLUGIN_DATA=$DATA bash "$S" "$P")" "$first"
chart "$P/"; ok trailing-slash "$out" "$first"
# 1: CLAUDE_PLUGIN_DATA wins over the lookup variables.
ok data-wins "$(CLAUDE_PLUGIN_DATA=$DATA CLAUDE_CODE_PLUGIN_CACHE_DIR=$T/none CLAUDE_CONFIG_DIR=$T/none bash "$S" "$P")" "$first"

# 4, 2, 3: the id and the lookup without CLAUDE_PLUGIN_DATA.
id=$(jq -rn --slurpfile p "$R/.claude-plugin/plugin.json" --slurpfile m "$R/.claude-plugin/marketplace.json" '"\($p[0].name)@\($m[0].name)"')
ok plugin-id "$id" "spec-flow@spec-flow"
mkdir -p "$T/cache/data/spec-flow-spec-flow" "$T/cfg/plugins/data/spec-flow-spec-flow" "$T/cfg2/plugins/data/spec-flow-spec-flow"
cp -R "$DATA/progress" "$T/cache/data/spec-flow-spec-flow/"
cp -R "$DATA/progress" "$T/cfg/plugins/data/spec-flow-spec-flow/"
lookup() { env -u CLAUDE_PLUGIN_DATA -u CLAUDE_CODE_PLUGIN_CACHE_DIR -u CLAUDE_CONFIG_DIR "$@" bash "$S" "$P" 2>&1; }
export VIBE_HOME=$T/novibe
ok from-scripts-dir "$(cd "$R/scripts" && env -u CLAUDE_PLUGIN_DATA CLAUDE_CODE_PLUGIN_CACHE_DIR=$T/cache bash progress-chart.sh "$P" 2>&1)" "$first"
ok cache-dir "$(lookup CLAUDE_CODE_PLUGIN_CACHE_DIR=$T/cache)" "$first"
ok config-dir "$(lookup CLAUDE_CONFIG_DIR=$T/cfg)" "$first"
ok cache-beats-config "$(lookup CLAUDE_CODE_PLUGIN_CACHE_DIR=$T/cache CLAUDE_CONFIG_DIR=$T/cfg2)" "$first"
has home-lookup "$(lookup HOME=$T/nohome)" "progress-chart: no log data: no session file in $T/nohome/.claude/plugins/data/spec-flow-spec-flow/progress, project $P"

# Vibe data folders count only without CLAUDE_PLUGIN_DATA.
mkdir -p "$T/vibe/plugin-data/abc/spec-flow"
cp -R "$DATA/progress" "$T/vibe/plugin-data/abc/spec-flow/"
ok vibe-dir "$(lookup HOME=$T/nohome VIBE_HOME=$T/vibe)" "$first"
ok vibe-default-home "$(mkdir -p "$T/vh" && cp -R "$T/vibe" "$T/vh/.vibe" && env -u VIBE_HOME bash -c 'env -u CLAUDE_PLUGIN_DATA -u CLAUDE_CODE_PLUGIN_CACHE_DIR -u CLAUDE_CONFIG_DIR HOME="$1" bash "$2" "$3" 2>&1' _ "$T/vh" "$S" "$P")" "$first"
has vibe-ignored-with-data "$(CLAUDE_PLUGIN_DATA=$T/empty VIBE_HOME=$T/vibe bash "$S" "$P" 2>&1)" "progress-chart: no log data: no session file in $T/empty/progress, project $P"

# 16: cleaning.
fresh clean
cr s1 10:00:00 1 "Plan: a;b #1" clarify; up s1 10:00:01 1 in_progress; up s1 10:00:02 1 completed
cr s1 10:00:03 2 ";"; up s1 10:00:04 2 completed
cr s1 10:00:05 3 "line1
line2, x"; up s1 10:00:06 3 completed
cr s1 10:00:06 6 "u$(printf '\342\200\250')v$(printf '\302\205')w"; up s1 10:00:06 6 completed
as s1 10:00:07 a1 spec-flow:specification; ae s1 10:00:08 a1
chart "$P"
has clean-title "$out" "    section Plan a b 1"
has clean-bar "$out" "    1s Plan a b 1 :t1, 2026-03-01 10:00:01, 2026-03-01 10:00:02"
has clean-colon "$out" "    1s spec-flow specification :a1, 2026-03-01 10:00:07, 2026-03-01 10:00:08"
has untitled "$out" "    section untitled"
has unicode-sep "$out" "    section u v w"
has newline "$out" "    section line1 line2 x"
ok no-note "$(after "$out")" ""

# 25: a label never starts a line.
fresh inj
cr s1 10:00:00 1 "section x" clarify
cr s1 10:00:01 2 "title x"; cr s1 10:00:02 3 "click x"; cr s1 10:00:03 4 "%% x"; cr s1 10:00:04 5 '```'
up s1 10:00:01 1 in_progress "section x"; up s1 10:00:02 2 in_progress "title x"; up s1 10:00:03 3 in_progress "click x"
up s1 10:00:04 4 in_progress "%% x"; up s1 10:00:05 5 in_progress '```'
chart "$P"
ok inj-rc "$rc" 0
bad=$(printf '%s\n' "$out" | sed -n '5,/^```$/p' | sed '$d' | grep -Ev '^    (section |[0-9]+(h |m |s))' | wc -l | tr -d ' ')
ok inj-lines "$bad" 0
ok inj-fences "$(printf '%s\n' "$out" | grep -c '^```')" 2

# 26: a bar that starts at the span end.
fresh zero
cr s1 10:00:00 1 "Clarify" clarify; up s1 10:00:05 1 completed; cr s1 10:00:07 2 "Last"
chart "$P"
has zero-bar "$out" "    0s Last :t2, 2026-03-01 10:00:07, 2026-03-01 10:00:07"

# A build-end or land mark is a task of its own, and the chart leaves it out.
fresh mark; cr s1 10:00:00 1 "Clarify" clarify; up s1 10:00:01 1 in_progress; up s1 10:00:09 1 completed; chart "$P"; plain=$out
m s1 10:00:05 '"event":"task_create","task_id":"2","subject":"Landed x","metadata":{"mark":"land","branch":"x"}'
up s1 10:00:06 2 completed; chart "$P"
ok mark-ignored "$rc:$out" "0:$plain"

# 18: no data.
nodata() { ok "nodata $1" "$rc:$out:$(printf '%s\n' "$err" | wc -l | tr -d ' ')" "3::1"; }
DATA=$T/missing; chart "$P"; nodata missing-folder
fresh empty; chart "$P"; nodata empty-folder
fresh noproj; PROJ=/other/place cr s1 10:00:00 1 "X" clarify; chart "$P"; nodata no-project-line
fresh noclarify; cr s1 10:00:00 1 "X"; chart "$P"; nodata no-clarify
has err-text "$err" "progress-chart: no log data: no feature run or build for the project $P"

# With no clarify task, the chart is of the latest build: the tasks of the newest branch.
br() { m "$1" "$2" "\"event\":\"task_create\",\"task_id\":\"$3\",\"subject\":\"$4\",\"metadata\":{\"stage\":\"build\",\"branch\":\"$5\"}"; }
fresh build; br s1 09:00:00 1 "Old build" old; up s1 09:00:00 1 in_progress; up s1 09:10:00 1 completed
br s1 10:00:00 2 "Step one" new; br s1 10:00:00 3 "Step two" new; up s1 10:00:00 2 in_progress; up s1 10:05:00 2 completed
br s2 11:00:00 1 "Step three" new; up s2 11:00:00 1 in_progress; up s2 11:01:00 1 completed
chart "$P"; ok build-exit "$rc:$err" "0:"
has build-first "$out" "    section Step one"; has build-resumed "$out" "    section Step three"; hasnt build-old "$out" "Old build"
# A build whose tasks name no branch is that of its session.
fresh nobranch; cr s1 09:00:00 1 "Old build" build; cr s2 10:00:00 1 "New build" build; up s2 10:00:00 1 in_progress
chart "$P"; has nobranch-new "$out" "    section New build"; hasnt nobranch-old "$out" "Old build"

# 19: bad input.
chart; ok no-arg "$rc:$out" "2:"
chart ""; ok empty-arg "$rc:$out" "2:"
mkdir "$T/bin"; ln -s "$(command -v bash)" "$T/bin/bash"; ln -s "$(command -v cat)" "$T/bin/cat"
o=$(PATH=$T/bin CLAUDE_PLUGIN_DATA=$DATA "$T/bin/bash" "$S" "$P" 2>&1); ok no-jq "$?:$o" "2:progress-chart: jq is not installed"
fresh bad
echo '{"broken' >> "$DATA/progress/s1.jsonl"; echo '[1]' >> "$DATA/progress/s1.jsonl"; echo '{"ts":"x","event":"e","project":"'$P'"}' >> "$DATA/progress/s1.jsonl"
cr s1 10:00:00 1 "Fine" clarify
chart "$P"; ok bad-line-skipped "$rc:$(printf '%s\n' "$out" | grep -c 'section Fine')" "0:1"

# Busy time.
# ts <session> <time> [prompt id], te <session> <time> [stop_hook_active]
ts() { local p=; [ -n "$3" ] && p=",\"prompt_id\":\"$3\""; m "$1" "$2" "\"event\":\"turn_start\"$p"; }
te() { local a=; [ -n "$3" ] && a=',"stop_hook_active":true'; m "$1" "$2" "\"event\":\"turn_end\"$a"; }
# ws, we <session> <time> <wait> [agent]
wl() { local a=; [ -n "$5" ] && a=",\"in_agent_id\":\"$5\""; m "$2" "$3" "\"event\":\"$1\",\"wait\":\"$4\"$a"; }
ws() { wl wait_start "$@"; }; we() { wl wait_end "$@"; }
# tk <session> <time> [agent]: a task line that adds no bar.
tk() { local a=; [ -n "$3" ] && a=",\"in_agent_id\":\"$3\""; m "$1" "$2" "\"event\":\"task_update\",\"task_id\":\"1\"$a"; }
# call <session> <time> <agent> <foreground> [caller agent]
call() { local f= a=; [ -n "$4" ] && f=',"foreground":true'; [ -n "$5" ] && a=",\"in_agent_id\":\"$5\""; m "$1" "$2" "\"event\":\"agent_call\",\"agent_id\":\"$3\"$f$a"; }
se() { m "$1" "$2" '"event":"session_end"'; }
ss() { m "$1" "$2" "\"event\":\"session_start\",\"source\":\"$3\""; }
# begin <name> [prompt id]: a fresh log whose first turn starts with the span, at 10:00:00.
begin() { fresh "$1"; ts s1 10:00:00 "$2"; cr s1 10:00:00 1 "Clarify" clarify; }
part="Partial data: part of the log in this span comes before the first logged turn of its session."
approx="Approximate figures: the log has gaps."
unf="Unfinished work: a turn or an agent run has no end, so the figures can leave out part of that work."
idle="For an agent run, they can also include idle time."
# busy <name> <orchestrator> <working> <review> <total> [notes]: the whole summary.
# Notes: P partial, A approximate, U unfinished, I unfinished with the idle time line.
busy() {
  local want="**Busy time** (model and tool time, not wall clock time):

- Orchestrator: $2
- Working: $3
- Review: $4
- Total: $5

It counts everything in the span of this chart, later sessions and other work included.
A wait at a permission prompt counts as busy time."
  case $6 in *P*) want="$want

$part" ;; esac
  case $6 in *A*) want="$want

$approx" ;; esac
  case $6 in *[UI]*) want="$want

$unf" ;; esac
  case $6 in *I*) want="$want
$idle" ;; esac
  chart "$P"
  ok "$1" "$rc:$(printf '%s\n' "$out" | sed -n '/^\*\*Busy time/,$p')" "0:$want"
}

# 10, 27: the figures, from a log with every turn and run ended.
begin figures
n=1
for r in "gp 10:01:00 10:03:00" "spec-flow:code-review-strict 10:04:00 10:04:10" "spec-flow:ui-design-review 10:05:00 10:05:20" \
  "code-review-strict 10:06:00 10:06:30" "ui-design-review 10:07:00 10:07:40" "- 10:08:00 10:08:05"; do
  set -- $r; ty=$1; [ "$ty" = - ] && ty=
  as s1 "$2" "b$n" "$ty"; ae s1 "$3" "b$n"; n=$((n + 1))
done
te s1 10:20:00
busy figures "20m 0s" "2m 5s" "1m 40s" "23m 45s"

# 11: idle time between turns.
begin idle; te s1 10:01:00; ts s1 12:00:00; te s1 12:02:30
busy idle-time "3m 30s" 0s 0s "3m 30s"

# 12: waits of the main session and of an agent.
begin waits
ws s1 10:01:00 AskUserQuestion; we s1 10:03:00 AskUserQuestion
ws s1 10:05:00 ExitPlanMode; we s1 10:08:00 ExitPlanMode
ws s1 10:10:00 Elicitation; we s1 10:14:00 Elicitation
as s1 10:15:00 a1 gp; as s1 10:15:00 a2 code-review-strict
ws s1 10:16:00 AskUserQuestion a1; we s1 10:21:00 AskUserQuestion a1
ae s1 10:25:00 a1; ae s1 10:25:00 a2; te s1 10:30:00
busy waits "21m 0s" "5m 0s" "10m 0s" "36m 0s"

# 13: a wait with no wait_end ends at the next line of its side.
begin wait-turn-end
ws s1 10:02:00 AskUserQuestion; as s1 10:03:00 a1 gp; tk s1 10:03:30 a1; ae s1 10:04:00 a1; te s1 10:10:00
busy wait-to-turn-end "2m 0s" "1m 0s" 0s "3m 0s" A
begin wait-agent-line
as s1 10:01:00 a1 gp; ws s1 10:02:00 AskUserQuestion a1; tk s1 10:03:00; tk s1 10:07:00 a1; ae s1 10:09:00 a1; te s1 10:10:00
busy wait-to-agent-line "10m 0s" "3m 0s" 0s "13m 0s" A

# 14: a wait with no later line on its side, in an unfinished run.
begin wait-open
as s1 10:00:30 a1 gp; ws s1 10:02:00 AskUserQuestion a1; te s1 10:03:00; ts s1 10:09:00; te s1 10:10:00
busy wait-no-later-line "4m 0s" "1m 30s" 0s "5m 30s" I

# 15: foreground runs.
begin foreground
as s1 10:01:00 a1 gp; as s1 10:03:00 a2 gp
ae s1 10:05:00 a1; call s1 10:05:00 a1 fg
ae s1 10:07:00 a2; call s1 10:07:00 a2 fg
as s1 10:08:00 a3 gp; call s1 10:08:00 a3 ""
as s1 10:08:30 a4 gp; ae s1 10:09:30 a4; call s1 10:09:30 a4 fg a3
ae s1 10:10:00 a3; te s1 10:20:00
busy foreground "14m 0s" "11m 0s" 0s "25m 0s"

# 16: a foreground call returns from the last run before it.
begin right-run
as s1 10:01:00 a1 gp; ae s1 10:03:00 a1; call s1 10:03:00 a1 fg
as s1 10:05:00 a1 gp; ae s1 10:10:00 a1; te s1 10:20:00
busy right-run "18m 0s" "7m 0s" 0s "25m 0s"

# 17: parallel runs add up.
begin parallel
as s1 10:00:00 a1 gp; as s1 10:00:00 a2 gp; ae s1 10:05:00 a1; ae s1 10:05:00 a2; te s1 10:05:00
busy parallel "5m 0s" "10m 0s" 0s "15m 0s"

# 18: a resumed agent has one run per start.
begin resumed
as s1 10:01:00 a1 gp; ae s1 10:02:00 a1; as s1 10:05:00 a1 gp; ae s1 10:08:00 a1; te s1 10:10:00
busy resumed "10m 0s" "4m 0s" 0s "14m 0s"
begin resumed-open
as s1 10:01:00 a1 gp; as s1 10:05:00 a1 gp; ae s1 10:08:00 a1; te s1 10:10:00
busy resumed-no-stop "10m 0s" "12m 0s" 0s "22m 0s" I

# 19: a Stop with stop_hook_active moves the end of the turn.
begin active; te s1 10:01:00; te s1 10:03:00 active; te s1 10:05:00 active
busy stop-active "5m 0s" 0s 0s "5m 0s"
begin active-new-turn; te s1 10:01:00; ts s1 10:02:00; te s1 10:05:00 active
busy stop-active-after-start "4m 0s" 0s 0s "4m 0s"
begin active-stray; te s1 10:01:00; te s1 10:02:00; te s1 10:05:00 active
busy stop-active-after-end "1m 0s" 0s 0s "1m 0s" A

# 20: a turn_end that ends nothing.
begin stray; te s1 10:01:00; te s1 10:05:00
busy stray-end "1m 0s" 0s 0s "1m 0s" A
begin stray-first; te s2 10:00:30; te s1 10:01:00
busy stray-end-no-turn "1m 0s" 0s 0s "1m 0s" PA

# 21: a turn with no end counts to its last main session line.
begin no-end
tk s1 10:03:00; as s1 10:04:00 a1 gp; ae s1 10:05:00 a1; tk s1 10:06:00 a1; se s1 10:07:00; ss s1 10:08:00 startup
busy turn-no-end "3m 0s" "1m 0s" 0s "4m 0s" U
ts s1 10:10:00; te s1 10:11:00
busy turn-no-end-then-turn "4m 0s" "1m 0s" 0s "5m 0s" AU

# 22: a run with no stop.
openrun() { begin "$1"; as s1 10:01:00 a1 gp; te s1 10:02:00; }
later() { ts s1 10:09:00; te s1 10:10:00; }
openrun run-open; later
busy run-no-stop "3m 0s" "9m 0s" 0s "12m 0s" I
openrun run-exit; se s1 10:05:00; later
busy run-cut-at-exit "3m 0s" "1m 0s" 0s "4m 0s" I
openrun run-resume; ss s1 10:06:00 resume; later; se s1 10:11:00
busy run-cut-at-resume "3m 0s" "1m 0s" 0s "4m 0s" I
openrun run-compact; ss s1 10:06:00 compact; later
busy run-not-cut-at-compact "3m 0s" "9m 0s" 0s "12m 0s" I

# 23: sessions do not pair with each other.
begin sessions
as s1 10:01:00 a1 gp; ts s2 10:02:00; ae s2 10:03:00 a1; te s2 10:04:00; ae s1 10:06:00 a1; te s1 10:10:00
busy per-session "12m 0s" "5m 0s" 0s "17m 0s"

# 24: the span starts at the clarify task.
fresh span
# Work that ends before the span, with every kind of gap.
tk s0 09:00:00; ts s0 09:00:00; as s0 09:00:00 z1 gp; ws s0 09:01:00 AskUserQuestion; tk s0 09:02:00; se s0 09:03:00
ts s0 09:10:00; te s0 09:20:00; te s0 09:21:00
ts s1 09:50:00; as s1 09:55:00 a1 gp
cr s1 10:00:00 1 "Clarify" clarify
ae s1 10:05:00 a1; te s1 10:10:00
ts s2 11:00:00; te s2 11:02:00
busy span "12m 0s" "5m 0s" 0s "17m 0s"

# 25: no turn in the span.
nobusy="**Busy time:** no data, because the log has no turn in the span of this chart."
fresh no-turn; ts s0 09:00:00; te s0 09:01:00; cr s1 10:00:00 1 "Clarify" clarify; as s1 10:00:01 a1 gp
chart "$P"
ok no-turn-rc "$rc:$(printf '%s\n' "$out" | head -n1)" '0:```mermaid'
ok no-turn "$(printf '%s\n' "$out" | sed -n '/^```$/,$p')" '```
Open at the end of the log: Clarify, gp.

'"$nobusy"

# 26: a line before the first turn of its session.
begin partial; te s1 10:10:00; tk s2 10:01:00; ts s2 10:02:00; te s2 10:03:00
busy partial "11m 0s" 0s 0s "11m 0s" P
begin not-partial; te s1 10:10:00; ss s2 10:01:00 startup; ts s2 10:02:00; te s2 10:03:00; se s3 10:04:00
busy session-start-is-not-partial "11m 0s" 0s 0s "11m 0s"

# 28: the chart, then the open line, then the summary.
begin order; te s1 10:01:00
chart "$P"
ok order "$(printf '%s\n' "$out" | sed -n '/^```$/,$p' | sed -n 1,4p)" '```
Open at the end of the log: Clarify.

**Busy time** (model and tool time, not wall clock time):'
first=$out; chart "$P"; ok busy-same-twice "$out" "$first"

# 36: a hand-back repeats the prompt id and stays in the turn.
begin handback p1; ts s1 10:05:00 p1; te s1 10:08:00
busy hand-back "8m 0s" 0s 0s "8m 0s"
begin handback-open p1; ts s1 10:05:00 p1; tk s1 10:07:00
busy hand-back-no-end "7m 0s" 0s 0s "7m 0s" U

# 37: when a turn_start opens a new turn.
for ids in "p1 p2" "- -" "p1 -" "- p1"; do
  set -- $ids; a=${1#-}; b=${2#-}
  begin "new-turn" "$a"; tk s1 10:02:00; ts s1 10:05:00 "$b"; te s1 10:08:00
  busy "new-turn $ids" "5m 0s" 0s 0s "5m 0s" AU
done
begin after-end p1; te s1 10:01:00; ts s1 10:05:00 p1; te s1 10:06:00
busy same-id-after-end "2m 0s" 0s 0s "2m 0s"
begin older p1; tk s1 10:01:00; ts s1 10:02:00 p2; tk s1 10:03:00; ts s1 10:04:00 p1; te s1 10:05:00
busy older-id "3m 0s" 0s 0s "3m 0s" AU
begin other-file p1; tk s1 10:02:00; ts s2 10:05:00 p1; te s2 10:08:00
busy same-id-other-session "5m 0s" 0s 0s "5m 0s" U

# 38: a joined turn_start still ends a wait.
begin joined-wait p1; ws s1 10:02:00 AskUserQuestion; ts s1 10:06:00 p1; te s1 10:10:00
busy joined-line-ends-wait "6m 0s" 0s 0s "6m 0s" A

[ $fail = 0 ] && echo "ok" || exit 1
