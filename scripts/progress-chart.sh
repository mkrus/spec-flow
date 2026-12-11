#!/bin/bash
# Usage: progress-chart.sh <project-folder>
# Prints a Mermaid gantt chart of the last feature run in the progress log, and its busy time.
# Exit 0: chart. Exit 3: no log data. Exit 2: bad call or no jq. Writes nothing.
fail() { echo "progress-chart: $2" >&2; exit "$1"; }
proj=${1%/}
[ -n "$proj" ] || fail 2 "usage: progress-chart.sh <project-folder>"
command -v jq >/dev/null || fail 2 "jq is not installed"
here=${BASH_SOURCE[0]:-$0}
case $here in */*) here=${here%/*} ;; *) here=. ;; esac
if [ -n "$CLAUDE_PLUGIN_DATA" ]; then
  data=$CLAUDE_PLUGIN_DATA
else
  root=$(cd "$here/.." && pwd) || fail 2 "cannot find the plugin folder"
  id=$(jq -rn --slurpfile p "$root/.claude-plugin/plugin.json" --slurpfile m "$root/.claude-plugin/marketplace.json" \
    '"\($p[0].name // empty)@\($m[0].name // empty)" | select(. != "@") | gsub("[^A-Za-z0-9_-]"; "-")') 2>/dev/null
  [ -n "$id" ] || fail 2 "no plugin id in .claude-plugin"
  # CLAUDE_CONFIG_DIR is not in the data folder contract; it is a best guess.
  if [ -n "$CLAUDE_CODE_PLUGIN_CACHE_DIR" ]; then plugins=$CLAUDE_CODE_PLUGIN_CACHE_DIR
  elif [ -n "$CLAUDE_CONFIG_DIR" ]; then plugins=$CLAUDE_CONFIG_DIR/plugins
  else plugins=$HOME/.claude/plugins; fi
  data=$plugins/data/$id
fi
files=("$data"/progress/*.jsonl)
[ -f "${files[0]}" ] || fail 3 "no log data: no session file in $data/progress, project $proj"

out=$(for f in "${files[@]}"; do cat "$f"; echo; done | jq -nRr --arg proj "$proj" '
  def secs: strptime("%Y-%m-%dT%H:%M:%SZ") | mktime;
  def stamp: strftime("%Y-%m-%d %H:%M:%S");
  def clean: (. // "" | tostring) | gsub("[:;#,[:cntrl:]\u0085\u2028\u2029]"; " ") | gsub(" +"; " ")
    | sub("^ "; "") | sub(" $"; "") | if . == "" then "untitled" else . end;
  def dur: if . >= 3600 then "\(. / 3600 | floor)h \(. % 3600 / 60 | floor)m \(. % 60)s"
    elif . >= 60 then "\(. / 60 | floor)m \(. % 60)s" else "\(.)s" end;
  def tk: "\(.session // "")|\(.task_id)";
  def segs($c; $ups; $end):
    ($ups | any(.status == "in_progress")) as $ip
    | reduce $ups[] as $u (
        {subj: ($c.subject // ""), out: [],
         cur: (if $ip then null else {s: $c.s, l: ($c.subject // "")} end)};
        (if $u.subject != null then $u.subject else .subj end) as $sj
        | .subj = $sj
        | if $u.status == "in_progress" then
            (if .cur != null then .out += [.cur + {e: $u.s}] else . end) | .cur = {s: $u.s, l: $sj}
          elif $u.status != null and .cur != null then
            (if $ip then .out += [.cur + {e: $u.s}] else .out += [{s: $u.s, l: $sj, e: $u.s}] end) | .cur = null
          else . end)
    | if .cur != null then .out += [.cur + {e: $end, open: true}] else . end;
  def bar: "\(.e - .s | dur) \(.l | clean) :\(.id), \(.s | stamp), \(.e | stamp)";

  # The length of a union of [start, end] intervals.
  def union: reduce sort[] as [$a, $b] ({n: 0, hi: null};
      if .hi == null or $a > .hi then .n += $b - $a | .hi = $b
      elif $b > .hi then .n += $b - .hi | .hi = $b
      else . end) | .n;
  def without($cut): (. + $cut | union) - ($cut | union);
  def side:
    if .event | IN("turn_start", "turn_end") then "main"
    elif .event | IN("subagent_start", "subagent_stop") then "agent \(.agent_id)"
    elif .event | IN("task_create", "task_update", "agent_call", "wait_start", "wait_end") then
      if .in_agent_id == null then "main" else "agent \(.in_agent_id)" end
    else null end;
  # Takes the lines of one session in order, with k true on the lines in the span.
  def session($t0; $end):
    . as $l | length as $n
    | def clip: map(select(.e >= $t0) | [([.s, $t0] | max), .e]);
    (reduce $l[] as $e ({x: 0, turns: [], prev: null, stray: false};
        if $e.event == "turn_start" then
          (.turns | last) as $t
          # A hand-back from a subagent repeats the prompt id of the open turn.
          | if $t != null and $t.e == null and $e.prompt_id != null and $e.prompt_id == $t.id then .
            else .turns += [{x: .x, s: $e.s, id: $e.prompt_id, e: null}] | .prev = "start" end
        elif $e.event == "turn_end" then
          if .prev == "start" or (.prev == "end" and $e.stop_hook_active == true) then
            .turns[-1].e = $e.s | .prev = "end"
          else .stray = (.stray or $e.k) | .prev = "stray" end
        else . end
        | .x += 1)) as $walk
    | ([$walk.turns | range(0; length) as $j | .[$j] as $t | (.[$j + 1].x // $n) as $next
        | $t + {open: ($t.e == null), cut: ($t.e == null and $next < $n),
            e: ($t.e // ([$l[$t.x:$next][] | select(side == "main") | .s] | last))}
        | select(.e >= $t0)]) as $turns
    | ([range(0; $n) as $x | $l[$x] | select(.event == "subagent_start") | . as $a
        | (first(range($x + 1; $n) as $y | $l[$y] | select((.event | IN("subagent_start", "subagent_stop"))
            and .agent_id != null and .agent_id == $a.agent_id)) // null) as $next
        | (first(range($x + 1; $n) | select($l[.] | .event == "session_end"
            or (.event == "session_start" and .source == "resume"))) // $n) as $exit
        | {x: $x, id: .agent_id, type: .agent_type, s: .s, open: ($next.event != "subagent_stop")}
        | .e = if .open then $l[$exit - 1].s else $next.s end]) as $runs
    | ([range(0; $n) as $x | $l[$x]
        | select(.event == "agent_call" and .foreground == true and .in_agent_id == null) | .agent_id as $id
        | [$runs[] | select(.id == $id and .x < $x)] | last | values]) as $fg
    | ([range(0; $n) as $x | $l[$x] | select(.event == "wait_start") | side as $side
        | (first(range($x + 1; $n) as $y | $l[$y] | select(side == $side)) // null) as $next
        | {side: $side, s: .s, e: ($next.s // $end), gap: ($next != null and $next.event != "wait_end")}
        | select(.e >= $t0)]) as $waits
    | def waits($side): [$waits[] | select(.side == $side)] | clip;
    ([range(0; $n) | select($l[.].event == "turn_start")] | first // $n) as $first
    | {turns: ($turns | length),
       main: ($turns | clip | without(waits("main") + ($fg | clip))),
       runs: [$runs[] | select(.e >= $t0)
         | {open, review: (.type | IN("spec-flow:code-review-strict", "spec-flow:ui-design-review",
              "code-review-strict", "ui-design-review")),
            busy: (waits("agent \(.id)") as $w | [.] | clip | without($w))}],
       partial: any($l[:$first][]; .k and (.event | IN("session_start", "session_end") | not)),
       gap: ($walk.stray or any($turns[]; .cut) or any($waits[]; .gap)),
       open: any($turns[]; .open)};
  def summary($t0; $end):
    [group_by(.session)[] | sort_by([.s, .i]) | session($t0; $end)] as $s
    | if all($s[]; .turns == 0) then ["**Busy time:** no data, because the log has no turn in the span of this chart."]
      else
        ([$s[].main] | add) as $main
        | ([$s[].runs[] | select(.review | not) | .busy] | add // 0) as $work
        | ([$s[].runs[] | select(.review) | .busy] | add // 0) as $review
        | any($s[].runs[]; .open) as $running
        | ["**Busy time** (model and tool time, not wall clock time):", "",
           "- Orchestrator: \($main | dur)",
           "- Working: \($work | dur)",
           "- Review: \($review | dur)",
           "- Total: \($main + $work + $review | dur)", "",
           "It counts everything in the span of this chart, later sessions and other work included.",
           "A wait at a permission prompt counts as busy time."]
        + (if any($s[]; .partial) then
             ["", "Partial data: part of the log in this span comes before the first logged turn of its session."]
           else [] end)
        + (if any($s[]; .gap) then ["", "Approximate figures: the log has gaps."] else [] end)
        + (if $running or any($s[]; .open) then
             ["", "Unfinished work: a turn or an agent run has no end, so the figures can leave out part of that work."]
             + (if $running then ["For an agent run, they can also include idle time."] else [] end)
           else [] end)
      end;

  [inputs | fromjson?
   | select(type == "object" and .project == $proj and (.ts | type) == "string" and (.event | type) == "string")
   | . + {s: (try (.ts | secs) catch null)} | select(.s != null)]
  | to_entries | map(.value + {i: .key}) | sort_by([.s, .i]) | . as $all
  | if length == 0 then "!no line for the project \($proj)" else
    ([range(0; length) | select($all[.].event == "task_create" and $all[.].metadata.stage? == "clarify")] | last) as $from
    | if $from == null then "!no clarify task for the project \($proj)" else
      $all[$from:] as $k | ($k | first | .s) as $t0 | ($k | last | .s) as $end
      | (reduce ($k[] | select(.event == "task_create" and .task_id != null)) as $c ({seen: {}, l: []};
          if .seen[$c | tk] then . else .seen[$c | tk] = true | .l += [$c] end) | .l) as $creates
      | ($creates | map(. as $c
          | segs($c; [$k[] | select(.event == "task_update" and tk == ($c | tk))]; $end) as $r
          | {key: ($c | tk), title: $r.subj, segs: $r.out})) as $tasks
      | ($tasks | map({(.key): true}) | add // {}) as $known
      | ([$k | to_entries[] | select(.value.event == "subagent_start") | .key as $x | .value as $a
          | ([$k[$x + 1:][] | select(.event == "subagent_stop" and .session == $a.session
              and .agent_id != null and .agent_id == $a.agent_id)] | first) as $st
          | {s: $a.s, e: (if $st then ([$st.s, $a.s] | max) else $end end), open: ($st == null),
             l: ($a.agent_type // "agent"),
             task: (if $a.stamped_task_id != null then "\($a.session // "")|\($a.stamped_task_id)" else null end)}]
         | to_entries | map(.value + {id: "a\(.key + 1)"})) as $agents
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
        + ($all | to_entries | map(.value + {k: (.key >= $from)}) | summary($t0; $end))
      | join("\n")
    end end')
case "$out" in
  '!'*) fail 3 "no log data: ${out#!}" ;;
  '') fail 2 "jq failed" ;;
esac
printf '%s\n' "$out"
