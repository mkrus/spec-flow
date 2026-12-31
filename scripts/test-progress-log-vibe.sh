#!/usr/bin/env bash
# Tests for progress-log-vibe.sh, with the inputs of a real Vibe session.
set -u
root=$(cd "$(dirname "$0")/.." && pwd)
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
failed=0
check() { if [ "$2" = "$3" ]; then echo "ok   $1"; else
    echo "FAIL $1: got '$2', want '$3'"
    failed=1
fi; }

project=$tmp/project
mkdir -p "$project/.spec-flow"
switch() { echo "- Progress log: $1" >"$project/.spec-flow/agent-profile.md"; }
data=$tmp/data
log=$data/progress/session-1.jsonl
hook() { printf '%s' "$1" | PLUGIN_DATA=$data bash "$root/scripts/progress-log-vibe.sh"; }
replay() { while IFS= read -r line; do hook "${line//\/tmp\/project/$project}"; done <"$root/scripts/fixtures/vibe/probe.jsonl"; }
get() { jq -rs "$1" "$log"; }

switch off
out=$(replay 2>&1)
check off-writes-nothing "$(ls "$data" 2>/dev/null)" ""
check off-prints-nothing "$out" ""

switch on
out=$(replay 2>&1)
check prints-nothing "$out" ""
check events "$(get 'map(.event) | join(" ")')" \
    "session_start turn_start task_create task_create task_update subagent_start agent_call subagent_stop subagent_start agent_call subagent_stop wait_start wait_end task_update task_update turn_end"
check one-session "$(get 'map(.session) | unique | join(",")')" session-1
check project "$(get 'map(.project) | unique | join(",")')" "$project"
check stages "$(get '[.[] | select(.event == "task_create") | .metadata.stage] | join(",")')" clarify,specify
check agent-call "$(get '[.[] | select(.event == "agent_call")][0] | [.agent_id, .agent_type, .description, .stamped_task_id] | join(",")')" \
    child-1,spec-flow:clarification,clarification,clarify
check calls-block "$(get '[.[] | select(.event == "agent_call") | .foreground] | map(tostring) | join(",")')" true,true
check skipped "$(get '[.[] | select(.task_id == "specify" and .event == "task_update")] | last | [.status, .subject] | join(",")')" \
    "completed,Write the spec (skipped)"
check no-prompt-text "$(grep -c 'hello.txt' "$log")" 0

# Cases that the probe did not cover.
rm -rf "$data"
todo() {
    jq -nc --arg cwd "$project" --argjson todos "$1" '{hook_event_name: "post_tool", tool_name: "vibe.todo",
        session_id: "session-1", parent_session_id: null, cwd: $cwd, tool_status: "success",
        tool_input: {action: "write"}, tool_output: {todos: $todos}}'
}
write() { hook "$(todo "$1")"; }
last() { get '.[-1] | [.event, .task_id, .status] | map(. // "-") | join(",")'; }

write '[{"id":"s1-build","content":"Build s1 [branch: hello]","status":"in_progress"},{"id":"extra","content":"Choose","status":"pending"}]'
check step-metadata "$(get '.[0].metadata | [.step, .stage, .branch] | join(",")')" s1,build,hello
check branch-leaves-subject "$(get '.[0].subject')" "Build s1"
check in-progress-last "$(last)" task_update,s1-build,in_progress
write '[{"id":"s1-build","content":"Build s1 [branch: hello]","status":"completed"}]'
check dropped-open-item "$(get '[.[] | select(.task_id == "extra")] | last | .status')" deleted
n=$(wc -l <"$log")
write '[{"id":"s1-build","content":"Build s1 [branch: hello]","status":"completed"}]'
check same-list-no-lines "$(wc -l <"$log")" "$n"
write '[{"id":"mark-build-end","content":"Build ended [branch: hello]","status":"completed"}]'
check mark "$(get '[.[] | select(.task_id == "mark-build-end")][0].metadata | [.mark, .branch] | join(",")')" build-end,hello
check dropped-done-item "$(get '[.[] | select(.task_id == "s1-build" and .status == "deleted")] | length')" 0
write '[{"id":"s1-build","content":"Build s1","status":"pending"}]'
check second-run "$(last)" 'task_create,s1-build#2,-'
write '[{"id":"review","content":"Review, round 1","status":"in_progress"}]'
check review-loop-stage "$(get '[.[] | select(.task_id == "review#2" and .event == "task_create")][0].metadata.stage')" review

exit $failed
