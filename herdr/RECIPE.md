# Spec Flow

A side panel that follows the active Herdr tab and shows where its spec-flow run is.
It reads spec-flow's progress log: one box per stage task, with status, review round and elapsed time.
The active box lists its agents with their run time.
It reads the progress log, Claude Code's session files and the project's profile, and looks up the agent's process.
It writes nothing.

The log's contract is `~/Code/spec-flow/README.md`, "Progress log".
"What you see" says what shows.
"How it behaves" says how that is decided.

## What you see

- **Placement**: a mod panel in the `sidebar-right` column, as a tab beside space-patrol's other tabs. **Not built**
- **Stage box**, one per stage task, in the order the tasks were created, which is the run's step order:
  - It shows a status mark, the task's subject, the round when it has one, and the elapsed time. **Not built**
  - A status is a shape, never only a color. **Not built**
  - These states each need a distinct mark: pending, in progress, completed, skipped, and "no end recorded". **Not built**
  - The UI design step chooses the shapes, and the display formats for the round and the time. **Not built**
  - A past review round has no box of its own, since the contract keeps one task per review stage. **Not built**
- **Open span**: a ticking time while the session is live. **Not built**
  - Otherwise it shows "no end recorded", with no clock. **Not built**
  - An `in_progress` box then also shows the time of its closed spans. **Not built**
- **Active box**: each `in_progress` box lists its agents under its subject, one row each. **Not built**
  - A row shows the agent's `agent_type`, its `description`, each cut to one line, and its run time. **Not built**
  - A row with no start shows "no start recorded", with no run time and no clock. **Not built**
- **Done box**: a completed box that is not skipped, folded to one line (mark, subject, round, time). **Not built**
  - A click shows its agents, and another click folds it. **Not built**
  - A click on a pending, active or skipped box does nothing, and nor does a click on a done box with no agents. **Not built**
- **Other agents**: a group after a run's stage boxes. **Not built**
- **Finished runs**: each earlier run folds to one line under the current run. **Not built**
  - The line shows when the run started, its stage count without deleted tasks, and its total time. **Not built**
  - A click shows the run's stage boxes, folded like done boxes, and its "Other agents" group. **Not built**
  - Another click folds it. **Not built**
- **Nothing is stored**: a reload folds every box and every finished run. **Not built**
- **Picker**: a list of sessions. **Not built**
  - A row shows the project folder's name, the log's last-write time, and a stage subject. **Not built**
  - A click on a row shows that session. **Not built**
  - A small control above the boxes opens the picker again. **Not built**
  - The choice is kept in memory for that tab until the tab's agents change, and not across reloads. **Not built**
- **Note on top**: a one-line note says the log is off and names `/spec-flow:progress-log on`, above the log or a message. **Not built**
- **Messages**, one text for each case that "Switch state" and "Which agent" name:
  - Log off; the `progress/` folder missing; no session log yet; no stage task in the session. **Not built**
  - A tab with only non-Claude agents: "No spec-flow log for this agent". **Not built**
  - A tab with no agent. **Not built**
  - A short error line, for a failure or a log over the limit. **Not built**
  - The log-off message names `/spec-flow:progress-log on`, and the no-stage-task message reads such as "No spec-flow run in this session". **Not built**
  - The `progress/` message says "not installed, data folder gone, or nothing logged yet". **Not built**
  - The UI design step words every other message. **Not built**
- **Text shown**: a subject, an `agent_type` and a `description`, plus the folder name and a stage subject in the picker. **Not built**
  No other project text is shown. **Not built**
- **Not shown**: tokens, cost, kanban, gantt, and any other view. **Not built**

## How it behaves

- **Claude agent**: an agent whose `AgentInfo.app` is `"claude-code"` or whose `program.key` is `"claude"`. **Not built**
  This test is a build choice for planning to confirm. **Not built**
- **Which agent**: the panel follows the active Herdr tab. **Not built**
  - It takes the focused pane's agent if that is a Claude agent, else the tab's only Claude agent. **Not built**
  - Else, with several Claude agents, it takes all of them. **Not built**
  - A tab with only non-Claude agents, or with no agent, shows its message. **Not built**
- **Finding the session**: the probe covers every Claude agent the panel takes. **Not built**
  - The pid is the terminal's `foreground.pid` from `terminals()`, as space-patrol reads it. **Not built**
  - This source is a build choice for planning to confirm. **Not built**
  - An `exec` reads `${CLAUDE_CONFIG_DIR:-$HOME/.claude}/sessions/<pid>.json` for `sessionId` and `cwd`. **Not built**
  - That is the only config folder searched, as Herdr's environment sees it. **Not built**
  - A probe that fails, or finds no file, falls back per agent. **Not built**
  - That agent's pane `cwd` must then equal a log's `project` exactly, and each such log is a candidate. **Not built**
- **Candidates**: the probe's sessions and the folder-match logs of the agents taken. **Not built**
  - A candidate counts only if it has a stage task that is not deleted, or if its log is over the limit. **Not built**
  - The panel filters first, then counts. **Not built**
  - One left: it shows that session, with no picker. **Not built**
  - Two or more left: the picker lists them, newest first by the log's last-write time. **Not built**
  - The control that opens the picker again shows only with two or more. **Not built**
  - None left, or none to start with: the cases under "Switch state". **Not built**
  - A picker row's subject is that of the stage task most recently set to `in_progress`, even if it is done now. **Not built**
  - With no stage task ever `in_progress`, it is the first stage task's subject. **Not built**
- **Listing and reading**: one `exec` lists the progress folder. **Not built**
  - It prints each file's size, its time and the `project` of its first line. **Not built**
  - It reports whether the `progress/` folder exists. **Not built**
  - The panel reads in full only a probed session's log, or a log whose `project` matched. **Not built**
  - It reads a file again only when its size or time changed. **Not built**
  - The limit is 1 MiB, that is 1,048,576 bytes, and the check uses the listed size. **Not built**
  - A log over the limit is not read: it gives an error line in place of its run, and an error row in the picker. **Not built**
  - Its first-line `project` still serves the folder match, and the note still applies to it. **Not built**
- **Log folder**: `${CLAUDE_CODE_PLUGIN_CACHE_DIR:-~/.claude/plugins}/data/spec-flow-spec-flow/progress/`, as Herdr's environment sees it. **Not built**
  The listing `exec` builds this path. **Not built**
  Any other move of the folder is unsupported. **Not built**
- **Read only and remote**: the panel writes no copy, and never writes in the spec-flow data folder or a project's profile. **Not built**
  - For a tab in a remote space, the probe, the listing, the profile read and the log read run on the space's `machine`, with `on:`. **Not built**
  - The mod makes no network call of its own. **Not built**
- **Switch state**: the panel reads `.claude/agent-profile.md`, read only, in one folder and never its parents.
  - A shown session's folder is the log's `project`. **Not built**
  - Otherwise it is the probed session file's `cwd`, else the focused Claude pane's `cwd`. **Not built**
  - Else it is the first Claude agent pane's `cwd` in `agents()` order. **Not built**
  - With several agents probed, the session file of the agent first in that same order wins. **Not built**
  - The switch is on only for a line exactly `- Progress log: on`, anywhere, case-sensitive, trailing white space ignored. **Not built**
  - Any other value, no such line or no profile is off. **Not built**
  - While the picker shows, no note shows. **Not built**
  - The checks run in this order:
    1. A session is shown and the switch is off: the log, with the note on top. **Not built**
    2. A session is shown and the switch is on: the log. **Not built**
    3. Candidate logs exist and none has a stage task: the no-stage-task message, with the note above it if the switch is off. **Not built**
    4. No candidate log and the switch is off: the "log off" message, even when the `progress/` folder is missing. **Not built**
    5. No candidate log, the switch is on, and the `progress/` folder is missing: its message. **Not built**
    6. No candidate log, the switch is on, and the `progress/` folder exists: the "no session log yet" message. **Not built**
- **Task state**: the panel builds it from the session's lines in file order.
  - A `task_create` makes a pending task. **Not built**
  - A `task_update` sets only the keys it carries: `status`, `subject`, `metadata`. **Not built**
  - A `metadata` merges into the task's metadata, and a null key is deleted. **Not built**
  - A line the panel cannot place is ignored. **Not built**
  - Examples: an update for an unseen task, a `task_create` with no `task_id`, an unknown key or event, a line that is not JSON. **Not built**
  - A missing key leaves that part blank. **Not built**
  - The panel never guesses a value and never fails on a line. **Not built**
- **Stage task**: a task whose `metadata` has the key `stage`. **Not built**
  - It becomes one at the line that gives it `stage`, and stops at the line that deletes the key. **Not built**
  - Other tasks, and their updates, are ignored. **Not built**
  - A deleted task, and a task that lost `stage`, have no box. **Not built**
  - Both count as deleted for the run test. **Not built**
- **Runs**: a new run starts at the line that makes a task a stage task. **Not built**
  - That holds only after every earlier stage task is completed, deleted or no longer a stage task. **Not built**
  - The panel shows the last run that has boxes, open. **Not built**
  - When every stage task of the newest run was deleted, it is not listed, and the run before it is the last. **Not built**
  - That run is then finished, so it shows no clock. **Not built**
  - A run's start time is the `ts` of the line that made its first stage task. **Not built**
  - Its total time is the wall time from its first `in_progress` to its last `completed`. **Not built**
  - A run lacking either shows no total time. **Not built**
- **Stage box rules**:
  - The round is `metadata.round`, else the "round N" in the subject. **Not built**
  - Skipped means completed with "skipped" in the subject, any case. **Not built**
  - A pending box, a skipped box, and a completed box that never went `in_progress` show no time. **Not built**
  - Elapsed is the sum of the task's `in_progress` spans, so a reopened review counts both spans and not the gap. **Not built**
  - A span starts at a `task_update` that sets `in_progress`, unless the task is already `in_progress`. **Not built**
  - It ends at the next `task_update` that sets another status, `deleted` included, as the contract treats it. **Not built**
  - An open span's time is the mod's own time against the log's `ts`, and never shows below zero. **Not built**
- **Agent rows**:
  - A span starts at `subagent_start` and ends at `subagent_stop`; the events join by `agent_id`. **Not built**
  - An agent with no `subagent_start`, or an `agent_call` with no `agent_id`, is a row of its own, with no start. **Not built**
  - With a start and no stop, the span is open. **Not built**
  - An agent belongs to the run current at its first line, by file order. **Not built**
  - One logged before the first stage task is not shown. **Not built**
  - The box comes from `subagent_start`'s `stamped_task_id`, else `agent_call`'s, as logged. **Not built**
  - The contract's four wrong cases get no correction. **Not built**
  - An agent with no stamp goes to its run's "Other agents". **Not built**
  - So does one whose stamp names no box, a pending box or a skipped box in its run. **Not built**
- **Live**: a session is live while a Herdr agent runs it, on the agent's machine. **Not built**
  - Of several folder-matched logs, the newest by last-write time is live, while the matched agent is open. **Not built**
  - The log's `session_end` line does not decide it. **Not built**
- **Updates and failures**:
  - A local log reloads when `watchFolder` reports a change in the progress folder, which runs the listing `exec` again. **Not built**
  - `watchFolder` takes no machine, so a remote tab reads again every 10 seconds. **Not built**
  - A remote tab also reads again at once when the agent's Herdr status changes. **Not built**
  - While the `progress/` folder is missing, the panel lists again every 10 seconds. **Not built**
  - It starts the watch once the folder exists. **Not built**
  - The clock ticks every few seconds. **Not built**
  - The clock, the remote re-read and the 10-second listing run only while `window()?.visible` is true. **Not built**
  - A failed probe, listing or read keeps the last good view, shows a short error line, and tries again at the next refresh. **Not built**
  - With no good view yet, it shows the error line alone. **Not built**
- **Demo mode**: `herdr-app do spec-flow.demo` toggles it, and made-up data is drawn while it is on. **Not built**
  Its data comes from the mod's code, never from the spec-flow data folder. **Not built**
- **Keys**: none; `keys.json` does not change. **Not built**

## Built from

- `mods/spec-flow/mod.json`: `place: "none"` and a palette entry for `spec-flow.demo`; `place` is a build choice for planning to confirm. **Not built**
  A shown copy waits on `nextCommand()` for the command. **Not built**
- The layout: a block `{ "id": "spec-flow", "type": "block", "content": { "mod": "spec-flow" } }` in `sidebar-right`. **Not built**
  The owner merges this change into the layout by hand, and the mod never edits a layout. **Not built**
  Space-patrol's tab strip adds a mod found in the column as a tab. **Not built**
- `init()` starts nothing while `checking()` is true. **Not built**
- Precondition: two changes land in `~/Code/spec-flow/README.md`, "Progress log", in one spec-flow commit, before this mod's code does. **Not built**
  - One says a `task_update`'s `metadata` holds only the keys that call set, merged as `TaskUpdate` merges, with a null key deleted. **Not built**
  - The other changes the bullet that says the Herdr reader "reads local files only". **Not built**
  - It must say the reader reads the log on the agent's machine, through Herdr, and writes nothing. **Not built**
- The `exec` programs are for the planning step to pick, and each is a planning flag. **Not built**
  - They work on macOS and Linux, since a remote machine may be either. **Not built**
  - Pids, folders and session ids pass to `exec` as arguments, never inside a shell string. **Not built**
- State is in memory only, with no `shared(...)` store. **Not built**
- The panel reloads the log when it starts a watch. **Not built**
- Herdr calls, a build choice for planning to confirm: `agents()`, `focused()`, `panes()`, `terminals()`, `spaces()` for a space's `machine`, `nextCommand()`, `exec`, `readTextFile`, `watchFolder`, `window()`, `theme()`. **Not built**
- Colors come from `theme()`. **Not built**
- The status mark's animation is native (`.spin`, `.frames`); only the clock and the polls use a timer. **Not built**
- `install.sh` copies `mods/spec-flow` into `~/.config/herdr-app/mods/`, as space-patrol's does. **Not built**
- Screenshots and `preview.png` use demo data only, since a log line can hold project text. **Not built**

## Watch out

- `stamped_task_id` is a best guess; the contract names four wrong cases.
- A missing `session_end` does not prove a session is live.
- An agent that crashes leaves no `subagent_stop`, so its open span looks like a running agent.
- `readTextFile` reads one file, and the `herdr` module has no call that lists a folder.
- `terminals()` is typed `Record<string, any>`, so its `foreground.pid` field is untyped; space-patrol reads it in `agents.js`.
- It is not checked whether a remote terminal's `foreground.pid` is a pid on the remote machine.
  Planning or the first coding step checks it.
  Without it, the probe fails and the folder match applies.
- `watchFolder` takes no machine, is shared by every mod with at most 64 at once, and an idle watch can be reclaimed.
- Timers run while the mod is hidden.
  Herdr gives a mod no call that tells whether its tab is the shown one in a stack, so a hidden tab may still tick.
- A plugin's data folder can be missing while the plugin is installed, as with an installed plugin that has not written yet.
- Uninstalling spec-flow deletes the data folder, and a log is never pruned.
- `herdr-app check` runs `init()` for real.
- A mod reached through a symlink is not reloaded: run `./install.sh`.

## Done when

- With the log on and a session at stage 3 of 6, the panel shows six boxes in creation order, the third active with its agents. **Not built**
- The five states (pending, in progress, completed, skipped, "no end recorded") each have a distinct shape mark, and no state shows by color alone. **Not built**
- An `agent_type` or `description` longer than one line is cut to one line. **Not built**
- A review round comes from `metadata.round`, else from the "round N" in the subject. **Not built**
- A stage completed with "skipped" in its subject, in any case, shows as skipped. **Not built**
- A task with no `stage` key has no box and starts no run, and a task given `stage` by an update gets a box from that line. **Not built**
- A task that is deleted, or that loses `stage`, has no box and counts as deleted for the run test. **Not built**
- A stage task made by an update after every earlier one is completed, deleted or no longer a stage task starts a new run. **Not built**
- An update for an unseen task, and a `task_create` with no `task_id`, change nothing. **Not built**
- A `task_update` whose `metadata` sets a key to null deletes that key and keeps the others. **Not built**
- A completed stage folds to one line, and a click shows its agents and another folds it. **Not built**
- A click on a pending, active or skipped box, or on a done box with no agents, does nothing. **Not built**
- A review task completed and reopened shows the sum of both spans, and a renamed round shows the new round. **Not built**
- An `in_progress` update on a task already `in_progress` adds no span. **Not built**
- A span ends at the next status change, `deleted` included. **Not built**
- A stage that is skipped or never went `in_progress` shows no time. **Not built**
- With two stages `in_progress`, both boxes are active and tick. **Not built**
- A running agent in a live session ticks; the same span in a dead session shows "no end recorded". **Not built**
- An `in_progress` box in a dead session shows the time of its closed spans and "no end recorded". **Not built**
- A log `ts` ahead of the mod's clock never shows a negative time. **Not built**
- An agent with no stamp, or a stamp naming no box, a pending box or a skipped box, is in its run's "Other agents". **Not built**
- An agent logged before the first stage task is not shown, and one logged in an earlier run shows under that run. **Not built**
- An `agent_call` with no `agent_id`, or an agent with no `subagent_start`, shows "no start recorded" and no time. **Not built**
- An agent with no `description` shows a row with that part blank. **Not built**
- With a shown session and the switch off, the log shows with the note on top, also for a log over 1 MiB. **Not built**
- Only a line exactly `- Progress log: on` turns the switch on; any other value, case or missing line is off. **Not built**
- With no candidate log and the switch off, the panel names `/spec-flow:progress-log on`, whether or not the `progress/` folder exists. **Not built**
- With the switch on and no candidate log, a missing `progress/` folder and an existing one show their own messages. **Not built**
- With the log just turned on and no `progress/` folder yet, the first log line shows within 10 seconds. **Not built**
- With candidate logs that all lack a stage task, or whose stage tasks were all deleted, the panel shows the no-stage-task message, with the note above it if the switch is off. **Not built**
- That message reads such as "No spec-flow run in this session", and a tab with only non-Claude agents shows "No spec-flow log for this agent". **Not built**
- With candidate logs and none with a stage task, the profile is read in the probed session file's `cwd`, else the focused Claude pane's `cwd`, else the first Claude agent pane's `cwd`, never a parent. **Not built**
- With no candidate log, the profile is read in the same order. **Not built**
- A tab with two Claude agents has both probed, and a probe that fails adds that agent's folder-match logs. **Not built**
- Only `${CLAUDE_CONFIG_DIR:-$HOME/.claude}` is searched for session files, and an agent with another config folder is found by the folder match. **Not built**
- The log folder is built from `${CLAUDE_CODE_PLUGIN_CACHE_DIR:-~/.claude/plugins}`. **Not built**
- A pane `cwd` that is a subfolder of a log's `project` does not match it. **Not built**
- Two candidates with a stage task show the picker, newest first, each row with its folder name, last-write time and stage subject. **Not built**
- One candidate with a stage task shows that session at once, with no picker and no control. **Not built**
- A click on a picker row shows that session, and the control opens the picker again until the tab's agents change. **Not built**
- While the picker shows, no switch note shows. **Not built**
- A tab with only non-Claude agents, or with no agent, shows its message. **Not built**
- A log over 1 MiB shows an error line in place of its run, counts as a picker candidate with an error row, and the folder match still finds it. **Not built**
- The panel reads in full only probed or folder-matched logs, and reads a file again only when its size or time changed. **Not built**
- With two folder-matched logs and the agent open, the newer ticks and the older shows "no end recorded". **Not built**
- When every stage task of the newest run was deleted, the run before it shows open with no clock, and the deleted run is not listed. **Not built**
- An earlier run folds to one line with its start time, stage count without deleted tasks, and total time, and a click shows its boxes and its "Other agents" group. **Not built**
- A run lacking an `in_progress` or a `completed` line shows no total time. **Not built**
- A new log line changes the panel with no manual reload. **Not built**
- A failed probe, listing or read keeps the last good view with an error line and retries at the next refresh. **Not built**
- A failure on the first load shows the error line alone. **Not built**
- In a remote space's tab, the panel shows that machine's session, reads again within 10 seconds, and at once on a status change. **Not built**
- While Herdr's window is hidden, the clock does not tick and a remote tab does not read again. **Not built**
- After the owner merges the layout block, the panel is a tab in `sidebar-right`. **Not built**
- The panel has no key, and `keys.json` does not change. **Not built**
- The `exec` programs work on macOS and Linux, and pids, folders and session ids reach them as arguments, never inside a shell string. **Not built**
- The contract in `~/Code/spec-flow/README.md` has both precondition changes before this mod's code lands. **Not built**
- `herdr-app do spec-flow.demo` shows demo data, and again hides it. **Not built**
- No file in the spec-flow data folder or a project's profile changes while the panel runs. **Not built**
- `./install.sh` then `herdr-app check ~/.config/herdr-app/mods/spec-flow` passes. **Not built**
