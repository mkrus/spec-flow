#!/bin/bash
# Feeds sample hook payloads to progress-log.sh and checks the files.
S="$(cd "$(dirname "$0")" && pwd)/progress-log.sh"
T=$(mktemp -d); trap 'chmod -R u+w "$T"; rm -rf "$T"' EXIT
D=$T/data; PD=$T/proj; mkdir -p "$PD/.claude"
printf '# Profile\n\n- Progress log: on\n' > "$PD/.claude/agent-profile.md"
export CLAUDE_PLUGIN_DATA=$D CLAUDE_PROJECT_DIR=$PD
fail=0
ok() { [ "$2" = "$3" ] || { echo "FAIL $1: got '$2', want '$3'"; fail=1; }; }
run() { local o; o=$(printf '%s' "$1" | bash "$S" 2>&1); ok "quiet exit ${o:0:30}" "$?:$o" "0:"; }
log=$D/progress/s1.jsonl
last() { tail -n1 "$log" | jq -c "$1"; }
lines() { wc -l < "$log" | tr -d ' '; }
# Without the count, a call that writes nothing passes on the line before it.
adds() { local n; n=$(lines); run "$1"; ok "one line: ${1:0:60}" "$(lines)" $((n + 1)); }
tu() { echo '{"hook_event_name":"PostToolUse","session_id":"s1","cwd":"/p","tool_name":"TaskUpdate","tool_input":{"taskId":"'$1'"'"$2"'},"tool_response":{"success":true}}'; }
ag='{"hook_event_name":"PostToolUse","session_id":"s1","cwd":"/p","tool_name":"Agent","tool_input":{"description":"probe","subagent_type":"gp","prompt":"MARK-PROMPT"},"tool_response":{"agentId":"a1","prompt":"MARK-PROMPT"}}'
st='{"hook_event_name":"SubagentStart","session_id":"s1","cwd":"/p/w","agent_id":"a1","agent_type":"gp"}'
sp='{"hook_event_name":"SubagentStop","session_id":"s1","cwd":"/p/w","agent_id":"a1","agent_type":"gp","stop_hook_active":false}'
tc='{"hook_event_name":"PostToolUse","session_id":"s1","cwd":"/p","tool_name":"TaskCreate","tool_input":{"subject":"A","description":"MARK-DESC","metadata":{"stage":"plan","round":null,"zz":"MARK-META"}},"tool_response":{"task":{"id":"1"}}}'

run "$tc"; ok create "$(last '[.event,.task_id,.subject,.status,.metadata,.project]')" '["task_create","1","A",null,{"stage":"plan"},"'$PD'"]'
run "$(tu 1 ',"status":"in_progress"')"; ok update "$(last '[.event,.status,.subject,.metadata,.stamped_task_id]')" '["task_update","in_progress",null,null,null]'
run "$ag"; ok agent "$(last '[.event,.agent_id,.agent_type,.description,.stamped_task_id]')" '["agent_call","a1","gp","probe","1"]'
run "$st"; ok start "$(last '[.event,.agent_id,.agent_type,.stamped_task_id]')" '["subagent_start","a1","gp","1"]'
run "$sp"; ok stop "$(last '[.event,.stamped_task_id]')" '["subagent_stop","1"]'
grep -q MARK "$log" && { echo "FAIL privacy: marker in log"; fail=1; }
run "$(tu 2 ',"status":"in_progress"')"; run "$ag"; ok stamp-last "$(last .stamped_task_id)" '"2"'
run "$(tu 1 ',"status":"completed"')"; run "$ag"; ok other-task "$(last .stamped_task_id)" '"2"'
run "$(tu 2 ',"subject":"renamed"')"; run "$ag"; ok no-status "$(last .stamped_task_id)" '"2"'
for s in completed pending deleted; do
  run "$(tu 2 ',"status":"in_progress"')"; run "$(tu 2 ",\"status\":\"$s\"")"; adds "$sp"
  ok "clear $s" "$(last 'has("stamped_task_id")')" false
done
# Two updates in one message run their hooks at once: the next task keeps its stamp.
t2() { tu "$@" | sed 's/"s1"/"s2"/' | bash "$S"; }
lost=0
for i in $(seq 20); do
  t2 11 ',"status":"in_progress"'
  t2 11 ',"status":"completed"' & t2 12 ',"status":"in_progress"' & wait
  [ "$(cat "$D/progress/s2.state" 2>/dev/null)" = 12 ] || lost=$((lost + 1))
done
ok parallel-updates "$lost" 0
mkdir "$D/progress/s2.lock"; t2 13 ',"status":"in_progress"'
ok stale-lock "$(cat "$D/progress/s2.state"):$(ls -d "$D/progress/s2.lock" 2>/dev/null)" 13:
n=$(wc -l < "$log"); run "$(tu 9 ',"status":"completed"' | sed 's/true/false/')"; ok failed-call "$(wc -l < "$log")" "$n"
run "$(tu 5 ',"status":"in_progress"')"
run '{"hook_event_name":"PostToolUse","session_id":"s1","tool_name":"TaskUpdate","tool_input":{"status":"in_progress"},"tool_response":{"success":true}}'
ok no-id-keeps-state "$(cat "$D/progress/s1.state" 2>&1)" 5
run 'not json'; run ''
run '{"hook_event_name":"SubagentStart","session_id":"../x","agent_id":"a"}'
ok bad-sid "$(find "$T" -name 'x*' | wc -l | tr -d ' ')" 0
# An empty string counts as no value.
adds '{"hook_event_name":"SubagentStop","session_id":"s1","agent_id":"","agent_type":""}'
ok empty-agent-keys "$(last '[has("agent_id"),has("agent_type")]')" '[false,false]'
run '{"hook_event_name":"PostToolUse","session_id":"s1","tool_name":"Agent","tool_input":{"description":"","subagent_type":""},"tool_response":{"agentId":""}}'
ok empty-agent-call "$(last '[.event,has("agent_id"),has("agent_type"),has("description")]')" '["agent_call",false,false,false]'
run '{"hook_event_name":"PostToolUse","session_id":"s1","tool_name":"TaskCreate","tool_input":{"subject":"","metadata":{"stage":"","round":""}},"tool_response":{"task":{"id":"7"}}}'
ok empty-create "$(last '[.event,.task_id,has("subject"),has("metadata")]')" '["task_create","7",false,false]'
run '{"hook_event_name":"PostToolUse","session_id":"s1","tool_name":"TaskCreate","tool_input":{"subject":"B","metadata":{"stage":"","round":2}},"tool_response":{"task":{"id":"8"}}}'
ok empty-stage "$(last .metadata)" '{"round":2}'
tm() { echo '{"hook_event_name":"PostToolUse","session_id":"s1","tool_name":"TaskCreate","tool_input":{"subject":"S","metadata":'"$1"'},"tool_response":{"task":{"id":"9"}}}'; }
run "$(tm '{"stage":"build","step":"s1","zz":"x"}')"; ok step-create "$(last .metadata)" '{"stage":"build","step":"s1"}'
run "$(tu 9 ',"metadata":{"step":"s2","zz":"x"}')"; ok step-update "$(last .metadata)" '{"step":"s2"}'
run "$(tm '{"stage":"build","step":""}')"; ok step-empty "$(last .metadata)" '{"stage":"build"}'
run "$(tm '{"stage":"build","step":null}')"; ok step-null "$(last .metadata)" '{"stage":"build"}'
run "$(tm '{"stage":"build"}')"; ok step-missing "$(last .metadata)" '{"stage":"build"}'
run "$(tm '{"mark":"land","branch":"feat/a b","checkout":"/r/main","zz":"x"}')"
ok mark-create "$(last .metadata)" '{"branch":"feat/a b","mark":"land","checkout":"/r/main"}'
run "$(tu 9 ',"metadata":{"branch":"feat/a","zz":"x"}')"; ok branch-update "$(last .metadata)" '{"branch":"feat/a"}'
run "$(tm '{"mark":"build-end","branch":"","checkout":null}')"; ok mark-empty "$(last .metadata)" '{"mark":"build-end"}'
run "$(tu 6 ',"status":"in_progress"')"
run "$(tu 6 ',"status":""')"; run "$ag"
ok empty-status-keeps-stamp "$(last .stamped_task_id)" '"6"'
run "$(tu '' ',"status":"in_progress"')"
ok empty-id-no-state "$(cat "$D/progress/s1.state" 2>&1)" 6
ok empty-id-line "$(last '[.event,has("task_id")]')" '["task_update",false]'
n=$(wc -l < "$log"); f=$(ls -A "$D/progress" | wc -l)
echo "$st" | CLAUDE_PROJECT_DIR= bash "$S"
ok empty-project-dir "$(wc -l < "$log"):$(ls -A "$D/progress" | wc -l)" "$n:$f"
echo "$st" | sed 's/"s1"/""/' | bash "$S"
ok empty-session-lines "$(wc -l < "$log")" "$n"
ok empty-session-files "$(ls -A "$D/progress" | wc -l)" "$f"
# Session events.
ss() { echo '{"hook_event_name":"SessionStart","session_id":"s1","cwd":"/p","source":"'$1'"}'; }
se() { echo '{"hook_event_name":"SessionEnd","session_id":"s1","cwd":"/p","reason":"'$1'"}'; }
keys='[keys[]] | sort | join(",")'
sh=$(cat "$D/progress/s1.state"); n=$(wc -l < "$log" | tr -d " ")
run "$(ss startup)"; ok session-start "$(last '[.event,.source]')" '["session_start","startup"]'
ok session-start-keys "$(last "$keys")" '"event,project,session,source,ts"'
run "$(se clear)"; ok session-end "$(last '[.event,.reason]')" '["session_end","clear"]'
ok session-end-keys "$(last "$keys")" '"event,project,reason,session,ts"'
run "$(ss x-new)"; ok session-unknown "$(last .source)" '"x-new"'
run "$(ss resume)"; run "$(se other)"
ok session-all-logged "$(wc -l < "$log" | tr -d " ")" $((n + 5))
ok session-state-kept "$(cat "$D/progress/s1.state")" "$sh"
echo "$sh" | grep -q . && { rm "$D/progress/s1.state"; run "$(ss clear)"; run "$(se logout)"
  [ -e "$D/progress/s1.state" ] && g=made || g=none; ok session-no-state "$g" none; printf '%s\n' "$sh" > "$D/progress/s1.state"; }
run '{"hook_event_name":"SessionStart","session_id":"s1","source":""}'
ok empty-source "$(last '[.event,has("source")]')" '["session_start",false]'
run '{"hook_event_name":"SessionEnd","session_id":"s1","reason":""}'
ok empty-reason "$(last '[.event,has("reason")]')" '["session_end",false]'
adds '{"hook_event_name":"SessionEnd","session_id":"s1"}'
ok missing-reason "$(last '[.event,has("reason")]')" '["session_end",false]'
# Session events and the stamp: no agent, task or stamp key.
adds "$(ss startup)"
ok session-no-stamp "$(last 'has("stamped_task_id") or has("agent_id") or has("agent_type") or has("task_id")')" false
# Switch: the log is off unless a line is exactly "- Progress log: on".
swt() { printf -- "$2" > "$PD/.claude/agent-profile.md"; [ "$2" = NOFILE ] && rm "$PD/.claude/agent-profile.md"; rm -rf "$D/progress/sw"*
  echo "$st" | sed 's/"s1"/"sw"/' | bash "$S"; [ -e "$D/progress/sw.jsonl" ] && g=on || g=off; ok "switch $1" "$g" "$3"; }
swt on 'x\n- Progress log: on\n' on
swt on-spaces '- Progress log: on  \t\n' on
swt on-cr '- Progress log: on\r\n' on
swt on-no-newline '- Progress log: on' on
swt on-elsewhere '## Other\n- Progress log: on\n' on
swt off '- Progress log: off\n' off
swt ON '- Progress log: ON\n' off
swt no-line '- Owner: x\n' off
swt indented ' - Progress log: on\n' off
swt suffix '- Progress log: on!\n' off
swt no-profile NOFILE off
printf -- '- Progress log: off\n' > "$PD/.claude/agent-profile.md"
rm -rf "$D/progress/sw"*; tu 1 ',"status":"in_progress"' | sed 's/"s1"/"sw"/' | bash "$S"
ok off-no-state "$(ls "$D/progress" | grep -c '^sw')" 0
printf -- '- Progress log: on\n' > "$PD/.claude/agent-profile.md"
echo "$st" | sed 's/"s1"/"sw"/' | env -u CLAUDE_PROJECT_DIR bash "$S"; ok unset-project-dir "$(ls "$D/progress" | grep -c '^sw')" 0
# .spec-flow/ wins over .claude/.
sw() { rm -rf "$D/progress/sw"*; echo "$st" | sed 's/"s1"/"sw"/' | bash "$S"; [ -e "$D/progress/sw.jsonl" ] && echo on || echo off; }
mkdir "$PD/.spec-flow"; printf -- '- Progress log: off\n' > "$PD/.spec-flow/agent-profile.md"
ok new-path-off-wins "$(sw)" off
printf -- '- Progress log: on\n' > "$PD/.spec-flow/agent-profile.md"; printf -- '- Progress log: off\n' > "$PD/.claude/agent-profile.md"
ok new-path-on-wins "$(sw)" on
rm -r "$PD/.spec-flow"; printf -- '- Progress log: on\n' > "$PD/.claude/agent-profile.md"
echo "$st" | env -u CLAUDE_PLUGIN_DATA bash "$S"; ok no-data $? 0
B=$T/bin; mkdir "$B"
for t in cat grep mkdir mv rm; do ln -s "$(command -v $t)" "$B/$t"; done
echo "$st" | sed 's/"s1"/"s4"/' | CLAUDE_PLUGIN_DATA=$T/nojq PATH=$B "$(command -v bash)" "$S"
rc=$?; [ -e "$T/nojq" ] && nj=made || nj=none; ok no-jq "$rc:$nj" 0:none
if [ "$(id -u)" != 0 ]; then
  mkdir -p "$T/ro/progress"; chmod 500 "$T/ro/progress"
  o=$(echo "$st" | CLAUDE_PLUGIN_DATA=$T/ro bash "$S" 2>&1); ok unwritable "$?:$o" "0:"
  chmod 500 "$T/ro"; o=$(echo "$st" | CLAUDE_PLUGIN_DATA=$T/ro/new bash "$S" 2>&1); ok no-mkdir "$?:$o" "0:"
fi
# The session events follow the switch and never block.
for ev in "$(ss startup)" "$(se clear)"; do
  name=$(echo "$ev" | jq -r .hook_event_name)
  printf -- '- Progress log: off\n' > "$PD/.claude/agent-profile.md"
  rm -rf "$D/progress/sw"*; echo "$ev" | sed 's/"s1"/"sw"/' | bash "$S"
  ok "$name off" "$(ls "$D/progress" | grep -c '^sw')" 0
  rm "$PD/.claude/agent-profile.md"
  echo "$ev" | sed 's/"s1"/"sw"/' | bash "$S"
  ok "$name no-profile" "$(ls "$D/progress" | grep -c '^sw')" 0
  printf -- '- Progress log: on\n' > "$PD/.claude/agent-profile.md"
  echo "$ev" | sed 's/"s1"/"sw"/' | env -u CLAUDE_PROJECT_DIR bash "$S"
  ok "$name unset-project-dir" "$(ls "$D/progress" | grep -c '^sw')" 0
  echo "$ev" | env -u CLAUDE_PLUGIN_DATA bash "$S"; ok "$name no-data" $? 0
  echo "$ev" | sed 's/"s1"/"s5"/' | CLAUDE_PLUGIN_DATA=$T/nojq PATH=$B "$(command -v bash)" "$S"
  rc=$?; [ -e "$T/nojq" ] && nj=made || nj=none; ok "$name no-jq" "$rc:$nj" 0:none
  echo "$ev" | sed 's/"s1"/"..\/x"/' | bash "$S"
  ok "$name bad-sid" "$(find "$T" -name 'x*' | wc -l | tr -d ' ')" 0
  if [ "$(id -u)" != 0 ]; then
    o=$(echo "$ev" | CLAUDE_PLUGIN_DATA=$T/ro bash "$S" 2>&1); ok "$name unwritable" "$?:$o" "0:"
  fi
done
# Turns and waits.
hk() { echo '{"hook_event_name":"'$1'","session_id":"s1","transcript_path":"/t/s1.jsonl","cwd":"/p","permission_mode":"default"'"$2"'}'; }
tool() { hk "$1" ',"tool_name":"'$2'","tool_input":{},"tool_response":{}'"$3"; }
bare='"event,project,session,ts"'
adds "$(hk UserPromptSubmit ',"prompt_id":"9809d53f-bbce-4770-9c76-b9e6c693caea","prompt":"MARK-ID"')"
ok turn-start "$(last '[.event,.prompt_id]')" '["turn_start","9809d53f-bbce-4770-9c76-b9e6c693caea"]'
ok turn-start-keys "$(last "$keys")" '"event,project,prompt_id,session,ts"'
ok turn-start-no-prompt "$(grep -c MARK-ID "$log")" 0
for extra in '' ',"prompt_id":""'; do
  adds "$(hk UserPromptSubmit "$extra")"
  ok "no prompt-id $extra" "$(last "$keys")" "$bare"
done
for e in Stop StopFailure Interrupt; do
  n=$(lines); run "$(hk $e '')"
  ok "turn-end $e" "$(lines):$(last .event)" "$((n + 1)):\"turn_end\""
  ok "turn-end $e keys" "$(last "$keys")" "$bare"
done
run "$(hk Stop ',"stop_hook_active":true,"last_assistant_message":"ok","background_tasks":[],"session_crons":[]')"
ok stop-active "$(last '[.event,.stop_hook_active]')" '["turn_end",true]'
for v in 'Stop false' 'Stop "true"' 'StopFailure true' 'Interrupt true'; do
  adds "$(hk ${v% *} ",\"stop_hook_active\":${v#* }")"
  ok "stop-active left out: $v" "$(last "$keys")" "$bare"
done
for w in AskUserQuestion ExitPlanMode; do
  run "$(tool PreToolUse $w)"; ok "wait-start $w" "$(last '[.event,.wait]')" "[\"wait_start\",\"$w\"]"
  ok "wait-start $w keys" "$(last "$keys")" '"event,project,session,ts,wait"'
  run "$(tool PostToolUse $w)"; ok "wait-end $w" "$(last '[.event,.wait]')" "[\"wait_end\",\"$w\"]"
  ok "wait-end $w keys" "$(last "$keys")" '"event,project,session,ts,wait"'
done
el=$(hk Elicitation ',"mcp_server_name":"srv","message":"m","mode":"form","requested_schema":{"type":"object"}')
run "$el"; ok elicitation "$(last '[.event,.wait]')" '["wait_start","Elicitation"]'
for a in accept decline cancel; do
  adds "$(hk ElicitationResult ",\"mcp_server_name\":\"srv\",\"action\":\"$a\",\"mode\":\"form\"")"
  ok "elicitation-result $a" "$(last '[.event,.wait]')" '["wait_end","Elicitation"]'
done
for t in Bash Agent TaskCreate; do
  n=$(lines); run "$(tool PreToolUse $t)"; ok "pre $t writes nothing" "$(lines)" "$n"
done
# in_agent_id: the agent that the hook fired in.
in_cases() {
  tool PostToolUse TaskCreate "$1"
  tool PostToolUse TaskUpdate "$1"
  tool PostToolUse Agent "$1"
  tool PreToolUse AskUserQuestion "$1"
  tool PostToolUse ExitPlanMode "$1"
  hk Elicitation "$1"
  hk ElicitationResult "$1"
}
while IFS= read -r p; do
  adds "$p"; ok "in-agent $(last .event)" "$(last .in_agent_id)" '"a7"'
done < <(in_cases ',"agent_id":"a7","agent_type":"gp"')
for extra in '' ',"agent_id":""'; do
  while IFS= read -r p; do
    adds "$p"; ok "no in-agent $(last .event) $extra" "$(last 'has("in_agent_id")')" false
  done < <(in_cases "$extra")
done
call() { hk PostToolUse ',"tool_name":"Agent","tool_input":{"description":"probe","subagent_type":"gp","prompt":"p"},"tool_response":{'"$1"'"agentId":"a1"}'"$2"; }
run "$(call '' ',"agent_id":"a7","agent_type":"gp"')"
ok nested-call "$(last '[.event,.agent_id,.in_agent_id]')" '["agent_call","a1","a7"]'
run "$(call '"status":"completed",' '')"; ok foreground "$(last '[.event,.foreground]')" '["agent_call",true]'
run "$(call '"status":"async_launched",' '')"; ok background "$(last '[.event,has("foreground")]')" '["agent_call",false]'
adds "$(call '' '')"; ok no-agent-status "$(last '[.event,has("foreground")]')" '["agent_call",false]'
for e in UserPromptSubmit Stop StopFailure Interrupt; do
  n=$(lines); run "$(hk $e ',"agent_id":"a7","agent_type":"gp"')"; ok "$e in an agent" "$(lines)" "$n"
done
# Only a turn_start has the prompt id.
pid=',"prompt_id":"p-9"'
while IFS= read -r p; do
  adds "$p"; ok "no prompt-id on $(last .event)" "$(last 'has("prompt_id")')" false
done < <(
  in_cases "$pid"
  for e in Stop StopFailure Interrupt SessionStart SessionEnd; do hk $e "$pid"; done
  for e in SubagentStart SubagentStop; do hk $e ",\"agent_id\":\"a1\"$pid"; done
)
# Turn and wait events log no prompt, reply, message or tool input.
secret='"prompt":"MARK-1","last_assistant_message":"MARK-2","error":"MARK-3","error_details":"MARK-4","tool_input":{"questions":[{"question":"MARK-5"}],"plan":"MARK-6"},"tool_response":{"answers":{"q":"MARK-7"},"plan":"MARK-8"},"message":"MARK-9","content":{"user":"MARK-10"},"requested_schema":{"title":"MARK-11"},"mcp_server_name":"MARK-12","url":"MARK-13","action":"accept","background_tasks":[{"description":"MARK-14"}]'
new_events() {
  for e in UserPromptSubmit Stop StopFailure Interrupt Elicitation ElicitationResult; do hk $e ",$secret"; done
  for e in PreToolUse PostToolUse; do
    for w in AskUserQuestion ExitPlanMode; do hk $e ",\"tool_name\":\"$w\",$secret"; done
  done
}
n=$(lines)
while IFS= read -r p; do run "$p"; done < <(new_events)
ok privacy-all-logged "$(lines)" $((n + 10))
ok privacy-new "$(grep -c MARK "$log")" 0
# They leave the stamp alone, follow the switch and never block.
run "$(tu 3 ',"status":"in_progress"')"
while IFS= read -r p; do
  name=$(echo "$p" | jq -r '.hook_event_name + " " + (.tool_name // "")')
  adds "$p"
  ok "$name no-stamp" "$(last 'has("stamped_task_id")')" false
  ok "$name state-kept" "$(cat "$D/progress/s1.state" 2>&1)" 3
  printf -- '- Progress log: off\n' > "$PD/.claude/agent-profile.md"
  rm -rf "$D/progress/sw"*; run "$(echo "$p" | sed 's/"s1"/"sw"/')"
  ok "$name off" "$(ls "$D/progress" | grep -c '^sw')" 0
  printf -- '- Progress log: on\n' > "$PD/.claude/agent-profile.md"
  o=$(echo "$p" | CLAUDE_PLUGIN_DATA=$T/nojq PATH=$B "$(command -v bash)" "$S" 2>&1); rc=$?
  [ -e "$T/nojq" ] && nj=made || nj=none; ok "$name no-jq" "$rc:$o:$nj" 0::none
done < <(new_events)
# hooks.json: no hook runs on every tool call.
H="$(dirname "$S")/../hooks/hooks.json"
hj() { ok "hooks $1" "$(jq -c "$2" "$H" 2>&1)" "$3"; }
hj exact-tool-names '[.hooks.PreToolUse[], .hooks.PostToolUse[]] | all((.matcher // "") | test("^[A-Za-z]+([|][A-Za-z]+)*$"))' true
hj one-command '[.hooks[][].hooks[] | [.type, .command, .timeout]] | unique' '[["command","bash \"${CLAUDE_PLUGIN_ROOT}/scripts/progress-log.sh\"",5]]'
hj pre-tools '[.hooks.PreToolUse[].matcher]' '["AskUserQuestion|ExitPlanMode"]'
hj post-tools '[.hooks.PostToolUse[].matcher]' '["TaskCreate|TaskUpdate|Agent|AskUserQuestion|ExitPlanMode"]'
for e in UserPromptSubmit Stop StopFailure Interrupt Elicitation ElicitationResult; do
  hj "$e" "[.hooks.$e[] | has(\"matcher\")]" '[false]'
done
[ $fail = 0 ] && echo "all passed"; exit $fail
