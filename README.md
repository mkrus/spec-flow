# spec-flow

A Claude Code plugin for spec-first work with subagents.
A request moves from the owner's words to a clarified request, a spec change, a plan, code, and true docs.
A strict review runs on every commit.

The main session is the coordinator.
Nine subagents do the work, and each one reports back to the coordinator.
Only the coordinator asks the owner questions, pushes, opens pull requests or merges.
The one exception is the owner's typed `/spec-flow:land`, which merges and pushes.

## What it contains

| Kind | Name | Job |
|---|---|---|
| Agent | `clarification` | Finds what a request leaves open, and returns questions with options. Read-only. |
| Agent | `specification` | Writes the settled rules into the spec, marked as planned, before the code changes. |
| Agent | `ui-design` | Draws two or three UI designs for the planned rules, with renders in light and dark theme, and weighs them. It never chooses. |
| Agent | `ui-design-review` | Reviews the designs for readability, discoverability, accessibility, themes, platform fit and maintainability, before the owner chooses. Read-only. |
| Agent | `planning` | Turns a spec change into a milestone file, or a task list for small work. |
| Agent | `coding` | Builds one task and commits it, with tests that it proved can fail. |
| Agent | `code-review-strict` | Reviews one commit, blind to its purpose. Read-only. |
| Agent | `documentation` | Makes the product's descriptions match the code at the end of a milestone. |
| Agent | `test-maintenance` | Fixes flaky, failing or slow tests without changing what the product does. |
| Skill | `feature` | Runs clarification, specification, UI design and planning, each reviewed, up to a plan in a pull request or a branch. |
| Skill | `build` | Builds a reviewed plan on its feature branch, step by step: build, review, verify and report. |
| Skill | `repeated-code-review-and-fix` | Reviews one commit, fixes what holds up, and repeats until a round is clean. |
| Skill | `step-back` | Weighs whether the current work is still worth it, and reports options to the owner. |
| Skill | `init-profile` | Drafts a project's `.spec-flow/agent-profile.md` from its repository. |
| Skill | `progress-log` | Turns the progress log on or off, and shows its state. |
| Hook | `progress-log` | Appends one JSON line per task, agent, session, turn or wait event to the plugin data folder. Off by default; the profile's `- Progress log:` line turns it on. |
| Script | `progress-chart` | Builds the Mermaid gantt chart of a run from the progress log, with a summary of its busy time. The `documentation` agent runs it. |
| Script | `progress-chart-html` | Writes the HTML progress page of a run from the progress log. The `progress-chart` skill and the `documentation` agent run it. |
| Skill | `progress-chart` | Makes the HTML progress page of the last feature run, or else the latest build, on demand, and opens it. |
| Skill | `land` | Merges one finished feature branch into the target, checks the result, pushes it, and removes the branch. The owner runs it. |

Inside a project, the plugin's names carry its prefix: `spec-flow:coding`, `/spec-flow:feature`.

The repository also holds a [Herdr](https://herdr.dev) mod in [`herdr/`](herdr/README.md).
It is a side panel and a board that follow spec-flow runs, with its own install steps.

## The project profile

The agents hold the method.
The project holds the facts, in `.spec-flow/agent-profile.md`:
the owner, the rules file, the doc paths, the test commands, the write paths per role,
the protected tests, the extra checks and the known traps.
[`PROFILE-TEMPLATE.md`](PROFILE-TEMPLATE.md) lists the headings.
Run `/spec-flow:init-profile` to draft one.

The `.spec-flow/` folder is the default home for the files that spec-flow works with:

| Path | Holds |
|---|---|
| `.spec-flow/agent-profile.md` | the profile |
| `.spec-flow/milestones/` | milestone files |
| `.spec-flow/history/` | finished milestone files |
| `.spec-flow/design/` | UI designs, one folder per feature |
| `.spec-flow/plan/` | saved plans for `build`, never in git |

`init-profile` asks whether the rest of the folder goes in git, and records the answer in the profile.
With "no", it adds the folder to `.git/info/exclude`.
The `feature`, `build` and `land` skills then copy the folder into each worktree, and copy changes back, with `scripts/spec-flow-copy.sh`.
A worktree that you make yourself needs `spec-flow-copy.sh in <worktree>`.

The profile's "Paths" lines can name other folders for milestones and designs.
Where `.spec-flow/agent-profile.md` is absent, spec-flow reads `.claude/agent-profile.md`.

An agent that finds no profile, or a missing heading, says so in its report and does not guess.
A heading that says "none" is a fact, not a gap.
The hook, the command, `init-profile` and the `documentation` agent read the `- Progress log:` line.
`init-profile` and the `documentation` agent also read the `- Progress chart:` line.
A missing line, or a missing profile, means off, and is not a gap for an agent to report.
- The `progress-chart-html` script reads the `- Progress chart folder:` line.
  The `progress-chart` skill and the `documentation` agent reach it through the script.
  A missing line means the default folder, and is not a gap to report.
The `specification`, `planning` and `documentation` agents stop without a profile, because they cannot know where the docs live.
The other agents fall back to `CLAUDE.md` or `AGENTS.md`, with generic checks only.
The `step-back` and `repeated-code-review-and-fix` skills need no profile; the review loop runs the profile's fast tier when there is one.
The `build` skill stops without a profile.
The `land` skill reads the "Gate", "Merge" and "Branches start from" lines.
A missing fact makes it ask the owner, so with no profile it asks for each fact.

The profile names sections of the project's rules file instead of copying them.
A rule that is in two places drifts.

## How the agents fit together

```mermaid
flowchart LR
    Owner([Owner]) <-->|requests, questions, approvals| Coord[Coordinator<br/>main session]
    Coord <-->|request / questions| Clar[Clarification]
    Coord <-->|settled request / spec commit| Spec[Specification]
    Coord <-->|spec change / designs| Design[UI design]
    Coord <-->|design commit / findings| DRev[UI design review]
    Coord <-->|spec change / milestone file| Plan[Planning]
    Coord <-->|task / commit| Code[Coding]
    Coord <-->|milestone end / commit| Docs[Documentation]
    Coord <-->|failing or slow tests / commit| Test[Test maintenance]
    Coord <-->|commit hash / findings| Rev[Review]
```

A full request moves through the stages in this order:

1. Clarification finds what the request leaves open, and the coordinator asks the owner.
2. Specification writes the new rules into the spec file.
3. UI design draws two or three designs for the screens the rules change, and the owner chooses one.
   It runs only when the rules add or change a screen, and the profile's "UI" is not "none".
4. Planning turns the spec change and the chosen design into a milestone, and the coordinator puts it to the owner.
5. Coding builds each task, and `/spec-flow:build` runs this stage and the next.
6. Documentation brings the descriptions up to date at the end of the milestone.

After the owner approves a built branch, the owner runs `/spec-flow:land`.
It does the merge, the gate, the push and the cleanup.
The chart does not show it, because it is a skill that the owner starts, not an agent.

UI design comes after the spec review and before planning.
The designs need settled rules, and the plan needs a settled design.
The choice is the owner's, so it is a gate of its own, not a step inside the plan.
A rule that the chosen design needs goes back to the spec, in a commit of its own.

The UI design review runs on each design commit, before the owner sees the designs.
The strict review runs on every other commit that any agent makes.
The coordinator sends the findings back to the agent that wrote the commit, and runs rounds until one is clean.
Test maintenance runs when a test flakes, fails for a reason outside the change, or gets slow.

Small work skips stages.
A one-line fix goes straight to coding and review.
A question about the code goes to no agent at all.
The coordinator decides, and says which stages it skipped.

## Progress log

When the switch is on, the plugin records where a run is, so the owner can follow it and a later viewer can plot it.
The switch rules are in "Switch" at the end of this section.
The task list stays the single source.
The log mirrors the task list and adds the agent, session, turn and wait events.

- A plugin hook, a shell script, appends one JSON line per event.
  The events are the calls of the `TaskCreate`, `TaskUpdate`, `Agent`, `AskUserQuestion` and `ExitPlanMode` tools.
  They are also `SubagentStart`, `SubagentStop`, `SessionStart` and `SessionEnd`,
  and `UserPromptSubmit`, `Stop`, `StopFailure`, `Interrupt`, `Elicitation` and `ElicitationResult`.
  The hook starts in every project that installs the plugin.
  It reads the switch on each event, and logs only where the switch is on.
  When the switch is on, it logs every session there, not only spec-flow runs.
  It logs task subjects, metadata and `Agent` call descriptions as written.
  A subject can hold project text, so that text goes in the log.
  It never logs a task's description or an `Agent` prompt.
- The hook prints nothing on stdout or stderr, so it costs no model tokens in any context.
  The coordinator's own task calls still cost model tokens.
- The hook writes only to the plugin data folder and sends nothing over the network.
- The hook never blocks or fails a tool call, even when the data folder or `jq` is missing.
  It also blocks no prompt, keeps no turn going and declines no form.
  It logs nothing and exits 0 when `${CLAUDE_PLUGIN_DATA}` is unset or not writable.
  It writes each line in one append, so short lines from parallel agents do not mix.
- The log is one file per session: `${CLAUDE_PLUGIN_DATA}/progress/<session_id>.jsonl`.
  The file is append-only, and it is never pruned, because it is a few KB per session.
- Every log line is one JSON object with one set of possible keys for all events.
  A key is left out when the event has no value for it.
  Every line has `ts`, `session`, `project` and `event`.
  The task keys are `task_id`, `subject`, `status` and `metadata`.
  The agent keys are `agent_id`, `agent_type`, `description`, `stamped_task_id`, `in_agent_id` and `foreground`.
  The session keys are `source` and `reason`.
  The turn keys are `prompt_id` and `stop_hook_active`, and the wait key is `wait`.
  `ts` is the time in ISO 8601 UTC, such as `2026-01-31T14:05:09Z`.
  `project` is the project folder.
  `metadata` holds the stage, the round, the step, and the three keys of "Branch and marks".
  `status` is left out on `task_create`, because a new task is pending.
  `status` appears on `task_update` only when that call sets it.
  `subject` and `metadata` appear on `task_update` only when that call sets them.
  So a viewer can tell a rename from a status-only update.
  A `task_update`'s `metadata` holds only the keys that call set.
  A reader merges it into the task's metadata, as `TaskUpdate` merges, and a null key deletes that key.
  The hook logs a `stage`, `round`, `step`, `branch`, `mark` and `checkout` with a value, and no other metadata key.
  So a `TaskUpdate` that deletes any of these keys leaves no trace in the log.
  A reader tolerates both: a null key, and a deleted key that the log never shows.
  `description` is the `Agent` call's description, and never a task's description.
  `agent_type` is the agent's name, such as `spec-flow:specification`.
  `event` is one of `task_create`, `task_update`, `agent_call`, `subagent_start`, `subagent_stop`, `session_start`, `session_end`,
  `turn_start`, `turn_end`, `wait_start` or `wait_end`.
  The hook logs the metadata of both `TaskCreate` and `TaskUpdate`.
  The hook takes a created task's id from the tool's result.
  A `task_update` takes `task_id` from the tool input.
  `task_id` is left out when the result holds no id.
  The hook logs no event for a failed tool call.
  A failed tool call changes neither the log nor the state file.
- The hook links each agent to its stage.
  It remembers the last task set to `in_progress` in the session.
  Any `TaskUpdate` with status `in_progress` makes its task the remembered one, even when the task was already `in_progress`.
  When a `TaskUpdate` gives the remembered task any status other than `in_progress`, the hook forgets it.
  Later agent events have no stamp.
  A `deleted` status counts as a status other than `in_progress`.
  It keeps that task per session, in a state file named by the session id.
  The file is in the plugin data folder next to the log, never in a project.
  It is tiny and, like the log, never pruned.
  Parallel tool calls in one message run their hooks at once, so the hook changes the state file under a lock.
  It forgets a task only while the file still names that task.
  The lock is a folder next to the state file.
  A lock that a killed hook left behind is taken over after about a second.
- The hook puts the remembered task's id in `stamped_task_id`, on `agent_call`, `subagent_start` and `subagent_stop`.
  `task_id` is only for `task_create` and `task_update`.
  Every agent in a review stage carries the review task's stamp, the fix agent between rounds included.
  The stamped task id is a best guess.
  It is wrong in four cases.
  Two stages run at once.
  Another task goes `in_progress` during a stage.
  The coordinator skips a status update.
  The log is turned on, off and on again in one session, so the state file still names an old task.
- The hook logs `agent_call` when the `Agent` tool returns, with the call's description, agent type and agent id.
  `agent_id` is left out of `agent_call` when the tool result holds no id.
  `subagent_start` and `subagent_stop` carry `agent_id` and `agent_type`, as `agent_call` does, so a viewer can pair a start with its stop.
  The three events carry the same agent id for one agent, so a viewer can join them.
  They give an agent's span.
  `agent_call` carries the stamp at the time the tool returns, and `subagent_start` the stamp at start.
  They can differ when a `TaskUpdate` lands in between.
- The hook logs `session_start` and `session_end` events.
  They come from the `SessionStart` and `SessionEnd` hook events.
  They follow the switch like every other event: with the switch not on, they write no file at all.
  `session_start` adds the key `source`, and `session_end` adds the key `reason`, each as Claude Code gives it.
  The README names the keys and not their values, because Claude Code owns the values and can add new ones.
  A reader tolerates a value it does not know.
  They carry no other key: no agent keys, no task keys and no stamp.
  The hook logs every start and every end, with no filter on `source` or `reason`.
  So one session file can hold several of each.
  They only append their line, and leave the stamp state file alone.
  A `session_end` line can be missing after a crash or a kill.
  It can also be missing when the 1.5 s budget of `SessionEnd` hooks runs out.
  Claude Code does not raise that budget for a plugin `timeout`; see https://code.claude.com/docs/en/hooks#sessionend.
  A missing `session_end` does not prove that the session is still live.
- An empty string counts as no value.
  The hook leaves out any key whose value is an empty string, as it does for a null.
  This applies to every key that can be missing, such as `agent_type` on `subagent_stop`.
  It makes the rule "A key is left out when the event has no value for it" true.
- `ts`, `session`, `project` and `event` are never empty.
  The hook writes nothing when `CLAUDE_PROJECT_DIR` is empty, or when the session id is empty or fails `^[A-Za-z0-9_-]+$`.
- The hook also logs when a turn of the main session starts and ends, and when a wait on the owner starts and ends.
  Such a wait is a question (`AskUserQuestion`), a plan approval (`ExitPlanMode`) or an MCP input form (`Elicitation`).
  The "Busy time summary" in "Progress chart" needs these events.
  They follow the switch like every other event, and their hooks start in every project that installs the plugin.
  No hook runs on every tool call.
- Four events record turns and waits.
  `turn_start` comes from the `UserPromptSubmit` hook event.
  It has the key `prompt_id`, as the hook input gives it.
  `turn_end` comes from `Stop`, `StopFailure` or `Interrupt`.
  A turn event that fires in an agent writes no line.
  `turn_end` has the key `stop_hook_active`, set to true, only when the input of a `Stop` has it true.
  `wait_start` comes from `PreToolUse` for `AskUserQuestion` or `ExitPlanMode`, and from `Elicitation`.
  `wait_end` comes from `PostToolUse` for those two tools, and from `ElicitationResult`.
  Both wait events have the key `wait`: `AskUserQuestion`, `ExitPlanMode` or `Elicitation`.
  `wait_start` is an exception to "The hook logs no event for a failed tool call".
  It is logged before the call runs, so a call that is then rejected or fails has one too.
- Two more keys say where a line comes from, and how an agent ran.
  `in_agent_id` is the id of the agent that the hook fired in, and is left out in the main session.
  It is on `task_create`, `task_update`, `agent_call`, `wait_start` and `wait_end`.
  So a wait with `in_agent_id` belongs to that agent.
  `foreground`, set to true, is on `agent_call` when the status in the `Agent` result is `completed`.
- A main session line is a `turn_start` or a `turn_end`.
  It is also a task, `agent_call` or wait line without `in_agent_id`, so a main session's `agent_call` counts as one.
  An agent's lines are its `subagent_start`, its `subagent_stop` and the lines with its id in `in_agent_id`.
  `session_start` and `session_end` are neither.
- The turn and wait events never log a prompt, a reply or a tool's input.
- Turns, agent runs and waits are read one session at a time.
  Every "next", "first", "before" and "between" in their rules means within one session.
- A turn starts at a `turn_start`.
  It ends at the first `turn_end` after that and before the next `turn_start`.
  With no such line, the turn has no `turn_end`.
  `UserPromptSubmit` also fires when a background subagent reports back.
  A `Stop` hook can keep a turn going, and the next `Stop` then has `stop_hook_active`.
  Such a `turn_end` moves the turn's end to itself, when no `turn_start` or other `turn_end` lies between.
  Any other `turn_end` with no open turn adds nothing.
- A `turn_start` with the same `prompt_id` as the open turn of its session starts no new turn.
  The open turn is the latest turn of the session, while it has no `turn_end`.
  It goes on, and every rule about a next or later `turn_start` passes over that line.
  This is needed because a subagent's hand-back fires `UserPromptSubmit` in the middle of a turn.
  It carries the `prompt_id` of the owner's prompt.
  A `turn_start` with no `prompt_id` matches nothing.
- An agent run starts at a `subagent_start`.
  It ends at the next `subagent_stop` with the same agent id, before that agent's next `subagent_start`.
  One agent can have several runs, because a resumed agent logs `subagent_start` again, with no new `agent_call`.
- A wait starts at a `wait_start`.
  It ends at the next line of the same side: the main session, or the agent in `in_agent_id`.
  For an answered question or an approved plan, that line is its `wait_end`.
  An MCP form logs a `wait_end` when the owner accepts, declines or cancels it.
  A rejected or dismissed question or plan logs no `wait_end`, so the next line ends it.
  After `Esc`, that line is the `turn_end`, or the next `turn_start` before v2.1.335.
  A wait with no later line on its side lasts as long as its turn or agent run counts.
- The plugin has an `Interrupt` hook, which is new in v2.1.335.
  It does not fire while Claude Code exits, or when queued messages sent with `Ctrl+Enter` end the turn.
  v2.1.334 loads the plugin, runs the other hooks and shows nothing new on screen.
  It writes only a debug-log line, "hooks.Interrupt: unknown hook event; entry ignored".
- These events cannot show everything, as far as the Claude Code docs say; see https://code.claude.com/docs/en/hooks.
  The docs do not say that `UserPromptSubmit` fires when a background shell command wakes the session.
  Where `Interrupt` does not fire, the stopped turn logs no `turn_end`: after `Esc` before v2.1.335, or after `Ctrl+Enter`.
  A hand-back with the same `prompt_id` can then join the stopped turn.
  The idle time before it counts as orchestrator time, with no "Approximate figures" note.
  When a `Stop` hook keeps a turn going, and no later `Stop` fires, the turn ends at the first `Stop`.
  When a `SubagentStop` hook keeps an agent running, its run ends at the first `subagent_stop`.
  No hook ends a wait when the owner rejects or dismisses a question or a plan.
  `ElicitationResult` does not run when another hook answers the form.
  A foreground agent has no `foreground` key when its call fails, is interrupted or moves to the background.
- **Branch and marks:** three more `metadata` keys tell a reader which branch a run builds, and how far it got.
  `branch` is the feature branch, not the checked-out branch.
  `mark` names an event: `build-end` or `land`.
  `checkout` is the absolute path of the main checkout.
  - `feature` sets `branch` with a `task_update`, once the branch exists.
    `build` sets it on each task that it creates.
    The run's branch is the last `branch` in the session's log on a task line that is not a mark.
    A mark is a `task_create` with `mark`, and its `branch` belongs to that mark only.
  - `build` writes one `build-end` mark when the whole build has ended, with `branch`.
    Every step has passed, except those that the plan gives to another repository or to the owner.
    A completed `report` task is not that mark.
  - `land` writes one `land` mark, only after its push succeeds, with `branch` and `checkout`.
    A land that stops before the push, or whose push fails, writes none.
  - A mark is the `metadata` of a `task_create` line, on a task of its own.
    That task has no `stage`, so it gets no box and no chart row.
    The coordinator sets it to `completed` at once, and never to `in_progress`.
  - A skill writes a mark, not the hook, so a session that skips the call leaves no mark.
- The log is a contract.
  A reader may rely on the file location, the line shape, the keys and the events in this section.
  A change to them is a change to the contract, and this README is where it is stated.
  The contract covers `stamped_task_id` and its meaning, not the accuracy of its value.
  A reader finds the data folder as follows, as far as the Claude Code docs say.
  The default is `~/.claude/plugins/data/<id>/`, and the log is in its `progress/` folder.
  `<id>` is the plugin identifier with every character other than a letter, digit, `_` or `-` replaced by `-`.
  So `spec-flow@spec-flow` gives `spec-flow-spec-flow`.
  The plugins root is `~/.claude/plugins` unless `CLAUDE_CODE_PLUGIN_CACHE_DIR` is set, and the data folder is under that root.
  The docs do not say whether `CLAUDE_CONFIG_DIR` moves it.
  A folder moved in a way the docs do not describe, such as by `CLAUDE_CONFIG_DIR`, is outside the contract.
  Uninstalling the plugin from its last scope deletes the data folder, and the logs with it, unless `--keep-data` is given.
  A reader tolerates a key or an event it does not know.
- The first reader is the Herdr mod in [`herdr/`](herdr/README.md).
  It reads the log on the agent's machine, through Herdr, and writes nothing.
  Its rules are in [`herdr/RECIPE.md`](herdr/RECIPE.md), not here.
- The gantt chart has its own rules in "Progress chart".
- After the coordinator finds the request, it creates one task for every stage of the run.
  The pending tasks are the next steps.
  A skipped stage is set to completed, with "skipped" in its subject.
- The coordinator sets each stage task to `in_progress` before it calls the stage's first agent, and to completed when the stage ends.
- Every stage task carries its stage in the metadata, set at `TaskCreate`.
  A review task also carries the round.
  The coordinator sets the round with the same `TaskUpdate` that renames the subject.
- Each review stage has one task.
  The coordinator renames it at the start of every round, round 1 included.
  The subject keeps the stage name and adds the round, such as "Review the spec, round 2".
  The same `TaskUpdate` sets the status to `in_progress`, so the stamp follows the round.
  The log has the same shape in every round, and later rounds need no new task.
  A round covers every commit that the step reviews, and the count runs across the whole step.
  The review task stays `in_progress` from round 1 until the review stage ends.
  The coordinator then sets it to completed, for any reason, such as the 10-round cap, an early stop or an owner decision.
  The clean round is the usual end.
  This holds for the review steps of the `feature` skill and for `repeated-code-review-and-fix`.
  When `feature` step 6 reruns the spec review after the design choice, the coordinator reopens the review-spec task.
  It does this before the spec agent writes the design's new rules, so that agent carries the review-spec stamp.
  It sets the task back to `in_progress` and goes on counting rounds, as round N+1, with no new task.
  The `feature` skill runs the reviewer directly, so `repeated-code-review-and-fix` always runs on its own.
  Each run of the loop creates its one review task, with its stage in the metadata.
- `metadata` also holds the key `step`, a short string.
  It joins the tasks of one build step.
  A `task_update`'s `step` merges like the other keys.
- When the coordinator builds a plan, it tags each step's tasks with `metadata.step`.
  The tasks are the build, review, verify and report tasks of that step, and they carry the same value.
  The `spec-flow:planning` agent writes a short "Progress" note in each milestone file.
  The note lists the tasks to create for each step, with their `metadata.stage` and `metadata.step`.
  The `build` skill makes these tasks, as "Build skill" says.
  The stage values of a build are `build`, `review`, `verify` and `report`.
  A new build report uses `report`, not `hand-over`.
- The `feature`, `build` and `repeated-code-review-and-fix` skills make the stage tasks.
- The `init-profile` skill changes, and the `progress-log` skill is new.
  The `planning` and `documentation` agents also change, and the `progress-chart` skill is new.
  The other agent files and `step-back` need no change for the log.
- The `planning` agent changes: it writes the "Progress" note in each milestone file.
- The `documentation` agent changes: it runs the `progress-chart-html` script and gives the page's path.

### Switch

- The log is off by default.
- The switch is one profile line, `- Progress log: on` or `- Progress log: off`.
  The hook logs only when the profile has a line that is exactly `- Progress log: on`, anywhere in the file, a code example included, case-sensitive.
  Trailing white space, a carriage return included, is ignored.
  Any other value, no such line, or no profile means off.
  `init-profile` and the command put the line under the heading "Progress log"; the heading is not a parse condition.
  One switch serves the project, and the team shares it when the profile is committed.
- The hook reads the line from the profile in `CLAUDE_PROJECT_DIR`, on each event, before it parses the input.
  When `CLAUDE_PROJECT_DIR` is not set, the log is off.
  A subagent's hook events carry the main session's `CLAUDE_PROJECT_DIR`, even when the subagent works in a worktree.
  So a subagent follows the main session's switch.
  A session started in another folder, such as a worktree, reads that folder's profile, and with no profile it is off.
  When the switch is not `on`, it writes no file at all, neither a log line nor the state file.
  It exits 0 and prints nothing, before it parses the input.
  A change of the switch applies at the next event.
  A log turned on mid-run has no stamp until the next task goes `in_progress`.
  The exception is a state file from an earlier "on" period that still names a task.
- `/spec-flow:init-profile` asks the owner whether to turn the log on, and writes the line.
  It always asks on a new draft.
  On a refresh of an existing profile, it asks only when the profile has no `- Progress log:` line.
  An empty answer writes `off`.
- `/spec-flow:progress-log on` and `/spec-flow:progress-log off` set the line.
  With no argument, the command shows `on` when any line is exactly `- Progress log: on`, and `off` otherwise.
  Any argument other than `on` or `off` shows the state too.
  Only the owner starts the command; the model does not run it on its own.
  It sets every `- Progress log:` line it finds, so duplicates cannot disagree.
  It acts on the profile in the root of the git repository that holds the current folder.
  When the current folder is not in a repository, it acts on the profile in the current folder.
  The hook reads the folder where the session started, so the switch assumes that folder is the repository root.
  In other cases the command can change a profile that the hook does not read.
  Its output names the profile path it read or changed.
  `on` with no profile stops, and tells the owner to run `/spec-flow:init-profile`.
  A heading is a line that is exactly `## Progress log`, with trailing white space ignored, case-sensitive.
  `on` with a profile that has the heading but no `- Progress log:` line adds the line directly under the heading.
  It adds both only when the heading is missing.
  It adds the heading at the end of the file, with the line under it.
  `on` or `off`, when the line already has that value, changes nothing, and the output names the path.
  `off` with no profile, no heading, or a heading with no line changes nothing.
  The output names the path and says `off`.
- The coordinator creates and updates the stage tasks of `feature` and `repeated-code-review-and-fix` whether the log is on or off.
- `PROFILE-TEMPLATE.md` has the "Progress log" heading, with the line set to `off`.

### Progress chart

- The `documentation` agent makes a Mermaid gantt chart of a run, at milestone end.
  It makes the chart when the option is on, the log is on, and the log has data for a `feature` run.
  The `feature` skill stops at hand-over and does not make it.
  The coordinator runs the agent after coding.
- The option is the profile line `- Progress chart: on`, under the heading "Progress log".
  It is read like the log switch.
  Only a line that is exactly `- Progress chart: on` is on, and trailing white space is ignored.
  A missing line, a missing profile or any other value means off, and is not a gap for an agent to report.
  The chart also needs `- Progress log: on`.
  With the log not on, there is no chart, and the agent says so under "Skipped" in its report.
- A shell script in `scripts/` builds the chart, and has its own test.
  The `documentation` agent runs it.
- The script finds the data folder as follows.
  It uses `CLAUDE_PLUGIN_DATA` when set.
  Otherwise it uses the contract's lookup: `<plugins root>/data/<id>/`, with the plugins root from `CLAUDE_CODE_PLUGIN_CACHE_DIR`, else `~/.claude/plugins`.
  As a best effort, when `CLAUDE_CODE_PLUGIN_CACHE_DIR` is not set and `CLAUDE_CONFIG_DIR` is set, the plugins root is `$CLAUDE_CONFIG_DIR/plugins`.
  This `CLAUDE_CONFIG_DIR` part is outside the contract.
  The script builds `<id>` from the `name` in `.claude-plugin/plugin.json` and the top-level `name` in `.claude-plugin/marketplace.json`, both in the plugin root, which is the parent of `scripts/`.
  It joins them as `<plugin>@<marketplace>`, then replaces each character other than a letter, digit, `_` or `-` with `-`.
- The script reads the session files that hold the project.
  The brief gives the project folder: the folder of the main session, which is the value of the `project` key.
  The script does not read `CLAUDE_PROJECT_DIR`, because an agent's shell may not have it, and a worktree folder differs from the key.
  It keeps the lines whose `project` equals that folder exactly, from all session files.
  It strips one trailing slash from the folder before it compares.
- The span starts at the `ts` of the last `task_create` line whose `metadata.stage` is `clarify`.
  That task is the first stage task of the last `feature` run.
  The span runs until now, so it includes later sessions of the same project.
  With no such `task_create`, the span starts at the latest build.
  The latest build is the branch of the last `task_create` with a `metadata.stage`, and it starts at that branch's first one.
  A task with no branch counts its session in place of a branch.
  With no `task_create` with a stage, there is no chart, and the agent says so under "Skipped".
  No log file, no line for the project, and no task with a stage all count as no log data.
- The script identifies a task by `session` plus `task_id`, because task ids are per session.
  It joins a `task_update` to its `task_create` only inside one session.
  Every task created in the span gets a section of the chart, titled with its latest subject, whether or not it has `metadata.stage`.
  The exception is a task created with `metadata.mark`, which gets none.
  A task's bars are its segments.
  A segment starts at each `task_update` with status `in_progress`.
  It ends at the next `task_update` of that task with any other status, or at the next `in_progress` update, whichever comes first.
  So each review round, and a stage reopened after `completed`, is a segment of its own.
  A segment is labeled with the subject that the task has at its start.
  A subject set by the opening update itself counts, so a round is never labeled with the previous round's subject.
  A task with no `in_progress` update gets one zero-length segment, at the time of its first update with another status, labeled with the subject that update sets.
  So a skipped stage shows as a point, not a bar.
  A task that is created and never updated is included.
  Its one segment is open, and runs to the end of the span.
- Every agent in the span gets a bar, labeled with its agent type, in the section of its stamp.
  The stamp is the task in `stamped_task_id` on its `subagent_start`, in the same session.
  An agent goes in a section titled "Agents" when it has no stamp, or when its stamp names a task that is not in the span or not in the log.
  The "Agents" section comes last.
  An agent with no `agent_type` is labeled "agent".
  It starts at `subagent_start` and ends at the next `subagent_stop` with the same `session` and `agent_id`.
  The chart holds no `Agent` call description and no project path.
  The time axis is wall clock in UTC, and each bar's label holds its duration.
- An open bar is a segment with no ending update, or an agent with no `subagent_stop`.
  It ends at the last `ts` of the kept lines, not at now, so the output is the same on each run.
  An incomplete log is a log with a `feature` run and at least one open bar.
  It gives a chart with a one-line note under it that names what is open, a never-updated task included.
- The script cleans each label and section title.
  It replaces each `:`, `;`, `#`, comma and control character, a newline included, with a space, and merges runs of spaces.
  It also replaces the Unicode line and paragraph separators, and trims spaces at both ends.
  So the subject "Plan: a;b #1" becomes "Plan a b 1".
  The cleaning applies to an agent type too, so `spec-flow:specification` shows as `spec-flow specification`.
  A label that is empty after cleaning, such as the subject ";", is "untitled".
  A duration in a label is written with units and no `:`, such as `1h 2m 5s`, `2m 5s` or `45s`, and a zero duration is `0s`.
- The agent never writes to the issue tracker, so it returns the chart to the coordinator.
  The brief tells the agent whether the run has an issue.
  - With no issue, the agent writes the chart into the milestone file itself.
    When the brief names no milestone file, it writes no file, returns the chart, and says so under "Skipped".
  - With an issue, the agent returns the chart and writes no file.
    The coordinator shows the owner the chart, and asks before every post to the issue.
    The standing approval in "What stays with the coordinator and the owner" does not apply to a chart post.
    When the owner agrees, the coordinator posts the chart as a comment.
    When the owner declines, the coordinator runs the `documentation` agent again, with the chart in the brief, and the agent writes it into the milestone file.
    The coordinator never writes the file itself.
- In the milestone file, the chart is a "Timeline" section.
  Every write replaces that section, so a rerun leaves one.
- `PROFILE-TEMPLATE.md` has the `- Progress chart:` line under the heading "Progress log", set to `off`.
- `/spec-flow:init-profile` keeps an existing chart line.
  With no chart line and the log on, it asks the owner whether to turn the chart on.
  It says that the chart writes task subjects into the milestone file or the issue.
  An empty answer writes `off`.
  With no chart line and the log off, it writes `off` and does not ask.

#### HTML progress page

- A second script in `scripts/`, with its own test, writes one HTML page of the last feature run, or else the latest build, and prints its path.
  The page is one self-contained file, with its CSS and JS inline and no network call.
  The same log gives the same file, so the test can check it.
  It reads the log as "Progress chart" says: the data folder, the project's session files and the span.
  The Mermaid script and this script share one copy of their log-reading code under `scripts/`.
  That code covers the data folder, the session files, the span and the busy time figures.
  The output of the Mermaid chart stays as it is.
- The script also takes session ids after the project folder: `progress-chart-html.sh <project-folder> [<session-id>...]`.
  With ids, the page charts those sessions only.
  Without ids, it charts the last `feature` run, as the other rules here say.
- With ids, the script needs no `clarify` task, so a build session charts alone.
  The run starts at the first `task_create` of a task with a stage in the chosen sessions.
  It ends as for any page: at the last line of the tagged tasks and of the agents on rows.
  The page goes to `<folder>/<project>-<time>-sessions.html`, with that start as `<time>`.
  So it never replaces the page of a `feature` run.
  Chosen sessions with the same start share one name, and making the page again replaces it.
  It still keeps only the lines of the given project folder.
- With ids, the script looks for each `<session-id>.jsonl` in more than one data folder.
  These are the data folder above, then the one in each config folder.
  The config folders are `$CLAUDE_CONFIG_DIR`, `~/.claude` and each `~/.claude-*`.
  When `CLAUDE_CODE_PLUGIN_CACHE_DIR` is set, it is the only plugins root besides the data folder above.
  A config folder with another name is found only through `CLAUDE_CONFIG_DIR`.
  A linked, copied or backed up config folder can hold the same log again.
  A log that is a byte prefix of another log is left out, so those lines count once.
  The page folder does not change with the ids.
- An id with no log file is left out, and the page charts the rest.
  With no log file for any id, or no stage task in them, there is no page.
  The script then exits with 3.
  A value that is not a session id exits with 2.
  So does a log file that cannot be read, or a `progress` folder that cannot be entered.
  Each failure prints one line on stderr.
- Without ids, the page goes to `<folder>/<project>-<time>.html`.
  The default folder is `charts/` in the plugin data folder, next to the `progress/` folder.
  A profile line under "Progress log" can change the folder, such as `- Progress chart folder: ~/charts`.
  The line names the folder that holds the pages itself, with no `charts/` added under it.
  With no line, the pages go to `<plugin data folder>/charts/`.
  An absolute path is used as it is.
  Only a leading `~` or `~/` expands to the home folder.
  A value such as `~name/x` is an error: the script stops and writes no page.
  White space before the value is ignored.
  A relative path is relative to the project folder.
  When the folder cannot be made or written, the script stops with an error and writes no page.
  The script gets the project folder from its caller, and strips one trailing slash, as the Mermaid script does.
  It reads the folder line from the profile in that folder, as the log switch is read.
  A line counts when it starts with exactly `- Progress chart folder: `, anywhere in the file, case-sensitive.
  Trailing white space is ignored, and an empty value counts as no line.
  With two or more such lines of different values, the script stops with an error that names the lines, and writes no page.
  Lines with the same value are not an error.
  `<project>` is the project's folder name, with each character other than a letter, digit, `_` or `-` replaced by `-`.
  `<time>` is the start of the run, from the log: the `ts` of the task that opens the span, in UTC, as `YYYYMMDDTHHMMSSZ`.
  Each feature run has one page without ids, and making it again replaces it.
  A page with ids has its own name, and the same folder.
  Two projects with the same folder name get pages that differ by the start of their runs.
- The command `/spec-flow:progress-chart` makes the page for the current project's last feature run, or else its latest build.
  It works with the "Progress chart" option on or off, and needs only log data.
  It prints the path, and opens the page in the default browser with `open` on macOS or `xdg-open` on Linux.
  When neither exists, it only prints the path.
  Only the owner starts the command.
  It takes the project folder as `/spec-flow:progress-log` takes its profile folder:
  the root of the git repository that holds the current folder, or the current folder when it is in no repository.
  The log's `project` key is the folder where the session started, so the command assumes that folder is the repository root.
- At milestone end, the `documentation` agent runs the script as well, and gives the page's path in its report, in the "Page" field.
  The Mermaid chart still goes into the "Timeline" section or the issue comment, unchanged.
  It makes the HTML page only under the Mermaid chart's conditions.
  It writes no file for the page itself, and never commits the page, wherever it lands, with an issue or without one.
- Only a task with `metadata.stage` gets a row, and its agents belong to that row.
  An agent belongs to a row by its stamp, as in the Mermaid chart.
  An agent with no stamp, or one stamped to a task with no stage or to a task not in the log, gets no row and no bar.
  Later work, and a task with no stage, are left out.
  This differs from the Mermaid chart, which keeps every task.
- The end of a task is the end of its last segment, with the segments of the Mermaid chart.
  The run ends at the latest end of a tagged task or of an agent on a row.
  The page's span runs from the start of the run to that end.
  The busy time figures and their notes count the whole span, as "Busy time summary" says, and nothing after its end.
  An agent with no row still counts in the figures when its run lies in the span.
  On the page, an open bar is a segment with no ending update, or an agent on a row with no `subagent_stop`.
  It ends at the last line of the run: the latest `ts` over all the lines of tagged tasks and of agents on rows.
  That is not the open item's own last line, and it is not the last `ts` of all kept lines.
  So later work never stretches the run, the totals or the time axis.
  The Mermaid chart keeps its own rule for open bars.
- On the page, a task with only a `task_create` line and no status update is "not started", and is not an open bar.
  Its row stays, with no bar, and its note says "not started".
  Its open time in the table is a dash.
  It is not hatched, and the note that names what is open does not name it.
  A row shared by several tasks is "not started" only when none of its tasks has started.
  In the Mermaid chart, such a task stays an open segment.
- The page carries the note that names what is open.
- One row per task, with all its rounds and agents on that row, and a note such as "3 rounds".
  The rounds note is the highest `metadata.round` on the row.
  A row with no round number has no rounds note.
  The tasks that share one `metadata.step` share one row.
  A task with no `step`, such as in an older log, has its own row.
  Its title is the latest subject of its `build` task.
  A row with no `build` task takes the latest subject of the task on it that was created first.
- A tagged row with no agent shows only its own bar.
  A shared row draws the segments of all its tasks and the runs of all its agents, each in its place on the time axis.
  Runs that overlap in time on one row sit in sub-lanes, each in the first sub-lane that is free, so none hides another.
  The timeline is hidden from screen readers, and the page says that the table holds the same figures as text.
- Rows sit in two groups.
  The groups follow the order of creation.
  "Planning" holds the tasks with a `feature` stage that were created before the first tagged task with any other stage.
  The `feature` stages are `clarify` to `hand-over`.
  "Build" holds every later tagged task, such as build steps, the full test run and the milestone report.
  So an old log, with a build `hand-over`, still groups right.
  A row that joins tasks of both groups goes in the group of the task on it that was created first.
  A tagged task with a stage that is not a `feature` stage goes to "Build".
  A `feature` stage task created after the first build task goes to "Build" too.
- A time axis with the rows, and a lane that shows when the orchestrator worked and when it waited on the owner.
- The page shows these, with readability first:
  - Cards at the top with the busy time figures (orchestrator, working, review, total) and their notes from "Busy time summary".
  - A table with one line per row: open time, working time, review time and rounds.
    Open time is the time the row's tasks are `in_progress`, from their segments, with overlaps counted once.
    Working time is the busy time of the agents on the row whose type is not a reviewer type, as "Busy time summary" counts it.
    Review time is the busy time of the reviewer agents on the row, counted the same way.
    The agents of a row add up, so on a shared row their times sum, and parallel agents add up.
    A time cell that would show `0s` shows nothing.
    This holds for open, working and review time.
  - A short "How this was measured" section.
    It names the source, the spec-flow progress log, with the number of sessions, the time span and how each figure is counted.
    The project shows only by its folder name, never its full path.
- The page follows the system's light or dark setting, with `prefers-color-scheme`.
  In a window of about 600 px or less, the table scrolls sideways.
- In a window of about 600 px or less, row labels move above their bars.
- With no `feature` run in the log, there is no page, as for the Mermaid chart, and the command says so.
- A log with no turn or wait events, such as one from plugin 0.4.0, still gives a page.
  The page shows the working and review figures, the once-only figure and the wall clock length.
  Orchestrator and total say "no data".
  The Markdown summary keeps its own rule.
- For such a log, the turn and wait lane says that the log has no turn data.
- The page converts times to the viewer's local time zone when it opens, and names the zone.
  The file itself does not change.
- The page holds no `Agent` call description and no project path.
  A subject is escaped, so project text cannot run as script.
  The page's one inline script converts times and holds the zoom code, and its content security policy allows that script by its hash and nothing else.
  Without `openssl` to make the hash, the page has no script, so it shows UTC and has no zoom, no strip and no hint sentence.
- `PROFILE-TEMPLATE.md` has the `- Progress chart folder:` line, under "Progress log".
- The phase rules and the sticky time axis need no script.
  They come from the page's own markup and CSS, and are on every page.
  Only zoom, the overview strip, its buttons and the hint sentence need the script.
- Zoom acts on the timeline's track column only.
  The row labels and the right-hand notes stay fixed.
- The page's one inline script holds the zoom code too, under its one hash.
  Without `openssl`, the page has no script, so it has no zoom, no strip and no hint sentence.
  It still has the phase rules and the sticky time axis.
- The controls are:
  - the buttons −, + and Fit;
  - Ctrl or Cmd with the wheel, and trackpad pinch, to zoom;
  - double-click to zoom in, and Shift with double-click to zoom out 2× around the pointer;
  - a drag on the chart, or Shift with the wheel, to move.
- Zoom is at most 200×, and the view is never shorter than one minute.
  A run under two minutes gets no zoom.
  Such a page has no strip, no −, + and Fit buttons and no hint sentence.
  It still has the phase rules and the sticky time axis.
- An interactive overview strip sits under the chart, to move through the zoomed timeline.
  The strip is short.
  - It shows a frame for the part in view.
  - A drag on the frame moves it.
  - A drag on either of the frame's two handles changes one end of the view.
  - A drag on the rest of the strip makes a new range.
  - A click on the strip centers the view there.
  - A double-click on the strip fits the whole run.
  - On the frame, the arrow keys, Home, End, +, − and 0 move and zoom the view.
  - The strip holds a small copy of every row's bars, 1 to 3 px per row and about 56 px high in all.
  - A dotted gap marks where "Planning" ends and "Build" starts.
  - The page's time ticks sit under the strip.
  - A read-out in the notes column says what is in view, such as "Whole run, 2h 3m 3s" or "12m 5s in view, 10.2×".
- The step sizes are these.
  - The + and − buttons and keys zoom 2× in or out around the middle of the view.
  - A double-click zooms 2× in around the pointer.
  - One wheel or pinch event zooms at most 2×.
  - An arrow key moves the view by a tenth of its width, or by its whole width with Shift.
  - Home and End go to the start and the end of the run.
  - 0 fits the whole run.
- Each open or reload of the page shows the whole run.
  The page stores nothing in the browser.
- The buttons and the frame have names for screen readers.
  They sit outside the hidden timeline.
  The rows and the strip's small bars stay hidden from screen readers.
- The time axis sticks to the top of the window on every page while the reader scrolls the timeline.
- The overview strip, where it exists, sticks to the bottom of the window while the reader scrolls the timeline.
- The page carries this sentence, which the script adds only when zoom works.
  It goes at the end of the text of the timeline's existing hint, "The table below holds the same figures as text.", in the same paragraph:
  "To zoom in on a time, pinch, turn the wheel with Ctrl held, or double-click. Drag the chart, or the frame in the overview, to move."
- Zoomed ticks use round steps from 1 second to 1 week, with about one tick per 90 px.
  They show seconds when the step is under one minute.
  They use the zone and format of the page's ticks today, and add the date when the run spans days.
  The grid lines follow the ticks.
  At Fit, the page's own ticks come back.
- Dotted rules mark the phases of the timeline.
  The phase of a row comes from its stage, never from its title.
  A row can hold several tasks, so its stage is the stage of the task on the row that was created first, as for its group.
  - A dotted rule sits between phases, and a stronger rule sits above the "Build" heading.
  - In "Planning", a review stage joins the stage it reviews: `specify` with `review-spec`, `design` with `review-design`, and `plan` with `review-plan`.
    `clarify` and `hand-over` each stand alone.
    So a review row stands alone when the row just above it is not the stage it reviews.
  - In "Build", a rule sits above each row.
  - The first row of each group, under its "Planning" or "Build" heading, gets no dotted rule.
- Zoom and the strip work at every width.
  In the wide layout, the strip's "Overview" label and its −, + and Fit buttons sit in the strip's label column.
  In a window of about 600 px or less, the strip drops its label column, as the rows do.
  Its "Overview" label and its −, + and Fit buttons then sit on a line above the strip, as row labels sit above their bars.
  A drag on a track still lets the page scroll up and down.

#### Busy time summary

- The chart comes with a summary of busy time, as three figures: orchestrator, working and review.
  It also gives their total, the sum of the three.
  The script prints it with the chart, so it goes where the chart goes.
  It comes from the progress log only, never from the Claude Code transcripts.
  It needs the log events and keys in "Progress log".
- Busy time is the time when the model or a tool works, such as a long test run.
  It is not wall clock time.
  Idle time between turns does not count.
  A wait on the owner does not count either: a question, a plan approval or an MCP input form.
  A background shell command that runs with no open turn or agent does not count.
  The bars and their labels stay in wall clock time.
- A permission prompt's wait counts as busy time, and the summary says so.
  A stall on a usage limit or a retry is not subtracted either.
- An agent's busy time is the sum of its runs, each from its start to its stop, less its waits.
- "Orchestrator" is the busy time of the main session.
  The time that it waits for a foreground agent is subtracted.
  That is the run that an `agent_call` with `foreground` and no `in_agent_id` returned from.
  It is the last run of that agent that starts before the `agent_call`.
  Time when several such runs overlap is subtracted once.
  "Review" is the busy time of the reviewer agents.
  Their types are `spec-flow:code-review-strict`, `spec-flow:ui-design-review`, `code-review-strict` and `ui-design-review`.
  "Working" is the busy time of every other agent, the agents that fix review findings included.
  The agent type decides, not the stage or the stamp.
- Agents that run in parallel add up.
  Two agents that work for the same 5 minutes count as 10 minutes.
- The summary counts everything in the chart's span, and says so.
  That includes later sessions and work outside the `feature` run.
  A turn or an agent run that started before the span counts from the start of the span.
- The `documentation` agent and the orchestrator's turn can still run when the script makes the chart.
  A turn with no `turn_end` counts up to its last logged line before the next `turn_start`.
  This holds whether the turn still runs or never logged its end.
  Only main session lines count there, so an agent's lines, `session_start` and `session_end` never extend it.
- An agent run with no `subagent_stop` counts up to the last line of its session.
  When the session was exited or resumed after the run's start, it counts only up to the last line before the first such time.
  An exit is a `session_end`, and a resume is a `session_start` whose `source` is `resume`.
  So an agent that dies while its session stays open also counts later idle time.
- The summary adds each of these notes only when it is needed.
  The notes cover only the span, as the figures do.
  - No data: no turn overlaps the span.
    The chart then comes with this note, and with no figures.
  - Partial data: there is data, but a line in the span has no `turn_start` before it in its session.
    `session_start` and `session_end` lines do not count here.
  - Approximate figures: the log shows a gap.
    A gap is a turn with no `turn_end` and a later `turn_start`, or a `turn_end` that adds nothing.
    It is also a wait with no `wait_end` and a later line on its side.
  - Unfinished work: a turn or an agent run has no end.
    The note says that the figures can leave out part of that work.
    For an agent run, it says that they can also include idle time.
- The page also shows the run's wall clock length.
  It shows "time with an agent running", where overlapping agent runs count once.
  The busy time figures keep their rule, so parallel agents still add up.
  The page says that the two kinds of figure differ, and why.
  The figures and notes of this summary come from the page's span, which ends at the end of the run; see "HTML progress page".
  The summary of the Mermaid chart does not change.

### In Mistral Vibe

`ai.mistral.vibe/hooks.toml` runs `scripts/progress-log-vibe.sh`,
which turns each Vibe hook input into the Claude Code input that `progress-log.sh` reads.
So the switch, the line format and the agent stamp are the same.

- The log is in `~/.vibe/plugin-data/<hash>/spec-flow/progress/`.
- A task comes from an item of the `todo` list, and its `id` gives the stage, step or mark.
  An item whose `id` names none of these gets no `metadata`.
  The review loop's one item has the `id` `review`, which gives the stage `review`.
- A `cancelled` item logs as `completed`, with "(skipped)" at the end of its subject.
- A second run in one session adds `#2` to the task ids.
- `agent_call` is written at the subagent's first turn, and each turn has its own `subagent_start` and `subagent_stop`.
- A `session_end` line can be missing, because Vibe keeps a session loaded after its window closes.
- MCP input forms log no wait.
- The progress charts read the Vibe log.
  A script with no `CLAUDE_PLUGIN_DATA` variable also reads `~/.vibe/plugin-data/*/spec-flow`, or the same under `VIBE_HOME`.
  When the project's newest log is there, the progress page goes to that folder's `charts/`.
- A Vibe agent call counts as blocking, so the orchestrator's busy time leaves out the agent's time.

## Build skill

`/spec-flow:build [branch]` builds a reviewed plan on its feature branch.
The owner can type it, and the model can run it from a sent message.
It commits, and never merges.
It asks before a push.

- **The saved plan:** at hand-over, `feature` writes `.spec-flow/plan/<branch>.md` in the main checkout.
  `build` also reads a saved plan in `.claude/plan/`.
  Each `/` in the branch name becomes `-`.
  It starts with a `Branch:` line, and holds the task list or the milestone file's path, and the "Progress" note.
  `.git/info/exclude` keeps it out of git.
- **Branch and plan:** with no branch, the skill asks for it, and offers the saved plans whose branch exists.
  It stops when the named branch does not exist.
  It reads the saved plan, or the milestone file that the branch adds.
  With neither, it says so and asks for the plan.
  It saves a plan that it found or got in the same file, and adds its folder to `info/exclude` when git does not ignore it.
  With uncommitted or untracked files in the worktree, it lists them and asks the owner.
- **Tasks:** each step gets one task for each stage `build`, `review`, `verify` and `report`,
  with `metadata.step` and `metadata.branch`.
- **End mark:** when the whole build has ended, it writes the `build-end` mark of "Progress log".
- **Record:** the saved plan holds a `start` and a `done` line for each step.
  `done` means a clean review round and a passed gate.
  The skill skips only the steps with `done`, and those the plan gives to another repository or to the owner.
- **Stages:** the coding or documentation agent builds.
  Each review round starts a new strict reviewer on the step's whole range, and fixes are new commits.
  `verify` runs the gate and the step's checks, and runs again after a fix passes review.
  `report` tells the owner what was verified and what is left to check.
  The skill runs the reviewer itself, so each step has one review task.

## Land skill

The `land` skill merges one finished feature branch into the target branch.
It checks the merged result, pushes it, and removes the branch.
The owner runs it as `/spec-flow:land [branch]`.
The name is not `ship`, because Claude Code has a built-in `/ship` skill.

- Only the owner starts the skill.
  Its front matter sets `disable-model-invocation: true`, as `skills/progress-log` and `skills/progress-chart` do.
  A model cannot call it.
- The typed call is the owner's approval to merge and push.
  It also holds when the profile's "Merge" line says that the owner merges.
  This is the one exception to each of these:
  - The sentence "Only the coordinator ... merges" at the top of this file.
  - The section "What stays with the coordinator and the owner".
  - The line in `skills/feature/SKILL.md` that leaves the merge to the owner when the "Merge" line is missing or says that the owner merges.
  - The line in `skills/feature/SKILL.md` that leaves it to the owner when the "Pull requests" line says "none".
- The skill reads project facts from the profile and hard-codes none.
  It adds no profile heading and no profile line.
- It handles local merges only, in one repository.
  To land a sibling repository, the owner runs the skill again there.
- **Order:** target, input, preflight, feature worktree removal, merge, gate, push, cleanup, report.
- **Main checkout:** it is the first entry of `git worktree list`.
  The Gate and every git command run there, also when the session runs in a linked worktree that is not the feature worktree.
  The one exception is the check of the session's folder against the feature worktree, which runs in the session's own folder.
  The skill never switches it.
- **Input:** the argument is the branch name.
  With no argument, it lists the local branches that have commits not on the target, and asks which one to land.
  It asks even when only one branch qualifies.
  If no branch has such commits, it reports that there is nothing to land, and stops.
  When the session runs in the feature worktree, it stops and asks the owner to run it from the main checkout.
  When the argument names no local branch, or names the target itself, it stops and reports.
  Before the merge, it shows the branch and its commit count.
- **Target branch:** the skill finds it first, because the input step needs it.
  A repository uses git-loom when `git loom status` succeeds in the main checkout.
  With git-loom, the target is loom's integration branch, the `graph.integration_branch` field of `git loom status --agent`.
  With plain git, the target is the profile's "Branches start from" branch, without the `origin/` prefix.
  In both modes, the upstream comes from `git config branch.<target>.remote` and `git config branch.<target>.merge`, without `refs/heads/`.
  The push and the remote delete use it.
  A remote of `.` names a local branch, so it counts as a missing upstream.
  When the line is missing or unusable, this step asks the owner.
  A usable line names one branch, with or without the prefix, such as `main`, `master` or `origin/main`.
  A missing line, or one that names no branch, is not usable.
- **Preflight:** before any change, the skill checks every fact the run needs.
  A failed check stops the run.
  - The profile has a "Gate" line.
    If not, the skill asks the owner.
  - The target has an upstream.
    If not, the skill asks the owner for the remote and the branch to push to.
  - The "Merge" line does not hold a command in backticks, such as `gh pr merge <n> --rebase --delete-branch`.
    A line that says the owner merges is fine, and so is a missing line.
    For a command, the skill stops and reports.
    It names the command for the owner to run, and merges nothing.
  - The main checkout is on the target branch, with no changes to tracked files.
    If not, the skill stops and reports.
  - The feature branch has commits that are not on the target.
    If not, the skill stops and reports.
  - The feature worktree, when the branch has one, has no uncommitted or untracked files.
    If it has, the skill stops, lists them, and reports.
  - The feature worktree, when the branch has one, has no ignored files, because the removal deletes them.
    If it has, the skill lists their top-level paths, such as `.env` or `target/`, and asks the owner.
    When the owner answers "go ahead", the run goes on.
- **Feature worktree:** `git loom merge` refuses while the branch is checked out in a worktree.
  So the skill removes the feature worktree before the merge, with a plain `git worktree remove` and no force option.
  When the branch has no worktree, it skips the removal.
- **Merge:** in a git-loom repository, it runs `git loom merge <branch>`; else it runs `git merge --no-ff --no-edit <branch>`.
  So the merge always makes a merge commit, as `git loom merge` does, and never opens an editor.
  It never runs a raw `git merge` into loom's integration branch.
  A merge conflict stops the run, leaves the merge in progress, and the report says so.
- **Gate:** it runs the profile's "Gate" on the merged result, before the push.
  The line can list several commands.
  The skill runs all of them in order, and a failure of any one is a failed gate.
  A failed gate stops the run before the push.
  The merge stays, and the owner keeps or undoes it.
- **Push:** it shows the outgoing commits, and says which are not the feature's.
  The merge commit that the skill makes counts with the feature's commits.
  A commit is the feature's when the feature branch holds it, or when it is the merge commit of this run.
  It stops and asks the owner when any other commit would go out.
  If none do, or the owner answers "go ahead", the same run goes on.
  If the owner declines, it pushes and deletes nothing, and the report says that the merge stays.
  It runs `git push <remote> <target>:<upstream branch>`, then the cleanup.
  The remote and the branch come from the target's upstream, or the owner's answer in the preflight.
  It never uses a force option, also with git-loom, because `git loom push` pushes feature branches and opens pull requests.
  A rejected push stops the run.
  After a successful push, it writes the `land` mark of "Progress log".
- **Cleanup:** after the push, the skill checks the local tip, and then the remote tip.
  A tip passes when it is an ancestor of the target.
  A missing local branch is not a pass.
  - The skill deletes the local branch with `git branch -D` when it exists and its tip passes.
    Otherwise the local branch stays.
  - When the local tip did not pass, the skill makes no remote call.
    The report says "remote not checked".
  - Otherwise the skill deletes the remote branch when it exists and its own tip passes.
    It deletes the branch of the same name, on the remote of the target's upstream, with no force option.
    If the remote branch is missing or its tip fails, it stays.
    The remote tip needs its own check, because the remote branch can hold commits that the local branch lacks.
    An example is a push on another machine.
  - The report says what was deleted, what stayed, and why.
    `git ls-remote` shows nothing for a deleted branch and for one never pushed.
    So the report says "gone or never pushed" for both.
- **Failure:** it stops at the first failed step, reports the exact state, and undoes nothing.
  The owner decides.
  After any failure past the worktree removal, the feature worktree stays removed, and the report says so.
  The branch and its commits stay, so the owner can make the worktree again.
- **Report:** the commits pushed and the branches and worktrees removed.
  It also names each step that it skipped, and why.

## What stays with the coordinator and the owner

- Anything outward-facing: a push, a pull request, an issue, a comment, a release, a deploy.
  The coordinator asks the owner first, unless the owner has approved that kind of action for the work.
  The one exception is the push that the owner's typed `/spec-flow:land` makes.
- A merge.
  The one exception is the merge that the owner's typed `/spec-flow:land` makes.
- History rewrites in the main checkout.
  Subagents work in worktrees with plain `git`.
- A decision between options.
  The coordinator puts it to the owner with pros and cons, and records the answer in the decisions file.

## Briefs and reports

A brief names the goal, the worktree, the files to read, and what is already ruled out.
It says whether the agent runs tests.
It does not give the coordinator's guess at the answer.
For the reviewer, it gives the commit hash and nothing about the purpose.

Each agent ends with a report in a fixed shape.
Every report says what was checked and how, what was not checked, and every risk.

## Tests

Only one agent runs tests at a time, because test runs usually share a database.
The brief names that agent.
The others edit, typecheck and lint only.

| Tier | When | What runs |
|---|---|---|
| Fast | before each commit | the profile's fast tier |
| Gate | before each push, and before work is presented | the profile's gate |
| Full | by hand, at a milestone end or after a critical change | the profile's full tier |

## Install

From GitHub:

```
claude plugin marketplace add mkrus/spec-flow
claude plugin install spec-flow@spec-flow
```

To change the plugin, install it from a local clone instead.
Both sources use the name `spec-flow`, so remove the GitHub one first:

```
claude plugin marketplace remove spec-flow
claude plugin marketplace add ~/Code/spec-flow
claude plugin install spec-flow@spec-flow
```

A directory marketplace is read in place, so an edit to the clone applies at the next session.
Run `claude plugin validate ~/Code/spec-flow` after an edit.

To declare it for every contributor of a project, add it to the project's `.claude/settings.json`:

```json
{
  "extraKnownMarketplaces": {
    "spec-flow": { "source": { "source": "github", "repo": "mkrus/spec-flow" } }
  },
  "enabledPlugins": { "spec-flow@spec-flow": true }
}
```

When the switch is on, the `progress-log` hook needs `jq`, and it writes only under the plugin data folder.
Without `jq`, it logs nothing.
The `progress-chart` script needs `jq` too.
Without `jq`, the `documentation` agent makes no chart, and says so under "Skipped".
The `progress-chart-html` script needs `jq` too.
Without `jq`, the `progress-chart` command prints an error and makes no page.
The `documentation` agent makes no page, and says so under "Skipped".

Each contributor still runs `claude plugin install spec-flow@spec-flow` once, and trusts the folder.
The project entry overrides a contributor's own `spec-flow` marketplace, such as a local clone, inside that project.

## Names that clash

A project agent in `.claude/agents/`, or a user agent in `~/.claude/agents/`, with the same bare name wins over the plugin's agent.
So `code-review-strict` in either place takes the place of this plugin's reviewer wherever the bare name is used.
Delete or rename the old copy when you adopt the plugin, or always use the prefixed name.
The agents and skills here name each other with the prefix, such as `spec-flow:step-back`, for the same reason.

## Model choice

The agents run on Sonnet.
A documentation run that only regenerates pages and checks links can run on Haiku, when the coordinator sets the model for that call.
