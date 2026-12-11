#!/bin/bash
# Usage: progress-chart-html.sh <project-folder>
# Writes an HTML progress page of the last feature run in the progress log, and prints its path.
# Exit 0: page written. Exit 3: no log data. Exit 2: bad call, no jq, or a folder that cannot be used.
# Writes nothing on exit 2 or 3.
prog=progress-chart-html
here=${BASH_SOURCE[0]:-$0}
case $here in */*) here=${here%/*} ;; *) here=. ;; esac
. "$here/progress-lib.sh"
proj=${1%/}
[ -n "$proj" ] || fail 2 "usage: progress-chart-html.sh <project-folder>"
need_jq
find_data

# The folder: the profile line, else <data>/charts.
prefix='- Progress chart folder: '
profile=$proj/.claude/agent-profile.md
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
if [ -z "$first" ]; then folder=$data/charts
else
  case $first in
    '~' | '~/'*)
      [ -n "$HOME" ] || fail 2 "HOME is not set, so '$first' cannot expand"
      folder=$HOME${first#'~'} ;;
    '~'*) fail 2 "the folder '$first' is not supported: use ~ or ~/ only" ;;
    /*) folder=$first ;;
    *) folder=$proj/$first ;;
  esac
fi
find_files "$proj"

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
@media (max-width: 600px) {
  body { padding: 16px 10px 32px; }
  h1 { font-size: 26px; }
  .card, .panel { padding: 12px; }
  .cards { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .big { font-size: 24px; }
}
CSS

out=$(for f in "${files[@]}"; do cat "$f"; echo; done | jq -nRr -L "$here" --arg proj "$proj" --arg css "$css" '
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
  def plural($n; $w): "\($n) \($w)\(if $n == 1 then "" else "s" end)";

  ["clarify", "specify", "review-spec", "design", "review-design", "plan", "review-plan", "hand-over"] as $feature |

  readlog($proj) | . as $all
  | if length == 0 then "!no line for the project \($proj)" else
    ($all | span_from) as $from
    | if $from == null then "!no clarify task for the project \($proj)" else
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
          | $t + {n: $n, subj: ($r.subj | norm | title), segs: $r.out}] as $tasks
      # Tasks with one step share a row; the others have their own.
      | (reduce $tasks[] as $t ({order: [], by: {}};
          ($t | if .step != null then "s:\(.step)" else "t:\(.key)" end) as $rk
          | if .by[$rk] then .by[$rk] += [$t] else .order += [$rk] | .by[$rk] = [$t] end)
        | [.order[] as $rk | .by[$rk]]) as $tasksets
      | ($tasks | map(select(.stage as $s | any($feature[]; . == $s) | not)) | first | .n) as $firstbuild
      | ($all | summary($from; $t0; $end)) as $sum
      | [$tasksets[] | . as $ts
          | (([$ts[] | select(.stage == "build")] | first) // $ts[0]) as $tt
          | [$ts[].key] as $keys
          | [$sum.runs[] | select(.stamped_task_id != null
              and ("\(.session)|\(.stamped_task_id)" as $rk | $keys | any(. == $rk)))] as $runs
          | {title: $tt.subj,
             group: (if $firstbuild == null or ($ts[0].n < $firstbuild and ($ts[0].stage as $s | any($feature[]; . == $s)))
                     then "Planning" else "Build" end),
             open: ([$ts[].segs[] | [.s, .e]] | union),
             work: ([$runs[] | select(.review | not) | .busy] | add // 0),
             review: ([$runs[] | select(.review) | .busy] | add // 0),
             rounds: ([$ts[].round] | max)}] as $rows
      | ([$k[] | select(.s <= $end) | .session // ""] | unique | length) as $sessions
      | ($end - $t0) as $wall
      | ($proj | split("/") | last | esc) as $name
      | ($t0 | strftime("%Y%m%dT%H%M%SZ")) as $stamp
      | (($proj | split("/") | last | gsub("[^A-Za-z0-9_-]"; "-")) + "-" + $stamp + ".html") as $file

      | def card($label; $fig; $sub): h("div"; {class: "card"};
          [h("h3"; {}; $label), h("div"; {class: "big"}; $fig), h("div"; {class: "sub"}; $sub)]);
      def note($name; $text): h("p"; {class: "note", "data-note": $name}; $text);
      def li($t): h("li"; {}; $t);
      def cell($c; $n): h("td"; {"data-c": $c, "data-s": $n}; $n | dur);

      ($sum.nodata) as $nodata
      | [h("div"; {class: "cards"};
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
              [h("td"; {title: $r.title}; $r.title | esc), cell("open"; $r.open), cell("working"; $r.work), cell("review"; $r.review),
               h("td"; {"data-c": "rounds"}; if $r.rounds == null then "" else plural($r.rounds; "round") end)])]) | .l) as $trs
      | [
          "<!doctype html>",
          "<html lang=\"en\"><head><meta charset=\"utf-8\">",
          "<meta http-equiv=\"Content-Security-Policy\" content=\"default-src \u0027none\u0027; style-src \u0027unsafe-inline\u0027; script-src \u0027unsafe-inline\u0027\">",
          "<meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">",
          h("title"; {}; "\($name): progress of the run"),
          "<style>\($css)</style>",
          "</head><body><div class=\"page\">",
          h("header"; {}; [
            h("h1"; {}; "\($name): the spec-flow run"),
            h("p"; {class: "lede"}; "An agent was running for \(h("b"; {}; $sum.agent_time | dur)) of the \(h("b"; {}; $wall | dur)) between \($t0 | tm) and \($end | tm). Times are in UTC.")]),
          $top[0], $top[1],
          h("section"; {class: "panel", id: "timeline"}; [
            h("h2"; {}; "Timeline"),
            h("p"; {class: "hint"}; "The timeline is not built yet.")]),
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
          "</div></body></html>"
        ] as $page
      | ([$file] + $page) | join("\n")
    end end')
case "$out" in
  '!'*) fail 3 "no log data: ${out#!}" ;;
  '') fail 2 "jq failed" ;;
esac
name=${out%%$'\n'*}
page=${out#*$'\n'}
mkdir -p "$folder" 2>/dev/null || fail 2 "cannot make the folder $folder"
tmp=$(mktemp "$folder/.progress-page.XXXXXX" 2>/dev/null) || fail 2 "cannot write in the folder $folder"
trap 'rm -f "$tmp"' EXIT
printf '%s\n' "$page" > "$tmp" || fail 2 "cannot write in the folder $folder"
chmod 644 "$tmp"
mv -f "$tmp" "$folder/$name" || fail 2 "cannot write the page in $folder"
printf '%s\n' "$folder/$name"
