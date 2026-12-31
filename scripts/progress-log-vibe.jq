# The Vibe task list after a write, compared with the last one.
# Input: a post_tool input of `vibe.todo`. $state: [{run, items: {id: {status, subject}}}].
# Output: the Claude Code hook inputs for the changes, then the new state.
def stages: ["clarify", "specify", "review-spec", "design", "review-design", "plan", "review-plan", "hand-over"];
def meta($id):
  if $id == "review" or (stages | index($id)) then {stage: $id}
  elif $id == "mark-build-end" then {mark: "build-end"}
  elif $id == "mark-land" then {mark: "land", checkout: $project}
  else ($id | capture("^(?<step>.+)-(?<stage>build|review|verify|report)$") // {}) end;
def item:
  (.content | capture("\\s*\\[branch: (?<branch>[^\\]]+)\\]") // {}) as $b
  | (.content | sub("\\s*\\[branch: [^\\]]+\\]"; "")) as $text
  | (if .status == "cancelled"
     then {status: "completed", subject: ($text + " (skipped)")}
     else {status: (.status // "pending"), subject: $text} end)
  + {id: (.id | tostring), branch: $b.branch};

$state[0] as $old
| (.tool_output.todos | map(item)) as $new
# A finished list that gets a pending item again is a new run.
| (($old.items | length) > 0
   and ($old.items | all(.[]; .status == "completed"))
   and ($new | any(.[]; .status == "pending"))) as $restart
| (if $restart then $old.run + 1 else $old.run end) as $run
| (if $restart then {} else $old.items end) as $seen
| def task: if $run == 1 then . else "\(.)#\($run)" end;
  def post($tool; $input): {hook_event_name: "PostToolUse", tool_name: $tool, tool_input: $input};
  def update($n; $fields): post("TaskUpdate"; {taskId: ($n.id | task)} + $fields);
  [ $new[] | . as $n | $seen[$n.id] as $was
    | (if $n.branch != null and $n.branch != $was.branch then {branch: $n.branch} else {} end) as $b
    | if $was == null then
        (meta($n.id) + $b) as $m
        | {order: 0, call: (post("TaskCreate"; {subject: $n.subject, metadata: $m})
                            + {tool_response: {task: {id: ($n.id | task)}}})},
          (if $n.status == "pending" then empty
           else {order: (if $n.status == "in_progress" then 2 else 1 end), call: update($n; {status: $n.status})} end)
      else
        ((if $n.status != $was.status then {status: $n.status} else {} end)
         + (if $n.subject != $was.subject then {subject: $n.subject} else {} end)
         + (if $b != {} then {metadata: $b} else {} end)) as $f
        | if $f == {} then empty
          else {order: (if $f.status == "in_progress" then 2 else 1 end), call: update($n; $f)} end
      end
  ] as $changes
# A finished item that the model drops from the list keeps its box.
| [ $seen | to_entries[] | . as $e
    | select(($new | any(.[]; .id == $e.key)) | not) | select($e.value.status != "completed")
    | {order: 1, call: update({id: $e.key}; {status: "deleted"})} ] as $gone
# The item that goes to in_progress comes last, so agents are stamped with it.
| (($changes + $gone) | sort_by(.order) | .[].call),
  { run: $run,
    items: (($seen | with_entries(select(.value.status == "completed")))
            + ($new | map({key: .id, value: {status, subject, branch}}) | from_entries)) }
