# Shared by the progress chart scripts. Load with jq -L and include.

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

# The length of a union of [start, end] intervals.
def union: reduce sort[] as [$a, $b] ({n: 0, hi: null};
    if .hi == null or $a > .hi then .n += $b - $a | .hi = $b
    elif $b > .hi then .n += $b - .hi | .hi = $b
    else . end) | .n;
def without($cut): (. + $cut | union) - ($cut | union);
# Merge overlapping [start, end] intervals into sorted, disjoint ones.
def merge: sort | reduce .[] as [$a, $b] ([];
    if length > 0 and $a <= .[-1][1] then .[-1][1] = ([.[-1][1], $b] | max) else . + [[$a, $b]] end);
# The intervals left when the intervals $c are cut out. The result is sorted and disjoint.
def cut($c): merge | reduce ($c | merge)[] as [$x, $y] (.;
    [.[] as [$a, $b] | if $y <= $a or $x >= $b then [$a, $b]
      else (if $x > $a then [$a, $x] else empty end), (if $y < $b then [$y, $b] else empty end) end]);
def reviewer: IN("spec-flow:code-review-strict", "spec-flow:ui-design-review", "code-review-strict", "ui-design-review");
def side:
  if .event | IN("turn_start", "turn_end") then "main"
  elif .event | IN("subagent_start", "subagent_stop") then "agent \(.agent_id)"
  elif .event | IN("task_create", "task_update", "agent_call", "wait_start", "wait_end") then
    if .in_agent_id == null then "main" else "agent \(.in_agent_id)" end
  else null end;
# Takes the lines of one session in order, with k true on the lines in the span.
def session($t0; $end):
  . as $l | length as $n
  | def clip: map(select(.e >= $t0 and .s <= $end) | [([.s, $t0] | max), ([.e, $end] | min)]);
  (reduce $l[] as $e ({x: 0, turns: [], prev: null, stray: false};
      if $e.event == "turn_start" then
        (.turns | last) as $t
        # A hand-back from a subagent repeats the prompt id of the open turn.
        | if $t != null and $t.e == null and $e.prompt_id != null and $e.prompt_id == $t.id then .
          else .turns += [{x: .x, s: $e.s, id: $e.prompt_id, e: null}] | .prev = "start" end
      elif $e.event == "turn_end" then
        if .prev == "start" or (.prev == "end" and $e.stop_hook_active == true) then
          .turns[-1].e = $e.s | .prev = "end"
        else .stray = (.stray or ($e.k and $e.s <= $end)) | .prev = "stray" end
      else . end
      | .x += 1)) as $walk
  | ([$walk.turns | range(0; length) as $j | .[$j] as $t | (.[$j + 1].x // $n) as $next
      | $t + {open: ($t.e == null), cut: ($t.e == null and $next < $n),
          e: ($t.e // ([$l[$t.x:$next][] | select(side == "main") | .s] | last))}
      | select(.e >= $t0 and .s <= $end)]) as $turns
  | ([range(0; $n) as $x | $l[$x] | select(.event == "subagent_start") | . as $a
      | (first(range($x + 1; $n) as $y | $l[$y] | select((.event | IN("subagent_start", "subagent_stop"))
          and .agent_id != null and .agent_id == $a.agent_id)) // null) as $next
      | (first(range($x + 1; $n) | select($l[.] | .event == "session_end"
          or (.event == "session_start" and .source == "resume"))) // $n) as $exit
      | {x: $x, id: .agent_id, type: .agent_type, s: .s, stamped_task_id: .stamped_task_id, open: ($next.event != "subagent_stop")}
      | .e = if .open then $l[$exit - 1].s else $next.s end]) as $runs
  | ([range(0; $n) as $x | $l[$x]
      | select(.event == "agent_call" and .foreground == true and .in_agent_id == null) | .agent_id as $id
      | [$runs[] | select(.id == $id and .x < $x)] | last | values]) as $fg
  | ([range(0; $n) as $x | $l[$x] | select(.event == "wait_start") | side as $side
      | (first(range($x + 1; $n) as $y | $l[$y] | select(side == $side)) // null) as $next
      | {side: $side, s: .s, e: ($next.s // $end), gap: ($next != null and $next.event != "wait_end")}
      | select(.e >= $t0 and .s <= $end)]) as $waits
  | def waits($side): [$waits[] | select(.side == $side)] | clip;
  ([range(0; $n) | select($l[.].event == "turn_start")] | first // $n) as $first
  | {turns: ($turns | length),
     main: ($turns | clip | without(waits("main") + ($fg | clip))),
     lane: {work: ($turns | clip | cut(waits("main") + ($fg | clip))), wait: (waits("main") | merge)},
     runs: [$runs[] | select(.e >= $t0 and .s <= $end)
       | {open, stamped_task_id, session: ($l[0].session // ""), iv: ([.] | clip | .[0]), review: (.type | reviewer),
          busy: (waits("agent \(.id)") as $w | [.] | clip | without($w))}],
     partial: any($l[:$first][]; .k and .s <= $end and (.event | IN("session_start", "session_end") | not)),
     gap: ($walk.stray or any($turns[]; .cut) or any($waits[]; .gap)),
     open: any($turns[]; .open)};

# The agent runs of the lines, each with its row key, cut at $end.
# Takes the kept lines. A start pairs with the next stop of the same session and agent id.
def bars($end):
  . as $k
  | [$k | to_entries[] | select(.value.event == "subagent_start") | .key as $x | .value as $a
      | select($a.s <= $end)
      | ([$k[$x + 1:][] | select(.event == "subagent_stop" and .session == $a.session
          and .agent_id != null and .agent_id == $a.agent_id)] | first) as $st
      | {s: $a.s, e: (if $st then ([$st.s, $a.s] | max | [., $end] | min) else $end end), open: ($st == null),
         l: ($a.agent_type // "agent"), review: ($a.agent_type | reviewer),
         task: (if $a.stamped_task_id != null then "\($a.session // "")|\($a.stamped_task_id)" else null end)}];

# The lines of the project, from the slurped files, sorted by time and file order.
def readlog($proj):
  [inputs | fromjson?
   | select(type == "object" and .project == $proj and (.ts | type) == "string" and (.event | type) == "string")
   | . + {s: (try (.ts | secs) catch null)} | select(.s != null)]
  | to_entries | map(.value + {i: .key}) | sort_by([.s, .i]);

# The index where the run to chart starts in the sorted lines, or null.
# It is the last clarify create, else the first stage task of the latest build.
# A build's tasks share a branch, or a session when they name no branch.
def span_from:
  def run: .metadata.branch? // "session \(.session)";
  . as $all
  | [range(0; length) | select($all[.] | .event == "task_create" and .task_id != null and .metadata.stage? != null)] as $staged
  | ([range(0; length) | select($all[.] | .event == "task_create" and .metadata.stage? == "clarify")] | last)
    // (if $staged == [] then null else
          ($all[$staged | last] | run) as $latest | first($staged[] | select($all[.] | run == $latest)) end);

# The index of the first create of a task with a stage in the sorted lines, or null.
def stage_from:
  . as $all
  | ([.[] | select(.metadata.stage? != null and .task_id != null) | {(tk): true}] | add // {}) as $staged
  | first(range(0; length) | select($all[.] | .event == "task_create" and .task_id != null and $staged[tk])) // null;

# Takes the sorted lines. $from is the index of the first line in the span.
# Returns numbers and flags, with runs even when no turn is logged; the caller writes the text.
# agent_time counts the moments with an agent running once.
def summary($from; $t0; $end):
  to_entries | map(.value + {k: (.key >= $from)}) as $lines
  | [$lines | group_by(.session)[] | sort_by([.s, .i]) | session($t0; $end)] as $s
  | {nodata: all($s[]; .turns == 0),
     main: ([$s[].main] | add // 0),
     work: ([$s[].runs[] | select(.review | not) | .busy] | add // 0),
     review: ([$s[].runs[] | select(.review) | .busy] | add // 0),
     agent_time: ([$s[].runs[].iv] | union),
     running: any($s[].runs[]; .open),
     runs: [$s[].runs[]],
     lane: {work: [$s[].lane.work[]], wait: [$s[].lane.wait[]]},
     partial: any($s[]; .partial),
     gap: any($s[]; .gap),
     open: any($s[]; .open)};
