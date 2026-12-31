#!/bin/bash
# Builds fixture logs and checks the page that progress-chart-html.sh writes.
R="$(cd "$(dirname "$0")/.." && pwd)"; S=$R/scripts/progress-chart-html.sh; M=$R/scripts/progress-chart.sh
T=$(mktemp -d); trap 'chmod -R u+w "$T" 2>/dev/null; rm -rf "$T"' EXIT
fail=0
ok() { [ "$2" = "$3" ] || { echo "FAIL $1: got '$2', want '$3'"; fail=1; }; }
has() { printf '%s\n' "$2" | grep -qF -- "$3" || { echo "FAIL $1: no '$3'"; fail=1; }; }
hasnt() { printf '%s\n' "$2" | grep -qF -- "$3" && { echo "FAIL $1: found '$3'"; fail=1; }; }
mkdir -p "$T/work" "$T/home"
P=$T/work/proj-x; mkdir -p "$P/.claude"
# m <session> <time> <json fields>: one log line for project $P on 2026-03-01, or at a full time such as 2026-03-02T03:00:00.
m() { local t=$2; case $t in *T*) ;; *) t=2026-03-01T$t ;; esac
  printf '%s\n' "{\"ts\":\"${t}Z\",\"session\":\"$1\",\"project\":\"${PROJ:-$P}\",$3}" >> "$DATA/progress/$1.jsonl"; }
js() { jq -Rn --arg s "$1" '$s'; }
# cr <session> <time> <id> <subject> [metadata json]
cr() { local md=; [ -n "$5" ] && md=",\"metadata\":$5"; m "$1" "$2" "\"event\":\"task_create\",\"task_id\":\"$3\",\"subject\":$(js "$4")$md"; }
# up <session> <time> <id> <status> [subject] [metadata json]
up() { local st= sj= md=; [ -n "$4" ] && st=",\"status\":\"$4\""; [ -n "$5" ] && sj=",\"subject\":$(js "$5")"; [ -n "$6" ] && md=",\"metadata\":$6"
  m "$1" "$2" "\"event\":\"task_update\",\"task_id\":\"$3\"$st$sj$md"; }
# as <session> <time> <agent> [type] [stamp]
as() { local ty= st=; [ -n "$4" ] && ty=",\"agent_type\":\"$4\""; [ -n "$5" ] && st=",\"stamped_task_id\":\"$5\""; m "$1" "$2" "\"event\":\"subagent_start\",\"agent_id\":\"$3\"$ty$st"; }
ae() { m "$1" "$2" "\"event\":\"subagent_stop\",\"agent_id\":\"$3\""; }
ts() { m "$1" "$2" "\"event\":\"turn_start\",\"prompt_id\":\"$3\""; }
te() { m "$1" "$2" '"event":"turn_end"'; }
ws() { m "$1" "$2" "\"event\":\"wait_start\",\"wait\":\"$3\""; }
we() { m "$1" "$2" "\"event\":\"wait_end\",\"wait\":\"$3\""; }
call() { m "$1" "$2" "\"event\":\"agent_call\",\"agent_id\":\"$3\",\"description\":\"${4:-}\""; }
fresh() { DATA=$T/$1; rm -rf "$DATA"; mkdir -p "$DATA/progress"; }
# pg <args>: sets out, err, rc, and pgx, the page.
pg() { out=$(CLAUDE_PLUGIN_DATA=$DATA HOME=$T/home bash "$S" "$@" 2>"$T/err"); rc=$?; err=$(cat "$T/err"); pgx=
  if [ $rc = 0 ] && [ -f "$out" ]; then pgx=$(cat "$out"); fi; }
# figs: the six cards as name=seconds. rowc <title>: the cells of a row. rows: group:title of each row.
figs() { printf '%s\n' "$pgx" | grep -o '<b data-f="[a-z-]*"[^>]*>' | sed -E 's/<b data-f="([a-z-]*)"( data-s="([0-9]*)")?>/\1=\3/' | paste -sd' ' -; }
figtxt() { printf '%s\n' "$pgx" | grep -o "<b data-f=\"$1\"[^>]*>[^<]*" | sed 's/.*>//'; }
rowc() { printf '%s\n' "$pgx" | grep -F "data-row=\"$1\"" | grep -o '<td data-c="[a-z]*"[^>]*>[^<]*' \
  | sed -E 's/<td data-c="([a-z]*)" data-s="([0-9]*)">.*/\1=\2/; s/<td data-c="([a-z]*)">/\1=/' | paste -sd';' -; }
# rowt <title>: the text of each cell of a row. A zero time shows nothing.
rowt() { printf '%s\n' "$pgx" | grep -F "data-row=\"$1\"" | grep -o '<td data-c="[a-z]*"[^>]*>[^<]*' | sed 's/.*>//' | paste -sd'|' -; }
rows() { printf '%s\n' "$pgx" | grep -o 'data-group="[A-Za-z]*" data-row="[^"]*"' | sed -E 's/data-group="([A-Za-z]*)" data-row="(.*)"/\1:\2/' | paste -sd'|' -; }
notes() { printf '%s\n' "$pgx" | grep -o 'data-note="[a-z]*"' | sed -E 's/data-note="(.*)"/\1/' | paste -sd' ' -; }
# ticks: the text of each axis tick. tickdt: their UTC times.
ticks() { printf '%s\n' "$pgx" | grep -o '<time class="tick[^>]*>[^<]*' | sed 's/.*>//' | paste -sd' ' -; }
tickdt() { printf '%s\n' "$pgx" | grep -o '<time class="tick[^>]*' | sed -E 's/.*datetime="([^"]*)".*/\1/' | paste -sd' ' -; }
# tbars <title>: the bars of a row as "class start-end", in UTC times. lane: the same for the orchestrator lane.
bars_of() { sed -E 's/^<i class="bar ([^"]*)".*data-a="[0-9-]*T([0-9:]*)Z" data-b="[0-9-]*T([0-9:]*)Z".*/\1 \2-\3/' | paste -sd';' -; }
tbars() { printf '%s\n' "$pgx" | awk -v t="data-trow=\"$1\"" 'index($0,t){f=1;next} f&&/^<div class="tnote"/{f=0} f&&/^<i class="bar /' | bars_of; }
lbars() { printf '%s\n' "$pgx" | awk '/data-lane="orchestrator"/{f=1;next} f&&/^<div class="tnote"/{f=0} f&&/^<i class="bar /' | bars_of; }
lanesum() { printf '%s\n' "$pgx" | awk -v c="class=\"bar $1\"" '/data-lane="orchestrator"/{f=1;next} f&&/^<div class="tnote"/{f=0}
  f&&index($0,c){match($0,/data-n="[0-9]+"/); s+=substr($0,RSTART+8,RLENGTH-9)} END{print s+0}'; }
# tops <title>: the top of each run bar, in px. trackh <title>: the height of the track.
tops() { printf '%s\n' "$pgx" | awk -v t="data-trow=\"$1\"" 'index($0,t){f=1;next} f&&/^<div class="tnote"/{f=0} f&&/^<i class="bar run/' | sed -E 's/.*;top:([0-9]*)px.*/\1/' | paste -sd' ' -; }
trackh() { printf '%s\n' "$pgx" | awk -v t="data-trow=\"$1\"" 'index($0,t){f=1;next} f&&/class="track"/{print; exit}' | sed -E 's/.*style="height:([0-9]*)px".*/\1/'; }
# rowtn <title>: the note beside a row in the timeline.
rowtn() { printf '%s\n' "$pgx" | awk -v t="data-trow=\"$1\"" 'index($0,t){f=1;next} f&&/^<div class="tnote"/{print; exit}' | sed -E 's/<[^>]*>//g'; }
grps() { printf '%s\n' "$pgx" | grep -c 'class="grp"'; }
C='{"stage":"clarify"}'; B='{"stage":"build"}'

# The run of the tests 13, 22 and 24: a turn, a wait and an agent run cross the end of the run.
# The run ends at 10:10:00, with the stop of a2, an agent on a row.
fresh clip
ts s1 10:00:00 p1
cr s1 10:00:00 1 "Clarify" "$C"; up s1 10:00:10 1 in_progress; up s1 10:01:10 1 completed
cr s1 10:01:20 2 "Build it" '{"stage":"build","step":"s1","round":2}'
up s1 10:01:30 2 in_progress "" '{"round":3}'
as s1 10:01:30 a1 spec-flow:coding 2; ae s1 10:03:30 a1
as s1 10:04:00 a2 spec-flow:code-review-strict 2
as s1 10:05:00 a3 gp
ws s1 10:08:00 perm
up s1 10:06:00 2 completed
ae s1 10:10:00 a2
we s1 10:11:00 perm
te s1 10:12:00
ts s1 10:13:00 p2
cr s1 10:14:00 9 "Later"
as s1 10:15:00 a4 gp; ae s1 10:16:00 a4
ae s1 10:20:00 a3
up s2 10:15:00 8 in_progress
ts s2 10:15:30 p3; te s2 10:16:00; te s2 10:17:30
ws s2 10:18:00 perm; ts s2 10:19:00 p4
pg "$P"
ok clip-exit "$rc:$err" "0:"
CLIPPAGE=$pgx; CLIPOUT=$out
ok clip-figs "$(figs)" "orchestrator=480 working=420 review=360 total=1260 wall=600 agent-running=480"
ok clip-notes "$(notes)" ""
ok clip-clarify "$(rowc Clarify)" "open=60;working=0;review=0;rounds="
ok clip-build "$(rowc "Build it")" "open=270;working=120;review=360;rounds=3 rounds"
ok clip-text "$(rowt Clarify)#$(rowt "Build it")" "1m 0s|||#4m 30s|2m 0s|6m 0s|3 rounds"
ok clip-rows "$(rows)" "Planning:Clarify|Build:Build it"
# 14, 28: the bars of the rows, and the orchestrator lane.
ok clip-bars-clarify "$(tbars Clarify)" "seg 10:00:10-10:01:10"
ok clip-bars-build "$(tbars "Build it")" "seg 10:01:30-10:06:00;run write 10:01:30-10:03:30;run review 10:04:00-10:10:00"
ok clip-lane "$(lbars)" "wait 10:08:00-10:10:00;work 10:00:00-10:08:00"
ok clip-lane-work "$(lanesum work)" 480
ok clip-lane-wait "$(lanesum wait)" 120
has clip-lane-tip "$pgx" 'title="Waiting on the owner, 2026-03-01 10:08:00 to 2026-03-01 10:10:00 UTC, 2m 0s"'
ok clip-ticks "$(ticks)" "10:00 10:02 10:04 10:06 10:08 10:10"
has clip-lede "$pgx" '<time datetime="2026-03-01T10:10:00Z">2026-03-01 10:10:00 UTC</time>'

# 5, 6, 11: the path, the default folder and the file name.
ok path-printed "$out" "$DATA/charts/proj-x-20260301T100000Z.html"
ok path-lines "$(printf '%s\n' "$out" | wc -l | tr -d ' ')" 1
ok path-exists "$([ -f "$out" ] && echo yes)" yes
# 4, 12: the same log gives the same file, and a rerun replaces it.
cp "$out" "$T/first.html"; pg "$P"; ok same-path "$out" "$DATA/charts/proj-x-20260301T100000Z.html"
ok same-file "$(cmp -s "$out" "$T/first.html" && echo same)" same
ok one-file "$(ls -A "$DATA/charts" | wc -l | tr -d ' ')" 1
pg "$P/"; ok trailing-slash "$rc:$out" "0:$DATA/charts/proj-x-20260301T100000Z.html"
# 3, 34, 35: self-contained, UTC times, theme and narrow rules.
for bad in 'http:' 'https:' 'src=' 'href=' 'url(' '@import' 'fetch' 'eval' 'innerHTML'; do hasnt "selfcontained $bad" "$CLIPPAGE" "$bad"; done
# The one inline script is the only script the policy allows, by its hash.
jsof() { printf '%s\n' "$1" | awk '/<script>/{f=1; sub(/.*<script>/,"")} f{ if (/<\/script>/){ sub(/<\/script>.*/,""); printf "%s", $0; exit } print }'; }
hash=$(jsof "$CLIPPAGE" | openssl dgst -sha256 -binary | base64)
has csp "$CLIPPAGE" "<meta http-equiv=\"Content-Security-Policy\" content=\"default-src 'none'; style-src 'unsafe-inline'; script-src 'sha256-$hash'\">"
hasnt csp-inline "$CLIPPAGE" "script-src 'unsafe-inline'"
ok csp-one "$(printf '%s\n' "$CLIPPAGE" | grep -c 'Content-Security-Policy')" 1
ok times "$(printf '%s\n' "$CLIPPAGE" | grep -o '<time[^>]*>' | grep -vc ' datetime="[0-9]*-[0-9]*-[0-9]*T[0-9:]*Z"')" 0
ok times-text "$(printf '%s\n' "$CLIPPAGE" | grep -o '<time[^>]*>[^<]*' | grep -v 'class="tick' | grep -vc 'Z">[0-9-]* [0-9:]* UTC$')" 0
has utc "$CLIPPAGE" "Times are in UTC."
has utc-key "$CLIPPAGE" '<span id="tz-key">Times in UTC</span>'
ok scripts "$(printf '%s\n' "$CLIPPAGE" | grep -o '<script' | wc -l | tr -d ' '):$(printf '%s\n' "$CLIPPAGE" | grep -c '<script>')" 1:1
has local-time "$CLIPPAGE" 'toLocaleString'
hasnt script-data "$(jsof "$CLIPPAGE")" "Build it"
has dark "$CLIPPAGE" "@media (prefers-color-scheme: dark)"
has narrow "$CLIPPAGE" "@media (max-width: 600px)"
narrowcss=$(printf '%s\n' "$CLIPPAGE" | sed -n '/@media (max-width: 600px)/,/^}/p')
has narrow-label "$narrowcss" '.lbl { grid-column: 1 / -1;'
has narrow-scroll "$CLIPPAGE" '.scroll { overflow-x: auto; }'
has hatch "$CLIPPAGE" '.open::after'
has review-stripe "$CLIPPAGE" '.review { background: var(--review) linear-gradient'
# Without openssl the page has no script, and the policy allows none.
mkdir -p "$T/noossl"; printf '#!/bin/sh\nexit 1\n' > "$T/noossl/openssl"; chmod +x "$T/noossl/openssl"
PATH=$T/noossl:$PATH pg "$P"
hasnt noossl-script "$pgx" '<script'
has noossl-csp "$pgx" "script-src 'none'"
# 10, 12, 15, 16: one script holds the time code, then the zoom code.
CLIPJS=$(jsof "$CLIPPAGE")
ok one-script "$(printf '%s\n' "$CLIPPAGE" | grep -o '<script' | wc -l | tr -d ' '):$(printf '%s\n' "$CLIPPAGE" | grep -c "script-src 'sha256-")" 1:1
ok order "$(printf '%s\n' "$CLIPJS" | awk '/tz-lede/{a=NR} /"ovrow"/{if(!b)b=NR} END{print (a && b && a < b) ? "time-first" : "wrong"}')" time-first
ok script-ascii "$(printf '%s' "$CLIPJS" | LC_ALL=C tr -d '\0-\177' | wc -c | tr -d ' ')" 0
for bad in localStorage sessionStorage indexedDB cookie; do hasnt "script-plain $bad" "$CLIPJS" "$bad"; done
for bad in location history; do ok "script-plain $bad" "$(printf '%s\n' "$CLIPJS" | grep -cw "$bad")" 0; done
# "Build it" is a fixture title, so it proves that no log data reaches the script.
hasnt script-plain-title "$CLIPJS" 'Build it'
if command -v node >/dev/null; then
  printf '%s\n' "$CLIPJS" > "$T/page.js"
  ok node-check "$(node --check "$T/page.js" 2>&1; echo $?)" 0
fi
has hint-text "$CLIPJS" 'To zoom in on a time, pinch, turn the wheel with Ctrl held, or double-click. Drag the chart, or the frame in the overview, to move.'
for w in '"Overview"' '"Zoom out"' '"Zoom in"' '"Show the whole run"' '"Part of the run in view"' 'ph-major'; do has "script-has $w" "$CLIPJS" "$w"; done
# 11: no script and no zoom code without openssl.
PATH=$T/noossl:$PATH pg "$P"
for w in Overview 'Zoom out' 'Part of the run in view' 'To zoom in on a time'; do hasnt "noossl-zoom $w" "$pgx" "$w"; done
# 14: a missing zoom file stops the page, with or without openssl.
cp -R "$R/scripts" "$T/sc"; rm "$T/sc/progress-zoom.js"
for mode in with without; do
  rm -rf "$DATA/charts"
  if [ $mode = with ]; then rc=0; out=$(CLAUDE_PLUGIN_DATA=$DATA HOME=$T/home bash "$T/sc/progress-chart-html.sh" "$P" 2>&1 >/dev/null); rc=$?
  else out=$(PATH=$T/noossl:$PATH CLAUDE_PLUGIN_DATA=$DATA HOME=$T/home bash "$T/sc/progress-chart-html.sh" "$P" 2>&1 >/dev/null); rc=$?; fi
  ok "nozoomfile-$mode" "$rc:$out" "2:progress-chart-html: progress-zoom.js is missing"
  ok "nozoomfile-$mode-page" "$(ls "$DATA/charts" 2>/dev/null | wc -l | tr -d ' ')" 0
done
rm -rf "$T/sc"
# 17: the strip's CSS.
pg "$P"
has css-ovrow "$pgx" '.ovrow { --lbl: 14rem; --tnote: 10rem; position: sticky; bottom: 0;'
narrowcss=$(printf '%s\n' "$pgx" | sed -n '/@media (max-width: 600px)/,/^}/p')
has css-ov-narrow "$narrowcss" '.ov { grid-column: 1; }'
has css-ovtick-narrow "$narrowcss" '.ov-axis .tick:nth-child(even) { display: none; }'
# 18: the README has no planned block and no marker in the page section.
ok readme-planned "$(grep -c '^Planned:' "$R/README.md")" 0
ok readme-notbuilt "$(awk '/^#+ /{s=0} /^#### HTML progress page/{s=1} s&&/Not built/' "$R/README.md" | wc -l | tr -d ' ')" 0
hasnt readme-only-converts "$(cat "$R/README.md")" "The page's one inline script only converts times"

# 33: no agent call description, no project path, the folder name.
hasnt path-leak "$CLIPPAGE" "$P"; hasnt path-leak2 "$CLIPPAGE" "$T/work"; has folder-name "$CLIPPAGE" "proj-x"
# 36: the template.
ok template "$(awk '/^## /{s=($0=="## Progress log")} s&&/^- Progress chart folder:/' "$R/PROFILE-TEMPLATE.md" | wc -l | tr -d ' ')" 1

# 25: one copy of the shared code, and the same figures as the Mermaid chart.
for f in union without side session segs bars clean dur secs stamp tk; do
  ok "def-$f-once" "$(grep -cE "^def $f[:(]" "$R/scripts/progress-read.jq")" 1
  ok "def-$f-html" "$(grep -cE "def $f[:(]" "$S")" 0
  ok "def-$f-mermaid" "$(grep -cE "def $f[:(]" "$M")" 0
done
for f in "$S" "$M"; do
  ok "lib-$f" "$(grep -c 'progress-lib.sh' "$f")" 1
  ok "include-$f" "$(grep -c 'include "progress-read"' "$f")" 1
done
fresh fig
ts s1 10:00:00 p1
cr s1 10:00:00 1 "Clarify" "$C"; up s1 10:00:05 1 in_progress
as s1 10:00:10 a1 gp 1; as s1 10:00:10 a2 gp 1; ae s1 10:05:10 a1; ae s1 10:05:10 a2
as s1 10:01:00 a3 spec-flow:code-review-strict 1; ae s1 10:02:00 a3
te s1 10:05:10
pg "$P"
mm=$(CLAUDE_PLUGIN_DATA=$DATA bash "$M" "$P")
for pair in "Orchestrator:orchestrator" "Working:working" "Review:review" "Total:total"; do
  ok "same-${pair#*:}" "$(figtxt "${pair#*:}")" "$(printf '%s\n' "$mm" | sed -n "s/^- ${pair%:*}: //p")"
done
ok fig-figs "$(figs)" "orchestrator=310 working=600 review=60 total=970 wall=310 agent-running=300"
# 23: parallel agents add up, and count once for the agent running figure.
ok parallel "$(figtxt working):$(figtxt agent-running)" "10m 0s:5m 0s"

# 13, 24: the run ends at its last tagged line, and an agent_call of an agent on a row counts.
fresh last
cr s1 10:00:00 1 "Clarify" "$C"; up s1 10:00:10 1 in_progress; up s1 10:00:30 1 completed
as s1 10:01:00 a1 spec-flow:coding 1; ae s1 10:02:00 a1
call s1 10:02:30 a1 SECRETDESC
cr s1 10:02:40 2 "Plain"; as s1 10:03:00 a2 gp 2; ae s1 10:04:00 a2
up s1 10:05:00 2 completed
pg "$P"
ok last-figs "$(figs)" "orchestrator= working=60 review=0 total= wall=150 agent-running=60"
hasnt secret "$pgx" SECRETDESC

# 24: an open agent run with no row starts at the end of the run, so it counts, and the page says so.
fresh bound
ts s1 10:00:00 p1
cr s1 10:00:00 1 "Clarify" "$C"; up s1 10:00:10 1 in_progress; up s1 10:01:00 1 completed
as s1 10:01:00 a1 gp
te s1 10:02:00
pg "$P"
ok bound-notes "$(notes)" "unfinished"
has bound-idle "$pgx" "For an agent run, they can also include idle time."
ok bound-figs "$(figs)" "orchestrator=60 working=0 review=0 total=60 wall=60 agent-running=0"
# An open turn with no agent run gives the note without the idle line.
fresh openturn
ts s1 10:00:00 p1
cr s1 10:00:00 1 "Clarify" "$C"; up s1 10:00:30 1 completed
pg "$P"
ok openturn-notes "$(notes)" "unfinished"
hasnt openturn-idle "$pgx" "idle time"

# 26: the other notes, in the span of the run only.
fresh partial
cr s1 10:00:00 1 "Clarify" "$C"; ts s1 10:00:05 p1; te s1 10:00:20; up s1 10:00:30 1 completed
pg "$P"; ok partial-note "$(notes)" "partial"
fresh approx
ts s1 10:00:00 p1; cr s1 10:00:00 1 "Clarify" "$C"; te s1 10:00:10; te s1 10:00:20; up s1 10:00:30 1 completed
pg "$P"; ok approx-note "$(notes)" "approximate"
fresh waitgap
ts s1 10:00:00 p1; cr s1 10:00:00 1 "Clarify" "$C"; ws s1 10:00:10 perm; up s1 10:00:20 1 completed; te s1 10:00:30
pg "$P"; ok waitgap-note "$(notes)" "approximate"
# 29: an old log has no turn, wait or step.
fresh old
cr s1 10:00:00 1 "Clarify" "$C"; up s1 10:00:10 1 in_progress; up s1 10:01:10 1 completed
cr s1 10:01:20 2 "Build" "$B"; up s1 10:01:20 2 in_progress
as s1 10:00:20 a1 spec-flow:coding 1; ae s1 10:01:00 a1
as s1 10:01:30 a2 spec-flow:code-review-strict 2; ae s1 10:02:00 a2
up s1 10:02:10 2 completed
pg "$P"
ok old-exit "$rc:$err" "0:"
ok old-figs "$(figs)" "orchestrator= working=40 review=30 total= wall=130 agent-running=70"
ok old-notes "$(notes)" "nodata"
ok old-orch "$(figtxt orchestrator):$(figtxt total)" "no data:no data"
has old-lane "$pgx" '<p class="hint" data-lane="none">The log has no turn data.</p>'
hasnt old-lane-row "$pgx" 'data-lane="orchestrator"'

# 14: an open agent run on a row ends at the end of the run, not at its own last line.
fresh ropen
cr s1 10:00:00 1 "Clarify" "$C"; up s1 10:00:10 1 in_progress
cr s1 10:01:00 2 "Build" "$B"; up s1 10:01:00 2 in_progress
as s1 10:02:00 a1 spec-flow:coding 2
call s1 10:02:30 a1 X
up s1 10:03:00 2 completed
cr s1 10:30:00 9 "Later"; up s1 10:30:10 9 completed
pg "$P"
ok ropen-clarify "$(tbars Clarify)" "seg open 10:00:10-10:03:00"
ok ropen-build "$(tbars Build)" "seg 10:01:00-10:03:00;run write open 10:02:00-10:03:00"
has ropen-note "$pgx" 'data-note="open">Open at the end of the run: Clarify, spec-flow:coding.</p>'

# The open note names each item once, in order. Overlapping runs go in sub-lanes.
fresh dup
cr s1 10:00:00 1 "Clarify" "$C"; up s1 10:00:10 1 in_progress
cr s1 10:01:00 2 "Build" "$B"; up s1 10:01:00 2 in_progress
as s1 10:02:00 a1 spec-flow:coding 2; as s1 10:02:10 a2 spec-flow:coding 2; as s1 10:02:20 a3 spec-flow:code-review-strict 2
up s1 10:03:00 2 in_progress
pg "$P"
has dup-note "$pgx" 'data-note="open">Open at the end of the run: Clarify, Build, spec-flow:coding, spec-flow:code-review-strict.</p>'
ok dup-lanes "$(tops Build)" "4 20 36"
ok dup-height "$(trackh Build) $(trackh Clarify)" "56 24"
fresh lanes
cr s1 10:00:00 1 "Clarify" "$C"; up s1 10:00:10 1 in_progress; up s1 10:06:00 1 completed
as s1 10:01:00 a1 spec-flow:coding 1; ae s1 10:03:00 a1
as s1 10:02:00 a2 spec-flow:code-review-strict 1; ae s1 10:04:00 a2
as s1 10:03:30 a3 spec-flow:coding 1; ae s1 10:05:00 a3
as s1 10:05:00 a4 spec-flow:coding 1; ae s1 10:05:30 a4
pg "$P"
ok lanes-tops "$(tops Clarify)" "4 20 4 4"
ok lanes-height "$(trackh Clarify)" 40
# 3 (accessibility): the bars are hidden from screen readers, and the card points to the table.
has aria-tl "$pgx" '<div class="tl" aria-hidden="true">'
has aria-hint "$pgx" 'The table below holds the same figures as text.'

# A task with no status update is not started: no bar, no hatch, a dash, and not in the open note.
fresh nostart
cr s1 10:00:00 1 "Clarify" "$C"; up s1 10:00:10 1 in_progress; up s1 10:01:00 1 completed
cr s1 10:02:00 2 "Never ran" "$B"
cr s1 10:02:10 3 "Ran" "$B"; up s1 10:02:20 3 in_progress; up s1 10:03:00 3 completed
cr s1 10:03:10 4 "Quiet" '{"stage":"review","step":"s7"}'
cr s1 10:03:20 5 "Shared build" '{"stage":"build","step":"s7"}'; up s1 10:03:30 5 in_progress; up s1 10:04:00 5 completed
cr s1 10:04:10 6 "Alone" '{"stage":"report","step":"s8"}'; up s1 10:04:20 6 "" "" '{"round":2}'
cr s1 10:04:30 7 "Open one" '{"stage":"report","step":"s9"}'; up s1 10:04:40 7 in_progress
pg "$P"
ok nostart-bars "$(tbars "Never ran"):$(tbars Ran):$(tbars Alone)" ":seg 10:02:20-10:03:00:"
ok nostart-notes "$(rowtn "Never ran")|$(rowtn Ran)|$(rowtn "Shared build")|$(rowtn Alone)" "not started|40s|30s|not started, 2 rounds"
ok nostart-dash "$(rowc "Never ran")|$(rowc "Shared build")" "open=–;working=0;review=0;rounds=|open=30;working=0;review=0;rounds="
ok zero-blank "$(rowt "Never ran")#$(rowt "Shared build")#$(rowt Ran)" "–|||#30s|||#40s|||"
ok nostart-open-note "$(printf '%s\n' "$pgx" | grep -o 'data-note="open">[^<]*')" 'data-note="open">Open at the end of the run: Open one.'
ok nostart-hatch "$(printf '%s\n' "$pgx" | grep -c 'class="bar seg open"')" 1

# 15, 16: only a task with a stage has a row; the other agents still count in the figures.
fresh rows
cr s1 10:00:00 1 "Clarify" "$C"; up s1 10:00:10 1 in_progress; up s1 10:00:50 1 completed
cr s1 10:01:00 2 "Plain task"; up s1 10:01:00 2 in_progress
cr s1 10:02:00 3 "Build x" "$B"; up s1 10:02:00 3 in_progress; up s1 10:03:00 3 completed
as s1 10:00:20 aX gp; ae s1 10:00:30 aX
as s1 10:01:10 aY gp 2; ae s1 10:01:20 aY
as s1 10:01:30 aZ gp 99; ae s1 10:01:40 aZ
as s1 10:02:10 aR spec-flow:coding 3; ae s1 10:02:40 aR
pg "$P"
ok rows-list "$(rows)" "Planning:Clarify|Build:Build x"
ok rows-build "$(rowc "Build x")" "open=60;working=30;review=0;rounds="
ok rows-clarify "$(rowc Clarify)" "open=40;working=0;review=0;rounds="
ok rows-figs "$(figs)" "orchestrator= working=60 review=0 total= wall=180 agent-running=60"
hasnt rows-plain "$pgx" "Plain task"

# 17: the open time of a row is its segments, not the gap between them.
fresh reopen
cr s1 10:00:00 1 "Clarify" "$C"; up s1 10:00:10 1 in_progress; up s1 10:00:40 1 completed
up s1 10:01:00 1 in_progress; up s1 10:01:20 1 completed
pg "$P"; ok reopen-open "$(rowc Clarify)" "open=50;working=0;review=0;rounds="
# 14: an open segment ends at the end of the run, not at its own last line and not at the last line of the log.
fresh open
cr s1 10:00:00 1 "Clarify" "$C"; up s1 10:00:10 1 in_progress
cr s1 10:01:00 2 "Build" "$B"; up s1 10:01:00 2 in_progress; up s1 10:03:00 2 completed
cr s1 10:30:00 9 "Later"; up s1 10:30:10 9 completed
pg "$P"
ok open-seg "$(rowc Clarify)" "open=170;working=0;review=0;rounds="
ok open-bars "$(tbars Clarify):$(notes)" "seg open 10:00:10-10:03:00:nodata open"
ok open-wall "$(figs)" "orchestrator= working=0 review=0 total= wall=180 agent-running=0"

# 2, 18, 19, 20, 27: shared rows.
fresh shared
cr s1 10:00:00 1 "Clarify" "$C"; up s1 10:00:05 1 in_progress; up s1 10:00:10 1 completed
cr s1 10:00:20 2 "Review it" '{"stage":"review","step":"s1","round":2}'
cr s1 10:00:30 3 "Build y" '{"stage":"build","step":"a"}'
up s1 10:00:30 3 in_progress "Build y2" '{"step":"s1"}'
as s1 10:00:40 a1 spec-flow:coding 3; ae s1 10:01:20 a1
as s1 10:00:50 a2 spec-flow:coding 3; ae s1 10:01:10 a2
up s1 10:01:00 2 in_progress
as s1 10:01:10 a3 spec-flow:code-review-strict 2; ae s1 10:01:50 a3
up s1 10:01:30 3 completed
up s1 10:01:30 2 "" "" '{"round":1}'
up s1 10:02:00 2 completed
cr s1 10:02:10 4 "Report y" '{"stage":"report","step":"s1"}'; up s1 10:02:10 4 in_progress; up s1 10:02:20 4 completed
cr s1 10:03:00 5 "Solo build" '{"stage":"build","step":"s2"}'; up s1 10:03:00 5 in_progress; up s1 10:03:10 5 completed
cr s1 10:03:20 6 "No step" "$B"; up s1 10:03:20 6 in_progress; up s1 10:03:30 6 completed
cr s1 10:03:40 7 "Alpha" '{"stage":"review","step":"s3"}'; up s1 10:03:45 7 "" "" '{"round":3}'
up s1 10:03:45 7 in_progress "Alpha2"
cr s1 10:03:50 8 "Beta" '{"stage":"report","step":"s3"}'
pg "$P"
ok shared-rows "$(rows)" "Planning:Clarify|Build:Build y2|Build:Solo build|Build:No step|Build:Alpha2"
ok shared-s1 "$(rowc "Build y2")" "open=100;working=60;review=40;rounds=2 rounds"
ok shared-solo "$(rowc "Solo build")" "open=10;working=0;review=0;rounds="
ok shared-nostep "$(rowc "No step")" "open=10;working=0;review=0;rounds="
ok shared-s3 "$(rowc Alpha2)" "open=5;working=0;review=0;rounds=3 rounds"
ok shared-wall "$(figs)" "orchestrator= working=60 review=40 total= wall=230 agent-running=70"
# 21: the groups.
fresh groups
cr s1 10:00:00 1 "Clarify" "$C"
cr s1 10:00:10 2 "Plan" '{"stage":"plan","step":"s9"}'
cr s1 10:00:20 3 "Hand over" '{"stage":"hand-over"}'
cr s1 10:00:30 4 "Build step" "$B"
cr s1 10:00:40 5 "Late hand over" '{"stage":"hand-over"}'
cr s1 10:00:50 7 "Build seven" '{"stage":"build","step":"s9"}'
pg "$P"
ok groups-rows "$(rows)" "Planning:Clarify|Planning:Build seven|Planning:Hand over|Build:Build step|Build:Late hand over"
ok groups-headers "$(grps)" 2
fresh feature
cr s1 10:00:00 1 "Clarify" "$C"; cr s1 10:00:10 2 "Specify" '{"stage":"specify"}'; cr s1 10:00:20 3 "Hand over" '{"stage":"hand-over"}'
pg "$P"
ok feature-rows "$(rows)" "Planning:Clarify|Planning:Specify|Planning:Hand over"
ok feature-headers "$(grps)" 1
hasnt feature-build "$pgx" '<th colspan="5">Build'
# 2: the latest step wins.
fresh merge
cr s1 10:00:00 1 "Clarify" "$C"
cr s1 10:00:10 2 "One" '{"stage":"build","step":"a"}'; up s1 10:00:20 2 in_progress "" '{"step":"b"}'
cr s1 10:00:30 3 "Two" '{"stage":"build","step":"b"}'
pg "$P"; ok merge-rows "$(rows)" "Planning:Clarify|Build:One"

# Phase rules: ph marks a row with a dotted rule. phs: each timeline row as title:ph or title:-.
phs() { printf '%s\n' "$pgx" | grep -o '<div class="tl-row[ a-z]*" data-trow="[^"]*"' \
  | sed -E 's/<div class="tl-row ph" data-trow="(.*)"/\1:ph/; s/<div class="tl-row" data-trow="(.*)"/\1:-/' | paste -sd'|' -; }
st() { printf '{"stage":"%s"}' "$1"; }
# 1, 5, 6, 7: the chain of Planning, the Build rows, the headings and the lane.
fresh phase
ts s1 10:00:00 p1
cr s1 10:00:00 1 "clarify" "$(st clarify)"
for x in "2 specify" "3 review-spec" "4 design" "5 review-design" "6 plan" "7 review-plan" "8 hand-over"; do cr s1 10:0${x% *}:00 "${x% *}" "${x#* }" "$(st "${x#* }")"; done
cr s1 10:09:00 9 "b1" "$B"; cr s1 10:10:00 10 "b2" "$B"; cr s1 10:11:00 11 "b3" '{"stage":"report","step":"s1"}'
te s1 10:12:00
pg "$P"
ok phase-rows "$(phs)" "clarify:-|specify:ph|review-spec:-|design:ph|review-design:-|plan:ph|review-plan:-|hand-over:ph|b1:-|b2:ph|b3:ph"
ok phase-major "$(printf '%s\n' "$pgx" | grep -o '<div class="tl-grp[^"]*">[A-Za-z]*' | paste -sd'|' -)" '<div class="tl-grp">Planning|<div class="tl-grp ph-major">Build'
ok phase-lane "$(printf '%s\n' "$pgx" | grep -c 'class="tl-row[^"]*" data-lane="orchestrator"')" 1
ok phase-lane-ph "$(printf '%s\n' "$pgx" | grep -c 'class="tl-row ph" data-lane=')" 0
# 2: a review row stands alone when the stage above is not the one it reviews.
fresh alone
cr s1 10:00:00 1 "clarify" "$C"; cr s1 10:01:00 2 "design" "$(st design)"; cr s1 10:02:00 3 "review-plan" "$(st review-plan)"
cr s1 10:03:00 4 "review-spec" "$(st review-spec)"
pg "$P"; ok alone-rows "$(phs)" "clarify:-|design:ph|review-plan:ph|review-spec:ph"
fresh alone2
cr s1 10:00:00 1 "clarify" "$C"; cr s1 10:01:00 2 "review-spec" "$(st review-spec)"
pg "$P"; ok alone2-rows "$(phs)" "clarify:-|review-spec:ph"
# 3: the stage decides, not the title.
fresh title
cr s1 10:00:00 1 "clarify" "$C"; cr s1 10:01:00 2 "Specify" "$(st specify)"
cr s1 10:02:00 3 "Review the spec" "$(st specify)"; cr s1 10:03:00 4 "Specify" "$(st review-spec)"
pg "$P"; ok title-rows "$(phs)" "clarify:-|Specify:ph|Review the spec:ph|Specify:-"
# 4: a shared row takes the stage of the task created first.
fresh sharedph
cr s1 10:00:00 1 "clarify" "$C"; cr s1 10:01:00 2 "specify" "$(st specify)"
cr s1 10:02:00 3 "first" '{"stage":"review-spec","step":"s5"}'; cr s1 10:03:00 4 "second" '{"stage":"plan","step":"s5"}'
cr s1 10:04:00 5 "late" "$(st plan)"
pg "$P"; ok sharedph-rows "$(phs)" "clarify:-|specify:ph|first:-|late:ph"
fresh sharedph2
cr s1 10:00:00 1 "clarify" "$C"; cr s1 10:01:00 2 "specify" "$(st specify)"
cr s1 10:02:00 3 "first" '{"stage":"plan","step":"s5"}'; cr s1 10:03:00 4 "second" '{"stage":"review-spec","step":"s5"}'
pg "$P"; ok sharedph2-rows "$(phs)" "clarify:-|specify:ph|first:ph"
fresh sharedph3
cr s1 10:00:00 1 "clarify" "$C"; cr s1 10:01:00 2 "specify" "$(st specify)"
cr s1 10:02:00 3 "first" '{"stage":"review-spec","step":"s5"}'; cr s1 10:03:00 4 "second" '{"stage":"build","step":"s5"}'
pg "$P"; ok sharedph3-rows "$(phs)" "clarify:-|specify:ph|second:-"
# 6: no Build heading, no ph-major.
fresh nobuild
cr s1 10:00:00 1 "clarify" "$C"; cr s1 10:01:00 2 "specify" "$(st specify)"
pg "$P"; ok nobuild-rows "$(phs)" "clarify:-|specify:ph"
hasnt nobuild-major "$pgx" 'class="tl-grp ph-major"'
hasnt nobuild-head "$pgx" '<div class="tl-grp">Build'
# 8, 11: the rules and the sticky axis need no script.
fresh phase2
cr s1 10:00:00 1 "clarify" "$C"; cr s1 10:01:00 2 "specify" "$(st specify)"; cr s1 10:02:00 3 "b1" "$B"; cr s1 10:03:00 4 "b2" "$B"
PATH=$T/noossl:$PATH pg "$P"
hasnt noscript-script "$pgx" '<script'
ok noscript-rows "$(phs)" "clarify:-|specify:ph|b1:-|b2:ph"
has noscript-major "$pgx" '<div class="tl-grp ph-major">Build'
has noscript-sticky "$pgx" '.tl-axis { position: sticky; top: 0;'
has noscript-rule "$pgx" '.tl-row.ph { border-top: 1px dotted var(--rule); }'
# 9: the CSS.
pg "$P"
ok css-rule-vars "$(printf '%s\n' "$pgx" | grep -c '^ *--rule: #')" 2
ok css-rule-dark "$(printf '%s\n' "$pgx" | sed -n '/prefers-color-scheme: dark/,/^}/p' | grep -c -- '--rule:')" 1
has css-major "$pgx" '.tl-grp.ph-major { margin-top: 12px; padding-top: 10px; border-top: 2px dotted var(--rule); }'
has css-ph "$pgx" '.tl-row.ph { border-top: 1px dotted var(--rule); }'
has css-sticky "$pgx" '.tl-axis { position: sticky; top: 0; z-index: 2; background: var(--panel); border-bottom: 1px solid var(--line); }'
hasnt css-color-mix "$pgx" 'color-mix'
has css-narrow-ticks "$(printf '%s\n' "$pgx" | sed -n '/@media (max-width: 600px)/,/^}/p')" '.tl:not(.zoomed) .tl-axis .tick:nth-child(even) { display: none; }'

# 45: a zero-length run.
fresh zero
cr s1 10:00:00 1 "Clarify" "$C"
PROJ=/other/place cr s2 10:00:30 1 "Other" "$C"
cr s3 11:00:00 9 "Later session"
pg "$P"
ok zero-exit "$rc:$err" "0:"
ok zero-figs "$(figs)" "orchestrator= working=0 review=0 total= wall=0 agent-running=0"
ok zero-row "$(rowc Clarify)" "open=–;working=0;review=0;rounds="
fresh zero2
cr s1 10:00:00 1 "Clarify" "$C"; as s1 10:00:00 a1 gp 1; ae s1 10:00:00 a1
pg "$P"
ok zero-ticks "$(ticks):$(tickdt)" "10:00:00:2026-03-01T10:00:00Z"
ok zero2 "$rc:$err:$(figs)" "0::orchestrator= working=0 review=0 total= wall=0 agent-running=0"
has zero-bar "$pgx" 'style="left:0%;width:0%;top:4px;transform:none"'

# 46: a run over days, and the tick step on spans of any length.
fresh days
cr s1 2026-03-01T22:00:00 1 "Clarify" "$C"; up s1 2026-03-01T22:00:10 1 in_progress; up s1 2026-03-02T03:00:00 1 completed
pg "$P"
ok days-ticks "$(ticks)" "03-01 22:00 03-01 23:00 03-02 00:00 03-02 01:00 03-02 02:00 03-02 03:00"
ok days-tickdt "$(tickdt | cut -d' ' -f1-2)" "2026-03-01T22:00:00Z 2026-03-01T23:00:00Z"
has days-title "$pgx" 'title="Clarify, 2026-03-01 22:00:10 to 2026-03-02 03:00:00 UTC, 4h 59m 50s"'
for e in 2026-03-01T10:00:30 2026-03-01T10:07:00 2026-03-01T11:01:00 2026-03-01T13:00:00 2026-03-02T06:00:00 \
    2026-03-03T16:00:00 2026-03-11T10:00:00 2026-04-10T10:00:00 2026-06-20T10:00:00; do
  fresh span; cr s1 10:00:00 1 "Clarify" "$C"; up s1 "$e" 1 completed; pg "$P"
  n=$(tickdt | wc -w | tr -d ' ')
  ok "ticks-$e" "$([ "$n" -ge 1 ] && [ "$n" -le 8 ] && echo fit)" fit
done

# 32: escaping.
fresh esc
cr s1 10:00:00 1 "<script>alert(1)</script> & \"q\" 'x'
line" "$C"
pg "$P"
has esc-text "$pgx" '&lt;script&gt;alert(1)&lt;/script&gt; &amp; &quot;q&quot; &#39;x&#39; line</td>'
has esc-title "$pgx" 'title="&lt;script&gt;alert(1)&lt;/script&gt; &amp; &quot;q&quot; &#39;x&#39; line"'
hasnt esc-raw "$pgx" '<script>alert'
ok esc-scripts "$(printf '%s\n' "$pgx" | grep -o '<script' | wc -l | tr -d ' ')" 1

# 7, 8, 9, 10: the folder line.
fresh folder
cr s1 10:00:00 1 "Clarify" "$C"
prof() { printf '%s\n' "$@" > "$P/.claude/agent-profile.md"; }
isin() { ok "$1" "$rc:$(dirname "$out")" "0:$2"; }
prof "- progress chart folder: $T/bad1" "  - Progress chart folder: $T/bad2" "- Progress chart folder: " "- Progress chart folder:$T/bad3" "-Progress chart folder: $T/bad4"
pg "$P"; isin match-ignored "$DATA/charts"
prof "- progress chart folder: $T/bad1" "- Progress chart folder:    $T/good   " "text"
pg "$P"; isin match-good "$T/good"
ok match-no-bad "$(ls "$T" | grep -c '^bad')" 0
prof "- Progress chart folder: $T/abs"; pg "$P"; isin abs "$T/abs"
prof "- Progress chart folder: ~/x"; pg "$P"; isin tilde "$T/home/x"
prof "- Progress chart folder: ~"; pg "$P"; isin tilde-alone "$T/home"
prof "- Progress chart folder: rel/dir"; pg "$P"; isin relative "$P/rel/dir"
prof "- Progress chart folder: $T/same" "x" "- Progress chart folder: $T/same  "; pg "$P"; isin same-twice "$T/same"
prof "- Progress chart folder: $T/diff1" "- Progress chart folder: $T/diff2"; pg "$P"
ok two-rc "$rc:$out" "2:"
has two-names "$err" "$T/diff1"; has two-names2 "$err" "$T/diff2"
ok two-nopage "$(ls "$T" | grep -c '^diff')" 0
prof "- Progress chart folder: ~other/x"; pg "$P"; ok tilde-name "$rc:$out" "2:"
echo x > "$T/afile"; prof "- Progress chart folder: $T/afile/sub"; pg "$P"
ok under-file "$rc:$out" "2:"; has under-file-err "$err" "cannot make the folder"
mkdir "$T/ro"; chmod 555 "$T/ro"; prof "- Progress chart folder: $T/ro"; pg "$P"
[ "$(id -u)" = 0 ] || ok read-only "$rc:$out:$(ls -A "$T/ro" | wc -l | tr -d ' ')" "2::0"
chmod 755 "$T/ro"
# .spec-flow/ wins over .claude/.
mkdir "$P/.spec-flow"; echo "- Progress chart folder: $T/new" > "$P/.spec-flow/agent-profile.md"
prof "- Progress chart folder: $T/old"; pg "$P"; isin new-path-wins "$T/new"
rm -r "$P/.spec-flow"; pg "$P"; isin old-path-fallback "$T/old"
rm -f "$P/.claude/agent-profile.md"

# 11: the file name, and two projects with one name.
fresh names
PROJ="$T/work/we ird.name+x" cr s1 10:00:00 1 "Clarify" "$C"
PROJ="$T/work/caf$(printf '\303\251')x" cr s1 10:00:00 1 "Clarify" "$C"
PROJ="$T/a/same" cr s1 10:00:00 1 "Clarify" "$C"
PROJ="$T/b/same" cr s1 10:05:07 1 "Clarify" "$C"
pg "$T/work/we ird.name+x"; ok name-odd "$out" "$DATA/charts/we-ird-name-x-20260301T100000Z.html"
pg "$T/work/caf$(printf '\303\251')x"; ok name-utf8 "$out" "$DATA/charts/caf-x-20260301T100000Z.html"
pg "$T/a/same"; pg "$T/b/same"; ok name-same "$(ls "$DATA/charts" | grep '^same-' | paste -sd' ' -)" "same-20260301T100000Z.html same-20260301T100507Z.html"

# 30, 31: no run, bad call.
fresh noclarify; cr s1 10:00:00 1 "X"; pg "$P"; ok no-clarify "$rc:$out:$(ls "$DATA" | grep -c charts)" "3::0"
fresh noproj; PROJ=/other/place cr s1 10:00:00 1 "X" "$C"; pg "$P"; ok no-project "$rc:$out" "3:"
DATA=$T/missing; pg "$P"; ok no-log "$rc:$out" "3:"
pg; ok no-arg "$rc:$out" "2:"
pg ""; ok empty-arg "$rc:$out" "2:"
fresh nojq; cr s1 10:00:00 1 "X" "$C"
mkdir "$T/bin"; ln -s "$(command -v bash)" "$T/bin/bash"; ln -s "$(command -v cat)" "$T/bin/cat"
o=$(PATH=$T/bin CLAUDE_PLUGIN_DATA=$DATA "$T/bin/bash" "$S" "$P" 2>&1); ok no-jq "$?:$o" "2:progress-chart-html: jq is not installed"
ok no-jq-page "$(ls "$DATA" | grep -c charts)" 0

# Chosen sessions: the planning session in one config folder, the build session in another.
export VIBE_HOME=$T/novibe
unset CLAUDE_CONFIG_DIR CLAUDE_CODE_PLUGIN_CACHE_DIR
H=$T/home; ID=data/spec-flow-spec-flow
A=$H/.claude/plugins/$ID; W=$H/.claude-work/plugins/$ID; X=$T/cfg-x
# pgc <ids>: pg for project $P with an empty data folder, so the logs come from the config folders.
pgc() { fresh empty; pg "$P" "$@"; }
# one <name>: the error is one line, and no page is written.
one() { ok "$1-lines" "$(printf '%s\n' "$err" | wc -l | tr -d ' ')" 1; ok "$1-out" "$out" ""; }
mkdir -p "$A/progress" "$W/progress" "$X/plugins/$ID/progress"
DATA=$A
ts plan 09:59:00 p0; cr plan 10:00:00 1 "Clarify" "$C"; up plan 10:00:00 1 in_progress; up plan 10:01:00 1 completed; te plan 10:01:30
cr other 10:30:00 1 "Other run" "$C"; up other 10:30:00 1 in_progress; up other 10:31:00 1 completed
DATA=$W
cr build 11:00:00 1 "Build s1" "$B"; up build 11:00:00 1 in_progress; as build 11:00:00 b1 gp 1; ae build 11:02:00 b1; up build 11:03:00 1 completed
# A build session alone, with no clarify task.
fresh latest; cr s1 10:00:00 1 "Build alone" "$B"; up s1 10:00:00 1 in_progress; up s1 10:02:00 1 completed
pg "$P"; ok latest-exit "$rc:$err" "0:"; ok latest-rows "$(rows)" "Build:Build alone"
ok latest-name "$out" "$DATA/charts/proj-x-20260301T100000Z.html"
pgc build
ok alone-exit "$rc:$err" "0:"; ok alone-rows "$(rows)" "Build:Build s1"
ok alone-wall "$(figtxt wall)" "3m 0s"
ok alone-name "$out" "$DATA/charts/proj-x-20260301T110000Z-sessions.html"
# Both sessions, from two config folders. The third session stays out, and the run starts at the first stage task.
pgc plan build
ok two-exit "$rc:$err" "0:"; ok two-rows "$(rows)" "Planning:Clarify|Build:Build s1"
ok two-wall "$(figtxt wall)" "1h 3m 0s"
has two-sessions "$pgx" "2 sessions in the span"
hasnt two-other "$pgx" "Other run"
TWO=$pgx
pgc plan build plan missing
ok again-exit "$rc:$err" "0:"; ok again-same "$pgx" "$TWO"
ln -s .claude "$H/.claude-link"; pgc plan build; ok linked-same "$pgx" "$TWO"; rm "$H/.claude-link"
# A backup copy of a config folder counts once, also when it is older and shorter, or longer.
cp -R "$H/.claude" "$H/.claude-bak"; pgc plan build; ok copy-same "$pgx" "$TWO"
head -n 3 "$W/progress/build.jsonl" > "$H/.claude-bak/plugins/$ID/progress/build.jsonl"
rm -r "$H/.claude-bak/plugins/$ID/progress/plan.jsonl"; mv "$H/.claude-bak" "$H/.claude-zbak"
pgc plan build; ok short-copy-same "$pgx" "$TWO"
mv "$H/.claude-zbak" "$H/.claude-bak"
# The longest copy counts, wherever it is.
cp "$W/progress/build.jsonl" "$T/build.full"; head -n 2 "$T/build.full" > "$W/progress/build.jsonl"
mkdir -p "$H/.claude-z/plugins/$ID/progress"; cp "$T/build.full" "$H/.claude-z/plugins/$ID/progress/build.jsonl"
pgc plan build; ok long-copy-same "$pgx" "$TWO"
cp "$T/build.full" "$W/progress/build.jsonl"; rm -rf "$H/.claude-bak" "$H/.claude-z"
# A session with a log in the data folder and in a config folder charts both files.
fresh split; up build 11:04:00 1 in_progress; up build 11:05:00 1 completed
pg "$P" build; ok split-row "$(rowc "Build s1")" "open=240;working=120;review=0;rounds="
# A config folder with another name needs CLAUDE_CONFIG_DIR.
DATA=$X/plugins/$ID; cr far 12:00:00 1 "Far" "$B"
pgc far; ok far-unset "$rc" 3
CLAUDE_CONFIG_DIR=$X pgc far; ok far-set "$rc:$(rows)" "0:Build:Far"
CLAUDE_CODE_PLUGIN_CACHE_DIR=$X/plugins pgc far; ok cache-set "$rc:$(rows)" "0:Build:Far"
CLAUDE_CODE_PLUGIN_CACHE_DIR=$X/plugins pgc build; ok cache-only "$rc" 3
# One feature session gives the same page with its id as without.
fresh one; cr s1 10:00:00 1 "Clarify" "$C"; up s1 10:00:00 1 in_progress; up s1 10:01:00 1 completed
pg "$P"; whole=$pgx wout=$out; pg "$P" s1; ok one-same "$rc:$pgx" "0:$whole"
ok own-name "$out" "${wout%.html}-sessions.html"; ok own-keeps "$([ -f "$wout" ] && echo yes)" yes
# Errors: one line on stderr, and no page.
pgc nothing; ok none-exit "$rc" 3; one none; has none-err "$err" "no log file of the chosen sessions"
DATA=$A; te idle 10:00:00
pgc idle; ok unstaged-exit "$rc" 3; one unstaged; has unstaged-err "$err" "no stage task in the chosen sessions"
pgc plan '../x'; ok bad-id-exit "$rc" 2; one bad-id; has bad-id-err "$err" "not a session id"
pgc $'a\nb'; ok newline-id-exit "$rc" 2; one newline-id
pgc ''; ok empty-id-exit "$rc" 2; one empty-id
if [ "$(id -u)" != 0 ]; then
  chmod 000 "$A/progress/plan.jsonl"; pgc plan build; ok locked-exit "$rc" 2; one locked; has locked-err "$err" "cannot read"
  # Without ids, an unreadable log still says so.
  fresh unread; cr s1 10:00:00 1 "Clarify" "$C"; cr s2 10:00:00 1 "X"; chmod 000 "$DATA/progress/s2.jsonl"
  pg "$P"; has unread-err "$err" "s2.jsonl"; chmod 644 "$DATA/progress/s2.jsonl"
  chmod 644 "$A/progress/plan.jsonl"
  chmod 000 "$W/progress"; pgc plan build; ok shut-exit "$rc" 2; one shut; has shut-err "$err" "cannot enter"
  chmod 755 "$W/progress"
fi
# A jq failure keeps the first line that jq printed.
mkdir -p "$T/badjq"; printf '#!/bin/sh\ncase " $* " in *" -nRr "*) cat >/dev/null; echo "jq: boom" >&2; echo more >&2; exit 5 ;; esac\nexec %s "$@"\n' "$(command -v jq)" > "$T/badjq/jq"; chmod +x "$T/badjq/jq"
fresh bad; cr s1 10:00:00 1 "Clarify" "$C"
PATH=$T/badjq:$PATH pg "$P"; ok jq-fail "$rc:$out:$err" "2::progress-chart-html: jq failed: jq: boom"
# A jq warning on a good run stays out of the page and its name, and no temporary file is left.
printf '#!/bin/sh\ncase " $* " in *" -nRr "*) echo "jq: warning" >&2 ;; esac\nexec %s "$@"\n' "$(command -v jq)" > "$T/badjq/jq"
mkdir "$T/tmpdir"; PATH=$T/badjq:$PATH TMPDIR=$T/tmpdir pg "$P"
ok jq-warn "$rc:$out" "0:$DATA/charts/proj-x-20260301T100000Z.html"; hasnt jq-warn-page "$pgx" "jq: warning"
ok jq-warn-tmp "$(ls -A "$T/tmpdir")" ""

# A log in a Vibe data folder, with no CLAUDE_PLUGIN_DATA: the page goes to that folder.
V=$T/vibe/plugin-data/abc/spec-flow; mkdir -p "$V/progress"; cp "$A/progress/plan.jsonl" "$V/progress/vibe.jsonl"
vpg() { env -u CLAUDE_PLUGIN_DATA HOME=$T/nohome VIBE_HOME=$T/vibe bash "$S" "$P" "$@" 2>&1; }
o=$(vpg); ok vibe-page "${o%/*}" "$V/charts"
o=$(vpg vibe); ok vibe-session-page "${o%/*}" "$V/charts"

[ $fail = 0 ] && echo ok
exit $fail
