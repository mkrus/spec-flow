#!/bin/bash
# Translates one Mistral Vibe hook input into the Claude Code hook inputs that progress-log.sh reads.
# Never prints, never fails.
exec >/dev/null 2>&1
command -v jq >/dev/null || exit 0
[ -n "$PLUGIN_DATA" ] || exit 0
input=$(cat)

field() { printf '%s' "$input" | jq -r "$1 // empty"; }
project=$(field .cwd)
[ -n "$project" ] || exit 0
profile=$project/.spec-flow/agent-profile.md
[ -f "$profile" ] || profile=$project/.claude/agent-profile.md
grep -Eq '^- Progress log: on[[:space:]]*$' "$profile" || exit 0

event=$(field .hook_event_name)
own=$(field .session_id)
parent=$(field .parent_session_id)
sid=${parent:-$own}
[[ "$sid" =~ ^[A-Za-z0-9_-]+$ ]] || exit 0

dir=$PLUGIN_DATA/progress
mkdir -p "$dir" || exit 0
log=$(cd "$(dirname "$0")" && pwd)/progress-log.sh

# Sends one Claude Code hook input to the log. $1 is a jq filter over the Vibe input.
emit() {
    local filter=$1
    shift
    printf '%s' "$input" | jq -c "$@" "{session_id: \$sid} + ($filter)" --arg sid "$sid" |
        CLAUDE_PROJECT_DIR=$project CLAUDE_PLUGIN_DATA=$PLUGIN_DATA bash "$log"
}

# Vibe runs hooks of parallel calls at once. A lock left by a killed hook is taken over after about a second.
lock=$dir/$sid.vibe.lock
locked() {
    for _ in $(seq 50); do mkdir "$lock" && break; sleep 0.02; done
    trap 'rmdir "$lock"' EXIT
}

# Agent starts that wait for their subagent's first turn, one JSON object a line.
pending=$dir/$sid.vibe-spawns
# The subagents already logged, one id a line.
known=$dir/$sid.vibe-agents

tool=$(field .tool_name)
case $event:$tool in
    session_start:*) emit '{hook_event_name: "SessionStart", source}' ;;
    session_end:*) emit '{hook_event_name: "SessionEnd", reason}' ;;
    pre_agent:*)
        if [ -z "$parent" ]; then
            emit '{hook_event_name: "UserPromptSubmit", prompt_id: .turn_id}'
        else
            locked
            type=$(field .agent_name)
            name=
            if ! grep -qxF "$own" "$known"; then
                printf '%s\n' "$own" >>"$known"
                name=$(jq -rs --arg t "$type" 'map(select(.config == $t))[0].name // empty' "$pending")
                if [ -n "$name" ]; then
                    jq -cs --arg t "$type" '(map(.config == $t) | index(true)) as $i | del(.[$i])[]' "$pending" >"$pending.$$" &&
                        mv "$pending.$$" "$pending"
                fi
            fi
            emit '{hook_event_name: "SubagentStart", agent_id: .session_id, agent_type: .agent_name}'
            # The main session waits for its agents, so each turn is a blocking call. The log takes it after the start.
            emit '{hook_event_name: "PostToolUse", tool_name: "Agent",
                   tool_input: {description: $name, subagent_type: .agent_name},
                   tool_response: {agentId: .session_id, status: "completed"}}' --arg name "$name"
        fi
        ;;
    post_agent:*)
        if [ -z "$parent" ]; then
            emit '{hook_event_name: "Stop"}'
        else
            emit '{hook_event_name: "SubagentStop", agent_id: .session_id, agent_type: .agent_name}'
        fi
        ;;
    pre_tool:agents.spawn)
        locked
        printf '%s' "$input" | jq -c '{config: .tool_input.config_name, name: .tool_input.name}' >>"$pending"
        ;;
    post_tool:agents.spawn)
        # A failed start gets no subagent, so it stops waiting.
        [ "$(field .tool_status)" = failure ] || exit 0
        locked
        jq -cs --arg n "$(field .tool_input.name)" 'map(select(.name != $n))[]' "$pending" >"$pending.$$" &&
            mv "$pending.$$" "$pending"
        ;;
    pre_tool:ui.ask_user_question)
        emit '{hook_event_name: "PreToolUse", tool_name: "AskUserQuestion", agent_id: $agent}' --arg agent "${parent:+$own}"
        ;;
    post_tool:ui.ask_user_question)
        emit '{hook_event_name: "PostToolUse", tool_name: "AskUserQuestion", agent_id: $agent}' --arg agent "${parent:+$own}"
        ;;
    post_tool:vibe.todo)
        # Only the main session's list holds the run's stages.
        [ -z "$parent" ] && [ "$(field .tool_status)" = success ] || exit 0
        printf '%s' "$input" | jq -e '.tool_input.action == "write" and (.tool_output.todos | type) == "array"' || exit 0
        locked
        state=$dir/$sid.vibe-todos
        [ -s "$state" ] || echo '{"run": 1, "items": {}}' >"$state"
        # One line per log call, then the new state as the last line.
        out=$(printf '%s' "$input" | jq -c --slurpfile state "$state" --arg project "$project" -f "${log%.sh}-vibe.jq") || exit 0
        printf '%s\n' "$out" | sed '$d' | while IFS= read -r call; do
            input=$call
            emit '.'
        done
        printf '%s\n' "$out" | tail -n 1 >"$state.$$" && mv "$state.$$" "$state"
        ;;
esac
exit 0
