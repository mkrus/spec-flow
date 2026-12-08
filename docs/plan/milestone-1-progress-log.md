# Milestone 1: Progress log

## The request

The owner wants to follow where a run is, and a later viewer should plot it.
The owner asked for a design that is efficient and costs few tokens to build.
The rules are in `README.md`, section "Progress log", each marked **Not built**.

## The problem

The task list shows the state now, and it has no times.
Nothing records when a stage started, which agent ran in it, or how many review rounds it took.

## Scope

- One hook file, `hooks/hooks.json`, and one script, `scripts/progress-log.sh`.
- One test script, `scripts/test-progress-log.sh`, with a target of 60 lines, that feeds sample payloads to the hook script.
- A version bump in `.claude-plugin/plugin.json`, from 0.2.0 to 0.3.0, because the hook changes what the plugin does in every project.
- A short "Progress" section in `skills/feature/SKILL.md` and in `skills/repeated-code-review-and-fix/SKILL.md`.
- `README.md`: a table row, the Install note, and the **Not built** flips in "Progress log".
  Step 2 flips the hook rules, and step 3 flips the skill rules.

## Not in this milestone

- The viewer, the kanban board and the gantt chart.
- Any change to `PROFILE-TEMPLATE.md`, because the hook adds no profile heading.
- Any change to the nine agent files, `init-profile` and `step-back`.
- Pruning of log or state files.
- Any other source of times, such as `~/.claude/tasks/` or the transcripts.

## Design by part

### Part A: the hook file

`hooks/hooks.json` has a top-level `hooks` key with three events.
Each one runs `bash "${CLAUDE_PLUGIN_ROOT}/scripts/progress-log.sh"`, with the path quoted and a timeout of 5 seconds.
The script needs no execute bit.

- `PostToolUse`, matcher `TaskCreate|TaskUpdate|Agent`.
- `SubagentStart`, no matcher.
- `SubagentStop`, no matcher.

`PostToolUse` fires only after a tool call that succeeded.
So a failed call is never seen, and the script needs no failure check.
Step 1 is the only check of this rule, and no test script case covers it.
The plugin loads `hooks/hooks.json` by itself, so the manifest needs no hook entry.
`claude plugin validate .` confirms it.
The manifest version goes to 0.3.0 in step 2.

### Part B: the script

One bash script, with `jq`.
It reads the hook input from stdin, and it prints nothing.
Every error path ends in `exit 0`.
The script has no `set -e`, and each command that can fail is followed by an explicit `|| exit 0`.
The script sends all stderr to `/dev/null`, so even a failed `mv` or write prints nothing.

1. Exit 0 when `jq` is missing, `${CLAUDE_PLUGIN_DATA}` is unset, or the folder `progress/` cannot be made.
   A failed write is silent, because of the stderr rule and the `|| exit 0`.
2. Read `session_id`.
   Exit 0 unless it matches `^[A-Za-z0-9_-]+$`.
   This keeps a bad id from becoming a path such as `../x`.
3. Read the stamp from `progress/<session_id>.state`, when the file exists.
4. Run one `jq -r` call that maps the input to output, with the stamp passed in by `--arg`.
   The `--arg` option always passes a string, so an empty stamp leaves `stamped_task_id` out.
   This is the only `jq` call for the event.
   The output has two lines, and it is empty when the input is malformed.
   The first line is a control line: the event and the state action, made with `@tsv`.
   The state action is `set:<id>`, `clear` or `none`.
   The filter works it out from the status, the task id and the stamp, so the script parses no empty field.
   A `task_update` without a task id gets `none`.
   The second line is the log line, made with `tojson`.
   The script reads the first line with `read`, and appends only the second.
   The filter sets `stamped_task_id` on `agent_call`, `subagent_start` and `subagent_stop` only.
   The `ts` comes from `now | strftime("%Y-%m-%dT%H:%M:%SZ")` inside that same call.
   No `date` process runs.
   `project` is `${CLAUDE_PROJECT_DIR}`, and the input's `cwd` when that is unset.
   The project dir is the same for a subagent that works in a worktree, so one session has one `project`.
   The input's `cwd` can move.
5. Append the line only when `jq` exited 0 and its output is not empty.
   Use one `printf '%s\n' >> progress/<session_id>.jsonl`.
   One short write in append mode keeps parallel lines apart.
6. Run the state action from the control line:
   - `set:<id>`: the status is `in_progress`; write the task id, even when it is the same task;
   - `clear`: the status is not `in_progress` (`pending`, `completed` or `deleted`) and the task id is the stamped one; delete the file;
   - `none`: leave the file.
   The write goes to `<id>.state.$$` in the same folder, then `mv`, so a reader never sees half a file.
   The `$$` keeps parallel calls from sharing a temp file.
   Two parallel `TaskUpdate` calls race on the state file, and the last write wins.
   The spec's best-guess rule covers this.

Tool calls inside a subagent also fire `PostToolUse`, but no spec-flow agent has the task tools.
This is accepted.

Mapping from the input to the keys.
The tool fields marked "confirm" are not documented, and step 1 checks them.

| `event` | Hook event and tool | Keys taken from |
|---|---|---|
| `task_create` | `PostToolUse`, `TaskCreate` | `tool_input.subject`, `tool_input.metadata`; `task_id` from `tool_response` (confirm) |
| `task_update` | `PostToolUse`, `TaskUpdate` | `task_id` from `tool_input` (confirm the name), `tool_input.status`, `tool_input.subject` when set, `tool_input.metadata` |
| `agent_call` | `PostToolUse`, `Agent` | `tool_input.description`, agent type from `tool_input` (confirm), `agent_id` from `tool_response` (confirm) |
| `subagent_start` | `SubagentStart` | `agent_id`, `agent_type` |
| `subagent_stop` | `SubagentStop` | `agent_id`, `agent_type` |

Privacy in the `jq` filter:
the filter names each key it keeps.
It never copies `tool_input` whole, so a task description and an `Agent` prompt cannot reach the log.
`metadata` keeps only the keys `stage` and `round`.
Other metadata keys are dropped, and a null key is left out.

### Part C: the stage tasks in the two skills

The coordinator creates the tasks, so the skills carry the rule.
The text stays short, because each skill line loads in every run.
Both skills get a section "Progress", about 10 lines in `feature` and 5 in the review loop.

Metadata key names:

- `stage`: a short word from the list below.
- `round`: an integer, on a review task only.

Stage values for `feature`:
`clarify`, `specify`, `review-spec`, `design`, `review-design`, `plan`, `review-plan`, `hand-over`.
These match steps 2 to 9 of the skill, so there are eight stages.
Step 1 has no task, because the tasks are created after it finds the request.
`repeated-code-review-and-fix` run alone uses `review`.

The `feature` section says:

- After step 1 finds the request, create one task per stage with `TaskCreate`, with `metadata.stage`.
  Use the skill's own step names as subjects.
  The log starts here, because the hook cannot see tasks before they exist.
- Set a task to `in_progress` before the step's first agent call, and to `completed` when the step ends.
- A review task is one task per review stage.
  At the start of each round, one `TaskUpdate` sets `in_progress` and `metadata.round`.
  It also sets the subject to the stage name and the round, such as "Review the spec, round 2".
  This includes round 1.
- Set a task to `completed` when its stage ends, for any reason.
  For a review task, a clean round is the usual end.
  The 10-round cap, an early stop, a step-back pause and an owner decision also end it.
  A skipped step is set to `completed`, with "skipped" in its subject.
  Set the `review-design` task to `completed` before the owner's choice.
- When step 6 reruns the spec review, set the `review-spec` task back to `in_progress`, and count round N+1.
  Do this before the spec agent makes its new commit, so that agent carries the `review-spec` stamp.
  Create no new task.
  Agents that run between the design review and the reopened spec review carry no stamp.
  This is accepted.

The `repeated-code-review-and-fix` section says:

- The loop skill runs on its own, not inside `feature`, whose steps 4, 6 and 8 run the reviewer directly.
- Each run creates its one review task, with stage `review` and the subject "Review, round 1".
  Follow the same round and end rules as the `feature` review task.

## Schema

No database.
The log line keys are the ones in the spec.
The files, in `${CLAUDE_PLUGIN_DATA}/progress/`:

- `<session_id>.jsonl`, the log;
- `<session_id>.state`, the remembered task id.

## The API

No public API.
The log file is the contract with the later viewer.
No migration, because no data exists yet.

## Privacy

- The hook logs every session in every project that installs the plugin.
- It logs task subjects and `Agent` descriptions as written.
  Both can hold text that the owner would call private.
- It writes only to the plugin data folder, and it has no network call.
  A reader can check that by reading the script, which has no `curl`, `wget` or `nc`.
- No file is pruned.

## Tests that must exist

`scripts/test-progress-log.sh` is a bash script.
The cases in the table come first, and about 60 lines is a target.
It holds the core cases and two safety cases: the privacy filter and the session id check.
It makes a temp data folder, sets `CLAUDE_PLUGIN_DATA`, pipes a sample payload into the hook script, and checks the files.
It runs without Claude Code.
The sample payloads are the real shapes that step 1 captured, cut to the keys the script reads.
Each one is a short inline JSON string in a shell variable, and the script has no fixture files.
Step 1 names the captured payloads in its report, and the coordinator passes them in the step 2 brief.
The profile says the plugin has no tests, so this script is new.
When step 2 lands, the coordinator adds `bash scripts/test-progress-log.sh` to the local profile's fast tier and gate.
The coordinator also changes the profile's "Testing: none" line.

| # | Rule | Test, kind |
|---|---|---|
| 1 | One JSON line per event, with the listed keys | Cases 1 below. Unit |
| 2 | No output, exit 0 | Cases 2 below. Unit |
| 3 | Never blocks: no `jq` | Cases 3 below. Unit |
| 4 | Never blocks: no data folder | `CLAUDE_PLUGIN_DATA` unset; no file, exit 0. Unit |
| 4a | `project` falls back to `cwd` | `CLAUDE_PROJECT_DIR` unset; `project` is the input's `cwd`. Unit |
| 5 | The stamp is the last `in_progress` task | Update A to `in_progress`, then B; the next `agent_call`, `subagent_start` and `subagent_stop` carry B. Unit |
| 6 | Any other status forgets the stamp | Set the stamped task to `completed`; the next agent event has no stamp. Same for `pending` and `deleted`. Unit |
| 7 | Another task, or no status, keeps the stamp | Complete A while B is stamped; the stamp stays B. A `TaskUpdate` of B with no status, such as a rename, keeps B. Unit |
| 7a | No task description, `Agent` prompt or other metadata in the log | Cases 7a below. Unit |
| 7b | A bad session id writes nothing outside `progress/` | A `session_id` of `../x`; no file appears outside `progress/`. Unit |
| 8 | The hook runs in a real client | In a test project, run a short session with the plugin from the clone, with one `TaskCreate`, one `TaskUpdate` and one `Agent` call. Check the log by hand. End to end |
| 9a | The skill creates stage tasks | Run `/spec-flow:feature` in a test project, and stop right after the stage tasks are created. Check that the log holds them with `stage`. End to end |
| 9b | A renamed review task still stamps agents | By hand in a test project. Create a review task with a stage. Rename it "Review the spec, round 1", then "Review the spec, round 2", with `metadata.round` and `in_progress`. Run one `Agent` call. Check that the log line carries that task's stamp. End to end |
| 10 | The plugin loads | `claude plugin validate .`. Gate |

Cases:

1. Send one payload per event.
   Check each line with `jq` for `event` and the main keys.
   `task_create` has no `status`.
   `task_create` has no `task_id` when the result holds no id.
   A status-only `task_update` has no `subject` and no `metadata`.
2. Check stdout, stderr and exit code on every case in the script.
   Add malformed input.
   Add an unwritable data folder, made with `chmod`.
   That case skips when the test runs as root.
3. Use a `PATH` folder with symlinks to every tool the script uses except `jq`.
   Then the test can go red when the check is missing.
   Call `bash` and the script by absolute path.
   Expect no file and exit 0.
7a. Put a marker string in a task description, an `Agent` prompt and a metadata key that is not `stage` or `round`.
   The file must not hold the marker.
   A null `stage` or `round` is left out of `metadata`.
   A `task_update` without a task id writes no state file.

Not covered by the script, to stay small:
parallel appends.
Review checks them by reading the script.
Tests 8, 9a and 9b are manual runs, and the profile's "Done means" asks for them.
They need Claude Code, and they cost tokens, so run each once.

## Delivery

The coordinator has already checked two facts: the agent tool is named `Agent`, and `TaskUpdate` accepts the status `deleted`.
Step 1 produces the other facts, not a commit.
Steps 2 to 4 are one commit each, and each one passes `claude plugin validate .`.
No step ships a hook without a log writer, or a skill rule without a hook to read it.

1. **Confirm the payloads.**
   Commit nothing.
   Load the clone as a plugin, with a temporary `hooks/hooks.json`.
   It dumps the hook input to a scratch file in a folder outside the repo.
   It also dumps `printenv` of three names: `CLAUDE_PLUGIN_DATA`, `CLAUDE_PLUGIN_ROOT` and `CLAUDE_PROJECT_DIR`.
   One plugin hook shows both the payloads and whether `CLAUDE_PLUGIN_DATA` and `CLAUDE_PROJECT_DIR` are set.
   Revert the temporary `hooks.json` after the run.
   Never print the whole environment, because it can hold credentials.
   Delete the scratch file after the report, because it holds raw prompts and task descriptions.
   The coordinator cuts the payloads to the keys the script reads, before it puts them in the step 2 brief.
   It covers `PostToolUse` for `TaskCreate`, `TaskUpdate` and `Agent`, and `SubagentStart` and `SubagentStop`.
   Run one short session.
   It makes a task, updates it to `in_progress`, completes it, deletes one, calls one agent, and makes one failing task call.
   Report each point below, with the captured payloads:
   - the `tool_input` keys of `Agent` for description and agent type;
   - the `tool_response` shape of `Agent`, and where `agent_id` is;
   - whether `PostToolUse` fires for `TaskCreate` and `TaskUpdate`;
   - the `tool_input` keys of both: `subject`, `status`, `metadata` and the task id key;
   - the JSON type of `tool_input.task_id`, so the stamp check compares strings;
   - where the new task's id is in `tool_response`;
   - that a failed call gives no `PostToolUse`;
   - from the plugin hook, that `${CLAUDE_PLUGIN_DATA}` and `${CLAUDE_PROJECT_DIR}` are set as environment variables;
   - that `SubagentStart` and `SubagentStop` carry `agent_id` and `agent_type`;
   - that the `agent_id` in the `Agent` result is the same id that `SubagentStart` and `SubagentStop` report;
   - that `SubagentStart` and `SubagentStop` carry the same `session_id` as the parent's tool calls, because the state file is named by it;
   - that `project` stays the same for a subagent that works in a worktree.

   What the plan does if a field is missing:

   | Missing | Then |
   |---|---|
   | The new task's id is not in the result | Leave `task_id` out of `task_create`, as the spec allows; a viewer pairs by subject and order. Report it |
   | The task id key of `TaskUpdate` has another name | Use that name |
   | The `Agent` result id differs from the subagent event id | Leave `agent_id` out of `agent_call`, and report it; a viewer pairs the call with the span by time and description |
   | `PostToolUse` does not fire for `Agent` | Log no `agent_call`. The start and stop events still give the span, but the description is lost. Report it |
   | `SubagentStart` or `SubagentStop` has no `agent_id` or `agent_type` | Leave the key out, as the spec allows. A viewer cannot pair start and stop without `agent_id`, so report it |
   | A subagent event has a different `session_id` | Stop. The stamp cannot link the agent to the stage by session id. Report it as an open question, with the field that does link them, if any |
   | `agent_id` is not in the `Agent` result | Leave it out of `agent_call`; the spec allows a left-out key. Report it |
   | `PostToolUse` does not fire for `TaskCreate` or `TaskUpdate` | Stop. Use `PreToolUse` for them only if the fields are there; the failed-call rule then cannot hold, and no new task id exists. This changes the spec, so report it as an open question |
   | A failed call does fire `PostToolUse` | Add a check for the failure shape that step 1 captured |
   | `CLAUDE_PROJECT_DIR` is not set in a plugin hook | Use `cwd` for `project` |
   | `CLAUDE_PLUGIN_DATA` is not set | Stop. The hook has nowhere to write, and the spec forbids another place. Report it |

2. **The hook, the script and the test script.**
   Commit subject: `feat: log run progress with a plugin hook`.
   Files: `hooks/hooks.json`, `scripts/progress-log.sh`, `scripts/test-progress-log.sh`, `.claude-plugin/plugin.json` (version 0.3.0), `README.md`.
   `README.md`: a table row `Hook | progress-log | Appends one JSON line per task or agent event to the plugin data folder.`, and a line in "Install" that the hook needs `jq` and writes under the plugin data folder.
   The README "Tests" section describes the project tiers, so it does not change.
   Change these **Not built** markers in "Progress log" to built:
   - the hook and script bullet, and the silent, local-write and never-fail bullets;
   - the log file, the line keys, and the agent-stamp bullets;
   - the stamp-on-agent-events and the `agent_call` timing bullets.
   The viewer bullet stays **Not built**.
   Tests: 1 to 8, 7a, 7b and 10.
3. **The stage tasks in the two skills.**
   Commit subject: `feat: create stage tasks in the feature and review skills`.
   Files: `skills/feature/SKILL.md`, `skills/repeated-code-review-and-fix/SKILL.md`, `README.md`.
   Change these **Not built** markers in "Progress log" to built:
   - the stage-tasks, stage-start, stage-metadata and review-task bullets;
   - the cross-cutting bullet that only the two skills change.
   Tests: 9a, 9b and 10.
4. **Docs.**
   For the documentation agent.
   Check that the README table, the Install lines and the "Progress log" markers match the code.
   Archive this file to `docs/history/`.

Parallel: none.
Steps 2 and 3 both change `README.md`, and step 3's end-to-end test needs step 2.
Step 1 comes first, and step 4 comes last.

## Risks

- **Undocumented payloads.**
  The hook depends on fields that the docs do not list.
  Step 1 exists for this, and the table above says what happens for each missing field.
- **A new hook runs in every project** that installs the plugin, and it logs every session.
  A project without `jq` gets no log, and no error.
- **Size against the rules.**
  The plan is a script of about 70 lines, a hooks file of about 25 lines and 15 lines of skill text.
  The test script has a target of 60 lines, and the cases come first, so it may run to 80.
  A hook for `SubagentStart` and `SubagentStop` only is cheaper, but it loses the task events and the stage link.
  Reading `~/.claude/tasks/` later has no times for tasks.
- **A small test script leaves gaps.**
  Parallel appends have no test.
  Review reads the script for them.
- **Skill text depends on the coordinator following it.**
  A coordinator that skips the tasks gives a log with agent events and no stages.
  No test can prevent that.

## Open questions

None.
The owner settled the plugin version (bump to 0.3.0 in step 2) and the test script (keep it, with a target of 60 lines; the listed cases come first).
