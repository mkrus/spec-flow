# Milestone 2: Session events and the log contract

## The request

The owner wants a viewer for the progress log.
The viewer is a Herdr mod, in its own repository, planned in a later run there.
The hook gets `session_start` and `session_end` events for the viewer.
The log is stated as a contract that readers may rely on.
An empty string counts as no value, and the fix to the hook is part of this work.
The rules are in `README.md`, section "Progress log", each marked **Not built**.

## The problem

- The log has no event for a session.
  A reader cannot tell when a session began, how it began, or why it ended.
- The hook keeps a key that holds an empty string.
  The rule "A key is left out when the event has no value for it" is then false for an empty value.
- The README does not say what a reader may rely on.

## Scope

- `hooks/hooks.json`: two new registrations, `SessionStart` and `SessionEnd`, for the same script.
- `scripts/progress-log.sh`: two new event branches, an empty string treated as no value, and the header comment.
- `scripts/test-progress-log.sh`: cases for both.
- `.claude-plugin/plugin.json`: a version bump from 0.3.0 to 0.4.0.
- `README.md`: the **Not built** flips in "Progress log", the `event` list, and the hook's row in the table in "What it contains".

## Not in this milestone

- Any code for the mod.
  Nothing for the mod is built in this repository.
- Any change to what the switch means.
  The session events follow it like every other event.
- Any change to the hook's other rules.
- The mod bullet's marker.
  It stays **Not built** until the mod repository exists.
- The link to the mod's repository.
- Later views such as a kanban board or a gantt chart.
  The link and the views stay **Not built**.
- Any change to `PROFILE-TEMPLATE.md`, the agents and the skills.
  No profile heading is added.

## Design by part

### Part A: the empty string

In `progress-log.sh`, the main jq call turns every empty string in the input into `null`.
The line `walk(if . == "" then null else . end) |` goes right before the `(.tool_input | obj) as $i` line.
The filter uses the builtin `walk`.
Both `walk/1` and `$ENV` are new in jq 1.6.
The script already uses `$ENV.CLAUDE_PROJECT_DIR`, so the hook already needs jq 1.6, and `walk` adds no new minimum.
The README's jq rule does not change.
`walk` runs on the whole input, large `tool_response` payloads included.
The step 2 timing covers it.

`walk` covers every key, `metadata`, the control line and any key added later.
No call site needs its own check, and no later edit can break the rule.
It would otherwise need an edit at ten call sites, and a key added later would need the same edit.
The function `clean` stays as it is and drops `null`.
So `stage: ""` is left out, and a `metadata` with no key left is left out whole.

The filter works out the state action from the same values, so an empty `taskId` and an empty `status` read as missing.
An empty `taskId` on `task_update` gives action `none`, as a missing id does.
An empty `status` keeps the stamp, as a missing status does.
The README says the hook forgets the stamp "when a `TaskUpdate` gives the remembered task any status other than `in_progress`".
An empty status is no status, so the stamp stays.

The README rule says `ts`, `session`, `project` and `event` are never empty.
The script already exits on an empty `CLAUDE_PROJECT_DIR` and on a bad session id.
Part A adds a test for the first, and no code.

### Part B: the session events

`hooks/hooks.json` gets two events, with the same command and no matcher.
An absent matcher matches every `source` and every `reason`, so the hook logs every start and every end.
Both use `timeout` 5, as the others do.
The step 2 commit message notes that the 1.5 s budget is the real limit.
A `SessionEnd` hook has a budget of 1.5 s, and a plugin's `timeout` does not raise it.
So the `timeout` on `SessionEnd` is not the limit that counts; see the risks.

In the jq filter, add two branches next to `SubagentStart`:

| `event` | Hook event | Extra key |
|---|---|---|
| `session_start` | `SessionStart` | `source`, from the input's `source` |
| `session_end` | `SessionEnd` | `reason`, from the input's `reason` |

- Both lines carry `ts`, `session`, `project` and `event`, and the one extra key.
- They carry no agent key, no task key and no stamp.
  The stamp is set only for `agent_call`, `subagent_start` and `subagent_stop`, so no change is needed.
- The state action is `none`.
  The branch for `task_update` is the only one that sets or clears the state, so no change is needed.
  A test proves that the state file stays as it is.
- The script does not read the values of `source` and `reason`.
  It copies them as given.
  A value that Claude Code adds later is logged with no change.
- The switch check, the `jq` check, the data folder check and the session id check run before the filter.
  So with the switch not on, no file is written.
  This holds with no new code.
- A `source` or `reason` that is missing or empty is left out, by Part A.

The script does the same work for `SessionEnd` as for any event.
It starts five processes, `grep`, `jq` twice, `mkdir` and `cat`, and it writes one line.
Step 2 times it, and the hand run checks that a `session_end` line appears.
A cold-start run over 0.5 s fails the step.

### Part C: the contract and the README

The contract bullet and the Herdr bullet need no code.
They state what the log is.
The code for the contract is the session events and the empty-string fix, so the bullet is true when steps 1 and 2 have landed.
Step 3 flips the contract bullet only.
The Herdr bullet stays **Not built** until the mod repository exists.

`README.md` changes:

- The `event` list in "Progress log" names `session_start` and `session_end`.
  The spec leaves it as it is until the events are built.
- The hook's row in the table in "What it contains" says `task, agent or session event`.
  The spec leaves it as it is until then.
- The key list in "Progress log" names `source` and `reason`, as the session event keys.
  The contract covers the keys in that section.
- The comment on line 2 of `scripts/progress-log.sh` says "task, agent or session event", with the table row.
- The first line of the hook bullet in "Progress log" names the new hook events.
- The session bullet: drop "which `hooks/hooks.json` does not register today".

## Schema

No database.
Two new line shapes in `<session_id>.jsonl`:

- `{"ts","session","project","event":"session_start","source"}`
- `{"ts","session","project","event":"session_end","reason"}`

The state file is not touched by them.
The empty-string fix changes lines for new events only.
No migration: old lines are not rewritten, and a reader tolerates a log that holds a mix.

## The API

No public API.
The log file is the contract with the viewer.
A new event is an addition, so a reader that tolerates an unknown event is not broken.

## Privacy

- `source` and `reason` are values from Claude Code, with no project text.
- The two events add nothing that a project owner would call private.
- The data stays local, as in milestone 1.

## Tests that must exist

All cases go in `scripts/test-progress-log.sh`, as unit cases, unless the table says otherwise.
The payloads for `SessionStart` and `SessionEnd` are inline strings, cut to the keys the script reads.
Step 2 checks them against a real run.

| # | Rule | Test, kind |
|---|---|---|
| 1 | `session_start` carries `source` | Payload with `source: "startup"`; the line has `event`, `source`, `ts`, `session`, `project` and no other key. Unit |
| 2 | `session_end` carries `reason` | Payload with `reason: "clear"`; same check with `reason`. Unit |
| 3 | An unknown value is logged | `source` of `"x-new"`; the line holds it. Unit |
| 4 | Every start and end is logged | Two starts and two ends in one session; four lines. Unit |
| 5 | No agent, task or stamp key | With task A stamped, send both events; neither line has `stamped_task_id`, `agent_id`, `agent_type` or `task_id`. Unit |
| 6 | The stamp state is left alone | After both events, `s1.state` has the same content. Also, with no state file, none appears. Unit |
| 7 | The switch covers them | Switch off, no profile, `CLAUDE_PROJECT_DIR` unset: no file at all for both events. Extend `swt`, or add two lines. Unit |
| 8 | Never blocks | Both events with no `jq`, no data folder, an unwritable folder and a bad session id: exit 0, no output, no file. Reuse the existing cases with a session payload. Unit |
| 9 | An empty value is left out | `source: ""` and `reason: ""` give no key. `agent_type: ""` on `subagent_stop`, `agent_id: ""` on `subagent_stop`, `agentId: ""` in an `Agent` result, `subject: ""`, `description: ""` and `stage: ""` give no key. A `metadata` with only empty keys, such as `{"stage":"","round":""}`, is left out whole. Unit |
| 10 | An empty value keeps the stamp | With B stamped, `task_update` of B with `status: ""` keeps the stamp. `taskId: ""` with `in_progress` writes no state and changes none. Unit |
| 11 | Required keys are never empty | `CLAUDE_PROJECT_DIR=""`: no file. Empty `session_id`: no file. Unit |
| 12 | `SessionStart` and `SessionEnd` fire in a real client | In a test project with the switch on, start a session, run `/clear`, then exit. Check that the log holds `session_start` with `source` `startup` and `clear`, and `session_end` with `reason`. Then turn the switch off and repeat; no file. End to end |
| 13 | The plugin loads | `claude plugin validate .`. Gate |

Not covered, as in milestone 1: parallel appends.
Also not covered: a crash and a kill, which leave no `session_end`.
The README states that a missing `session_end` proves nothing.

## Delivery

Steps 1 to 3 are one commit each, and each passes the gate: `claude plugin validate .` and `bash scripts/test-progress-log.sh`.
Each step leaves the product working.
No step ships a hook registration without the code that handles it.

1. **The empty string.**
   Commit subject: `fix: treat an empty string as no value in the progress log`.
   Files: `scripts/progress-log.sh`, `scripts/test-progress-log.sh`, `README.md`.
   `README.md`: flip the empty-string bullet to built.
   Tests: 9 (without the session cases), 10, 11 and 13.
   This step is independent of the session events, and it goes first so that step 2 builds on the rule.
2. **The session events.**
   Commit subject: `feat: log session start and end in the progress log`.
   Files: `hooks/hooks.json`, `scripts/progress-log.sh`, `scripts/test-progress-log.sh`, `.claude-plugin/plugin.json` (version 0.4.0), `README.md`.
   `README.md`: flip the session bullet; add the two events to the `event` list; change the hook's row in the table; drop the "does not register today" clause.
   Tests: 1 to 8, the session cases of 9, 12 and 13.
   Time the script once on a cold start; a run over 0.5 s fails the step.
3. **The contract.**
   Commit subject: `docs: state the progress log as a contract`.
   Files: `README.md`.
   Flip only the contract bullet.
   The mod bullet and the link bullet stay **Not built**.
   The mod bullet's marker goes in the run that builds the mod repository.
   Tests: 13.
   This step could join step 2, but a separate commit keeps the contract text apart from the code.
4. **Docs.**
   For the documentation agent.
   Check that the README table, the `event` list and the **Not built** markers match the code.
   Archive this file to `docs/history/`.

Parallel: none.
Steps 1 and 2 both change the script, the test script and `README.md`.
Step 3 needs the code of steps 1 and 2.

## Risks

- **The 1.5 s budget of `SessionEnd`.**
  The script starts five processes.
  If a slow disk or a cold start runs over, the `session_end` line is lost with no error.
  The README already says a missing `session_end` proves nothing.
  Raising `timeout` does not help.
- **Undocumented payload keys.**
  The docs name `source` for `SessionStart` and `reason` for `SessionEnd`.
  Test 12 confirms them in a real client.
  If a key has another name, step 2 uses that name and reports it.
- **A new hook runs in every project** that installs the plugin, and it fires on every start and end.
  With the switch not on, it exits after one `grep`.
  This is a profile planning flag.
  No new script is added.
- **Size against the rules.**
  The change is about 5 lines in the script (the `walk` line and two event branches), 14 in `hooks/hooks.json`, and about 15 test lines.
  A cheaper design for the viewer, such as reading the first and last line of a log, gives no `source` or `reason`.
  The plan does not use it, because the owner decided on the events.
- **Contract wording is the real cost.**
  The contract binds later changes.
  Every later change to a key or an event needs a README change in the same commit.
- **Empty-string fix and a metadata object.**
  A `metadata` whose only keys are empty is left out whole.
  A viewer that expected `metadata: {}` is not affected, because the hook never wrote `{}`.

## Open questions

None.
The owner settled the mod bullet (it stays **Not built** until the mod repository exists), the plugin version (0.4.0, in step 2) and the `SessionEnd` `timeout` (5, with the 1.5 s budget noted in the step 2 commit message).
