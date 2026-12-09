#!/bin/bash
# Feeds sample hook payloads to progress-log.sh and checks the files.
S="$(cd "$(dirname "$0")" && pwd)/progress-log.sh"
T=$(mktemp -d); trap 'chmod -R u+w "$T"; rm -rf "$T"' EXIT
D=$T/data; export CLAUDE_PLUGIN_DATA=$D CLAUDE_PROJECT_DIR=/proj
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

run "$tc"; ok create "$(last '[.event,.task_id,.subject,.status,.metadata,.project]')" '["task_create","1","A",null,{"stage":"plan"},"/proj"]'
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
echo "$st" | sed 's/"s1"/"s3"/' | env -u CLAUDE_PROJECT_DIR bash "$S"
ok cwd-fallback "$(tail -n1 "$D/progress/s3.jsonl" | jq -r .project)" /p/w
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
[ $fail = 0 ] && echo "all passed"; exit $fail
