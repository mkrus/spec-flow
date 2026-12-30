#!/bin/bash
# Appends one JSON line per task, agent, session, turn or wait event. Never prints, never fails.
exec 2>/dev/null
[ -n "$CLAUDE_PROJECT_DIR" ] || exit 0
profile=$CLAUDE_PROJECT_DIR/.spec-flow/agent-profile.md
[ -f "$profile" ] || profile=$CLAUDE_PROJECT_DIR/.claude/agent-profile.md
grep -Eq '^- Progress log: on[[:space:]]*$' "$profile" || exit 0
command -v jq >/dev/null || exit 0
[ -n "$CLAUDE_PLUGIN_DATA" ] || exit 0
dir="$CLAUDE_PLUGIN_DATA/progress"
mkdir -p "$dir" || exit 0
input=$(cat)
sid=$(printf '%s' "$input" | jq -r '.session_id // empty') || exit 0
[[ "$sid" =~ ^[A-Za-z0-9_-]+$ ]] || exit 0
stamp=
[ -f "$dir/$sid.state" ] && IFS= read -r stamp < "$dir/$sid.state"

out=$(printf '%s' "$input" | jq -r --arg stamp "$stamp" '
  def clean: with_entries(select(.value != null));
  def obj: if type == "object" then . else {} end;
  def str: if . == null then null else tostring end;
  def asks: IN("AskUserQuestion", "ExitPlanMode");
  def wait($event; $name): {event: $event, wait: $name, in_agent_id: .agent_id};
  walk(if . == "" then null else . end) |
  (.tool_input | obj) as $i | (.tool_response | obj) as $r
  | (if ($i.metadata | type) == "object" then ($i.metadata | {stage, round, step, branch, mark, checkout} | clean) else {} end) as $m
  | (if $m == {} then null else $m end) as $meta
  | (if .hook_event_name == "PostToolUse" then
      if $r.success == false then empty
      elif .tool_name == "TaskCreate" then
        {event: "task_create", task_id: (($r.task | obj).id | str), subject: $i.subject, metadata: $meta,
         in_agent_id: .agent_id}
      elif .tool_name == "TaskUpdate" then
        {event: "task_update", task_id: ($i.taskId | str), status: $i.status, subject: $i.subject, metadata: $meta,
         in_agent_id: .agent_id}
      elif .tool_name == "Agent" then
        {event: "agent_call", agent_id: $r.agentId, agent_type: $i.subagent_type, description: $i.description,
         in_agent_id: .agent_id, foreground: (if $r.status == "completed" then true else null end)}
      elif .tool_name | asks then wait("wait_end"; .tool_name)
      else empty end
    elif .hook_event_name == "PreToolUse" then
      if .tool_name | asks then wait("wait_start"; .tool_name) else empty end
    elif .hook_event_name == "Elicitation" then wait("wait_start"; "Elicitation")
    elif .hook_event_name == "ElicitationResult" then wait("wait_end"; "Elicitation")
    elif .hook_event_name == "UserPromptSubmit" and .agent_id == null then
      {event: "turn_start", prompt_id: .prompt_id}
    elif (.hook_event_name | IN("Stop", "StopFailure", "Interrupt")) and .agent_id == null then
      {event: "turn_end",
       stop_hook_active: (if .hook_event_name == "Stop" and .stop_hook_active == true then true else null end)}
    elif .hook_event_name == "SubagentStart" then
      {event: "subagent_start", agent_id: .agent_id, agent_type: .agent_type}
    elif .hook_event_name == "SubagentStop" then
      {event: "subagent_stop", agent_id: .agent_id, agent_type: .agent_type}
    elif .hook_event_name == "SessionStart" then
      {event: "session_start", source: .source}
    elif .hook_event_name == "SessionEnd" then
      {event: "session_end", reason: .reason}
    else empty end) as $ev
  | (if $ev.event == "task_update" and $ev.task_id != null then
      if $ev.status == "in_progress" then "set:" + $ev.task_id
      elif $ev.status != null and $ev.task_id == $stamp then "clear:" + $ev.task_id
      else "none" end
    else "none" end) as $act
  | (if ($ev.event | IN("agent_call", "subagent_start", "subagent_stop")) and $stamp != ""
      then {stamped_task_id: $stamp} else {} end) as $st
  | ({ts: (now | strftime("%Y-%m-%dT%H:%M:%SZ")), session: .session_id,
      project: $ENV.CLAUDE_PROJECT_DIR}
     + $ev + $st | clean) as $line
  | ([$ev.event, $act] | @tsv), ($line | tojson)') || exit 0
[ -n "$out" ] || exit 0

ctl=${out%%$'\n'*}
printf '%s\n' "${out#*$'\n'}" >> "$dir/$sid.jsonl" || exit 0
act=${ctl#*$'\t'}
[ "$act" = none ] && exit 0
# Parallel tool calls run their hooks at once, so the state file changes under a lock.
# A lock left by a killed hook is taken over after about a second.
lock="$dir/$sid.lock"
for _ in $(seq 50); do mkdir "$lock" && break; sleep 0.02; done
trap 'rmdir "$lock"' EXIT
case "$act" in
  set:*)
    printf '%s\n' "${act#set:}" > "$dir/$sid.state.$$" && mv "$dir/$sid.state.$$" "$dir/$sid.state" ;;
  clear:*)
    IFS= read -r now < "$dir/$sid.state" && [ "$now" = "${act#clear:}" ] && rm -f "$dir/$sid.state" ;;
esac
exit 0
