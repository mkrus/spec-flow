#!/bin/bash
# Usage: progress-chart.sh <project-folder>
# Prints a Mermaid gantt chart of the last feature run in the progress log, and its busy time.
# With no feature run in the log, it charts the latest build.
# Exit 0: chart. Exit 3: no log data. Exit 2: bad call or no jq. Writes nothing.
prog=progress-chart
here=${BASH_SOURCE[0]:-$0}
case $here in */*) here=${here%/*} ;; *) here=. ;; esac
. "$here/progress-lib.sh"
proj=${1%/}
[ -n "$proj" ] || fail 2 "usage: progress-chart.sh <project-folder>"
need_jq
find_data
find_files "$proj"

out=$(for f in "${files[@]}"; do cat "$f"; echo; done | jq -nRr -L "$here" --arg proj "$proj" '
  include "progress-read";
  def bar: "\(.e - .s | dur) \(.l | clean) :\(.id), \(.s | stamp), \(.e | stamp)";

  def text($r):
    if $r.nodata then ["**Busy time:** no data, because the log has no turn in the span of this chart."]
    else
      ["**Busy time** (model and tool time, not wall clock time):", "",
       "- Orchestrator: \($r.main | dur)",
       "- Working: \($r.work | dur)",
       "- Review: \($r.review | dur)",
       "- Total: \($r.main + $r.work + $r.review | dur)", "",
       "It counts everything in the span of this chart, later sessions and other work included.",
       "A wait at a permission prompt counts as busy time."]
      + (if $r.partial then
           ["", "Partial data: part of the log in this span comes before the first logged turn of its session."]
         else [] end)
      + (if $r.gap then ["", "Approximate figures: the log has gaps."] else [] end)
      + (if $r.running or $r.open then
           ["", "Unfinished work: a turn or an agent run has no end, so the figures can leave out part of that work."]
           + (if $r.running then ["For an agent run, they can also include idle time."] else [] end)
         else [] end)
    end;

  readlog($proj) | . as $all
  | if length == 0 then "!no line for the project \($proj)" else
    ($all | span_from) as $from
    | if $from == null then "!no feature run or build for the project \($proj)" else
      $all[$from:] as $k | ($k | first | .s) as $t0 | ($k | last | .s) as $end
      | (reduce ($k[] | select(.event == "task_create" and .task_id != null and .metadata.mark? == null)) as $c ({seen: {}, l: []};
          if .seen[$c | tk] then . else .seen[$c | tk] = true | .l += [$c] end) | .l) as $creates
      | ($creates | map(. as $c
          | segs($c; [$k[] | select(.event == "task_update" and tk == ($c | tk))]; $end) as $r
          | {key: ($c | tk), title: $r.subj, segs: $r.out})) as $tasks
      | ($tasks | map({(.key): true}) | add // {}) as $known
      | ($k | bars($end) | to_entries | map(.value + {id: "a\(.key + 1)"})) as $agents
      | (reduce $tasks[] as $t ({n: 0, secs: []};
          .n as $n | .n += ($t.segs | length)
          | .secs += [{title: $t.title,
              bars: ([$t.segs | to_entries[] | .value + {id: "t\($n + .key + 1)"}]
                     + [$agents[] | select(.task == $t.key)])}]) | .secs) as $secs
      | ([$agents[] | select(.task == null or ($known[.task] | not))]) as $loose
      | ($secs + (if $loose == [] then [] else [{title: "Agents", bars: $loose}] end)) as $sections
      | [$sections[].bars[] | select(.open) | .l | clean] as $open
      | ["```mermaid", "gantt", "    dateFormat YYYY-MM-DD HH:mm:ss", "    axisFormat %m-%d %H:%M"]
        + [$sections[] | "    section \(.title | clean)", (.bars[] | "    \(bar)")]
        + ["```"]
        + (if $open == [] then [] else ["Open at the end of the log: \($open | join(", "))."] end)
        + [""]
        + text($all | summary($from; $t0; $end))
      | join("\n")
    end end')
case "$out" in
  '!'*) fail 3 "no log data: ${out#!}" ;;
  '') fail 2 "jq failed" ;;
esac
printf '%s\n' "$out"
