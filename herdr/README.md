# Spec Flow

A side panel for the [Herdr](https://herdr.dev) app.
It follows the active tab and shows where that tab's [spec-flow](../README.md) run is.
It reads spec-flow's progress log.
The panel writes nothing, and the board stores its cards in Herdr's shared store.

The mod also has a [board](#the-board) tab, which holds upcoming features as cards.

![Spec Flow](preview.png)

The picture shows the board and the panel, with demo data.

## Features

- **Stage boxes.**
  Each stage task of the run with no `metadata.step` is one box, in the order the tasks were made.
  The tasks that share one `metadata.step` show as one box, which is in progress until all its tasks are done.
  A late task of a step joins that box.
  A box shows a status mark, the subject, the work time and the review round.
  The work time leaves out the waits on the owner.
  A status is a shape, never only a color:
  a hollow ring is pending, a triangle is in progress, a check is done, a dash is skipped,
  and a square means the log has no end for that step.
  An open span ticks while the session is live.
  In a session that is not live, the box says `no end recorded` and shows only the time of its closed spans.
- **Waiting time.**
  A switch in the panel's footer, off at the start, shows a second figure in each stage box that has waits.
  The box then reads, for example, `49m 12s` over `waiting 2h 25m`.
  The switch is not stored, so a reload sets it off.
- **Open board button.**
  An icon at the bottom left of the panel shows the space's [board](#the-board) tab, or opens one.
  When the panel is open as an overlay, the button closes it first.
- **Agents.**
  A box that is in progress lists its agents: the agent type, what it was asked to do and how long it ran.
  A running agent in a live session ticks and says `running`.
  An agent that Claude resumes shows one row in each box where it worked, in any run, with only that box's time.
  An agent with no stage box goes under `Other agents`.
- **Folding.**
  A done box folds to its header.
  A click shows its agents, and another click folds it.
  Nothing is stored: a reload folds every box again.
- **Earlier runs.**
  Each finished run folds to one line under the current run, newest first.
  The line shows the start time, the stage count and the total time.
  A click shows that run's boxes.
- **Follows the active box.**
  When the log grows, the list scrolls by the least it can to show the first active box.
  If you scroll or fold a box yourself, it stops, until a new box turns active.
  It starts again on a change of session, tab or agent, and when the list comes back after the picker or a message.
- **Several sessions.**
  A tab can match more than one session log.
  With two or more, the picker shows first, newest first, until you choose one.
  Then `Sessions N` opens it again, and `Close` or Escape leaves it.
  The panel finds a tab's session from the agent's process, and falls back to the folder the agent runs in.
- **Clear messages.**
  When there is nothing to show, the panel says why:
  the log is off, there is no progress folder or log yet, there is no spec-flow run,
  the agent is not a Claude or Vibe agent, or the tab has no agent.
  When the log is off but a session log exists, the panel shows that log with a note on top.
  When a read fails, an error line says so and the last good view stays.
  A log over 1 MiB is not read, and the panel says so.
- **Spaces on another machine.**
  The panel reads the log on the agent's machine, through Herdr.
  It reads again every 10 seconds there.
- **LCARS look.**
  In a layout with [Space Patrol](https://github.com/mkrus/herdr-space-patrol)'s LCARS look, the panel takes it too.
  Stage boxes become colored frames with the title in the top bar, and buttons become pills.
  The `Open board` button is the exception: it stays a plain icon.
  Text is in Antonio and in color, with subjects and agent types in capitals.
- **Light and dark.**
  Colors come from Herdr's theme.
  Each stage box, agent row and button has an accessibility label.
- **Demo mode.**
  `herdr-app do spec-flow.demo` shows made-up data, and again hides it.
  `herdr-app do spec-flow.demoN` shows scenario N, from 1 up.
  The data comes from the mod's code, never from your logs.

The panel shows only what the log holds: subjects, agent types, descriptions and folder names.
It does not show tokens, cost or a gantt chart.

## The board

- **A tab of its own.**
  `Spec flow board` in the command palette opens a Herdr tab with six columns:
  `Backlog`, `Planning`, `Planned`, `Building`, `Built` and `Done`.
  A space has one board tab.
- **Cards.**
  `Add card…` puts a card in `Backlog`, with a title, a description and a folder.
  `This space` shows the cards of the space's folder and below, and `All` shows the others.
  The pencil button of a card with no session, or `Edit` in the menu, edits it.
  Outside `Backlog`, only the description can be changed.
  The menu also reorders or deletes in `Backlog`, and moves back or removes elsewhere.
  `Clear Done` clears the Done cards.
  Cards are kept in Herdr's shared store, on this Mac.
  A remote folder is typed as a full path.
- **Plan.**
  `Plan` starts a Claude session in a new background tab, which runs `/spec-flow:feature` with the card's text.
  It uses the Claude command and settings that space-patrol has for the space.
- **Build.**
  `Build` in `Planned` runs `/spec-flow:build` in the card's session.
  Before it types into a live session, it warns that unsent text there is sent along.
  A busy session gets nothing.
  With no live session, it offers to resume the session or to start a new one.
  A card with no session starts a new one.
- **Land.**
  `Land…` in `Built` asks first, then types `/spec-flow:land` into the card's live session.
  A busy session gets nothing.
  With no live session, it runs the command in a new background tab in the main checkout.
  Land merges and pushes, and the board cannot undo it.
  A new land tab keeps the card at `landing` until the log has the land, and `Show land session` shows the session.
  A typed land shows `landing` while the session works.
  With the log off, or with no branch in the log, `land` asks for the branch, and the card moves to `Done` at once.
- **Following a run.**
  A card follows spec-flow's progress log to the right column, and the log only moves it forward.
  It shows its agent's state as a shape and a word.
  A click shows its session, or offers to resume an ended one.
  A failed launch puts the card back and says why.
  A card with a live session or an open land session cannot be removed, moved back or deleted.
  When the board cannot tell whether the session runs, it says so and asks first.
- **Runs with no card.**
  Runs of the last 7 days with no card are listed below the columns, and `Add…` makes a card of one.
- **Log off.**
  `Plan` and `Build` still start their sessions.
  `Mark planned` and `Mark built` move a card by hand.
- **Needs.**
  `Build`, and the moves to `Built` and `Done`, need spec-flow 0.10.0 or later.
  It has the build skill, and logs the branch, the build end and the land.
- **Not built yet.**
  Dragging cards, filling a card from a GitHub issue, and a button that opens a run's gantt page.

## Install

1. Clone [spec-flow](https://github.com/mkrus/spec-flow) and run `./herdr/install.sh`.
   It copies `mods/spec-flow` into `~/.config/herdr-app/mods/`.
   Run it again to update.
   It needs `rsync`, and it honors `HERDR_APP_HOME` if you moved Herdr's folder.
2. Turn on spec-flow's progress log.
   The panel reads it from `plugins/data/spec-flow-spec-flow/progress/` in each Claude config folder.
   The config folders are `~/.claude`, each `~/.claude-*` folder, and `CLAUDE_CONFIG_DIR` if Herdr's environment sets it.
   If `CLAUDE_CODE_PLUGIN_CACHE_DIR` is set, the folder is under that root instead.
   The log is off by default.
   In a project, run `/spec-flow:progress-log on`.
   That sets the line `- Progress log: on` in the project's `.spec-flow/agent-profile.md`, or `.claude/agent-profile.md` when that file is absent.
   With the log off, the panel says so and shows how to turn it on.
   For Mistral Vibe, the panel reads `plugin-data/*/spec-flow/progress/` in `VIBE_HOME`, or in `~/.vibe`.
   The board starts and follows Claude sessions only.
3. Open the panel.
   Choose `Spec flow` in the command palette, or run `herdr-app do mod.open --name spec-flow`.
   It opens over the window, in any layout.
   Choose it again to close it.
   The palette also lists `Spec flow board`, which opens the board tab in the current space,
   and `Spec flow demo mode`, which toggles the demo data.

## Other placements

- **Right sidebar of [herdr-space-patrol](https://github.com/mkrus/herdr-space-patrol).**
  Use a copy of a layout in `~/.config/herdr-app/layouts/`, since Herdr replaces a shipped layout at start.
  Add the block below to the `children` of the `sidebar-right` column, or of its `sidebar-right-tabs` stack.
  With space-patrol's setting "Right sidebar panels in tabs" on, the block joins the tabs.
  With it off, the column shows its panels as rows.
- **Any personal layout.**
  Put the block in a row or a column, or as a child of a stack with `"header": "tabs"`.

```json
{ "id": "spec-flow", "type": "block", "title": "Spec flow", "size": { "weight": 1 }, "content": { "mod": "spec-flow" } }
```

The mod has no keys, so `keys.json` does not change.

## Notes

- The log's contract is in the spec-flow README, ["Progress log"](../README.md#progress-log).
- The panel never writes in spec-flow's data folder or in a project's profile.
- `RECIPE.md` holds the full rules for what shows and how it behaves.
