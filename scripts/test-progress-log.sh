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
  run "$(tu 2 ',"status":"in_progress"')"; run "$(tu 2 ",\"status\":\"$s\"")"; run "$sp"
  ok "clear $s" "$(last 'has("stamped_task_id")')" false
done
n=$(wc -l < "$log"); run "$(tu 9 ',"status":"completed"' | sed 's/true/false/')"; ok failed-call "$(wc -l < "$log")" "$n"
run "$(tu 5 ',"status":"in_progress"')"
run '{"hook_event_name":"PostToolUse","session_id":"s1","tool_name":"TaskUpdate","tool_input":{"status":"in_progress"},"tool_response":{"success":true}}'
ok no-id-keeps-state "$(cat "$D/progress/s1.state" 2>&1)" 5
run 'not json'; run ''
run '{"hook_event_name":"SubagentStart","session_id":"../x","agent_id":"a"}'
ok bad-sid "$(find "$T" -name 'x*' | wc -l | tr -d ' ')" 0
# An empty string counts as no value.
run '{"hook_event_name":"SubagentStop","session_id":"s1","agent_id":"","agent_type":""}'
ok empty-agent-keys "$(last '[has("agent_id"),has("agent_type")]')" '[false,false]'
run '{"hook_event_name":"PostToolUse","session_id":"s1","tool_name":"Agent","tool_input":{"description":"","subagent_type":""},"tool_response":{"agentId":""}}'
ok empty-agent-call "$(last '[.event,has("agent_id"),has("agent_type"),has("description")]')" '["agent_call",false,false,false]'
run '{"hook_event_name":"PostToolUse","session_id":"s1","tool_name":"TaskCreate","tool_input":{"subject":"","metadata":{"stage":"","round":""}},"tool_response":{"task":{"id":"7"}}}'
ok empty-create "$(last '[.event,.task_id,has("subject"),has("metadata")]')" '["task_create","7",false,false]'
run '{"hook_event_name":"PostToolUse","session_id":"s1","tool_name":"TaskCreate","tool_input":{"subject":"B","metadata":{"stage":"","round":2}},"tool_response":{"task":{"id":"8"}}}'
ok empty-stage "$(last .metadata)" '{"round":2}'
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
run '{"hook_event_name":"SessionEnd","session_id":"s1"}'
ok missing-reason "$(last '[.event,has("reason")]')" '["session_end",false]'
# Session events and the stamp: no agent, task or stamp key.
run "$(ss startup)"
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
echo "$st" | env -u CLAUDE_PLUGIN_DATA bash "$S"; ok no-data $? 0
B=$T/bin; mkdir "$B"
for t in cat mkdir mv rm; do ln -s "$(command -v $t)" "$B/$t"; done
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
[ $fail = 0 ] && echo "all passed"; exit $fail
