# Milestone 5: The HTML progress page

## The request

The owner finds a hand-built chart page easier to read than the Mermaid chart.
The page is from another project.
It has cards with the key figures, one row per stage with the agent runs drawn on it, a table of numbers, and a note on how the times were measured.

The rules are in `README.md`, marked **Not built**, in "What it contains", "The project profile", "Progress log", "Progress chart" (the new "HTML progress page") and "Busy time summary", and in "Install".
The spec commit is `c44cfcf`.
There is no issue, no decision record and no UI design, because the profile's "UI" is "none".

## The problem

- The Mermaid chart shows every task as its own section, in a code block, with no totals beside it.
- It cannot group a build step, which has a build task, review rounds and a report, on one row.
- It cannot show a table of times, a light or dark theme, or a narrow layout.
- It needs a renderer.
  A file in a browser needs nothing.
- The log has no key that joins the tasks of one build step.

## Scope

- `scripts/progress-log.sh` and `scripts/test-progress-log.sh`: the hook logs `metadata.step`.
- `agents/planning.md`: the "Progress" note in each milestone file.
- `scripts/progress-lib.sh` and `scripts/progress-read.jq` (new): the shared log-reading code.
- `scripts/progress-chart.sh`: reads the shared files, with the same output.
- `scripts/progress-chart-html.sh` (new) and `scripts/test-progress-chart-html.sh` (new): the page and its test.
- `skills/progress-chart/SKILL.md` (new): the command `/spec-flow:progress-chart`.
- `agents/documentation.md`: run the script, give the page's path.
- `PROFILE-TEMPLATE.md`: the `- Progress chart folder:` line.
- `README.md`: drop the **Not built** markers as each part lands, and fix the sentence on the nine agent files.
- `.claude-plugin/plugin.json`: version 0.6.0 to 0.7.0, as milestones 3 and 4 did.

## Not in this milestone

- Any change to the output or the exit codes of `scripts/progress-chart.sh`.
  Its code changes, to read the shared files, and its existing test proves the output.
- Any change to the hook's events or to the Mermaid summary.
- A server, a hosted dashboard, or any network call from the page.
- Interactive features beyond a native hover tip and the time zone conversion.
- A change to `init-profile`, which keeps asking only about the log and the chart switch.
- A rerun of the page in the `documentation` agent's chart-only rerun.
  The rules say the agent makes the page at milestone end only.
- The Herdr mod and the kanban view.

## Design by part

### Part A: the `step` key (`progress-log.sh`)

The hook picks `{stage, round}` from `tool_input.metadata` in one `jq` line.
Change it to pick `{stage, round, step}`.
The existing `clean` step drops a missing or empty value, as it does for the other two.
No other metadata key reaches the log.
The change reaches `task_create` and `task_update` alike.

Reading rules for the page script:

- A task's `stage`, `round` and `step` come from its `task_create` and `task_update` lines, merged in log order, so the latest value wins.
- The hook cannot log a deletion, because `clean` drops a null.
  So a key, once set, stays.

### Part B: the "Progress" note (`agents/planning.md`)

The planning agent writes a short "Progress" note in each milestone file.
The note lists, for each delivery step, the tasks to create, each with `metadata.stage` and `metadata.step`.
Stage values of a build: `build`, `review`, `verify`, `report`.
The `step` value is a short string, one per delivery step, such as `s1`.
This file has such a note, below.

`planning.md` loads on every run, so the change is two or three lines in step 5, "Plan the delivery".
It also adds "Progress" to the fallback section list in step 2.

The coordinator reads the note when it builds, and creates the tasks.
The coordinator's own rules are outside this plugin, so nothing else changes here.
`repeated-code-review-and-fix` creates its own review task.
The note says that, for a build step, the coordinator then sends one `TaskUpdate` that sets that task's `metadata.step`.
The skill does not change.

### Part C: the page script (`scripts/progress-chart-html.sh`)

Call form: `progress-chart-html.sh <project-folder>`.
It prints the page's path and exits 0.

| Exit | Meaning |
|---|---|
| 0 | The page is written, and its path is the only line on stdout |
| 2 | Bad call, no `jq`, a folder that cannot be made or written, or two different folder lines |
| 3 | No log data, or no `clarify` task, as `progress-chart.sh` says |

Exit 2 for a folder error keeps the `documentation` agent's rule: "On exit 2 or 3, put the stderr line under Skipped."
The script writes nothing on exit 2 or 3.

**The shared code.**
Two new files under `scripts/`, read by both chart scripts:

- `progress-lib.sh`, sourced.
  It holds `fail`, the `jq` check, the data folder (`CLAUDE_PLUGIN_DATA`, else the plugin id and the plugins root) and the session file list.
  These move out of `progress-chart.sh` as they are.
  The sourcing path comes from `BASH_SOURCE`, as `here` does now.
- `progress-read.jq`, a `jq` module, loaded with `jq -L <scripts folder>` and `include`.
  It holds these functions: `secs`, `stamp`, `dur`, `clean`, `tk`, `union`, `without`, `side`, `session` and `segs`.
  It also holds the agent bar pairing, as a function `bars`.
  It also holds the line filter and sort, the `$t0` finder, and a `summary` that returns numbers and flags.
  The Mermaid script keeps only its chart text: `bar`, the sections and the text of the summary.
  The page script keeps only its rows, groups, table and HTML.
  No function is defined in two files.

The shared `session` and `summary` take the span `[$t0, $end]` and clip on both sides.
The Mermaid script passes its last kept line as `$end`, so its figures do not change.
The upper bound applies to the span clip, the overlap test and the notes.
The line filter keeps the lines after `$end`, because they still pair starts with stops, turns with ends and waits with their next line.
For the Mermaid script no line lies after `$end`, so nothing changes.

**Shape.**
The page script:

1. Parse the argument, strip one trailing slash, source `progress-lib.sh`, check `jq`.
2. Find the data folder through the shared code.
3. Read the folder line from `<project>/.claude/agent-profile.md`.
4. Read the log, build the model in one `jq` program, and print the whole page from the same program.
5. Write the page to a temp file in the folder, then `mv` it over the target.

The page is rendered as static HTML by `jq`, with positions as percentages of the span.
A small inline script only converts times.
This keeps escaping in one place, and the page works with scripts off, in UTC.
There is no `now`, no random value and no sort that depends on the locale, so the same log gives the same file.

**The folder.**

- Default: `<data folder>/charts/`.
- A line counts when it starts with exactly `- Progress chart folder: `, anywhere in the file, case-sensitive.
  Trailing white space is ignored, and an empty value counts as no line.
- Two or more lines of different values: stop with exit 2, naming the lines.
  Lines of the same value are one line.
- White space before the value is ignored.
- An absolute path is used as it is.
  Only a leading `~` or `~/` expands to `$HOME`.
  A value such as `~name/x` stops the script with exit 2 and no page.
  A relative path is relative to the project folder.
- `mkdir -p`, then a write test by the `mv`.
  On failure, exit 2 with a message, and leave no page.

**The file name.**
`<project>-<time>.html`.

- `<project>` is the last part of the project folder, each character other than a letter, digit, `_` or `-` replaced by `-`.
- `<time>` is the `ts` of the `clarify` `task_create` that opens the span, in UTC, as `YYYYMMDDTHHMMSSZ`.
- The target is the same for the same run, so a second run replaces the page.

**Reading the log.**
The same as `progress-chart.sh`: lines of the project, from all session files, sorted by time and file order, from the last `clarify` create.
The span start `$t0` is that `ts`.

**The run, the rows and the end.**

1. A task is `session|task_id`.
   Take its creates, in log order, and its merged `stage` and `step`.
2. Keep the tasks with a `stage`.
   Tasks with no stage, and agents not stamped to a kept task, are left out of the rows.
   An agent stamped to a task with no stage, or to a task not in the log, has no row and no bar.
3. The last line of the run `L` is the latest `ts` over these lines.
   They are the lines of the kept tasks.
   They are also the `subagent_start`, `subagent_stop` and `agent_call` lines of agents stamped to a kept task.
   Every segment end, every bar end and every open end is a `ts` of one of these lines, or is `L`.
   So the run ends at `L`, and the span is `[$t0, L]`.
4. Segments use the shared `segs`, with `$end` set to `L`.
   An open segment ends at `L`.
5. An agent bar uses the shared `bars`, which is the Mermaid pairing.
   It pairs a start with the next `subagent_stop` of the same session and agent id, or with `L` when there is none.
6. Lines after `L` stay available for every pairing, so a start before `L` still finds its stop.
   Then every interval is clipped at `L`.
   An agent's row comes from the stamp on its `subagent_start`.
   All its `subagent_start`, `subagent_stop` and `agent_call` lines count toward `L`, whatever stamp a stop or a call line carries, or none.
   So a stop of an agent on a row is one of the lines that make `L`, and a bar never ends after `L`.
   A run of an agent with no row can have its stop after `L`.
   It is cut at `L`, and it is not open, so it adds no note.
   A run with no stop is open, and counts to the line the milestone 4 rules give, cut at `L`.
7. Rows: tasks with one `step` share a row.
   A task with no step has its own row.
   A row's title is the latest subject of its first created `build` task.
   With no `build` task, it is the latest subject of the task on it that was created first.
8. Rounds note: the highest `metadata.round` over the lines of the row's tasks, shown as "N rounds".
   No round number, no note.
9. Groups, in order of creation.
   The feature stages are `clarify`, `specify`, `review-spec`, `design`, `review-design`, `plan`, `review-plan`, `hand-over`.
   Find the first created kept task with a stage that is not a feature stage.
   A kept task created before it, with a feature stage, is "Planning".
   Every other kept task is "Build".
   A row goes in the group of the task on it that was created first.
   When no kept task has another stage, every row is "Planning", and the "Build" header is not drawn.

**A zero-length run.**
`L` is never before `$t0`, because the `clarify` create is a kept line.
It equals `$t0` when nothing else in the run was logged, such as a `clarify` task that was created and never updated.
Then the span is 0 s, and the script still writes a page and exits 0:

- Every position is 0%, and a bar has a minimum width of 2 px, so it still shows.
- The axis has one tick, at `$t0`.
- The wall clock and every figure show `0s`.
  The orchestrator and total show "no data" when no turn lies in the span, as above.
- A position is computed as `if $span > 0 then ... else 0 end`, so no division by zero can reach `jq`.
- No `jq` failure may leave an exit code other than 0, 2 or 3.
  A `jq` failure exits 2 with "jq failed", as `progress-chart.sh` does.

**The figures.**
These are the rules of `progress-chart.sh` ("Part C" of milestone 4), now in the shared module.
The span is `[$t0, L]`, and three things change:

- Every interval is clipped on both sides, to `$t0` and to `L`.
  The Mermaid script clipped only at `$t0`, because its span ends at the last kept line.
  With `$end` at that line, the upper clip changes nothing for it.
- A turn, run or wait overlaps the span when its counted end is at or after `$t0` and its start is before `L`.
  Notes look only at those, and at lines in `[$t0, L]`.
- `summary` returns numbers and flags, and each caller writes its own text.
  Each run carries its `stamped_task_id`, so a run can be matched to a row.

Cards at the top:

| Card | Value |
|---|---|
| Orchestrator | the orchestrator figure, or "no data" |
| Working | the working figure |
| Review | the review figure |
| Total | the sum of the three, or "no data" when the orchestrator has none |
| Wall clock | `L - $t0` |
| Agent running | the union of all agent runs in the span, so parallel runs count once |

An agent with no row still counts in the working, review and agent running figures when its run lies in the span.
The page says that the first four figures add parallel runs, and the last one does not.
The notes of "Busy time summary" go under the cards, with the same four conditions.
"No data" is a card value on this page, not a replacement of the other figures.
Working and review need no turn, so they show with a log from plugin 0.4.0.

**The table.**
One line per row, in the order of the rows, with its group:

| Column | Value |
|---|---|
| Row | the title |
| Open | the union of the segments of the row's tasks |
| Working | the sum of `busy` over the row's runs of a non-reviewer type |
| Review | the same for the four reviewer types |
| Rounds | the rounds note, or empty |

A run belongs to a row by `stamped_task_id`.
`busy` is a run without its agent's waits, clipped to the span, as in milestone 4.
The agents of a row add up, parallel ones too.

**The timeline.**

- An axis from `$t0` to `L`, with ticks at multiples of a round step, in UTC.
  The steps are 1, 2, 5, 10, 15, 30 minutes, 1, 2, 6, 12 hours and 1, 2, 7 days.
  The script takes the smallest step that gives at most 8 ticks.
- A tick label shows the date and the time when the span crosses a UTC midnight, and the time only when it does not.
  The inline script makes the same choice with the viewer's local days.
- A bar's `title` always holds the date and the time, so a bar a day later is not read as the same hour.
- A lane for the orchestrator: the intervals of the orchestrator figure as "working", and the main session's waits, clipped to the span, as "waiting on the owner".
  The lane sums to the card.
  With no turn in the span, the lane holds one line: "The log has no turn data."
- Group headers "Planning" and "Build".
- One row per row: a thin bar for each segment, a taller bar for each agent run, colored as writing or reviewing, and the rounds note.
  The reviewer types are the four of milestone 4.
- A native `title` attribute on each bar gives its label, start and length, escaped.
- Open bars have a hatched fill, and the page names what is open in a note, as the Mermaid chart does under its block.

**Look.**

- CSS variables on `:root`, light by default, and a `prefers-color-scheme: dark` block that sets them again.
  No hosted variable and no `dash.*` call: the owner's model used both, and a local file has neither.
- Layout from the model, read as a guide: cards, then the timeline card with a key, then the table, then "How this was measured".
- At 600 px wide or less, each row label sits above its bar, and the table scrolls sideways.
- Write and review colors differ by more than color: the review bar has a stripe, so a color-blind reader can tell them.
  This is a planning choice, not in the spec; see Risks.

**Local time.**
Every time is a `<time datetime="...Z">` with UTC text.
The inline script rewrites the text with `toLocaleString`.
It includes the date when the span crosses a local midnight.
It also writes the zone name in the key.
The file is not changed.
With scripts off, the key says "Times in UTC".

**How this was measured.**
A short section with the source ("the spec-flow progress log"), the number of sessions in the span, the span, and one line for each figure.
The project is the folder name only.

**Safety.**

- Every subject and label goes through one `esc` function: `&`, `<`, `>`, `"` and `'`.
  Nothing from the log goes into the script block, an attribute without `esc`, or a style.
- The script block holds no log data.
  It reads times from the `<time>` attributes.
- A `<meta http-equiv="Content-Security-Policy">` with `default-src 'none'`, inline style and inline script, so a bug cannot load a remote file.
- The page holds no `description` of an `Agent` call, and no project path.

**No feature run.**
No `clarify` create gives exit 3, as the Mermaid script does, and no page.

### Part D: the command (`skills/progress-chart/SKILL.md`)

A new skill, `disable-model-invocation: true`, like `progress-log`.
Its steps:

1. Find the project folder: `git rev-parse --show-toplevel`, or the current folder when that fails.
2. Run `bash "${CLAUDE_PLUGIN_ROOT}/scripts/progress-chart-html.sh" "<folder>"`.
3. On exit 2 or 3, show the stderr line and stop.
   On exit 0, show the path, and run `open` on macOS or `xdg-open` on Linux; with neither, show only the path.
4. Do not read the profile for the switches: the command works with the chart option on or off.
   The script reads the folder line itself.

The `${CLAUDE_PLUGIN_ROOT}` name in a skill file is as the `documentation` agent uses it in its file.
A hand run checks that it holds in a skill, with `--plugin-dir`.

### Part E: the `documentation` agent

Step 5 of `agents/documentation.md`, after the Mermaid chart:

- Run the page script under the chart's conditions: the log on and the chart on, trailing white space ignored.
- On exit 2 or 3, put the stderr line under "Skipped".
  On any other exit, stop and report.
- Without `jq`, the chart script already ends in "Skipped".
  The page says the same.
- Add the page's path to the report, as a field "Page".
- The page goes to its folder in every case, with an issue or without one.
  The agent writes no file in the repository for it.

The file loads on every run, so keep the change to about six lines.

### Part F: the other text

- `PROFILE-TEMPLATE.md`, "Progress log": the line `- Progress chart folder:`, with a short sentence.
  See "Flags": a new line in the template, which every project profile lacks.
  A missing line means the default, and is not a gap.
- `README.md`: the markers, as the Delivery lists.
  The sentence "The nine agent files and `step-back` need no change for the log" is replaced at step 5.
- `.claude-plugin/plugin.json`: 0.7.0, in step 5.

## Flags

Each item that the profile's planning flags and the planner's checklist name:

- **A new heading or line in `PROFILE-TEMPLATE.md`.**
  The line `- Progress chart folder:` is new.
  Every project profile lacks it, and a missing line means the default folder, so no profile is in error.
  There is no new heading.
- **New scripts that every project installs.**
  `scripts/progress-chart-html.sh`, `scripts/progress-lib.sh` and `scripts/progress-read.jq` ship in the plugin.
  They run only when the owner starts the command or the `documentation` agent runs them.
  No hook runs them, so no project pays a cost per prompt.
- **A refactor of `scripts/progress-chart.sh`.**
  It reads the shared files.
  Its output and exit codes stay, and its existing test proves it.
- **A new setting.**
  The profile line `- Progress chart folder:`.
  No environment variable.
- **A change to the log contract.**
  The metadata key `step`.
  No migration, and no decision record.
- **A new skill and a changed API.**
  The skill `progress-chart` is new, with the command `/spec-flow:progress-chart`.
  The script has its own call form and exit codes.
- **Text that loads on every run.**
  `agents/planning.md` and `agents/documentation.md` each gain a few lines.
- **A plugin version.**
  0.6.0 to 0.7.0.
- **Not changed.**
  No runbook, no public API and no decision record.

## Schema

The log contract gains one metadata key, `step`, on `task_create` and `task_update`.
There is no migration.
Old lines stay valid, and a reader tolerates a missing key.
In an old log, every task has its own row.

## The API

No public API.
The log is the contract, and this milestone adds `metadata.step`.
The new script has a call form and exit codes, set above.
`progress-chart.sh` keeps its own.
The command `/spec-flow:progress-chart` is new.

## Privacy

- The page holds subjects, stages, round counts, times and agent types, and the project's folder name.
  It holds no `Agent` call description and no project path.
- A task subject can hold project text.
  The page is a local file in the plugin data folder by default.
  A folder line can put it elsewhere, such as a shared folder, and the owner chooses that.
- `step` is a short label chosen by the coordinator.
  The hook logs it as given, as it logs `stage`.
- The test fixtures are invented.
  No real log goes into the repository.

## Tests that must exist

"Hook" cases go in `scripts/test-progress-log.sh`, "page" cases in `scripts/test-progress-chart-html.sh`.
The page test builds fixture logs as `test-progress-chart.sh` does.
It checks the page by `grep` on fixed strings.
Each figure has a data attribute, so a test needs no HTML parser.
Each figure is a `<td>` or `<b>` with a `data-` name, such as `data-f="orchestrator"`.

| # | Rule | Test, kind |
|---|---|---|
| 1 | `step` is logged | `TaskCreate` and `TaskUpdate` with `metadata.step` give it. `""`, a missing key and null leave it out. Other metadata keys stay out. Hook |
| 2 | Merge order | A create with `step` `a` and an update with `b`: the page reads `b`. Page |
| 3 | Self-contained | The page has no `http:`, `https:`, `src=`, `href=`, `url(`, `@import`, `fetch`, `eval` or `innerHTML`. It has the CSP meta. Page |
| 4 | Same log, same file | Two runs give identical files, and the same path. Page |
| 5 | Path printed | Stdout is one line: the path. The file exists. Page |
| 6 | Default folder | No line: the page is in `<data>/charts/`. Page |
| 7 | Folder line | Absolute path, `~/x` (with `HOME` set to a fixture), and a relative path (relative to the project folder). Page |
| 8 | Line matching | A line with another prefix, a different case, an empty value, a value with trailing white space, and one with white space before the value. Only the right ones count. Page |
| 9 | Two folder lines | Different values: exit 2, the lines named, no page. Same value twice: no error. Page |
| 10 | Folder cannot be made | A path under a file: exit 2, no page, no temp file left. `~name/x`: exit 2, no page. `~` alone and `~/x` expand. Page |
| 11 | File name | The project name with odd characters; the time from the `clarify` create, in UTC. Two projects with the same name give two files. Page |
| 12 | Replace | A second run replaces the file, and leaves one page for the run. Page |
| 13 | The run's span | Work after the last tagged line adds nothing: the wall clock, the figures and the axis stop at `L`. Page |
| 14 | `L` and open bars | An open segment and an open agent run end at `L`, not at the last line of the log, and not at their own last line. Page |
| 15 | Which tasks get a row | A task with no stage gets no row. An agent with no stamp, one stamped to a task with no stage, and one stamped to a missing task get no row and no bar. Page |
| 16 | Agents without a row count | Such an agent in the span is in the working or review figure. Page |
| 17 | Row end | The end of a task is its last segment's end. Page |
| 18 | One row per task | Rounds and agents on the row; the rounds note is the highest round; no round, no note; a tagged task with no agent shows its own bar. Page |
| 19 | Shared rows | Tasks with one step share a row. No step: own row. Segments and runs of all tasks on the row. Page |
| 20 | Row title | The `build` task's latest subject. No `build` task: the earliest created task's latest subject. Page |
| 21 | Groups | Feature stages first make "Planning". With no non-feature stage, every row is "Planning" and no "Build" header shows. An old log with a build `hand-over` groups right. A late feature-stage task goes to "Build". A shared row goes with its earliest task. Page |
| 22 | Cards | Exact orchestrator, working, review, total, wall clock and agent running figures on a fixture with one of each run type. Page |
| 23 | Parallel agents | Two runs over the same 5 minutes: working 10 minutes, agent running 5. Page |
| 24 | Clip on both sides | A turn, a run and a wait that cross `L` are cut at `L`. Work that starts after `L` counts nothing, and gives no note. Lines after `L` still pair: a run of an agent with no row that starts before `L` and stops after it is cut at `L`, is not open, and adds no note. A run with no stop is open. A bar of an agent on a row never ends after `L`. Page |
| 25 | Shared code | Both scripts source and include the shared files. No `def` of `union`, `without`, `side`, `session`, `segs`, `bars`, `clean`, `dur`, `secs`, `stamp` or `tk` is in either script, and each is defined once in `progress-read.jq`. On a fixture whose last line is in a tagged task, the four figures equal those of `progress-chart.sh`. Page |
| 26 | Notes | Each of the four notes shows when its condition holds, and not otherwise, in the span `[$t0, L]`. Page |
| 27 | Table | Open, working, review and rounds per row. Open time counts overlaps once. Agents on a shared row sum. Page |
| 28 | The lane | The working intervals sum to the orchestrator card. Waits show as waiting. Page |
| 29 | An old log | No turn, wait or `step`: exit 0, a page, working, review, the agent running and the wall clock figures, orchestrator and total "no data", the lane says the log has no turn data. Page |
| 30 | No feature run | No `clarify` create: exit 3, no page. No log file: exit 3. Page |
| 31 | Bad call, no `jq` | No argument: exit 2. `PATH` without `jq`: exit 2, no page. Page |
| 32 | Escaping | A subject with `<script>`, `&`, quotes and a line break: escaped in text and in `title`. No raw `<script` other than the one inline script. Page |
| 33 | Privacy | A marker in an `Agent` description and the project path: neither is in the page. The folder name is. Page |
| 34 | Time zone | Every time is a `<time>` with a UTC `datetime`; the key names UTC; the inline script is the only script. Page |
| 35 | Theme and narrow | The CSS holds a `prefers-color-scheme: dark` block and a media rule at 600 px. Page |
| 36 | The template | `PROFILE-TEMPLATE.md` has the `- Progress chart folder:` line under "Progress log". Page |
| 37 | The plugin loads | `claude plugin validate .`. Gate |
| 38 | Mermaid output unchanged | `bash scripts/test-progress-chart.sh` passes with no edit to that file. It is the proof that the refactor kept the output. Gate |
| 39 | Real hook | In a new test project with the log on, run `claude -p --plugin-dir <worktree>`, with a prompt that makes a `clarify` task and a build task with `metadata.step`. The log has `step`. Hand run |
| 40 | Real page | Run the page script on the data of case 39, with `CLAUDE_PLUGIN_DATA` set as milestone 4 gives. Open the page in a browser in light, dark and a 400 px window, and compare with the owner's three renders. Hand run |
| 41 | The command | In that project, run `/spec-flow:progress-chart` with `--plugin-dir`. It prints the path and opens the page. Check `${CLAUDE_PLUGIN_ROOT}` in the skill. Hand run |
| 42 | The old real log | Run the page script on the owner's project whose log comes from plugin 0.4.0 (for example the git-loom project, where `bash scripts/progress-chart.sh` works today): a page, with the "no turn data" lane. Hand run |
| 43 | The agent | Run the changed `documentation` agent in the test project, with the chart on and no issue. The report has the "Page" field and the path. Check that the page is in the folder. End to end |
| 44 | The folder line in a real run | A `- Progress chart folder:` line in the test project's profile moves the page. Hand run |
| 45 | A zero-length run | A log with only a `clarify` create, then lines of other projects and a later session: exit 0, a page, wall clock `0s`, positions 0%, one tick, no `jq` error. Also a `clarify` task created and never updated, with one agent run that starts and stops at the same second. Page |
| 46 | A run over days | A run from 22:00 on one day to 03:00 on the next: the tick step is one that gives at most 8 ticks, tick labels hold the date, and a bar's `title` holds the date. A run inside one day has time-only tick labels. Page |

Not covered by an automatic test: the time zone rewrite and the look.
Both need a browser.
Cases 40 and 41 cover them by hand, and the owner can check the look after the merge.

## Progress

Tasks to create when building this milestone.
Each step has these tasks, all with the step's `metadata.step`:
a `build` task, a `review` task for the review loop, a `verify` task for the hand runs when the step has them, and a `report` task.
The coordinator sets the review task's `metadata.step` with one `TaskUpdate`, after the loop creates the task.

| Step | `metadata.step` | Tasks (stage) |
|---|---|---|
| 1 | `s1` | build, review, report |
| 2 | `s2` | build, review, report |
| 3 | `s3` | build, review, verify, report |
| 4 | `s4` | build, review, verify, report |
| 5 | `s5` | build, review, verify, report |
| 6 | `s6` | build, report |

## Delivery

One branch, `feature/progress-chart-html`.
Each step passes the gate: `claude plugin validate .`, `bash scripts/test-progress-log.sh` and `bash scripts/test-progress-chart.sh`.
Step 3 creates `scripts/test-progress-chart-html.sh`, with real tests.
Until it exists, the gate is the three commands above, and the profile does not list it.
When step 3 lands, the coordinator adds `bash scripts/test-progress-chart-html.sh` to the profile's fast tier and gate.
From step 3 on, each step passes that test too.

1. **The step key and the Progress note.**
   Commit subject: `feat: log the step of a task`.
   Files: `scripts/progress-log.sh`, `scripts/test-progress-log.sh`, `agents/planning.md`, `README.md`.
   The `planning.md` text says what the coordinator does for the review loop's task.
   `README.md`: drop **Not built** from the bullets that say `metadata` holds the `step`, that the hook logs it, and that the coordinator tags the tasks by it.
   The README bullet that says the `planning` agent writes the "Progress" note drops its marker here, because this step builds it.
   The rest of that bullet, on the `documentation` agent, the new skill and the nine agent files sentence, stays marked until step 5.
   Split the bullet in two so each part has its own marker state.
   Tests: 1, 37, 38, 39.
2. **The shared reading code.**
   Commit subject: `feat: share the log-reading code of the chart scripts`.
   Files: `scripts/progress-lib.sh`, `scripts/progress-read.jq`, `scripts/progress-chart.sh`, `README.md`.
   Move the code as it is, make `summary` return numbers and flags, and add the upper clip.
   `progress-chart.sh` prints the same text as before.
   `README.md`: no marker to drop; the shared-file sentence stays marked until step 3.
   Tests: 37, 38, and the existing chart tests with no edit.
3. **The page, without the timeline, and the command.**
   Commit subject: `feat: write the HTML progress page of a run`.
   Files: `scripts/progress-chart-html.sh`, `scripts/test-progress-chart-html.sh`, `skills/progress-chart/SKILL.md`, `PROFILE-TEMPLATE.md`, `README.md`.
   The page script uses the shared files.
   The page has the cards, the notes, the table, the groups, "How this was measured", the theme and the narrow rules.
   It has the folder, the name, the replace, and the safety rules.
   The timeline card holds only a line saying that the timeline is not built; step 4 removes it.
   `README.md`: the "What it contains" rows; the rules for the page's file, the folder, the command, the rows and groups, the table and cards, the old log, the no-run case, privacy and the template; the "Install" `jq` sentence for the command.
   The rules on the axis, the lane and the local time stay marked.
   `README.md` also drops the marker from the shared-file sentence.
   Tests: 2 to 36 except 28, 34, 35 in part; 37, 38, 40 (without the timeline), 41, 42, 45.
4. **The timeline.**
   Commit subject: `feat: draw the timeline on the progress page`.
   Files: `scripts/progress-chart-html.sh`, `scripts/test-progress-chart-html.sh`, `README.md`.
   The axis, the lane, the row bars, the hatched open bars, the hover tip, the inline time script and the key.
   `README.md`: drop the last markers of the page: the axis, the lane, the local time.
   Tests: 3, 14, 28, 34, 35 (in full), 37, 38, 40, 41, 46.
5. **The documentation agent and the version.**
   Commit subject: `feat: make the progress page at milestone end`.
   Files: `agents/documentation.md`, `.claude-plugin/plugin.json` (0.7.0), `README.md`.
   `README.md`: the rule that the agent runs the script, the changed agent sentence, the "Install" sentence for the agent, and the sentence "The nine agent files and `step-back` need no change for the log".
   The last one becomes: the `planning` and `documentation` agents also change, and the `progress-chart` skill is new.
   Tests: 37, 38, 43, 44.
6. **Docs.**
   For the documentation agent.
   Check that the README, the template and the agents match the code.
   Run the page on this milestone's own log, if the log is on, as a try-out.
   Archive this file to `docs/history/`.

Parallel: none.
Step 2 edits `progress-chart.sh`, and step 3 builds on its shared files.
Steps 3 and 4 edit the same script and test.
Step 5 needs the script from steps 3 and 4.
Every step edits `README.md`.
Step 1 touches only the hook, the planning agent and the README, but it is small, and parallel strands would clash on `README.md`.

## Risks

- **Size against the request.**
  The rules are 126 lines.
  The plan adds a script of about 300 lines of `jq` and HTML, two shared files, a test of about 500 lines and a skill.
  It also edits two agent files, the hook and the Mermaid script.
  A cheaper design is a second function in `progress-chart.sh` that prints the page.
  That cannot hold the page's own rows and span, and it leaves the Mermaid script crowded.
  A cheaper page leaves out the shared rows and the lane.
  The spec asks for both, so the plan follows it.
- **A refactor of the working Mermaid script.**
  Moving its reading code can change its output by accident.
  Step 2 moves the code as it is, and its existing test, unedited, is the proof.
  The test has cases for the notes, the span and the sessions, so it covers the moved code.
- **Two pairings of an agent's run.**
  The bars use the Mermaid pairing, the next stop of that agent.
  The times use the milestone 4 pairing, the next start or stop.
  They differ for an agent that was resumed and stopped once.
  A bar can then be longer than the time beside it.
  The spec asks for both rules.
- **The meaning of "lines of agents on rows".**
  The plan counts `subagent_start`, `subagent_stop` and `agent_call` lines.
  If the spec means only the first two, `L` can change by one line.
- **Open work after the log ends.**
  A run still open at `L` has no end.
  The page names it, and it counts to `L`.
- **A build with no `step`.**
  A run built before this milestone, or one where the coordinator skips the note, gives one row per task.
  The page is still right, only longer.
- **Tags depend on the coordinator.**
  The hook cannot make the coordinator tag the tasks.
  A step with no tag shows as separate rows, and the owner sees it at once.
- **The look is not tested.**
  Color, stripes and the narrow layout need a browser.
  The review stripe is a planning choice, not a spec rule.
- **The `documentation` agent's run is on the page.**
  It runs while the page is made, so its own run is open at `L`, and the "Unfinished work" note shows, as milestone 4 says for the Mermaid summary.
- **A hook path for every project.**
  There is none new: this milestone adds no hook entry, and the `step` change is one `jq` word.
- **`CLAUDE_PLUGIN_ROOT` in a skill.**
  An agent file uses it today.
  A skill file is not checked, and case 41 checks it.

## Open questions

None.
The owner settled the three earlier questions: share the reading code, set the review task's step with a `TaskUpdate` from the coordinator, and keep the two folder-line readings.

## Timeline

```mermaid
gantt
    dateFormat YYYY-MM-DD HH:mm:ss
    axisFormat %m-%d %H:%M
    section Clarify
    32m 38s Clarify :t1, 2026-12-11 12:34:31, 2026-12-11 13:07:09
    55s spec-flow clarification :a1, 2026-12-11 12:34:42, 2026-12-11 12:35:37
    section Specify
    19m 31s Specify :t2, 2026-12-11 13:07:16, 2026-12-11 13:26:47
    47s spec-flow specification :a2, 2026-12-11 13:07:34, 2026-12-11 13:08:21
    27s spec-flow specification :a3, 2026-12-11 13:26:15, 2026-12-11 13:26:42
    section Review the spec (clean at round 4)
    21m 6s Review the spec round 1 :t3, 2026-12-11 13:26:47, 2026-12-11 13:47:53
    1m 31s Review the spec round 2 :t4, 2026-12-11 13:47:53, 2026-12-11 13:49:24
    23s Review the spec round 3 :t5, 2026-12-11 13:49:24, 2026-12-11 13:49:47
    14s Review the spec round 4 :t6, 2026-12-11 13:49:47, 2026-12-11 13:50:01
    57s spec-flow code-review-strict :a4, 2026-12-11 13:26:57, 2026-12-11 13:27:54
    52s spec-flow specification :a5, 2026-12-11 13:28:20, 2026-12-11 13:29:12
    8s spec-flow specification :a6, 2026-12-11 13:47:42, 2026-12-11 13:47:50
    23s spec-flow code-review-strict :a7, 2026-12-11 13:47:56, 2026-12-11 13:48:19
    8s spec-flow specification :a8, 2026-12-11 13:49:15, 2026-12-11 13:49:23
    9s spec-flow code-review-strict :a9, 2026-12-11 13:49:26, 2026-12-11 13:49:35
    5s spec-flow specification :a10, 2026-12-11 13:49:41, 2026-12-11 13:49:46
    7s spec-flow code-review-strict :a11, 2026-12-11 13:49:49, 2026-12-11 13:49:56
    section Design the UI (skipped profile UI is none)
    0s Design the UI (skipped profile UI is none) :t7, 2026-12-11 13:50:01, 2026-12-11 13:50:01
    section Review the designs (skipped no design)
    0s Review the designs (skipped no design) :t8, 2026-12-11 13:50:02, 2026-12-11 13:50:02
    section Plan
    6m 51s Plan :t9, 2026-12-11 13:50:05, 2026-12-11 13:56:56
    3m 29s spec-flow planning :a12, 2026-12-11 13:50:12, 2026-12-11 13:53:41
    11s spec-flow specification :a13, 2026-12-11 13:55:42, 2026-12-11 13:55:53
    36s spec-flow planning :a14, 2026-12-11 13:56:00, 2026-12-11 13:56:36
    5s spec-flow specification :a15, 2026-12-11 13:56:47, 2026-12-11 13:56:52
    section Review the plan (clean at round 4)
    4m 9s Review the plan round 1 :t10, 2026-12-11 13:56:57, 2026-12-11 14:01:06
    53s Review the plan round 2 :t11, 2026-12-11 14:01:06, 2026-12-11 14:01:59
    25s Review the plan round 3 :t12, 2026-12-11 14:01:59, 2026-12-11 14:02:24
    8s Review the plan round 4 :t13, 2026-12-11 14:02:24, 2026-12-11 14:02:32
    2m 21s spec-flow code-review-strict :a16, 2026-12-11 13:57:09, 2026-12-11 13:59:30
    1m 3s spec-flow planning :a17, 2026-12-11 14:00:01, 2026-12-11 14:01:04
    27s spec-flow code-review-strict :a18, 2026-12-11 14:01:08, 2026-12-11 14:01:35
    18s spec-flow planning :a19, 2026-12-11 14:01:39, 2026-12-11 14:01:57
    9s spec-flow code-review-strict :a20, 2026-12-11 14:02:01, 2026-12-11 14:02:10
    9s spec-flow planning :a21, 2026-12-11 14:02:13, 2026-12-11 14:02:22
    4s spec-flow code-review-strict :a22, 2026-12-11 14:02:25, 2026-12-11 14:02:29
    section Hand over (branch no push)
    24s Hand over :t14, 2026-12-11 14:02:33, 2026-12-11 14:02:57
    section Build step 1 log the step of a task
    2m 2s Build step 1 log the step of a task :t15, 2026-12-11 14:03:20, 2026-12-11 14:05:22
    1m 46s spec-flow coding :a23, 2026-12-11 14:03:26, 2026-12-11 14:05:12
    26s spec-flow code-review-strict :a24, 2026-12-11 14:05:22, 2026-12-11 14:05:48
    section Review step 1 (clean at round 1)
    29s Review step 1 round 1 :t16, 2026-12-11 14:05:22, 2026-12-11 14:05:51
    section Report step 1 to the owner
    0s Report step 1 to the owner :t17, 2026-12-11 14:05:52, 2026-12-11 14:05:52
    section Build step 2 share the log-reading code
    1m 49s Build step 2 share the log-reading code :t18, 2026-12-11 14:05:52, 2026-12-11 14:07:41
    1m 34s spec-flow coding :a25, 2026-12-11 14:05:58, 2026-12-11 14:07:32
    32s spec-flow code-review-strict :a26, 2026-12-11 14:07:41, 2026-12-11 14:08:13
    section Review step 2 (clean at round 1)
    52s Review step 2 round 1 :t19, 2026-12-11 14:07:41, 2026-12-11 14:08:33
    section Report step 2 to the owner
    0s Report step 2 to the owner :t20, 2026-12-11 14:08:34, 2026-12-11 14:08:34
    section Build step 3 write the HTML progress page and the command
    11m 31s Build step 3 write the HTML progress page and the command :t21, 2026-12-11 14:08:34, 2026-12-11 14:20:05
    11m 7s spec-flow coding :a27, 2026-12-11 14:08:46, 2026-12-11 14:19:53
    54s spec-flow code-review-strict :a28, 2026-12-11 14:20:05, 2026-12-11 14:20:59
    section Review step 3 (clean at round 1)
    1m 11s Review step 3 round 1 :t22, 2026-12-11 14:20:05, 2026-12-11 14:21:16
    section Verify step 3 hand runs
    41s Verify step 3 hand runs :t23, 2026-12-11 14:21:16, 2026-12-11 14:21:57
    section Report step 3 to the owner
    0s Report step 3 to the owner :t24, 2026-12-11 14:21:57, 2026-12-11 14:21:57
    section Build step 4 draw the timeline
    9m 9s Build step 4 draw the timeline :t25, 2026-12-11 14:21:57, 2026-12-11 14:31:06
    1m 32s Build step 4 draw the timeline :t26, 2026-12-11 14:34:50, 2026-12-11 14:36:22
    8m 56s spec-flow coding :a29, 2026-12-11 14:22:07, 2026-12-11 14:31:03
    1m 23s spec-flow coding :a33, 2026-12-11 14:34:56, 2026-12-11 14:36:19
    section Review step 4 (clean at round 2)
    5m 16s Review step 4 round 1 :t27, 2026-12-11 14:31:07, 2026-12-11 14:36:23
    1m 48s Review step 4 round 2 :t28, 2026-12-11 14:36:23, 2026-12-11 14:38:11
    52s spec-flow code-review-strict :a30, 2026-12-11 14:31:10, 2026-12-11 14:32:02
    1m 48s spec-flow coding :a31, 2026-12-11 14:32:43, 2026-12-11 14:34:31
    11s spec-flow specification :a32, 2026-12-11 14:34:36, 2026-12-11 14:34:47
    1m 22s spec-flow code-review-strict :a34, 2026-12-11 14:36:30, 2026-12-11 14:37:52
    section Verify step 4 hand runs
    9s Verify step 4 hand runs :t29, 2026-12-11 14:38:12, 2026-12-11 14:38:21
    section Report step 4 to the owner
    0s Report step 4 to the owner :t30, 2026-12-11 14:38:22, 2026-12-11 14:38:22
    section Build step 5 make the page at milestone end
    57s Build step 5 make the page at milestone end :t31, 2026-12-11 14:38:22, 2026-12-11 14:39:19
    39s spec-flow coding :a35, 2026-12-11 14:38:30, 2026-12-11 14:39:09
    section Review step 5 (clean at round 3)
    1m 6s Review step 5 round 1 :t32, 2026-12-11 14:39:19, 2026-12-11 14:40:25
    51s Review step 5 round 2 :t33, 2026-12-11 14:40:25, 2026-12-11 14:41:16
    47s Review step 5 round 3 :t34, 2026-12-11 14:41:16, 2026-12-11 14:42:03
    24s spec-flow code-review-strict :a36, 2026-12-11 14:39:23, 2026-12-11 14:39:47
    18s spec-flow coding :a37, 2026-12-11 14:40:05, 2026-12-11 14:40:23
    22s spec-flow code-review-strict :a38, 2026-12-11 14:40:27, 2026-12-11 14:40:49
    15s spec-flow coding :a39, 2026-12-11 14:40:59, 2026-12-11 14:41:14
    28s spec-flow code-review-strict :a40, 2026-12-11 14:41:18, 2026-12-11 14:41:46
    section Verify step 5 (real agent run left for after the merge)
    0s Verify step 5 (real agent run left for after the merge) :t35, 2026-12-11 14:42:03, 2026-12-11 14:42:03
    section Report step 5 to the owner
    0s Report step 5 to the owner :t36, 2026-12-11 14:42:04, 2026-12-11 14:42:04
    section Build step 6 docs and archive
    17s Build step 6 docs and archive :t37, 2026-12-11 14:42:04, 2026-12-11 14:42:21
    5s spec-flow documentation :a41, 2026-12-11 14:42:16, 2026-12-11 14:42:21
    section Report the milestone to the owner
    39m 3s Report the milestone to the owner :t38, 2026-12-11 14:03:18, 2026-12-11 14:42:21
```
Open at the end of the log: Build step 6 docs and archive, spec-flow documentation, Report the milestone to the owner.

**Busy time** (model and tool time, not wall clock time):

- Orchestrator: 17m 19s
- Working: 37m 15s
- Review: 9m 57s
- Total: 1h 4m 31s

It counts everything in the span of this chart, later sessions and other work included.
A wait at a permission prompt counts as busy time.

Unfinished work: a turn or an agent run has no end, so the figures can leave out part of that work.
For an agent run, they can also include idle time.
