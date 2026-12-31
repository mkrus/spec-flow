# Plan: a Vibe hook that writes the progress log

The goal is that a spec-flow run in Mistral Vibe writes the same progress log as a run in Claude Code.
The Herdr mod then shows the run with no second input format.
The log's contract is in the README, under "Progress log".

## Facts

Checked in the Vibe 3.2.9 source and in the log of one `feature` run.
No hook of ours has run in Vibe.

| Topic | Fact |
|---|---|
| Hook file | A native plugin declares hooks in `ai.mistral.vibe/hooks.toml`, as `[[hooks]]` entries with `name`, `type`, `command`, `match`, `timeout` and `strict`. |
| Hook types | `pre_tool`, `post_tool`, `pre_agent`, `post_agent`, `session_start`, `session_end`, `notification`, `pre_llm` and `post_llm`. |
| Environment | A plugin hook gets `PLUGIN_ROOT` and `PLUGIN_DATA`, and runs in the plugin's folder. |
| Data folder | `PLUGIN_DATA` is `~/.vibe/plugin-data/<hash>/spec-flow`. |
| Tool input | A `post_tool` hook gets `session_id`, `parent_session_id`, `cwd`, `tool_name`, `tool_call_id`, `tool_input`, `tool_status`, `tool_output` and `duration_ms`. |
| Built-in tools | The session log shows `post_tool` hooks of Vibe's own running after built-in tools. |
| Task list | The `feature` run wrote the whole list 22 times. The item ids were the stage names. One extra item, `design-choice`, appeared for a while. |
| Task data | A `todo` item has `id`, `content` and `status`, and no metadata. Status is `pending`, `in_progress`, `completed` or `cancelled`. |

## Probe results

A probe session ran in Vibe, with a task list, one agent, one follow-up and one question.
Its inputs are in `scripts/fixtures/vibe/probe.jsonl`, with the text replaced.

| Topic | Result |
|---|---|
| Tool names | `vibe.todo`, `agents.spawn`, `agents.send_message`, `ui.ask_user_question`. |
| Hooks on those tools | `pre_tool` and `post_tool` run for all of them. |
| Subagents | Hooks run in a subagent. Its input has its own `session_id`, the `parent_session_id`, and the `agent_name`, such as `spec-flow:clarification`. |
| Agent turns | Each start and each follow-up gives one `pre_agent` and one `post_agent` in the subagent. |
| Agent start | The input is `name`, `config_name` and `message`. The output is only `success`, with no agent ID. |
| Task list | `tool_output.todos` holds the whole list after the write. `cancelled` works. |
| `cwd` | The session's start folder, also in the subagent. |
| Session start | `session_start` runs, with `source`. |
| Session end | Not seen. The session stayed loaded in `vibe-app-server`. The log's readers tolerate a missing end. |
| Notifications | `question_asked` and `turn_completed`. |

## Design

`scripts/progress-log-vibe.sh` translates each Vibe input into the Claude hook input.
It pipes the result to `scripts/progress-log.sh`, with `CLAUDE_PROJECT_DIR` and `CLAUDE_PLUGIN_DATA` set.
So the line format, the profile switch, the agent stamp and the lock stay in one place.
The script prints nothing, exits 0 on every error, and no entry is `strict`.
It never logs a prompt, a task text of an agent, or a question's answer.

| Vibe event | Log event |
|---|---|
| Task list write, new item | `task_create`, then `task_update` when it is not `pending` |
| Task list write, changed item | `task_update` |
| Task list write, removed item | `task_update` with `deleted` |
| Question tool, before and after | `wait_start`, `wait_end` |
| `agents.spawn`, before | remembered, no line |
| `pre_agent` in a subagent | `subagent_start`, then a blocking `agent_call`, in the parent's log |
| `post_agent` in a subagent | `subagent_stop`, in the parent's log |
| `pre_agent`, `post_agent` in the main session | `turn_start`, `turn_end` |
| `session_start`, `session_end` | the same names |

A follow-up message to an agent starts a new turn in it.
So its work time shows with no extra event.
Only the first `agent_call` of an agent holds the spawn's `name` as description.
The blocking `agent_call` keeps the agent's time out of the orchestrator's busy time.

### Progress chart

The chart scripts read the Vibe log as they read a Claude log.
With no `CLAUDE_PLUGIN_DATA`, they also read `~/.vibe/plugin-data/*/spec-flow`.
Vibe gives a skill its base directory, and gives an agent no plugin folder.
So the `build` skill names the plugin folder in the `documentation` brief.

### Task list rules

- The script keeps the last list per session in the data folder, and compares each write with it, under a lock.
- An item whose id is a stage name gets `metadata.stage`.
  Other items get none, so the mod shows no box for them.
- A `cancelled` item becomes `completed`, with "skipped" in its subject.
- The review round stays in the subject as "round N", which the mod already reads.
- A second run in one session reuses the ids.
  The script adds a run number to the task id when a finished list starts again.

### Data that Vibe tasks cannot carry

These need a text rule in the `feature`, `build` and `land` skills, for tools with no task metadata.

| Log key | Rule |
|---|---|
| `step`, `stage` in `build` | The item id is `<step>-<stage>`, such as `s1-review`. |
| `branch` | The first stage item's text ends with `[branch: <name>]`. |
| `mark` | An item with id `mark-build-end` or `mark-land`. |
| `checkout` | The script takes it from `cwd` on a `mark-land` item. |

## Status

Steps 1 to 6 are built.
`scripts/test-progress-log-vibe.sh` replays the probe and covers the task list rules.

Still to check in a live run:

- the log of a full `feature` run in Vibe;
- the Herdr panel on a Vibe pane;
- the branch, step and mark rules, which only the skill text asks for;
- the progress chart that the `documentation` agent makes.

## Out of scope

- The board starting or resuming Vibe sessions.
- Reading Vibe's session logs.
  Their format is internal to Vibe.
