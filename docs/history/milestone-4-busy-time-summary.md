# Milestone 4: The busy time summary

## The request

The owner's words: "with the final graph, I would like to see summary of the actual time spent in the orchestrator, the "working" steps combined, the "review" steps combined.
This should be system time, not wall clock time".

The rules are in `README.md`, marked **Not built**, in "Progress log", "Progress chart" and "Busy time summary".
The spec commits are `4bdb221`, `2092dff`, `d4a0818` and `fe498b9`.
There is no issue, no decision record and no UI design.

## As built

The milestone is built.
`README.md` holds the current rules, and where the text below differs, this section and the README are right.

- The plugin has the `Interrupt` hook.
  Claude Code 2.1.334 failed the gate of Part B, because it writes a debug-log warning about the hook.
  It still loads the plugin, runs the other hooks and shows nothing new on screen.
  The owner accepts the warning.
- So `Esc` logs no `turn_end` only before v2.1.335.
- The hand runs of cases 32 to 34 were done.
  A real question, plan rejection, MCP form and `Esc` were not exercised.

## The problem

- The chart shows wall clock time, so a bar includes idle time and waits on the owner.
- The log does not say when the main session works.
- The log does not say when a session or an agent waits on the owner.

## Scope

- `scripts/progress-log.sh` and `hooks/hooks.json`: four new events and their keys.
- `hooks/hooks.json`: the `Interrupt` hook, only if the gate test in Part B passes.
- `scripts/progress-chart.sh`: the summary under the chart.
- `scripts/test-progress-log.sh` and `scripts/test-progress-chart.sh`: new cases.
- `agents/documentation.md`: one line, so the summary goes where the chart goes.
- `PROFILE-TEMPLATE.md`: the sentence that says what the hook logs.
- `README.md`: the contract text and the **Not built** markers.
- `.claude-plugin/plugin.json`: version 0.5.0 to 0.6.0, as milestone 3 did for its feature.

## Not in this milestone

- Any read of the Claude Code transcripts.
- Any change to the bars, their labels, the sections or the exit codes of the chart script.
- A hook that runs on every tool call.
- A new skill, agent or profile line.
- The Herdr mod and the kanban view.

## Design by part

### Part A: the new events (`progress-log.sh`, `hooks.json`)

`hooks.json` changes, each with the same command and `"timeout": 5` as the entries it has now:

| Hook event | Matcher | New or changed |
|---|---|---|
| `PostToolUse` | `TaskCreate\|TaskUpdate\|Agent\|AskUserQuestion\|ExitPlanMode` | two names added |
| `PreToolUse` | `AskUserQuestion\|ExitPlanMode` | new |
| `UserPromptSubmit` | none | new |
| `Stop` | none | new |
| `StopFailure` | none | new |
| `Elicitation` | none | new |
| `ElicitationResult` | none | new |
| `Interrupt` | none | step 2 only, see Part B |

`progress-log.sh` keeps its shape: the same guards, one `jq` program, one append.
Only the `$ev` branches grow.

| Input | Line |
|---|---|
| `UserPromptSubmit` | `turn_start`, with `prompt_id` |
| `Stop` | `turn_end`, with `stop_hook_active: true` only when the input has the boolean true |
| `StopFailure`, `Interrupt` | `turn_end`, with no `stop_hook_active` |
| `PreToolUse` of `AskUserQuestion` or `ExitPlanMode` | `wait_start`, `wait` is the tool name |
| `Elicitation` | `wait_start`, `wait: "Elicitation"` |
| `PostToolUse` of `AskUserQuestion` or `ExitPlanMode` | `wait_end`, `wait` is the tool name |
| `ElicitationResult` | `wait_end`, `wait: "Elicitation"` |
| `PreToolUse` of any other tool | nothing |

- `in_agent_id` is the input's `agent_id`, on `task_create`, `task_update`, `agent_call`, `wait_start` and `wait_end`.
  The existing `clean` step leaves it out in the main session.
  `agent_call` keeps `agent_id` for the agent that it started.
- `foreground: true` goes on `agent_call` when `tool_response.status` is `"completed"`.
  The hooks docs give `completed` for a foreground agent and `async_launched` for a background one.
- `turn_start` has `prompt_id`, as the hook input gives it.
  A subagent's hand-back fires `UserPromptSubmit` in the middle of a turn, with the `prompt_id` of the owner's prompt.
  So the reader can tell that line from a new turn.
  Step 1b adds this key.
- A turn event whose input has an `agent_id` writes nothing.
  The rules give turns to the main session only, and `in_agent_id` is not a key of a turn line.
- The new lines get no stamp, and they leave the state file alone.
- Each new line is built key by key, so no prompt, reply, message or tool input can reach it.

The hook still prints nothing and exits 0.
This matters more now: stdout from a `UserPromptSubmit` hook goes into the model's context.
A `PreToolUse` or `Elicitation` hook with no output makes no decision, so the dialog still shows.

### Part B: the gate for the `Interrupt` hook

The rule: `hooks.json` gets `Interrupt` only when a Claude Code older than v2.1.335 loads the plugin, and the other hooks still run, with no warning or dialog about `Interrupt`.
The test uses v2.1.334 from npm, installed in a scratch folder.
It must not change the owner's installed Claude Code or its settings.

Isolation:

- A new empty folder `$T` in the session scratchpad, never in the repository.
- Install with `HOME="$T/home" npm_config_cache="$T/npm" npm install --prefix "$T/old" @anthropic-ai/claude-code@2.1.334`.
  Never use `-g`, `claude update` or `claude install`.
- Run the old binary, `$T/old/node_modules/.bin/claude`, under `env -i`.
  Give it only `PATH`, `HOME="$T/home"`, `CLAUDE_CONFIG_DIR="$T/config"`, `DISABLE_AUTOUPDATER=1`,
  `CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC=1`, `ANTHROPIC_API_KEY=dummy` and `ANTHROPIC_BASE_URL=http://127.0.0.1:<port>`.
- No real login and no real API call.
  A stub server in `$T/stub/`, a short Python script run with `python3 -I`, answers `/v1/messages`.
  Its first answer to a request that offers `TaskCreate`, and has no tool result, is one `TaskCreate` tool call.
  Every other answer is the text "ok" with `end_turn`.
  Stop the server by its process id after the runs.
- Load the plugin with `--plugin-dir`, which installs nothing.
- The test project is `$T/proj`, with a profile that has `- Progress log: on`.
- Before and after, compare `readlink ~/.local/bin/claude`, `ls ~/.local/share/claude/versions` and `shasum ~/.claude/settings.json`.
  Do not print the settings file.

First check that `--version` prints 2.1.334.
Then make two copies of the plugin from the last commit before step 2:

- **Control:** no `Interrupt` entry.
- **Candidate:** the `Interrupt` entry added.

Each copy gets a headless run and an interactive start.
Every run uses the same `$T/home`, and its own `$T/config`, made fresh in the same way.

**Headless run.**
Run `-p "make one task" --debug-file <file>` from `$T/proj`, with a time limit.
Read the lines from the `progress/*.jsonl` file under the run's `$T/config`.

- The control must log `session_start`, `turn_start`, `task_create` and `turn_end`.
  These come from four different hooks.
  If it does not, the setup is wrong, and the test says nothing yet.
  If the old version does not offer `TaskCreate` in `-p` mode, set `CLAUDE_CODE_ENABLE_TASKS=1` in both runs.
- Leave `session_end` out of the comparison, because its short budget makes it unreliable.

**Interactive start.**
An older version can warn about an unknown hook in a dialog that `-p` never shows.
The hooks docs say this for a settings file, under "PreSkillShellCommand".

- Start the old binary with `--plugin-dir` and `--debug-file`, and no `-p`, in a pseudo-terminal.
  Use `expect`, or `tmux` where it is installed.
  Add `TERM=xterm-256color` to the environment.
- Get past onboarding, the API key question and the trust question.
  Pre-set them in `$T/config/.claude.json`, or answer them in the script.
  Do this the same way for both copies.
- Wait until the prompt shows, and save the whole screen output.
  Then send one prompt, wait for the answer, and exit with `/exit`.

**Result.**
The test passes only when all of these are true:

- the candidate logs the same events as the control in the headless run;
- the candidate's interactive start shows no dialog and no notice that the control's does not;
- the candidate's debug logs have no "unknown hook event" line that the control's lack, at any level, warnings included;
- the candidate's debug logs have no error that rejects the plugin or its hooks.

Anything else is a fail.
If the control cannot be made to work, headless or interactive, the test did not pass.
The hook then stays out, and the report says why.

On pass, commit the `Interrupt` entry.
On fail, do not add it, remove the `Interrupt` branch and its test case from step 1, and write that in the README.
The result, with the version tested, goes in the commit message.

### Part C: the summary (`progress-chart.sh`)

The summary is part of the existing `jq` program.
It reads `$all`, which is every line of the project in time and file order, not only the span.
A turn or a run can start before the span.
It groups the lines by `session`, and does every step below inside one group.

**Sides.**
A main session line is a `turn_start` or a `turn_end`, or a task, `agent_call` or wait line with no `in_agent_id`.
Agent X's lines are its `subagent_start` and `subagent_stop`, and the lines with `in_agent_id` X.
`session_start` and `session_end` are neither.

**Turns.**
Walk the `turn_start` and `turn_end` lines in order.
First, a `turn_start` with the same `prompt_id` as the open turn is dropped from this walk.
The open turn is the latest turn of the session, while it has no `turn_end`.
A `turn_start` with no `prompt_id` matches nothing.
So every rule here about a next or later `turn_start` passes over a dropped line.
It is still a main session line: it can end a wait, and it counts for a turn with no end.
Without the `Interrupt` hook, `Esc` logs no `turn_end`, so a later hand-back can join the stopped turn.
The idle time before it then counts as orchestrator time, with no "Approximate figures" note.

- A `turn_start` opens a new turn.
  A turn that is still open then has no end, and is a gap.
- A `turn_end` right after a `turn_start`, with no other turn line between, ends that turn.
- A `turn_end` with `stop_hook_active`, whose previous turn line is the `turn_end` that ends the last turn, moves that end to itself.
- Any other `turn_end` adds nothing, and is a gap.
  This includes one with no turn before it.

A turn with no end counts up to the last main session line from its start and before the next `turn_start`.

**Runs.**
Each `subagent_start` is a run.
It ends at the next `subagent_stop` of that agent, when that comes before the agent's next `subagent_start`.
A run with no end counts up to the last line of the session.
If a `session_end`, or a `session_start` with `source` `resume`, follows the run's start,
the run counts up to the line before the first such line.
A `subagent_stop` with no start adds nothing.

**Waits.**
A `wait_start` ends at the next line of its side.
With no such line, it runs to the end of the span, and the subtraction below limits it to its turn or run.
It is a gap when that next line exists and is not a `wait_end`.

**Figures.**
Clip every interval to the span: from the `ts` of the `clarify` create to the last `ts` of the kept lines.
One helper gives the length of a union of intervals.
The length of A without B is then `union(A + B) - union(B)`.

- Orchestrator: per session, the turns without the main session's waits and the foreground runs.
- A foreground run is the last run of agent X that starts before a main session `agent_call` with `foreground` and `agent_id` X.
- Review: the sum over runs of each run without its agent's waits, for the agent types
  `spec-flow:code-review-strict`, `spec-flow:ui-design-review`, `code-review-strict` and `ui-design-review`.
- Working: the same sum for every other run, a run with no `agent_type` included.
- Total: the sum of the three.

Parallel runs are summed one by one, so they add up.
The union applies to what is subtracted, so overlapping foreground runs are subtracted once.

**Notes.**
A turn, run or wait overlaps the span when the time it counts to is at or after the span start.
The notes look only at those, and at lines in the span, because the figures cover the span.

| Note | When |
|---|---|
| No data | no turn overlaps the span; then print no figures and no other note |
| Partial data | a line in the span, other than `session_start` and `session_end`, has no `turn_start` before it in its session |
| Approximate figures | a gap: a turn with no end and a later `turn_start`, a `turn_end` that adds nothing, or such a wait |
| Unfinished work | a turn or a run has no end |

**Output.**
The summary goes after the chart block and after the "Open at the end of the log" line, with a blank line before it.
Durations use the `dur` function of the bar labels.

```text

**Busy time** (model and tool time, not wall clock time):

- Orchestrator: 12m 5s
- Working: 31m 40s
- Review: 8m 2s
- Total: 51m 47s

It counts everything in the span of this chart, later sessions and other work included.
A wait at a permission prompt counts as busy time.
```

Each note that applies follows, as its own paragraph:

- `Partial data: part of the log in this span comes before the first logged turn of its session.`
- `Approximate figures: the log has gaps.`
- `Unfinished work: a turn or an agent run has no end, so the figures can leave out part of that work.`
  When a run has no end, add on the next line: `For an agent run, they can also include idle time.`

With no data, the output is only `**Busy time:** no data, because the log has no turn in the span of this chart.`

The documentation agent runs while the chart is made.
So its run, and often the orchestrator's turn, have no end, and the "Unfinished work" note shows on most real charts.

The exit codes do not change.
A log from before this milestone gives the chart and the "no data" line.

### Part D: the documentation agent and the other text

- `agents/documentation.md`, step 5: say that the chart is the whole output of the script, the lines under the block included.
  The "Timeline" section, the "Chart" report field and the rerun brief then all carry the summary.
  Add no other text, because the file loads on every run.
- `PROFILE-TEMPLATE.md`, "Progress log": the hook logs task, agent, session, turn and wait events.
  No new heading and no new line.

## Schema

The log contract gains:

- the events `turn_start`, `turn_end`, `wait_start` and `wait_end`;
- the keys `in_agent_id`, `foreground`, `stop_hook_active`, `wait` and `prompt_id`.

There is no migration.
Old lines stay valid, and a reader already tolerates an unknown event or key.
Old logs have no turns, so their summary says "no data".

## The API

No public API.
The log is the contract that an outside reader uses, and this milestone only adds to it.
The chart script keeps its call form and exit codes.
Its output gains lines under the chart.

## Privacy

- The new lines hold times, event names, agent ids, prompt ids and the name of the wait.
  A prompt id is an identifier, with no text of the prompt.
- They hold no prompt, no reply, no question, no plan text, no MCP server name and no form content.
- The summary holds only durations and fixed text.
- The test fixtures are invented.
  No real log goes into the repository.

## Tests that must exist

"Log" cases go in `scripts/test-progress-log.sh`, "chart" cases in `scripts/test-progress-chart.sh`.
Each chart case checks the exact figure lines, and which note lines are there and which are not.

| # | Rule | Test, kind |
|---|---|---|
| 1 | `turn_start` | `UserPromptSubmit` gives a line with only `ts`, `session`, `project`, `event` and `prompt_id`. Log |
| 2 | `turn_end` | `Stop`, `StopFailure` and `Interrupt` each give one. `stop_hook_active` true is kept; false, the string `"true"`, and a true on `StopFailure` are left out. Log |
| 3 | Wait events | `PreToolUse` and `PostToolUse` of both tools, `Elicitation` and `ElicitationResult` (accept, decline, cancel) give the right event and `wait`. `PreToolUse` of `Bash` writes nothing. Log |
| 4 | `in_agent_id` | Each of the five events with `agent_id` in the input has it; without, or with `""`, the key is absent. `agent_call` from an agent keeps both ids. Log |
| 5 | `foreground` | Status `completed` gives true; `async_launched` and no status give no key. Log |
| 6 | Turns are main only | Each turn hook event with an `agent_id` writes nothing. Log |
| 7 | No prompt, reply or input | Payloads with a marker in `prompt`, `last_assistant_message`, `error_details`, `tool_input`, `tool_response`, `message`, `content`, `requested_schema` and `mcp_server_name`; no marker in the log. Log |
| 8 | Switch and safety | Each new hook event with the switch off writes nothing. Each prints nothing and exits 0, also with no `jq`. The new lines leave the state file alone and have no stamp. Log |
| 9 | No hook on every tool call | In `hooks.json`, each `PreToolUse` and `PostToolUse` entry has a matcher of exact tool names. Every command runs `progress-log.sh`. Log |
| 10 | The figures | One turn, one working run, one run of each of the four review types, and a run with no type: exact orchestrator, working, review and total. Chart |
| 11 | Idle time | Two turns with a long gap between: only the turns count. Chart |
| 12 | Waits | A main question, a plan approval and an MCP form inside a turn are subtracted. An agent's wait is subtracted from that agent only. Chart |
| 13 | A wait with no `wait_end` | Ended by the next `turn_end` or the next line of its agent: subtracted up to there, with "Approximate figures". A line of the other side does not end it. Chart |
| 14 | A wait with no later line | In an unfinished run, it lasts to the run's counted end; no "Approximate figures". Chart |
| 15 | Foreground runs | Subtracted from orchestrator, and still counted in working. Two that overlap are subtracted once. A background run, and an `agent_call` with `in_agent_id`, subtract nothing. Chart |
| 16 | The right run | An agent with two runs and a foreground `agent_call` after the first: only the first is subtracted. Chart |
| 17 | Parallel runs | Two runs over the same 5 minutes give 10 minutes. Chart |
| 18 | Resumed agent | Two starts and two stops of one id give two runs. A start with no stop before the next start is unfinished. Chart |
| 19 | `stop_hook_active` | The second `Stop` moves the end. With a `turn_start` or another `turn_end` between, it adds nothing, with "Approximate figures". Chart |
| 20 | Stray `turn_end` | A second `turn_end` without the flag, and one with no turn before it, add nothing, with "Approximate figures". Chart |
| 21 | Turn with no end | Counts to its last main session line. An agent's later lines, `session_start` and `session_end` do not extend it. With a later turn: "Approximate figures" and "Unfinished work". As the last turn: only "Unfinished work". Chart |
| 22 | Run with no stop | Counts to the last line of its session. With a later `session_end`, or a `resume` start, to the line before it. A `compact` start does not cut it. The idle time sentence shows. Chart |
| 23 | Per session | The same agent id and interleaved turns in two session files do not pair across files. Chart |
| 24 | The span | A turn and a run that start before the `clarify` create count from it. Work that ends before it counts nothing and gives no note. A later session counts. Chart |
| 25 | No data | A log with no turn lines: exit 0, the chart, the "no data" line, no figures and no other note. Chart |
| 26 | Partial data | A session in the span with a task line before its first `turn_start`: the note. Only a `session_start` before it: no note. Chart |
| 27 | A clean log | All turns and runs ended: figures, the two fixed sentences, and no note. Chart |
| 28 | Order of the output | The block, then the open line, then the summary. Two runs give identical output. Chart |
| 29 | The old cases | Update the cases that expect the output to end at the fence or at the open line (`note`, `no-note`, `inj-lines`). All other old cases pass unchanged. Chart |
| 30 | The `Interrupt` gate | Part B. Hand run, with the result in the commit message |
| 31 | The plugin loads | `claude plugin validate .`. Gate |
| 32 | Real payloads | In a new test project with the log on, run `claude -p --plugin-dir <worktree>` with a prompt that makes a `clarify` task and runs one subagent in the foreground (`run_in_background: false`) that makes a task. Require `turn_start`, `turn_end`, `in_agent_id` on the subagent's task, and `foreground` on the `agent_call`. Require a second `turn_start` from the subagent's hand-back, with the same `prompt_id` as the first. If the agent went to the background, run again. If there is no hand-back line, run again in auto mode. Hand run |
| 33 | Real chart | Run the chart script on the data of case 32, with `CLAUDE_PLUGIN_DATA` set as below. It gives figures, and none is longer than the run took. Hand run |
| 34 | The agent | Run the changed `documentation` agent in that project, with `--plugin-dir`, the chart on and no issue. Set `CLAUDE_PLUGIN_DATA` as below, in the environment that starts `claude`. Check that the agent's shell sees that value. The "Timeline" section holds the summary. End to end |
| 35 | `prompt_id` | `turn_start` has the input's value. With none, or with `""`, the key is absent. No other event gets it, also when its input has one. The marker in `prompt` stays out of the log. Log |
| 36 | A hand-back mid-turn | `turn_start`, a second one with the same `prompt_id`, then `turn_end`: one turn from the first line to the end, with the time between the two starts counted, and no note. With no `turn_end`, the turn counts to a main session line after the second start, with only "Unfinished work". Chart |
| 37 | When it is a new turn | A different `prompt_id`, or none on either line: two turns, the first with no end, with "Approximate figures". The same `prompt_id` after the turn's `turn_end`: a new turn, so the idle time between them does not count. The `prompt_id` of an older turn with no end, after a later turn started: a new turn. The same `prompt_id` in another session file does not join. Chart |
| 38 | A joined line ends a wait | In one turn: `wait_start`, a `turn_start` with the same `prompt_id`, then `turn_end`. The wait is subtracted up to the second start only, with "Approximate figures". Chart |

A plugin loaded with `--plugin-dir` logs to `data/spec-flow-inline`.
With no `CLAUDE_PLUGIN_DATA`, the chart script reads `data/spec-flow-spec-flow`, and exits 3.
So cases 33 and 34 export `CLAUDE_PLUGIN_DATA="$HOME/.claude/plugins/data/spec-flow-inline"`.

Not covered by an automatic test: a real question, plan rejection, MCP form and `Esc`.
They need an interactive session.
The owner can check them after the merge by reading the log.

## Delivery

One branch, `feature/busy-time-summary`.
Each step passes the gate: `claude plugin validate .`, `bash scripts/test-progress-log.sh` and `bash scripts/test-progress-chart.sh`.

1. **The new events.**
   Commit subject: `feat: log turns and waits on the owner`.
   Files: `hooks/hooks.json` (all of Part A but `Interrupt`), `scripts/progress-log.sh`, `scripts/test-progress-log.sh`,
   `PROFILE-TEMPLATE.md`, `.claude-plugin/plugin.json` (0.6.0), `README.md`.
   The script maps `Interrupt` already; no hook calls it until step 2.
   `README.md`: the "What it contains" row of the hook; the event list, the keys list and the `event` values in "Progress log";
   drop **Not built** from the bullets on the hook's new events, the four events, the two keys and the privacy of the new events.
   In the bullet on the four events, `turn_end` comes from `Stop` or `StopFailure`.
   `Interrupt` moves to a sentence of its own in that bullet, still marked **Not built**.
   Replace "The log contract does not change" and the **Not built** lines under it with one sentence:
   the busy time summary needs the events and keys in "Progress log".
   Tests: 1 to 9, 31, 32.

**Step 1b. The prompt id.**
It comes after step 1 and before step 2.

- Commit subject: `feat: log the prompt id of a turn`.
- Files: `scripts/progress-log.sh`, `scripts/test-progress-log.sh`, `README.md`.
- The `turn_start` branch of the script adds `prompt_id: .prompt_id`.
  The existing steps leave out a missing or empty value.
- `README.md`: in the bullet on the four events, drop the **Not built** marker from the `prompt_id` sentences.
  Replace "and has no key of its own", as that bullet says.
  Add `prompt_id` to the list of keys.
  The bullet on the joined turn stays **Not built** until step 3.
- Tests: 31, 32, 35.

2. **The `Interrupt` gate.**
   Run Part B.
   It downloads one npm package, so the brief must allow that.
   On pass, commit subject: `feat: log an interrupted turn`.
   Files: `hooks/hooks.json`, `README.md`, and a case in `scripts/test-progress-log.sh` that finds the entry.
   `README.md`: the gate bullet becomes a statement that the plugin has the hook, and that an older version ignores it, with the version tested.
   Drop the **Not built** marker from the `Interrupt` sentence in the bullet on the four events.
   Drop the sentence "Without the `Interrupt` hook, `Esc` logs no `turn_end`", or limit it to versions before 2.1.335.
   On fail, commit subject: `docs: leave out the Interrupt hook`.
   Files: `README.md`, `scripts/progress-log.sh`, `scripts/test-progress-log.sh`.
   `README.md` then says that the plugin has no `Interrupt` hook and why.
   Delete the `Interrupt` sentence from the bullet on the four events.
   Tests: 30, 31.
3. **The summary.**
   Commit subject: `feat: add busy time to the progress chart`.
   Files: `scripts/progress-chart.sh`, `scripts/test-progress-chart.sh`, `agents/documentation.md`, `README.md`.
   `README.md`: the "What it contains" row of the script; drop **Not built** from the reading rules
   (main session lines, per session, turns, the joined turn, agent runs, waits, the limits) and from all of "Busy time summary".
   The script joins a `turn_start` to the open turn by `prompt_id`, as "Turns" in Part C says.
   Tests: 10 to 29, 31, 33, 34, 36 to 38.
4. **Docs.**
   For the documentation agent.
   Check that the README, the template and the agent match the code.
   Archive this file to `docs/history/`.

Parallel: none.
Steps 1b and 2 edit the files of step 1.
Step 3 reads what step 1 writes, depends on the result of step 2 for its README text, and shares `README.md`.

## Risks

- **Size against the request.**
  The owner asked for three figures.
  The rules need four events, five keys, six new hook entries (seven with `Interrupt`) and about 70 more lines of `jq`.
  A cheaper design sums turns and agent runs, with no waits and no notes.
  It drops the wait hooks and about half of the reading logic, but then an unanswered question counts as busy time.
  The spec settles this, so the plan follows it.
- **New hooks in every project.**
  They start in every project that installs the plugin, also with the log off.
  The cost is one short shell run per prompt, per end of turn and per wait.
  This is a profile planning flag.
- **A broken script can now block a prompt.**
  A shell syntax error exits 2, which blocks on `UserPromptSubmit` and `PreToolUse`, and keeps a turn going on `Stop`.
  The log test runs the script on every new input, so the gate catches it.
- **The gate covers one old version.**
  It tests 2.1.334, the last one before the hook.
  A much older version is not tested.
  The same is true of `StopFailure`, `Elicitation` and `ElicitationResult`, which the spec does not gate.
- **The gate does not run every hook.**
  It runs four of them.
  They share one file, so a file that loads for four loads for all.
- **Payload shapes come from the docs.**
  `status`, `agent_id`, `stop_hook_active` and `prompt_id` are as the hooks docs give them.
  The docs do not say that a hand-back keeps the `prompt_id` of the owner's prompt.
  Case 32 checks all of these once, except `stop_hook_active`.
- **A prompt sent during a turn.**
  If Claude Code fires `UserPromptSubmit` for it with a new `prompt_id`, the earlier turn has no end.
  It then counts to its last logged line, and the summary says "Approximate figures".
- **A hand-back with no `prompt_id`.**
  A Claude Code that gives no `prompt_id`, or lines logged before step 1b, cannot be joined.
  Such a turn splits in two, and the summary says "Approximate figures".
- **A hand-back after `Esc`.**
  Without the `Interrupt` hook, it can join the stopped turn.
  The idle time then counts as busy time, and no note says so.
- **The figures are estimates.**
  The README lists what the hooks cannot show.

## Open questions

None.
