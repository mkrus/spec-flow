#!/bin/bash
# Usage: progress-chart-html.sh <project-folder> [<session-id>...]
# Writes an HTML progress page of the last feature run in the progress log, and prints its path.
# With no feature run in the log, the page holds the latest build.
# With session ids, the page holds those sessions only.
# Exit 0: page written. Exit 3: no log data. Exit 2: bad call, no jq, or a folder that cannot be used.
# Writes nothing on exit 2 or 3.
prog=progress-chart-html
here=${BASH_SOURCE[0]:-$0}
case $here in */*) here=${here%/*} ;; *) here=. ;; esac
. "$here/progress-lib.sh"
proj=${1%/}
[ -n "$proj" ] || fail 2 "usage: progress-chart-html.sh <project-folder> [<session-id>...]"
shift
for id; do
  [[ $id =~ ^[A-Za-z0-9_-]+$ ]] || fail 2 "not a session id: '${id//[[:cntrl:]]/ }'"
done
need_jq
find_data

# The folder: the profile line, else <data>/charts.
prefix='- Progress chart folder: '
profile=$proj/.spec-flow/agent-profile.md
[ -f "$profile" ] || profile=$proj/.claude/agent-profile.md
folder= first=
if [ -f "$profile" ]; then
  while IFS= read -r line || [ -n "$line" ]; do
    case $line in "$prefix"*) ;; *) continue ;; esac
    v=${line#"$prefix"}
    v=${v#"${v%%[![:space:]]*}"}
    v=${v%"${v##*[![:space:]]}"}
    [ -n "$v" ] || continue
    if [ -z "$first" ]; then first=$v
    elif [ "$v" != "$first" ]; then
      fail 2 "two different '- Progress chart folder:' lines in $profile: '$first' and '$v'"
    fi
  done < "$profile"
fi
if [ -n "$first" ]; then
  case $first in
    '~' | '~/'*)
      [ -n "$HOME" ] || fail 2 "HOME is not set, so '$first' cannot expand"
      folder=$HOME${first#'~'} ;;
    '~'*) fail 2 "the folder '$first' is not supported: use ~ or ~/ only" ;;
    /*) folder=$first ;;
    *) folder=$proj/$first ;;
  esac
fi
if [ $# -gt 0 ]; then find_session_files "$proj" "$@"; else find_files "$proj"; fi
[ -n "$first" ] || folder=$data/charts

read -r -d '' css <<'CSS'
:root {
  color-scheme: light dark;
  --bg: #f6f6f4;
  --panel: #ffffff;
  --fg: #1d1d1b;
  --muted: #5f5f5a;
  --line: #dcdcd6;
  --head: #efefea;
  --note: #8a5a00;
  --note-bg: #fdf4e0;
  --write: #2a6fdb;
  --review: #e0701f;
  --seg: #9a9a93;
  --work: #1d1d1b;
  --wait: #d9a21b;
  --rule: #8f8f88;
}
@media (prefers-color-scheme: dark) {
  :root {
    --bg: #161615;
    --panel: #212120;
    --fg: #ecece8;
    --muted: #a5a5a0;
    --line: #3a3a37;
    --head: #2a2a28;
    --note: #f0c36a;
    --note-bg: #332a14;
    --write: #5b9bf2;
    --review: #f0894a;
    --seg: #7c7c76;
    --work: #ecece8;
    --wait: #c4902a;
    --rule: #7a7a74;
  }
}
* { box-sizing: border-box; }
body {
  margin: 0;
  padding: 24px 16px 48px;
  background: var(--bg);
  color: var(--fg);
  font: 15px/1.5 system-ui, -apple-system, "Segoe UI", sans-serif;
}
.page { max-width: 1100px; margin: 0 auto; display: grid; grid-template-columns: minmax(0, 1fr); gap: 20px; }
h1, .big { font-family: ui-serif, Georgia, "Times New Roman", serif; font-weight: 400; }
h1 { margin: 0; font-size: 32px; line-height: 1.15; }
h2 { margin: 0 0 8px; font-size: 17px; font-weight: 600; }
.lede { margin: 6px 0 0; max-width: 70ch; }
.cards { display: grid; grid-template-columns: repeat(auto-fit, minmax(9.5rem, 1fr)); gap: 12px; }
.card, .panel { background: var(--panel); border: 1px solid var(--line); border-radius: 10px; padding: 14px 16px; min-width: 0; }
.card h3 { margin: 0; font-size: 13px; font-weight: 600; color: var(--muted); }
.big { margin-top: 2px; font-size: 28px; line-height: 1.2; white-space: nowrap; }
.big b { font-weight: 400; }
.sub { font-size: 12.5px; color: var(--muted); }
.notes { display: grid; gap: 8px; }
.notes p { margin: 0; max-width: 80ch; }
.notes .note { padding: 8px 12px; border-radius: 8px; background: var(--note-bg); color: var(--note); }
.hint { margin: 0; font-size: 13px; color: var(--muted); max-width: 80ch; }
.scroll { overflow-x: auto; }
table { border-collapse: collapse; width: 100%; font-size: 14px; }
th, td { padding: 7px 10px; border-bottom: 1px solid var(--line); text-align: right; white-space: nowrap; font-variant-numeric: tabular-nums; }
th:first-child, td:first-child { text-align: left; white-space: normal; min-width: 14rem; }
thead th { font-weight: 600; color: var(--muted); }
tr.grp th { background: var(--head); color: var(--fg); text-align: left; font-size: 13px; letter-spacing: .02em; }
.measured ul { margin: 6px 0 0; padding-left: 1.2em; max-width: 80ch; }
.measured li { margin: 4px 0; }
.key { display: flex; flex-wrap: wrap; gap: 6px 18px; margin: 0 0 12px; font-size: 13px; color: var(--muted); }
.key span { display: inline-flex; align-items: center; gap: 6px; }
.sw { position: relative; display: inline-block; width: 20px; height: 10px; border-radius: 2px; overflow: hidden; }
.tl { --lbl: 14rem; --tnote: 10rem; position: relative; }
.tl-row, .tl-axis { display: grid; grid-template-columns: var(--lbl) minmax(0, 1fr) var(--tnote); column-gap: 12px; align-items: center; }
.tl-row { min-height: 30px; }
.tl-grp { margin: 14px 0 2px; font-size: 13px; font-weight: 600; }
.tl-grp.ph-major { margin-top: 12px; padding-top: 10px; border-top: 2px dotted var(--rule); }
.tl-row.ph { border-top: 1px dotted var(--rule); }
.tl-axis { position: sticky; top: 0; z-index: 2; background: var(--panel); border-bottom: 1px solid var(--line); }
.lbl { font-size: 13.5px; overflow-wrap: anywhere; }
.track { position: relative; height: 26px; grid-column: 2; }
.tnote { grid-column: 3; font-size: 12.5px; color: var(--muted); font-variant-numeric: tabular-nums; }
.tl-axis .track { height: 22px; }
.tick { position: absolute; top: 0; transform: translateX(-50%); font-size: 12px; color: var(--muted); white-space: nowrap; font-variant-numeric: tabular-nums; }
.tick.first { transform: none; }
.tick.last { transform: translateX(-100%); }
.grid { position: absolute; top: 24px; bottom: 0; left: calc(var(--lbl) + 12px); right: calc(var(--tnote) + 12px); pointer-events: none; }
.grid i { position: absolute; top: 0; bottom: 0; width: 1px; background: var(--line); }
.bar { position: absolute; top: 50%; transform: translateY(-50%); min-width: 2px; border-radius: 2px; overflow: hidden; }
.seg { height: 6px; background: var(--seg); }
.track .seg { top: 8px; transform: none; }
.run, .work { height: 14px; box-shadow: 0 0 0 1px var(--panel); }
.wait { height: 6px; background: var(--wait); }
.write { background: var(--write); }
.review { background: var(--review) linear-gradient(var(--panel), var(--panel)) center / 100% 3px no-repeat; }
.work { background: var(--work); }
.open::after { content: ""; position: absolute; inset: 0; background: repeating-linear-gradient(45deg, var(--panel) 0 2px, transparent 2px 5px); opacity: .7; }
.sw.seg { height: 6px; }
.sw.write, .sw.review, .sw.work { height: 12px; }
.zw { position: absolute; top: 0; bottom: 0; left: calc(var(--x, 0) * var(--z, 1) * -100%); width: calc(var(--z, 1) * 100%); }
.tl.zoomed .track { overflow-x: clip; }
.tl.zoomed .tl-row .track { cursor: grab; touch-action: pan-y; }
.tl.panning, .tl.panning .track { cursor: grabbing; }
.ovrow { --lbl: 14rem; --tnote: 10rem; position: sticky; bottom: 0; z-index: 3; display: grid; grid-template-columns: var(--lbl) minmax(0, 1fr) var(--tnote); column-gap: 12px; align-items: start; margin-top: 10px; padding: 6px 0 4px; background: var(--panel); border-top: 1px solid var(--line); }
.ovlbl { display: flex; align-items: center; justify-content: space-between; gap: 8px; font-size: 13px; font-weight: 600; }
.zbtns { display: flex; gap: 4px; }
.zbtns button { min-width: 1.75rem; height: 1.5rem; padding: 0 8px; border: 1px solid var(--line); border-radius: 6px; background: var(--panel); color: var(--fg); font: inherit; font-weight: 400; cursor: pointer; }
.zbtns button:hover:not(:disabled) { background: var(--head); }
.zbtns button:disabled { color: var(--muted); opacity: .6; cursor: default; }
.zbtns button:focus-visible, .ov-win:focus-visible { outline: 2px solid var(--write); outline-offset: 2px; }
.ov { grid-column: 2; min-width: 0; }
.ov-rows { position: relative; cursor: crosshair; touch-action: none; user-select: none; -webkit-user-select: none; }
.ov-lanes { display: grid; padding: 2px 0; }
.ov-r { position: relative; height: var(--oh, 2px); }
.ov-gap { position: relative; height: 7px; }
.ov-gap::after { content: ""; position: absolute; left: 0; right: 0; top: 3px; border-top: 1.5px dotted var(--rule); }
.ob { position: absolute; top: 0; height: 100%; min-width: 1px; }
.ob.seg { background: var(--seg); opacity: .45; }
.ob.write { background: var(--write); }
.ob.review { background: var(--review); }
.ob.work { background: var(--work); }
.ob.wait { background: var(--wait); }
.ov-shade { position: absolute; top: 0; bottom: 0; background: var(--bg); opacity: .75; pointer-events: none; }
.ov-shade.l { left: 0; }
.ov-shade.r { right: 0; }
.ov-win { position: absolute; top: 0; bottom: 0; border: 1.5px solid var(--fg); border-radius: 3px; cursor: grab; }
.ov-h { position: absolute; top: 0; bottom: 0; width: 12px; cursor: ew-resize; }
.ov-h.l { left: -7px; }
.ov-h.r { right: -7px; }
.ov-h::after { content: ""; position: absolute; top: 50%; left: 50%; width: 4px; height: 12px; border-radius: 2px; background: var(--fg); transform: translate(-50%, -50%); }
.ov-axis { position: relative; height: 16px; margin-top: 1px; }
.ov-axis .tick { font-size: 11px; }
.ovread { padding-top: 2px; }
@media (max-width: 600px) {
  .tl { --tnote: 6.5rem; }
  .tl-row, .tl-axis { grid-template-columns: minmax(0, 1fr) var(--tnote); }
  .lbl { grid-column: 1 / -1; padding-top: 6px; }
  .track { grid-column: 1; }
  .tnote { grid-column: 2; }
  .grid { display: none; }
  .tl:not(.zoomed) .tl-axis .tick:nth-child(even) { display: none; }
  .ovrow { --tnote: 6.5rem; grid-template-columns: minmax(0, 1fr) var(--tnote); }
  .ov { grid-column: 1; }
  .ov-axis .tick:nth-child(even) { display: none; }
  body { padding: 16px 10px 32px; }
  h1 { font-size: 26px; }
  .card, .panel { padding: 12px; }
  .cards { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .big { font-size: 24px; }
}
CSS

IFS= read -r -d '' js <<'JS'
(function () {
  var z = Intl.DateTimeFormat().resolvedOptions().timeZone || "local time";
  var tl = document.getElementById("timeline");
  var a = new Date(tl.getAttribute("data-from"));
  var b = new Date(tl.getAttribute("data-to"));
  var days = a.toDateString() !== b.toDateString();
  var full = function (d) { return d.toLocaleString(); };
  var tick = function (d) {
    var o = {hour: "2-digit", minute: "2-digit"};
    if (b - a < 120000) { o.second = "2-digit"; }
    if (days) { o.month = "short"; o.day = "numeric"; }
    return d.toLocaleString([], o);
  };
  document.querySelectorAll("time[datetime]").forEach(function (t) {
    var d = new Date(t.getAttribute("datetime"));
    t.textContent = t.classList.contains("tick") ? tick(d) : full(d);
  });
  document.querySelectorAll(".bar").forEach(function (e) {
    e.title = e.getAttribute("data-l") + ", " + full(new Date(e.getAttribute("data-a")))
      + " to " + full(new Date(e.getAttribute("data-b"))) + ", " + e.getAttribute("data-d");
  });
  document.getElementById("tz-key").textContent = "Times in " + z;
  document.getElementById("tz-lede").textContent = "Times are in " + z + ".";
})();
JS
js=${js%$'\n'}
zoom=$here/progress-zoom.js
[ -r "$zoom" ] || fail 2 "progress-zoom.js is missing"
zoomjs=$(cat "$zoom") || fail 2 "progress-zoom.js cannot be read"
js=$js$'\n'$zoomjs
hash=$(printf '%s' "$js" | openssl dgst -sha256 -binary 2>/dev/null | base64 2>/dev/null)
[ -n "$hash" ] || js=

errf=$(mktemp "${TMPDIR:-/tmp}/progress-page.XXXXXX" 2>/dev/null) || fail 2 "cannot make a temporary file"
trap 'rm -f "$errf"' EXIT
out=$(for f in "${files[@]}"; do cat "$f"; echo; done | jq -nRr -L "$here" --arg proj "$proj" --arg css "$css" --arg js "$js" --arg hash "$hash" --arg chosen "$#" '
  include "progress-read";

  def norm: (. // "" | tostring) | gsub("[[:cntrl:]\u0085\u2028\u2029]"; " ") | sub("^ +"; "") | sub(" +$"; "");
  def esc: norm | gsub("&"; "&amp;") | gsub("<"; "&lt;") | gsub(">"; "&gt;") | gsub("\""; "&quot;") | gsub("\u0027"; "&#39;");
  def attrs: to_entries | map(" \(.key)=\"\(.value | esc)\"") | join("");
  def h($t; $a; $b): "<\($t)\($a | attrs)>\($b | if type == "array" then join("") else . end)</\($t)>";
  def iso: strftime("%Y-%m-%dT%H:%M:%SZ");
  def tm: h("time"; {datetime: iso}; "\(stamp) UTC");
  def fig($name; $n): h("b"; {"data-f": $name, "data-s": $n}; $n | dur);
  def nofig($name): h("b"; {"data-f": $name}; "no data");
  def meta($k): [.[] | .metadata[$k]? | select(. != null and . != "") | tostring];
  def title: if . == "" then "untitled" else . end;
  def lbl: norm | title;
  def plural($n; $w): "\($n) \($w)\(if $n == 1 then "" else "s" end)";

  ["clarify", "specify", "review-spec", "design", "review-design", "plan", "review-plan", "hand-over"] as $feature |

  readlog($proj) | . as $all
  | if length == 0 then "!no line for the project \($proj)" else
    ($chosen != "0") as $picked
    | ($all | if $picked then stage_from else span_from end) as $from
    | if $from == null then
        "!no \(if $picked then "stage task in the chosen sessions" else "feature run or build" end) for the project \($proj)" else
      $all[$from:] as $k | ($k | first | .s) as $t0
      | [$k[] | select((.event == "task_create" or .event == "task_update") and .task_id != null)] as $tl
      | (reduce ($tl[] | select(.event == "task_create")) as $c ({seen: {}, l: []};
          if .seen[$c | tk] then . else .seen[$c | tk] = true | .l += [$c] end) | .l) as $creates
      # The tasks with a stage, in order of creation.
      | [$creates[] | . as $c | ($c | tk) as $key
          | [$tl[] | select(tk == $key)] as $ls
          | {key: $key, c: $c, lines: $ls, stage: ($ls | meta("stage") | last), step: ($ls | meta("step") | last),
             round: ([$ls[] | .metadata.round? | select(. != null) | tonumber? | select(. >= 1)] | max)}
          | select(.stage != null)] as $kept
      | ($kept | map({(.key): true}) | add // {}) as $keptkeys
      # The agents on a row, by the stamp on their start, and the last line of the run.
      | ([$k[] | select(.event == "subagent_start" and .agent_id != null and .stamped_task_id != null
          and $keptkeys["\(.session // "")|\(.stamped_task_id)"]) | "\(.session // "")|\(.agent_id)"]
          | map({(.): true}) | add // {}) as $rowagents
      | ([$t0]
          + [$kept[].lines[].s]
          + [$k[] | select((.event | IN("subagent_start", "subagent_stop", "agent_call")) and .agent_id != null
              and $rowagents["\(.session // "")|\(.agent_id)"]) | .s] | max) as $end
      | [$kept | to_entries[] | .key as $n | .value as $t
          | segs($t.c; [$t.lines[] | select(.event == "task_update")]; $end) as $r
          | any($t.lines[]; .event == "task_update" and .status != null) as $started
          | $t + {n: $n, subj: ($r.subj | norm | title), started: $started, segs: (if $started then $r.out else [] end)}] as $tasks
      # Tasks with one step share a row; the others have their own.
      | (reduce $tasks[] as $t ({order: [], by: {}};
          ($t | if .step != null then "s:\(.step)" else "t:\(.key)" end) as $rk
          | if .by[$rk] then .by[$rk] += [$t] else .order += [$rk] | .by[$rk] = [$t] end)
        | [.order[] as $rk | .by[$rk]]) as $tasksets
      | ($tasks | map(select(.stage as $s | any($feature[]; . == $s) | not)) | first | .n) as $firstbuild
      | ($all | summary($from; $t0; $end)) as $sum
      | $sum.nodata as $nodata
      | ($k | bars($end)) as $agents
      | [$tasksets[] | . as $ts
          | (([$ts[] | select(.stage == "build")] | first) // $ts[0]) as $tt
          | [$ts[].key] as $keys
          | [$sum.runs[] | select(.stamped_task_id != null
              and ("\(.session)|\(.stamped_task_id)" as $rk | $keys | any(. == $rk)))] as $runs
          | {title: $tt.subj,
             stage: $ts[0].stage,
             group: (if $firstbuild == null or ($ts[0].n < $firstbuild and ($ts[0].stage as $s | any($feature[]; . == $s)))
                     then "Planning" else "Build" end),
             started: any($ts[]; .started),
             open: ([$ts[].segs[] | [.s, .e]] | union),
             work: ([$runs[] | select(.review | not) | .busy] | add // 0),
             review: ([$runs[] | select(.review) | .busy] | add // 0),
             rounds: ([$ts[].round] | max),
             segs: ([$ts[].segs[]] | sort_by(.s)),
             bars: [$agents[] | select(.task as $a | $keys | any(. == $a))]}] as $plain
      # A row has a dotted rule, unless it opens a group or a review row follows the stage it reviews.
      | ({"review-spec": "specify", "review-design": "design", "review-plan": "plan"}) as $reviews
      | [$plain | to_entries[] | .key as $i | .value as $r | $plain[$i - 1] as $p
          | $r + {ph: ($i > 0 and $p.group == $r.group
                       and ($r.group == "Build" or ($reviews[$r.stage] as $w | $w == null or $p.stage != $w)))}] as $rows
      | ([$k[] | select(.s <= $end) | .session // ""] | unique | length) as $sessions
      | ($end - $t0) as $wall
      | (($t0 | strftime("%Y-%m-%d")) != ($end | strftime("%Y-%m-%d"))) as $days
      | ([60, 120, 300, 600, 900, 1800, 3600, 7200, 21600, 43200, 86400, 172800, 604800, (([($wall / 4233600 | ceil), 1] | max) * 604800)] | map(. as $st
          | {st: $st, n: ((($end / $st) | floor) - (($t0 / $st) | ceil) + 1)} | select(.n >= 1 and .n <= 8)) | first) as $stepn
      | (if $stepn == null then [$t0]
         else [range(($t0 / $stepn.st) | ceil; (($end / $stepn.st) | floor) + 1) | . * $stepn.st] end) as $ticks
      | ([$rows[] | (.segs[] | select(.open) | .l | lbl), (.bars[] | select(.open) | .l | lbl)]
          | reduce .[] as $x ([]; if index([$x]) != null then . else . + [$x] end)) as $openl
      | ($proj | split("/") | last | esc) as $name
      | ($t0 | strftime("%Y%m%dT%H%M%SZ")) as $stamp
      | (($proj | split("/") | last | gsub("[^A-Za-z0-9_-]"; "-")) + "-" + $stamp + (if $picked then "-sessions" else "" end) + ".html") as $file

      | def card($label; $fig; $sub): h("div"; {class: "card"};
          [h("h3"; {}; $label), h("div"; {class: "big"}; $fig), h("div"; {class: "sub"}; $sub)]);
      def note($name; $text): h("p"; {class: "note", "data-note": $name}; $text);
      def li($t): h("li"; {}; $t);
      def cell($c; $n): h("td"; {"data-c": $c, "data-s": $n}; if $n == 0 then "" else $n | dur end);

      def pc($d): if $wall > 0 then (($d / $wall * 100000) | round) / 1000 else 0 end;
      def barx($cls; $label; $s; $e; $extra):
        h("i"; {class: "bar \($cls)", style: "left:\(pc($s - $t0))%;width:\(pc($e - $s))%\($extra)",
                title: "\($label), \($s | stamp) to \($e | stamp) UTC, \($e - $s | dur)",
                "data-l": $label, "data-a": ($s | iso), "data-b": ($e | iso), "data-d": ($e - $s | dur), "data-n": ($e - $s)}; "");
      def bar($cls; $label; $s; $e): barx($cls; $label; $s; $e; "");
      def kind($b): "run \(if $b.review then "review" else "write" end)\(if $b.open then " open" else "" end)";
      def tick($v): h("time"; {class: "tick\(if $v - $t0 < $wall * 0.06 then " first" elif $end - $v < $wall * 0.06 then " last" else "" end)",
          style: "left:\(pc($v - $t0))%", datetime: ($v | iso)};
          $v | if $wall < 120 then strftime("%H:%M:%S") elif $days then strftime("%m-%d %H:%M") else strftime("%H:%M") end);
      def trow($r):
        # Each run goes in the first sub-lane that is free at its start.
        (reduce ($r.bars | sort_by(.s))[] as $b ({ends: [], out: []};
            (.ends | length) as $n | .ends as $ends
            | (first(range(0; $n) | select($ends[.] <= $b.s)) // $n) as $i
            | .ends[$i] = $b.e | .out += [$b + {lane: $i}])) as $pl
        | h("div"; {class: "tl-row\(if $r.ph then " ph" else "" end)", "data-trow": $r.title}; "\n" + ([
          h("div"; {class: "lbl"}; $r.title | esc),
          h("div"; {class: "track", style: "height:\(8 + 16 * ([$pl.ends | length, 1] | max))px"}; "\n" + (([$r.segs[] | bar("seg\(if .open then " open" else "" end)"; (.l | lbl); .s; .e)]
              + [$pl.out[] | barx(kind(.); (.l | lbl); .s; .e; ";top:\(4 + 16 * .lane)px;transform:none")]) | join("\n")) + "\n"),
          h("div"; {class: "tnote"}; ([if $r.started then $r.open | dur else "not started" end] + (if $r.rounds == null then [] else [plural($r.rounds; "round")] end)) | join(", "))] | join("\n")) + "\n");
      def lane:
        if $nodata then h("p"; {class: "hint", "data-lane": "none"}; "The log has no turn data.")
        else h("div"; {class: "tl-row", "data-lane": "orchestrator"}; "\n" + ([
          h("div"; {class: "lbl"}; "Orchestrator"),
          h("div"; {class: "track"}; "\n" + (([$sum.lane.wait[] | bar("wait"; "Waiting on the owner"; .[0]; .[1])]
              + [$sum.lane.work[] | bar("work"; "Orchestrator working"; .[0]; .[1])]) | join("\n")) + "\n"),
          h("div"; {class: "tnote"}; "\($sum.main | dur) working, \([$sum.lane.wait[] | .[1] - .[0]] | add // 0 | dur) waiting")] | join("\n")) + "\n") end;
      [h("div"; {class: "cards"};
          [card("Orchestrator"; (if $nodata then nofig("orchestrator") else fig("orchestrator"; $sum.main) end); "main session, busy"),
           card("Working"; fig("working"; $sum.work); "agents that write"),
           card("Review"; fig("review"; $sum.review); "agents that review"),
           card("Total"; (if $nodata then nofig("total") else fig("total"; $sum.main + $sum.work + $sum.review) end);
             "the three, added"),
           card("Wall clock"; fig("wall"; $wall); "first to last line of the run"),
           card("Agent running"; fig("agent-running"; $sum.agent_time); "each moment counted once")]),
         h("div"; {class: "notes"};
          [h("p"; {class: "hint"}; "Orchestrator, working, review and total add parallel runs: two agents that work for the same 5 minutes count 10. Agent running counts each of those minutes once."),
           (if $nodata then note("nodata"; "No data: the log has no turn in the span of this page, so orchestrator and total have no figure.") else empty end),
           (if $sum.partial and ($nodata | not) then note("partial"; "Partial data: part of the log in this span comes before the first logged turn of its session.") else empty end),
           (if $sum.gap then note("approximate"; "Approximate figures: the log has gaps.") else empty end),
           (if $sum.running or $sum.open then
              note("unfinished"; "Unfinished work: a turn or an agent run has no end, so the figures can leave out part of that work."
                + (if $sum.running then " For an agent run, they can also include idle time." else "" end))
            else empty end)])] as $top
      | (reduce $rows[] as $r ({g: null, l: []};
          (if $r.group != .g then .l += [h("tr"; {class: "grp"}; h("th"; {colspan: 5}; $r.group | esc))] else . end)
          | .g = $r.group
          | .l += [h("tr"; {"data-group": $r.group, "data-row": $r.title};
              [h("td"; {title: $r.title}; $r.title | esc), (if $r.started then cell("open"; $r.open) else h("td"; {"data-c": "open"}; "–") end), cell("working"; $r.work), cell("review"; $r.review),
               h("td"; {"data-c": "rounds"}; if $r.rounds == null then "" else plural($r.rounds; "round") end)])]) | .l) as $trs
      | [
          "<!doctype html>",
          "<html lang=\"en\"><head><meta charset=\"utf-8\">",
          "<meta http-equiv=\"Content-Security-Policy\" content=\"default-src \u0027none\u0027; style-src \u0027unsafe-inline\u0027; script-src \(if $js == "" then "\u0027none\u0027" else "\u0027sha256-\($hash)\u0027" end)\">",
          "<meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">",
          h("title"; {}; "\($name): progress of the run"),
          "<style>\($css)</style>",
          "</head><body><div class=\"page\">",
          h("header"; {}; [
            h("h1"; {}; "\($name): the spec-flow run"),
            h("p"; {class: "lede"}; "An agent was running for \(h("b"; {}; $sum.agent_time | dur)) of the \(h("b"; {}; $wall | dur)) between \($t0 | tm) and \($end | tm). \(h("span"; {id: "tz-lede"}; "Times are in UTC."))")]),
          $top[0], $top[1],
          h("section"; {class: "panel", id: "timeline", "data-from": ($t0 | iso), "data-to": ($end | iso)}; [
            h("h2"; {}; "Timeline"),
            h("p"; {class: "hint"}; "The table below holds the same figures as text."),
            h("div"; {class: "key", "aria-hidden": "true"}; [
              h("span"; {}; [h("i"; {class: "sw seg"}; ""), "The row is open"]),
              h("span"; {}; [h("i"; {class: "sw write"}; ""), "An agent writes"]),
              h("span"; {}; [h("i"; {class: "sw review"}; ""), "An agent reviews (striped)"]),
              h("span"; {}; [h("i"; {class: "sw work open"}; ""), "Hatched: still open at the end"]),
              h("span"; {}; [h("i"; {class: "sw work"}; ""), "The orchestrator works"]),
              h("span"; {}; [h("i"; {class: "sw wait"}; ""), "It waits on the owner"]),
              h("span"; {id: "tz-key"}; "Times in UTC")]),
            h("div"; {class: "tl", "aria-hidden": "true"}; [
              h("div"; {class: "grid"}; [$ticks[] | h("i"; {style: "left:\(pc(. - $t0))%"}; "")] | join("")),
              h("div"; {class: "tl-axis"}; h("div"; {class: "track"}; [$ticks[] | tick(.)] | join(""))),
              lane,
              (reduce $rows[] as $r ({g: null, l: []};
                (if $r.group != .g then .l += [h("div"; {class: "tl-grp\(if $r.group == "Build" and .g == "Planning" then " ph-major" else "" end)"}; $r.group | esc)] else . end)
                | .g = $r.group | .l += [trow($r)]) | .l | join("\n"))]),
            (if $openl == [] then empty else note("open"; "Open at the end of the run: \($openl | map(esc) | join(", ")).") end)]),
          h("section"; {class: "panel", id: "table"}; [
            h("h2"; {}; "Every row, in numbers"),
            (if $trs == [] then h("p"; {class: "hint"}; "No task has a stage.")
             else h("div"; {class: "scroll"}; h("table"; {};
               [h("thead"; {}; h("tr"; {}; ["Row", "Open", "Working", "Review", "Rounds"] | map(h("th"; {scope: "col"}; .)))),
                h("tbody"; {}; $trs | join("\n"))])) end),
            h("p"; {class: "hint"}; "An agent with no row counts in the cards and not in this table.")]),
          h("section"; {class: "panel measured", id: "measured"}; [
            h("h2"; {}; "How this was measured"),
            h("p"; {class: "hint"}; "Source: the spec-flow progress log, \(plural($sessions; "session")) in the span, project \($name), from \($t0 | tm) to \($end | tm)."),
            h("ul"; {}; [
              li("Wall clock: the first to the last line of the run. The run ends at the last logged line of its tasks and of the agents on its rows, so later work is left out."),
              li("Orchestrator: the time the main session worked. It leaves out the time that it waited for a foreground agent or for the owner."),
              li("Working: the time agents that are not reviewers worked, less their waits. Parallel runs add up."),
              li("Review: the same for the reviewer agents. Parallel runs add up."),
              li("Total: orchestrator, working and review added."),
              li("Agent running: the time with at least one agent running. Parallel runs count once."),
              li("Open: the time the tasks of a row were in progress. Overlaps count once."),
              li("A wait at a permission prompt counts as busy time. Idle time between turns does not.")])]),
          "</div>",
          (if $js == "" then empty else "<script>\($js)</script>" end),
          "</body></html>"
        ] as $page
      | ([$file] + $page) | join("\n")
    end end' 2>"$errf") || { IFS= read -r why < "$errf"; fail 2 "jq failed: $why"; }
case "$out" in
  '!'*) fail 3 "no log data: ${out#!}" ;;
  '') fail 2 "jq failed" ;;
esac
name=${out%%$'\n'*}
page=${out#*$'\n'}
mkdir -p "$folder" 2>/dev/null || fail 2 "cannot make the folder $folder"
tmp=$(mktemp "$folder/.progress-page.XXXXXX" 2>/dev/null) || fail 2 "cannot write in the folder $folder"
trap 'rm -f "$errf" "$tmp"' EXIT
printf '%s\n' "$page" > "$tmp" || fail 2 "cannot write in the folder $folder"
chmod 644 "$tmp" 2>/dev/null
mv -f "$tmp" "$folder/$name" 2>/dev/null || fail 2 "cannot write the page in $folder"
printf '%s\n' "$folder/$name"
