# Spec Flow

A side panel that follows the active Herdr tab and shows where its spec-flow run is.
It reads spec-flow's progress log: one box per step, or per stage task with no step, with status, review round and work time.
The tasks of one step share a box, as "Step boxes" says.
The active box lists its agents with their run time.
It reads the progress log, Claude Code's session files and the project's profile, and looks up the agent's process.
It writes nothing.
The board is the exception: it stores its cards.
Its chart button writes a chart page. **Not built**

The mod also has a board, which holds upcoming features as cards.
The board starts their planning and their build, and resumes their sessions.
It also starts their land.
The board's rules stand under "The board" in each section below.

The log's contract is `~/Code/spec-flow/README.md`, "Progress log".
"What you see" says what shows.
"How it behaves" says how that is decided.

## What you see

- **Placement**: a mod panel, as a tab of the stack `sidebar-right-tabs` in the `sidebar-right` column, beside space-patrol's other tabs.
  - The tab has the title `Spec flow` and a checklist icon.
  - The command palette lists `Spec flow`, which opens the panel as an overlay in any layout.
    Choosing it again closes the overlay.
- **Fixed rows** above the list:
  - They do not scroll with the list.
  - The order is the note, then an error line over a good view, then the `Sessions` control.
    With the waiting toggle showing, it comes first, as "Waiting toggle" says.
  - Together they take at most 40% of the panel's height.
    With no toggle, they scroll inside the 40%.
    With the toggle, it never scrolls, and the others scroll in what it leaves of the 40%.
  - The waiting toggle sits in the footer row, so it is not a fixed row and does not count toward the 40%. **Not built**
    The note, the error line and `Sessions` then scroll inside the 40% in every case. **Not built**
    This replaces the lines above on a showing toggle. **Not built**
- **Footer row**: a row at the bottom of the panel, below the list, that does not scroll with it. **Not built**
  - It shows in every state of the panel, also with a message, the picker or an error line alone. **Not built**
  - At the left is the `Open board` button, which always shows. **Not built**
  - At the right is the waiting toggle, which shows only when stage boxes show. **Not built**
  - A 1 px `border` line runs along its top, also in the LCARS look. **Not built**
  - The button and the toggle are each 36 px high, except as "Waiting toggle" says for the LCARS look. **Not built**
  - In a narrow panel the text `Waiting time` first wraps to two lines. **Not built**
  - When the panel is narrower still, the toggle moves to a line above the button. **Not built**
  - The button stays at the bottom left at every width. **Not built**
  - Under a width of about 114 px the text is clipped, and the switch stays whole. **Not built**
- **Open board button**: an icon with no text, in the plain style of the header buttons of space-patrol's panel. **Not built**
  - Its icon shows kanban columns. **Not built**
    It is a board with a frame around its columns, 16 px in size. **Not built**
  - Its name and its tooltip are `Open board`. **Not built**
  - At rest the button has no border and no fill, and the icon is `dim`. **Not built**
    On hover it is `foreground`, on a `hover` fill. **Not built**
  - It has a target of at least 28 px, and the panel's focus ring on keyboard focus. **Not built**
  - The hover fill is 28 px in size. **Not built**
  - A pressed button has the `selected` fill in the same size, and a `foreground` icon. **Not built**
  - It looks this way in the LCARS look too. **Not built**
- **Stage box**, one per step, or per stage task with no `step`, in the order the tasks were created, which is the run's step order.
  Tasks that share a `step` show as one box, as "Step box" says.
  - It shows, left to right: a status mark, the subject, the time, and a chevron if the box can fold.
  - With the waiting toggle on, the box may add a waiting figure, as "Waiting figure" says.
  - The time slot shows the box's work time, as "Waiting time" says.
  - A box with a waiting figure has a two-line time column.
    The work time is first, in the time slot's own style.
    So its subject is narrower, and the box may be taller.
  - The time slot shows the word `skipped` for a skipped box.
  - The round shows as `round N` on its own line under the subject, in every state.
  - A subject wraps to a second line, then is cut.
  - A past review round has no box of its own, since the contract keeps one task per review stage.
- **Step box**: the stage tasks of one run that share one `metadata.step` show as one stage box.
  - A task with no `step` keeps its own box.
  - The box has the look, marks, time slot, waiting figure, round line and chevron of a stage box.
  - Its status, subject, round, time, place and agents follow "Step boxes" under "How it behaves".
  - Its agents show as one list, ordered by start time, with no heading for a task.
  - A step of one task follows the "Step boxes" rules like any step.
    In the common case it looks as it does today.
    It differs when the task is set back to `pending` after it ran: the box stays in progress, not pending.
    It also differs for a stamp to that task while it is pending but has run: the agent shows in the box.
    It also differs when it has no `review` task: it shows no round line, even when its subject or `metadata.round` has a round.
- **Marks**, one shape for each state, with a color role:
  - A status is a shape, never only a color.
  - Pending: a hollow ring, `idle`.
  - In progress: a solid triangle pointing right, `working`, static and never animated.
  - Completed: a check, `done`.
  - Skipped: a dash, `idle`.
  - No end recorded: a solid square, `blocked`.
  - An error line and an over-limit log: a warning triangle, an outline triangle with a bar, `blocked`.
- **Box look**:
  - An active box in a live session has a 1 px `accent` edge.
  - A box with no end recorded, in a session that is not live, has the plain `border` edge.
  - An active box's subject is bold in `foreground`.
  - A done box's subject is regular in `foreground`.
  - A pending or skipped box's subject is regular in `muted`.
  - A box with no end recorded uses the style of its status before the span opened: regular `foreground` with closed spans, else regular `muted`.
- **Open span**: a ticking work time while the session is live.
  - Otherwise the line `no end recorded` shows under the subject, with no clock.
  - With closed spans, the time slot shows their work time.
  - With none, the slot stays empty.
  - The ticking work time stops during an open wait, as "Waiting time" says.
  - With a round too, the line `round N` comes first, then `no end recorded`.
- **LCARS look**: the panel follows the LCARS look of the shown layout.
  - The layout has the look when a block in `layout()` has mod `space-patrol` and `props.look` `"lcars"`.
    A switch of layout changes the look at once, or at the next 1 s check.
  - Colors are still `theme()` names, so they come from the layout's theme.
  - A stage box is an elbow frame in a status color: `accent` in progress, `ansi6` done,
    `ansi5` pending or skipped, `blocked` with no end.
  - The mark and the subject stand in a gap of the top bar, with no fill behind them.
    A `no end recorded` line stands under the subject.
    The review round is in the left end of the top bar, as `R2`, right aligned at one place in every box.
  - A box that shows agents wraps its subject to two lines, then cuts it.
    A box that shows none has one line, with an ellipsis.
  - The time is in the top bar's end cap, right of the subject.
    With a waiting figure, the cap reads `WAITING <time> · <work time>`.
  - The left end of the top bar shows `▼` for an open box and `▶` for a folded one.
    A click anywhere on the top bar folds or opens the box.
    Hover dims the top bar, with no fill behind the title.
  - A box that shows agents has a spine and a foot around them.
  - An earlier run is a card with an `ansi4` spine.
    A picker row is one too, with an `accent` spine for the current session.
  - `Sessions N` and `Close` are `accent` pills.
  - `Other agents`, `Earlier runs`, `Choose a session`, a message's title and the pills are in Antonio, in capitals.
    The headings and titles are `accent`.
  - All text is in Antonio, 2 px larger than in the standard look.
    The command `/spec-flow:progress-log on` keeps its monospace font.
  - Box subjects, agent types, and the folder and subject of a picker row are in capitals.
    Other text keeps its case.
  - A subject has its frame's color, and an agent type is `ansi5`.
    Agent times are `ansi11`.
  - Antonio ships with Space Patrol.
- **Waiting toggle**: a control at the top of the panel that shows or hides the waiting time of the stage boxes.
  - It is off by default, so the waiting time is hidden.
  - It shows whenever stage boxes show, also when the log has no wait lines.
  - It does not show when no box shows, as with a message, the picker or an error line alone.
  - It is a switch with the text `Waiting time`, in sentence case and in `muted`.
  - The text and the switch sit together, right aligned in the row.
  - The row has no frame and no fill at rest.
  - Its state shows by the knob side and the fill of the switch, never only as a color, and with no `On` or `Off` word.
    Off: the knob at the left, on an empty track.
    On: the knob at the right, on an `accent` fill.
  - The whole row is the target.
    It takes the `hover` fill on hover, the `selected` fill when pressed, and the panel's focus ring on keyboard focus.
  - It is the first fixed row, in its own row at every size, never sharing the `Sessions` row.
    It never scrolls, and its height counts toward the 40% of "Fixed rows".
  - The state is kept in memory only, so a reload sets it back to hidden.
  - It changes only the waiting figure of a box, never the box's main time.
  - It sits in the footer row, right aligned. **Not built**
    This replaces the lines above on its place at the top, its own row, the first fixed row and the 40%. **Not built**
    Its target is the text and the switch, not the whole row. **Not built**
    The text and the switch take the `hover` fill, the `selected` fill when pressed, and the panel's focus ring. **Not built**
    This replaces the lines above on the whole row as the target. **Not built**
    When it shows, its text and switch, its colors and its kept state stay as above. **Not built**
    In the LCARS look each line of its text is 18 px high. **Not built**
    So with two lines the toggle grows to 44 px high. **Not built**
- **Waiting figure**: with the toggle on, a stage box with counted waits adds a second figure for its waiting time.
  - It sits in the box's time column, under the work time.
  - It is the word `waiting` and the time, as `waiting 2h 25m`.
    The word is in `muted`, and the time is in `foreground`, bold.
  - At large text and in a narrow panel, a subject can cut mid-word, an accepted cost.
  - The figure uses the time format of "Times".
  - A pending or skipped box has no time, so it has no waiting figure.
  - A box shows no waiting figure when its waiting time, before rounding, is less than 1 second, or when it is blank.
    A box with no counted waits has a waiting time of 0, so it shows none.
  - Agent rows and the earlier-run totals keep their time as it is, with the waits in it.
  - The stage boxes of an earlier run, once opened, follow the same rules as the current run's boxes.
    They show the work time as the main time, and the waiting figure when the toggle is on.
    The earlier-run line's total stays wall time.
- **Active box**: each `in_progress` box lists its agents under its subject, one row each.
  - An active box with no agents shows its header only.
  - A row shows `agent_type` in a monospace font on one line, the `description` below it, and the time at the right.
  - A `description` wraps to a second line, then is cut.
  - A row with no `description` shows its `agent_type` and its time only.
  - A running agent in a live session shows its ticking time and, below it, the word `running`.
  - A row with no start shows `no start recorded`, with no run time and no clock.
  - An agent with no stop in a session that is not live shows the line `no end recorded` and the time of its closed spans, none when it has none.
- **Done box**: a completed box that is not skipped, folded to its header, where the subject may use two lines and the round shows under it.
  - A click shows its agents, and another click folds it. **Not built**
  - A click on a pending, active or skipped box does nothing, and nor does a click on a done box with no agents. **Not built**
  - The chevron points right when the box is closed and down when it is open, in `foreground`, never weaker than `muted`.
  - A done box with no agents shows no chevron and is not a tab stop. **Not built**
  - A hovered foldable header takes the `hover` role as its background, and its text keeps its colors. **Not built**
- **Other agents**: a group after a run's stage boxes, with the label `Other agents` in 12 px, weight 600, `muted`, with no uppercase and no letter-spacing.
- **Finished runs**: each earlier run folds to one line under the current run, newest first by start time.
  - A run with a blank start time keeps its place in the log among the other runs, and the runs with a start time sort newest first around it.
  - A group label `Earlier runs`, in the style of `Other agents`, stands above the lines.
  - A line shows a clock glyph with the start time, then the stage count (`4 stages`, `1 stage`).
  - A blank start time leaves out the glyph and the time.
  - The count leaves out deleted tasks.
  - The line also shows the total time, and a chevron at the right.
  - A run with no total time shows its start time and its stage count only.
  - When a line is full, the stage count drops first. **Not built**
  - The start time and the total are never cut. **Not built**
  - When the line is still too long, it takes two lines, the start time above and the total below. **Not built**
  - A hovered line takes the `hover` role as its background. **Not built**
  - A click shows the run's stage boxes, folded like done boxes, and its "Other agents" group. **Not built**
  - Another click folds it. **Not built**
- **Nothing is stored**: a reload folds every box and every finished run. **Not built**
  This is the panel's rule: the board stores its cards.
- **Times**:
  - An elapsed time is rounded down.
  - It shows `0s` under one second, and `41s` under a minute.
  - It shows `4m 12s` under an hour, with a leading zero on the seconds (`3m 02s`).
  - It shows `1h 08m` from an hour, with a leading zero on the minutes.
  - It shows `1d 02h` from 24 hours, with a leading zero on the hours.
  - A run's start time uses 24-hour time in the local time zone of the Mac running Herdr, also for a remote space.
  - It is the time alone (`11:20`) if the run began today.
  - It is the day, month and time (`8 Dec 14:05`) if it began earlier this year.
  - It adds the year (`8 Dec 2025 14:05`) in an earlier year.
  - A picker row's age is the time since the last write, rounded down.
  - It shows `<1m ago` under 1 minute, `Nm ago` under 1 hour, `Nh ago` under 24 hours, and `Nd ago` from 24 hours.
- **Picker**: a list of sessions, with the heading `Choose a session`.
  - A row shows the project folder name in bold with the age at the right, and the cleaned stage subject on a second line.
  - The subject stays on one line and is cut, so that rows have equal heights.
  - The row of the session now shown has the word `current` at the right end of its second line, in `muted`.
  - An over-limit row shows the warning triangle, the folder name and the age.
  - It also shows the text `This log is over 1 MiB, so it is not shown.`, which wraps and is never cut. **Not built**
  - A click on a row shows that session. **Not built**
  - A click on an over-limit row shows its error line alone. **Not built**
  - The heading row has a `Close` text button at the right, labeled `Close the session list`. **Not built**
  - `Close`, or `Escape` while the panel has keyboard focus, shows the view that was there before the picker opened. **Not built**
  - When the picker is the first view and nothing was chosen yet, `Close` is hidden and `Escape` does nothing. **Not built**
  - The choice is kept in memory for that tab until the tab's agents change, and not across reloads. **Not built**
- **Sessions control**: the text `Sessions`, an up-down chevron glyph before it, and the number of candidates (`Sessions 3`).
  - It opens the picker again, has the label `Sessions, N candidates, choose another`, and sits in the fixed rows. **Not built**
  - While the picker shows, the heading row replaces it.
  - An error line still shows above the heading row.
- **Note on top**: the text `Log is off: /spec-flow:progress-log on`, above the log or a message.
  - It has no fill, a 1 px `border` edge and an 8 px radius like the boxes, so it does not read as a control.
  - It is one line at normal width, and wraps to more lines at large text or in a narrow panel. **Not built**
- **Messages**, one text for each case that "Switch state" and "Which agent" name:
  - A message is centered: a speech-bubble glyph in `muted`, a bold title, and a help line in `muted`.
  - It has no spinner and no animation.
  - Log off: `The progress log is off` / `Turn it on with /spec-flow:progress-log on`, with no period after the command.
  - The `progress/` folder missing: `No progress folder` / `Not installed, data folder gone, or nothing logged yet.`
  - No session log: `No log for this session yet` / `The panel shows it when spec-flow logs its first line.`
  - No stage task: `No spec-flow run in this session` / `Start a spec-flow stage and it shows here.`
  - Only non-Claude agents: `No spec-flow log for this agent` / `Spec flow reads the logs of Claude agents.`
  - No agent in the tab: `No agent in this tab` / `Open a Claude agent in this tab to see its run.`
  - First load, before the probe returns: `Looking for this agent's log` / `The panel shows the run when it finds the session.`
  - The first-load message has no loading cue beyond its words.
- **Error line**: a strip with a 1 px `blocked` border, a 6 px radius, and a `surface` fill.
  - It has 12 px `foreground` text, and a 14 px warning triangle at the left.
  - Over a good view it reads `Could not read the log. This view may be old. Trying again.`
  - With no good view it reads `Could not read the log. Trying again.`
  - With no good view it shows alone, as the same strip at the top of the list area.
  - It is then not a fixed row and not a centered message.
  - It clears at the next good read. **Not built**
  - A log over the limit, shown alone, reads `This log is over 1 MiB, so it is not shown.`
- **The command** `/spec-flow:progress-log on`, in the note and in the log-off message, is plain 12 px monospace text with no chip.
  - It is never ellipsized. **Not built**
  - It is one no-wrap element. **Not built**
  - If it does not fit the line it moves whole to its own line. **Not built**
  - Only if it is still too wide does it wrap at its space. **Not built**
- **Text shown**: only a subject, an `agent_type` and a `description`, plus the folder name and a stage subject in the picker.
- **Accessibility**:
  - Each stage box, agent row, earlier-run line and button has an `accessibility_label`. **Not built**
  - It holds, in order: the full text (the cleaned subject), the state, the round, and the time. **Not built**
  - The states are `pending`, `in progress`, `completed`, `skipped`, `no end recorded`, and for an agent `running` or `no start recorded`. **Not built**
  - An earlier-run line's label starts with `Earlier run`, as in `Earlier run, started 11:20, 4 stages, 18 minutes 40 seconds`. **Not built**
  - A time in a label is spelled out with no leading zeros, singular and plural forms, and a zero part left out. **Not built**
  - Examples: `0 seconds`, `1 hour 8 minutes`, `4 minutes 2 seconds`, `1 minute 14 seconds`, `1 day 2 hours`. **Not built**
  - `1h 00m` reads `1 hour`, and `3m 00s` reads `3 minutes`. **Not built**
  - A stage box's label speaks the figures the box shows: its work time, then, when the waiting figure shows, its waiting time.
  - The waiting time follows the work time after a comma, in the label's spelled-out form, with the word `waiting` before it.
    Example: `49 minutes, waiting 2 hours 25 minutes`.
  - With the toggle off, the label holds no waiting time.
  - The waiting toggle's `accessibility_label` is `Waiting time, on` when the figures show, and `Waiting time, off` when they are hidden.
    It keeps these words even if the kit's switch also announces its state.
  - The label of a cut line holds the full text. **Not built**
  - Each foldable header, earlier-run line, picker row, `Sessions` and `Close` is a tab stop, and Enter or Space acts on it. **Not built**
  - The waiting toggle is a tab stop too, and Enter or Space changes it.
  - Pending, active and skipped boxes and agent rows are not tab stops. **Not built**
  - A focused control has a 2 px ring in `foreground`, 2 px outside the control. **Not built**
  - A mark and a chevron keep their 100% size (14 px and 12 px) when the text is larger. **Not built**
  - The row grows with the text. **Not built**
  - A control with text on screen, such as `Sessions` or `Close`, never becomes an icon alone, and its target is at least 28 px high. **Not built**
    The waiting toggle is the one exception: under a width of about 114 px its text is clipped, and only the switch shows. **Not built**
    Its `accessibility_label` stays. **Not built**
  - The board's edit, session and menu controls are icon buttons by design, with no text to lose.
  - The panel's `Open board` button is an icon button by design too. **Not built**
    It is a tab stop, its `accessibility_label` is `Open board`, and Enter or Space acts on it. **Not built**
  - In the footer row, Tab goes from the `Open board` button to the toggle, also when the toggle is on the line above. **Not built**
  - The chart control is one too. **Not built**
- **Not shown**: tokens, cost, kanban, gantt, and any other view.
  This is the panel's rule: the board is a kanban view.
  Its chart button opens a gantt page. **Not built**

### The board

- **Board tab**: the board is a Herdr tab of its own, drawn by the spec-flow mod, and the side panel stays.
  It is not a tab of the side panel.
- **Columns**: `Backlog`, `Planning`, `Planned`, `Building`, `Built` and `Done`, in that order.
- **Card**: one upcoming feature, with a title, a description and its own project folder.
- **Adding**: the owner adds a card to `Backlog` with a title and a description.
  A title is required: with none, the add button is off, and the dialog says `Enter a title to add the card.`
- **Backlog cards** can be edited, reordered, and deleted after a confirm.
  The editor changes the title, which stays required, the description and the folder.
- **Done cards** stay until the owner clears them with the `Clear Done` button, which asks for no confirm.
- **Removing**: a card outside `Backlog` can be removed, after a confirm.
  A card with a live session cannot be removed.
  When the board cannot tell whether the session runs, it can still be removed or moved back, after a confirm.
  The confirm says that the session may still run, so a machine that is gone locks no card.
  It cannot tell during the first load, for an unreachable machine, after a failed check, or when an agent there has no known session.
  `Move back to …` asks for that confirm only then, and `Delete card` says the same for a `Backlog` card.
  Each of these confirms checks the session again before it acts, and does nothing to a card with a live one.
  The run of a removed or cleared card does not come back as `not on the board`.
- **Not on the board**: the board lists each run of the last 7 days that has no card as `not on the board`, with an `Add` button.
- **Starting**: a card that moved for new work shows `starting` until the log confirms it.
- **Landing**: a card whose land was confirmed shows `landing` in `Built`.
  - With a new land tab, it shows until the log has the land event.
  - With a typed land, it shows while the session that took the command works.
    A reload of the board forgets it.
- **Palette**: the command palette lists `Spec flow board`, which opens the board tab in the current space.
  When that space has a board tab, choosing it again shows that tab and opens no second one.
- **Panel button**: the panel's `Open board` button shows the space's board tab too, as "Open board" under "How it behaves" says. **Not built**
- **Agent state**: a card shows the state of its agent as a shape, never only a color.
- **Card click**: a click on a card shows its session.
  - When the session has ended, the click offers to resume it.
  - A card stands for its latest session, also when an older one still runs.
  - A card with no session opens the card editor.
  - Outside `Backlog`, the card editor changes only the description.
- **Chart button**: a card with a run has a button that opens the run's gantt page in the browser. **Not built**
- **Buttons and keys**: every drag also has a button and a keyboard path. **Not built**
- **Columns layout**: the six columns stand side by side, and the board scrolls sideways when they do not fit.
  A drag near an edge scrolls them. **Not built**
  The columns grow with the text size.
  The whole board scrolls up and down, and no column scrolls on its own.
- **Column header**: each shows its name and its card count.
  The `Done` header holds `Clear Done`, which clears the Done cards that the column shows.
  It shows while the column has cards.
- **Toolbar**: `This space` and `All` choose the view, and `Add card…` adds a card.
- **A card** shows its title and its project.
  A remote project shows as `name on machine`.
  It also shows its agent state, and its log-off notice.
  It shows `starting`, and a launch error with `Dismiss`.
  It also shows `busy` or `needs you`, `landing` and its land session.
  It shows its issue lookup and chart notices. **Not built**
- **Card controls**: the edit control is a small icon button.
  The session control is too.
  The chart control is too. **Not built**
  - Each card has one that edits a card with no session.
  - On a card with a live session, it shows it instead.
  - On a card with an ended session, it resumes it instead.
  - Each has a target of at least 28 px, a tooltip, and an accessible name with the card title.
  - The card menu button, `⋯`, is an icon button by the same rules.
  - The move button stands at the left of the card's action row, and the icons at the right.
- **Drag threshold**: a move of 4 px or more starts a drag, and less is a click. **Not built**
- **Card menu**: it holds edit, and delete or remove.
  - It also holds show, for a card with a live session.
  - It also holds resume, for a card whose session ended.
  - A `Backlog` card has `Move up` and `Move down`.
  - A card has `Move back to …` for each earlier column.
  - An item that is refused is dimmed and says why, as `(session is live)`.
  - With a land session open, the reason is `(land session is open)`.
- **Move button**: `Plan` in `Backlog`.
  `Build` in `Planned`.
  It is not shown while a launch of the card waits for its session.
  `Land…` in `Built`.
  - With the log off, the moves that the owner makes by hand read `Mark planned` and `Mark built`.
  - After a launch with no session, `Show tab` takes its place while the launch's tab is open.
  - After a land launch with no session, `Show land tab` does.
- **Land session**: while a card's land session is open, the card shows its state on a line of its own.
  `Show land session`, on the card and in the menu, shows that session.
  The line reads `land session: <agent word>`, and it shows once the session appears.
  `Show tab` is a text button, so it does not look like `Show session`.
  `Show land session` and `Show land tab` are text buttons too.
- **Agent words**: `working`, `waiting`, `finished`, `idle`, `session ended`, `state unknown` and `no session`.
  Each stands with its mark, and `finished` is Herdr's `done`, so it does not read as the column.
  `waiting` is Herdr's `blocked`.
- **Cut text**: a title wraps at words, and a word wider than the column is cut.
  Its tooltip and accessible name give it all.
- **Tab stops and focus**: a card is no tab stop, since its buttons do what a click does.
  After a move or an add, focus goes to the card's first button in its new column.
- **Not on the board, shown**: the list sits below the columns and scrolls with the board.
  - Its heading reads `Not on the board` with the number of runs.
  - Each row shows the run's title, its project, its column, its age and its agent state, then `Add…`.
  - The age counts from the run's last log write.
  - A remote project shows as `name on machine`.
  - The runs stand newest first.
  - The list shows three runs and `Show all N`, and `Show 3` folds it again.
  - `Hide` leaves one row at the bottom, with the heading and `Show`.
  - The list starts open.
  - `Hide` is not stored, and lasts while the board tab is open.
- **Keyboard order**: `This space`, `All` and `Add card…` come first, then a banner's button.
  - The columns follow from left to right, each from top to bottom.
  - In a card, `Show land session` comes first, then the move button, the session or edit icon, and the menu.
  - The chart icon stands between the session or edit icon and the menu. **Not built**
  - The list comes last: `Hide` or `Show`, each `Add…`, then `Show all N` or `Show 3`.
- **Dialogs**: in the add dialog, focus starts on `Cancel`, and `Escape` closes it.
  - The card editor and the delete, remove and move back confirms do the same.
  - So do the build dialog and the send confirm.
  - So does each other dialog.
  - The add button reads `Add to Backlog`, and `Choose…` picks a folder.
  - For a run it reads `Add to <column>`.
  - That dialog is named the same, and holds the title and the folder only.
  - The other buttons read `Save`, `Delete card`, `Remove card` and `Move back`.
  - The resume dialog adds `Resume session`.
  - The build dialog adds `New session` and `Resume session`.
  - The send confirm adds `Show session` and `Send`, with `Show session` before `Cancel`.
  - The land dialog adds `Land and push`, and `Show session` before `Cancel` for a live session.
- **Land confirm text**: `Land pushes to the remote. The board cannot undo this.`
  - For a live session, `The card's session gets the command and can ask you questions. Unsent text in it is sent along.`
  - Else `A new tab opens in the background and can ask you questions. Choose Show land session on the card to answer.`
  - With the log on, `Runs /spec-flow:land <branch>.`, with `on <machine>` for a remote card.
  - With the log off, `Land will ask for the branch. The card moves to Done at once.`
    So does a card with no branch in the log.
  - The heading is `Land “<title>”?`.
    Rows `Card`, `Machine`, `Folder`, `Branch` and `Push` stand under it, and `Push` holds the first sentence.
    With no branch to send, the `Branch` row is left out.
- **Resume confirm**: the heading is `Resume the session?`, then `The session of “<title>” has ended.`
- **Build dialog**: the heading is `Start the build`, then `The session of “<title>” has ended.`
  - When the board cannot tell the state, it reads `The board cannot tell the state of its session, which may still run.`
  - A card with no session is offered `New session` only.
- **Send confirm**: the heading is `Send the build command?`, then `Unsent text in the session of “<title>” is sent along with the command.`
- **Confirm text**: each confirm has a heading, a line about the card, and its button.
  - `Delete this card?`, then `“<title>” and its description are deleted.`
  - `Remove this card?`, then `“<title>” leaves the board. The branch and the log stay. Its run is not offered again.`
  - `Move this card back?`, then `“<title>” moves back to <column>. Nothing starts or stops.`
  - For an unknown session each adds `The board cannot tell the state of its session, which may still run.`
  - While a confirm checks the session it reads `Checking the session…`, and `Cancel` or `Escape` then changes nothing.
  - For a live session it reads `The session is live, so the card stays.`
- **Unreadable store**: when the stored board cannot be read, the add dialog stays open.
  It says `The stored board cannot be read, so the card was not added.`
  - The card editor stays open too, and says `The stored board cannot be read, so the card was not saved.`
  - A delete, remove or move back confirm stays open, and says `The stored board cannot be read, so the card stays.`
- **No cards**: each empty column says `No cards`, and on a first run `Backlog` adds `Add a card to start.`
- **Loading**: the board says `Reading the progress logs and sessions… Cards show as stored.`
  Agent states read `state unknown`.
  A stored `starting` stays.
  Stored `landing` and `Show land session` stay too.
- **Read failure**: `Could not read the progress log of <project>: <reason>. Its cards may be out of date.` with `Retry`.
  A progress log over 1 MiB shows this state too.
  - Only the log of a card's session raises it, and each project gets one such line.
  - When the logs of this computer cannot be listed, the line names `this computer`, also with no card.
- **Machine not reachable**: `<machine> is not reachable. The state of its cards is unknown. The board tries again.` with `Retry now`.
  Its cards' agents read `state unknown`.
- **No new notifications**: the board posts none.

## How it behaves

- **Claude agent**: an agent whose `AgentInfo.app` is `"claude-code"` or whose `program.key` is `"claude"`.
  - The test reads `app` and `program.key`, as `agents.js` does.
- **Which agent**: the panel follows the active Herdr tab. **Not built**
  - It takes the focused pane's agent if that is a Claude agent, else the tab's only Claude agent. **Not built**
  - Else, with several Claude agents, it takes all of them. **Not built**
  - A tab with only non-Claude agents, or with no agent, shows its message.
  - A tab change shows the first-load message until the probe returns, never the other tab's view. **Not built**
- **Finding the session**: the probe covers every Claude agent the panel takes. **Not built**
  - The pid is the terminal's `foreground.pid` from `terminals()`, as space-patrol reads it. **Not built**
  - `foreground.pid` is untyped in `herdr.d.ts`, so `agents.js` reads it as space-patrol does. **Not built**
  - The config folders are `$CLAUDE_CONFIG_DIR` as Herdr's environment sees it, `~/.claude`, and each `~/.claude-*` folder.
    Each counts once, by its real path, in that order.
  - An `exec` reads `<config>/sessions/<pid>.json` for `sessionId` and `cwd`, from the first config folder that has the file.
  - The probe also gives that config folder's progress folder, which may not exist yet.
  - A probe that fails, or finds no file, falls back per agent. **Not built**
  - That agent's pane `cwd` must then equal a log's `project` exactly, and each such log is a candidate. **Not built**
- **Candidates**: the probe's sessions and the folder-match logs of the agents taken.
  - A candidate counts only if it has a stage task that is not deleted, or if its log is over the limit.
  - The panel filters first, then counts.
  - One left: it shows that session, with no picker.
  - Two or more left: the picker lists them, newest first by the log's last-write time.
  - The control that opens the picker again shows only with two or more.
  - None left, or none to start with: the cases under "Switch state".
  - A picker row's subject is that of the stage task most recently set to `in_progress`, even if it is done now.
  - With no stage task ever `in_progress`, it is the first stage task's subject.
- **Listing and reading**: one `exec` lists the progress folder of each config folder.
  - It prints each file's size, its time and the `project` of its first line, under its folder.
  - It reports which `progress/` folders exist; with none, the panel says there is no progress folder.
  - A log is known by its full path, so two folders never mix their logs.
  - The panel reads in full only a probed session's log, or a log whose `project` matched.
  - It reads a file again only when its size or time changed.
  - The limit is 1 MiB, that is 1,048,576 bytes, and the check uses the listed size.
  - A log over the limit is not read: it gives an error line in place of its run, and an error row in the picker.
  - Its first-line `project` still serves the folder match, and the note still applies to it.
- **Log folder**: `${CLAUDE_CODE_PLUGIN_CACHE_DIR:-<config>/plugins}/data/spec-flow-spec-flow/progress/` for each config folder.
  - `CLAUDE_CODE_PLUGIN_CACHE_DIR` counts as Herdr's environment sees it.
  - A config folder with another name is found only through Herdr's `$CLAUDE_CONFIG_DIR`.
- **Read only and remote**: the panel writes no copy, and never writes in the spec-flow data folder or a project's profile.
  The board's chart button is the one exception, here and on a remote machine: the chart script can write its page in the data folder. **Not built**
  - For a tab in a remote space, the probe, the listing, the profile read and the log read run on the space's `machine`, with `on:`.
  - The mod makes no network call of its own.
    The one exception is an issue lookup that the owner asks for on the board. **Not built**
- **Switch state**: the panel reads `.claude/agent-profile.md`, read only, in one folder and never its parents.
  - A shown session's folder is the log's `project`. **Not built**
  - Otherwise it is the probed session file's `cwd`, else the focused Claude pane's `cwd`. **Not built**
  - Else it is the first Claude agent pane's `cwd` in `agents()` order. **Not built**
  - The switch is on only for a line exactly `- Progress log: on`, anywhere, case-sensitive, trailing white space ignored. **Not built**
  - Any other value, no such line or no profile is off. **Not built**
  - While the picker shows, no note shows.
  - The checks run in this order:
    1. A session is shown and the switch is off: the log, with the note on top.
    2. A session is shown and the switch is on: the log.
    3. Candidate logs exist and none has a stage task: the no-stage-task message, with the note above it if the switch is off.
    4. No candidate log and the switch is off: the "log off" message, even when the `progress/` folder is missing.
    5. No candidate log, the switch is on, and the `progress/` folder is missing: its message.
    6. No candidate log, the switch is on, and the `progress/` folder exists: the "no session log yet" message.
- **Task state**: the panel builds it from the session's lines in file order.
  - A `task_create` makes a pending task.
  - A `task_update` sets only the keys it carries: `status`, `subject`, `metadata`.
  - A `metadata` merges into the task's metadata, and a null key is deleted.
  - A line the panel cannot place is ignored.
  - Examples: an update for an unseen task, a `task_create` with no `task_id`, an unknown key or event, a line that is not JSON.
  - A missing key leaves that part blank.
  - A `ts` is unreadable when it is missing, or when `Date.parse` cannot read it and returns `NaN`.
  - A time computed from an unreadable `ts` is blank, and so is any time computed from that time.
  - In a session that is not live, an open span adds no time, so its unreadable `ts` blanks nothing.
  - The panel never guesses a value and never fails on a line.
- **Stage task**: a task whose `metadata` has the key `stage`.
  - It becomes one at the line that gives it `stage`, and stops at the line that deletes the key.
  - Other tasks, and their updates, are ignored.
  - A deleted task, and a task that lost `stage`, have no box.
  - Both count as deleted for the run test.
  - A deleted task stays deleted, even if a later line names it.
- **Runs**: a new run starts at the line that makes a task a stage task.
  - That holds only after every earlier stage task is completed, deleted or no longer a stage task.
  - The panel shows the last run that has boxes, open.
  - A run with no stage task left is not listed, wherever it stands.
  - When that is the newest run, the run before it is the last and shows open.
  - That run is finished, so it shows no clock.
  - A new stage task with a `step` may join the latest run instead, as "Late join" under "Step boxes" says.
  - A run's start time is the `ts` of the line that made its first stage task.
  - Its total time is the wall time from its first `in_progress` to its last `completed`.
  - A run lacking either shows no total time.
- **Stage box rules**:
  - The round is `metadata.round`, else the "round N" in the subject.
  - The first match in the subject of `round` followed by digits, in any case, is removed with one adjacent separator.
  - A separator is a space, `-`, `–`, `:`, `,`, `·` or a parenthesis.
  - The subject is then trimmed.
  - This also applies when the round comes from `metadata.round`.
  - If the subject is only `round N`, the subject stays as logged and no round line shows.
  - The picker row and the label use the cleaned subject. **Not built**
  - Skipped means completed with "skipped" in the subject, any case.
    For a step box, a task is skipped by this test, and the box is skipped by "Step boxes".
  - A pending box, a skipped box, and a completed box that never went `in_progress` show no time.
    A step box shows no time when none of its tasks went `in_progress`.
  - A box's time is the sum of the work time of the task's `in_progress` spans, so a reopened review counts both spans and not the gap.
    For a step box it is the union of the spans of all its tasks, as "Step boxes" says.
  - A span starts at a `task_update` that sets `in_progress`, unless the task is already `in_progress`.
  - It ends at the next `task_update` that sets another status, `deleted` included, as the contract treats it.
  - These rules read one task.
    A step box applies them to each of its tasks, and "Step boxes" joins the results.
  - An open span's work time runs to the mod's own time against the log's `ts`, less the open waits, and never shows below zero.
- **Step boxes**: the rules that join the tasks of one step.
  - The tasks join only within one run.
    A run is the one in which the task became a stage task, as "Runs" says, except for the late join below.
    A plan reuses step values in each milestone, so the same `step` value in two runs gives one box in each run.
    A new milestone's `build` task with a reused `step` opens a new run, as "Late join" says.
  - **Late join**: a task with a `step` may join the latest run and its box, and so open no new run.
    Only a task whose stage is `review`, `verify` or `report` can late-join.
    A `build` task, or a task with any other stage, always follows "Runs".
    A task moves to another run only while its own run is the latest run.
    It is matched against the run just before its own.
    With no run of its own yet, that is the latest run.
    The latest run is the newest run made.
    A run emptied by a deletion, or by its tasks losing `stage`, stays the latest run, though it is no longer listed.
    A late task then finds no match there, and follows "Runs", which opens a new run.
    A run that a move-back drops is removed and no longer counts as a run.
    After a drop, the run before it is the latest run again.
    A match is a task of that run that is not deleted, still has `stage`, and has the same `step` value.
    - **The `step` in the `task_create` line**: the task joins the matching run and box, and opens no new run.
      - A `step` that matches only an earlier run, not the latest, does not move the task.
      - Another new stage task follows "Runs", as today.
    - **The `step` in a later `task_update`**: this applies only to a task that opened its own run with its stage, and whose stage may late-join.
      - A task that joined an open run by "Runs" stays where it is when it later gets a `step` that matches the run before.
      - If its own run is still the latest, and the `step` matches a task of the run just before it, the task moves into that run and box.
      - Only that task moves.
        Any other task of its own run stays in that run.
      - With no other stage task left in its own run, that run is dropped and not listed, as "Runs" says.
      - The open waits of the dropped run move with the task to the run it joined.
        Of the spans and calls with no usable stamp, only those placed in the dropped run move, as "Agent rows", "Run by stamp" says.
        A span stamped to a task follows that task, so an agent stamped to the moved task shows in the box of the run it joined.
        So the result equals a `step` in the `task_create` line.
    - **Its own run is no longer the latest**: a `step` that arrives later moves nothing, and the task stays where it is.
    - **Deleted tasks and tasks without a stage**: they are left out of every step rule below, as "Runs" treats them.
      They count in the status, time, subject, round, place, id and agents of no box.
  - A task's step is the latest `step` value its `metadata` has, so a `task_update` that sets `step` moves the task to that step's box.
    - A `task_update` line with a null `step` deletes it, as "Task state" says of a null key.
      The task then has no `step` and gets its own box.
    - The real hook never writes that line, since it drops a null or empty `step`.
      So in a real log a cleared `step` leaves no trace, and the task keeps its last logged `step` and its box.
  - A task with no `step` is a box of its own, as in "Stage box rules".
    It keeps today's status test, which reads its own status.
    Set back to `pending` after it ran, it shows pending.
    Only a step box stays in progress after a task is set back.
  - **Place**: the box stands where its first-created task stands in the creation order.
    The other boxes keep their order.
  - **Subject**: the latest subject of the step's `build` task, else the latest subject of the task of the step created first.
    With more than one `build` task, it is the first-created one.
    The round text is cleaned from it as "Stage box rules" says.
  - **Round**: the round of the step's `review` task, from `metadata.round` or else its subject, as "Stage box rules" says.
    With more than one `review` task, it is the latest-created one.
    A step with no `review` task shows no round line.
  - **Status**: skipped, completed and done count as in "Stage box rules".
    - Skipped: every task of the step is skipped.
    - Completed: every task is completed or skipped, and not every task is skipped.
      This holds also when no task ever went `in_progress`.
    - In progress: not completed, and any task of the step has been `in_progress`.
      It stays in progress between two tasks, so the mark does not flip.
    - Pending: otherwise. No task has been `in_progress`, and not every task is done.
    - A task counts as started once it has been `in_progress`.
      It still counts after it is set back to `pending`.
    - A task is skipped as "Stage box rules" says: completed, with "skipped" in its subject.
    - A step box takes its status from all its tasks, in place of the status of one task.
  - **Time**: the box's elapsed time is the union of the `in_progress` spans of all its tasks.
    A moment in two spans counts once, and a gap between two tasks counts nothing.
    - The work time is that elapsed time less the box's waiting time, as "Waiting time" says.
    - The waiting time is the union of the counted waits, each cut to the union of the spans.
    - The clock ticks only while a task of the step has an open span, and stops in a gap.
    - A box whose task has an unreadable `ts` on a counted span blanks its time, by the rule of "Task state".
    - A pending box, and a box where no task has started, show no time.
  - **No end recorded**: in a session that is not live, a box in progress shows the mark and line of "Marks" and "Open span".
    This holds also when no span of its tasks is open, such as some tasks done and the rest pending.
    Its time is the union of the closed spans of all its tasks.
  - **Label**: the box's label holds, in order, the cleaned subject, the state, the round and the time, as "Accessibility" says.
  - **Id**: the box's id is the id of the step's first-created task.
    It keys the fold state and the element ids.
    When a task changes step and the id changes, the fold state may reset. This is accepted.
  - **Agents**: an agent's spans in the tasks of the step go to the box, as "Agent rows" says.
    - One agent shows one row in the box.
      Its time is the sum of its spans in the box.
    - The row sorts by the agent's first start in the box, as "Agent rows" says of a resumed agent.
    - A box that is neither pending nor skipped takes a span stamped to any of its tasks, whatever that task's own status.
    - A span stamped to a task of a pending or skipped box goes in "Other agents" of that task's run, as "Agent rows", "Run by stamp" says.
  - **Earlier runs**: the stage count of an earlier-run line counts boxes, not tasks, and leaves out deleted tasks.
  - **Following**: this follows from the Status rule, so it adds no new rule.
    A box turns active when it first becomes in progress.
    It stays active between its tasks, so a later task does not turn it active again.
  - **Picker**: the row's subject stays the subject of the task most recently set to `in_progress`, as "Candidates" says.
    It is the task's own subject, not the box's.
- **Waiting time**: the panel builds it from the `wait_start` and `wait_end` lines of the session.
  - A wait starts at a `wait_start`, and ends at the next line of the same side, as `~/Code/spec-flow/README.md`, "Progress log", says.
    The side is the main session or one agent, as the contract's paragraph on a "main session line" says, in the same "Progress log".
    The ending line is the `wait_end` when there is one, else the next line of that side, whatever its event.
  - A `wait_end` with no open wait on its side is ignored.
  - A line that is not JSON is ignored, as "Task state" says, so it has no side and cannot end a wait.
    A line on the wait's side that "Task state" says the panel cannot place still ends the wait, such as a `task_update` for an unseen task.
    An unknown event is on a side only by the contract's definition.
    It is on an agent's side only when it carries that agent's id in `in_agent_id`, and it is never a main-session line.
  - Every logged wait counts: `AskUserQuestion`, `ExitPlanMode` and `Elicitation`.
    Any `wait_start` is a wait, also when its `wait` value is missing or unknown.
  - A permission prompt is not in the log, so its time counts as work.
  - A wait counts in each stage box whose `in_progress` span it overlaps, cut to that span.
    So one wait can count in two boxes at once, when two boxes are in progress together.
  - A box's waiting time is the union of the waits counted in it, each cut to its span.
    Waits on different sides can overlap, such as a main-session question and an agent's `Elicitation`.
    Overlapping waits count once in a box.
    So the waiting time never exceeds the span, and the work time never goes below zero.
  - A stage box's main time is its work time, with the toggle on or off: its elapsed time less its waiting time.
  - Both figures are computed from the raw values, then each is rounded down.
    So they may not add up to the elapsed time.
  - A wait with no later line on its side is open.
  - In a live run an open wait runs to the mod's own time.
    This is in place of the contract's "lasts as long as its turn or agent run counts".
    The box's work time stops while the wait is open, and the waiting figure ticks.
    An open wait never counts below zero, as an open span does not.
  - In a run that is not live an open wait adds nothing.
    A session that is not live has no live run, and an earlier run of a live session is not live either.
    So an unreadable `ts` on its start line blanks nothing, as for a span that never closes.
    A wait also counts nothing inside a span that never closes, as that span adds no time.
    The box keeps the time and the waits of its closed spans.
  - An open wait counts only in its own run, the run its `wait_start` line is in, and only while that run is the live run.
    The live run is the last run of a live session.
    Once a later run starts, the open wait adds nothing anywhere.
    A run-start line has no extra effect on a wait.
    It ends a wait only as any line on its side does.
    So it does not end a wait on another side.
    It does not close a wait by itself.
    The earlier run is not live, so the rule above holds there: it keeps its closed spans and blanks nothing.
    The later run, live or not, gets nothing from it.
    An open wait that starts before the first run counts in no run.
  - A wait whose ending `ts` is earlier than its starting `ts` counts as 0 seconds.
  - An unreadable `ts` on the line that starts a wait, or on the line that ends it, blanks the box's times.
    This holds whatever the event of the line.
    In a live run an open wait has no ending line, so its start line alone decides which boxes blank.
    It blanks the waiting figure and the work time of each stage box whose `in_progress` span is open at either line, by file order.
    This follows the general rule of "Task state" on an unreadable `ts`.
  - With no span open at either line, such a `ts` blanks nothing.
  - In a run that is not live, such a `ts` inside a span that never closes blanks nothing for that span, by the rule above.
  - A wait with an unreadable `ts` on its start or end line covers a span that opens and closes wholly between the two lines, by file order.
    The whole span counts as waiting time and adds no work time.
    The box is not blanked.
  - In a live run, a wait is still open and its start line has an unreadable `ts`.
    A span that opens after that line is covered by the wait, by file order.
    This holds whether the span is still open or has closed.
    A span still open counts as waiting time so far, and adds no work time.
    A span that closed counts wholly as waiting time, and adds no work time.
    The box is not blanked.
- **Agent rows**:
  - A span starts at `subagent_start` and ends at `subagent_stop`; the events join by `agent_id`.
  - An agent with no `subagent_start`, or an `agent_call` with no `agent_id`, is a row of its own, with no start.
  - An agent with only `subagent_stop` lines, none with an `agent_type`, shows no row.
    Claude Code sends such stops, with no start, for its own helpers after a turn ends.
  - An agent whose `subagent_start` has a missing or unreadable `ts` counts as having no start.
  - Its `stamped_task_id` still places it in the box its log line names.
  - An agent with an unreadable `subagent_stop` `ts` is still stopped, not running, and its time is blank.
  - With a start and no stop, the span is open.
  - One `agent_id` may have several `subagent_start` and `subagent_stop` pairs, since the coordinator resumes an agent with SendMessage.
  - Each span goes in the box its `subagent_start` names, by the placement rules below, which a single start also follows.
  - The agent shows one row in each box where it worked, and in "Other agents" if a span lands there.
  - A row's time is the sum of the agent's spans in that box only, so the gaps and the work in other boxes do not count.
  - A row is running, with a clock, while its span in that box is open.
  - In a live session the open span counts against the clock, like any open span.
  - In a session that is not live, that row shows `no end recorded` and the time of its closed spans, and the open span adds no time.
  - A span with an unreadable `ts` blanks the sum of its row, as for any time.
  - A row whose first span in that box has an unreadable start shows `no start recorded`, with no time and no clock.
    It is like an agent with no readable first start.
  - A `subagent_start` inside an open span, and a `subagent_stop` with no open span, add no span.
  - Rows in a box, and in "Other agents", show in the order of the `ts` of the agent's first `subagent_start` in that box,
    then file order, with rows with no start last.
  - The box of a span comes from its `subagent_start`'s `stamped_task_id`, else the agent's `agent_call`'s, as logged.
    That holds for a resumed start too, so a resumed span with no stamp stays in the call's box.
  - The contract's four wrong cases get no correction.
  - **Run by stamp**: the lines below place an agent's spans by the task its stamp names.
    - Each span goes to the run of the task its stamp names, the first span included.
      The stamp is the one above: the `subagent_start`'s `stamped_task_id`, else the agent's `agent_call`'s.
    - The task's run is the run it is in after the whole log is read, with late joins and move-backs applied.
    - A span whose stamp names no task with a run goes to "Other agents" of the run current at its `subagent_start` line.
      The cases are no stamp, a deleted task, a task that never got `stage` or lost it, and a stamp that names no task.
      It does not show when no run was current at that line.
      A move-back may drop that run, as "Step boxes", "Late join" says.
      The span then goes to "Other agents" of the run the moved task joined, as the dropped run's open waits do.
    - An agent with only `subagent_stop` lines has no start and no call.
      Its first `subagent_stop` line decides its run, by the rule above.
      A `subagent_stop` with no open span adds no span, so it shows one row with no start and no time, when it has an `agent_type`.
    - An agent with an `agent_call` and no `subagent_start` has no span.
      Its row goes to the run of the task the call's stamp names, like a span.
      With no usable stamp, it goes to "Other agents" of the run current at its first `agent_call` line.
      A stamp is unusable in the cases listed in the bullet above.
      It does not show when no run was current at that line.
      A stamp that names a task of a pending or skipped box puts the row in "Other agents" of that task's run, like a span.
      A move-back may drop the run current at its first `agent_call` line.
      The row then goes to "Other agents" of the run the moved task joined, as for a span.
      This holds also when the agent has `subagent_stop` lines, so its first stop does not decide.
    - A span stamped to a task whose box is pending or skipped goes to "Other agents" of that task's run.
    - An agent may have rows in several runs, and in "Other agents" of several runs.
    - A row's time is the sum of its spans in that box, or in that run's "Other agents", only.
    - A row sorts by the agent's first start in that box or group, as the order line above says.
    - An agent whose first start in a box or group has no readable `ts` stays one row with no start there.
      Its later spans there add no row.
      A span in another box or group gets that group's own row.
    - A row in a run that a later run follows never ticks.
      While its agent runs in a live session, the row says `no end recorded` and counts only its closed spans.
      This is as today, since a run that a later run follows is never live.
- **Live**: a session is live while a Herdr agent runs it, on the agent's machine.
  - Of several folder-matched logs, the newest by last-write time is live, while the matched agent is open.
  - The log's `session_end` line does not decide it, since the contract says a missing one proves nothing.
- **Updates and failures**:
  - A local log reloads when `watchFolder` reports a change in the progress folder, which runs the listing `exec` again. **Not built**
  - The watched folder is a probed agent's progress folder, else the folder of the newest kept log, else the first folder listed.
  - When that folder changes, the watch moves to the new one.
  - When the local agents or kept logs span more than one folder, the panel also lists again every 10 seconds.
  - `watchFolder` takes no machine, so a remote tab reads again every 10 seconds.
  - A remote tab also reads again at once when the agent's Herdr status changes. **Not built**
  - While the `progress/` folder is missing, the panel lists again every 10 seconds. **Not built**
  - It starts the watch once the folder exists. **Not built**
  - The clock ticks every 5 seconds.
  - The width of the time text can change as it ticks, since gpui-kit has no tabular digits.
  - The clock, the remote re-read and the 10-second listing run only while the window is visible.
    It counts as visible unless `window()?.visible` is `false`.
    A missing window reads as visible, so the first load and the clock still run. **Not built**
  - A failed probe, listing or read keeps the last good view, shows an error line, and tries again at the next refresh.
  - A probe that fails to run, or times out, still falls back per agent and also shows the error line. **Not built**
  - A probe that runs and finds no session file falls back with no error line. **Not built**
- **Following the active box**:
  - A session change is the first draw, a picker choice, or a tab change. **Not built**
  - It is also the box list coming back after a picker, a message or an error replaced it, with no new session chosen. **Not built**
  - It is also a change in the set of agents in the tab, or in which of them is the tab's focused agent. **Not built**
  - A change in an agent's status is not a session change. **Not built**
  - The steps below run on each new line in the shown session's log, and on each session change, in this order. **Not built**
    1. On a session change, or when a box turns active at this line, clear the paused flag and record the current offset. **Not built**
       A box that turns active again after a status change counts. **Not built**
    2. Otherwise, if the current offset differs from the recorded offset, set the paused flag. **Not built**
    3. If not paused, reveal the first active box with the smallest scroll that shows it.
       A box already in view does not move. **Not built**
       On a session change with no active box, scroll to the top instead. **Not built**
       A log line with no active box moves nothing. **Not built**
    4. After any scroll the panel itself made, record the offset once that scroll has run. **Not built**
  - The user's own scroll pauses following, through step 2. **Not built**
  - A fold or unfold of a box or earlier-run line, by click or key, pauses it too. **Not built**
  - Tabbing alone does not pause it, so a reveal may move a focused control. **Not built**
  - With two active boxes only the first is revealed, so the second can tick off screen. **Not built**
  - A scroll jumps and never animates. **Not built**
- **Demo mode**: `herdr-app do spec-flow.demo` toggles it, and made-up data is drawn while it is on.
  - Its data comes from the mod's code, never from the spec-flow data folder.
- **Keys**: none; `keys.json` does not change.
- **Open board**: a click on the `Open board` button shows the board of the active space. **Not built**
  - When the space has a board tab, the click selects it, and opens no second one. **Not built**
  - When the space has none, the click opens one. **Not built**
  - On the board tab, the click does nothing else. **Not built**
  - When the panel is open as an overlay, the click closes the overlay first, so the board is visible. **Not built**
    This holds also over the board tab. **Not built**
  - In demo mode, the click opens or selects the real board, by the same rules. **Not built**

### The board

- **Cards in view**: a space's board shows the cards whose folder is the space's folder or under it, on the space's machine.
  So a space over several projects shows the cards of all of them, and a project's space shows only its own.
  An `All` view holds only the cards that the space's board hides.
- **A space's folder** is the one space-patrol keeps for it: its stored folder, else its first terminal's live folder, else Herdr's.
- **A new card's folder** is the space's folder by default, and a folder picker can change it.
  A remote folder is typed, as a full path from `/`.
- **Storage**: cards are kept in Herdr's shared store, on this Mac only.
  A card stores its machine with its folder.
- **Remote spaces**: the agent and its log run on the space's machine, and the card stays on this Mac.
- **The log moves cards**: a card's column follows its run in the progress log.
  A drag only starts work. **Not built**
  The column is progress, not what runs now: a column mark moves a card only forward from the column it stands in.
  A later mark that names an earlier column moves nothing, as after a spec change on a `Planned` card.
  These are the column marks, by the `metadata.stage` of a task.
  - `Planning`: a `clarify`, `specify`, `review-spec`, `design`, `review-design`, `plan`, `review-plan` or `hand-over` task goes in progress.
  - `Planned`: the `hand-over` task is completed.
  - `Building`: a `build` task goes in progress.
  - `Built`: the log has the end mark of `/spec-flow:build`, which says that the whole build ended.
    A completed `report` task is not that mark, since a build has one for each step.
  - `Done`: the log has the land event.
- **A card's run**: a card ties to its run by session, never by a guess from the folder.
  - The board chooses the session id, and starts Claude with `claude --session-id <uuid>`, here and on a remote machine.
  - A planning session that the board starts or resumes becomes one of the card's sessions.
  - So does a build session.
    The card keeps them all, and the latest is the card's session.
    The runs of the earlier ones still count as having a card.
  - The session of a new land tab does not become the card's session.
  - After `/clear`, Claude works under a new session id, and the card keeps the old one.
    The run of the new session shows as `not on the board`.
  - The land event is the exception: it ties to a card by machine, branch and main checkout, also for a land that the owner types.
    They are the card's machine, its run's feature branch and the main checkout of its folder.
    It counts only when it is later than the card's first session, so a reused branch name moves no new card.
    The first session here is the earliest one whose log the board can read.
- **Work started by hand**: the board offers a run with no card under `not on the board`.
  It offers runs of the last 7 days, live or ended.
  It offers only runs that have a column mark.
  The 7 days count from the run's last log write.
  - A space's board lists the runs whose `project` is the space's folder or under it, on the space's machine.
  - The `All` view lists the other runs, from this Mac and from each machine that has a space.
  - `Add` fills the title from the Claude session title, and the folder from the log's `project`.
    With no session title, the card takes the folder name.
    The owner can edit both in the `Add` step, and the card goes to the column that the log gives.
    After that, they can change only while the card is in `Backlog`.
  - The board follows the run once the owner adds it, and never makes a card by itself.
- **Moving at once**: with the log on, `Plan` moves the card at once and shows `starting`.
  `Build` does the same, to `Building`.
  A drag that starts work does the same. **Not built**
  A drag to `Done` does not move at once, as "To `Done`" says. **Not built**
  - `starting` clears when the log gets the column mark for the new column.
  - A session that ends before that mark is a failed launch.
  - A live session that stops before its first stage task keeps `starting`, and the card shows its agent state.
- **Log off, or no progress folder**: `Plan` still launches `/spec-flow:feature`, and the card moves at once.
  `Build` sends `/spec-flow:build`, and moves the card at once too.
  A confirmed land also moves the card at once.
  The owner makes every other move by hand.
  The card names `/spec-flow:progress-log on`, and the mod never turns the log on.
- **Drags**: a drag goes one column forward. **Not built**
  - With the log on, the board refuses a drag to `Planned` or `Built`. **Not built**
  - A drag backwards only corrects a card with no live session, and starts and stops nothing. **Not built**
  - By menu, a correction goes back to any earlier column, and starts and stops nothing.
  - A drag back does the same. **Not built**
  - A backwards correction holds until a new column mark moves the card forward from where it stands.
  - A launch and a land have no undo.
- **Launch**: each launch makes a new tab in the card's folder, named by the card's title, and does not take focus.
  - The land tab is the exception to the folder: it opens in the project's main checkout.
  - A launch that fails puts the card back in the column it came from, and the board shows an error.
  - A new tab can start no session, so the board checks the launch itself.
    It fails when the folder is missing, `claude` is not found, or no session with the chosen id appears in 60 seconds.
    A session appears when a Claude session file on the launch's machine holds its id, so this works with the log off.
    A resumed session appears only with a live process.
    After the 60 seconds the tab stays open.
    The board checks while one of its copies is in sight, and judges the 60 seconds then.
  - After 60 seconds with no session, `Show tab` shows the first tab while it is open, and no second run starts.
    When the session appears later, the card ties to it and moves forward again.
  - After a failed land launch, the card stays in `Built`, and `Show land tab` shows the tab while it is open.
    A new drag shows that tab too. **Not built**
    It starts no second one. **Not built**
    When the land session appears later with the log on, the card shows `landing` again, and moves to `Done` only on the land event.
    With the log off, the card then moves to `Done` again, as on the confirm.
    The land session never becomes the card's session.
  - A move by hand forgets the card's land.
  - A launch from `All` uses the space whose folder matches the card's folder best, else the current space.
  - A launch for a card whose machine has no Herdr space first makes a space on that machine, without taking focus.
    It does not use the current space, which is on another machine.
    The new space starts in the card's folder.
  - When that machine has spaces but none matches, and the current space is on another machine, its first space takes the launch.
    That is the first one in Herdr's space order.
  - The agent is the space-patrol mod's Claude command, with its settings for that space.
    With none, it is plain `claude`.
    A new space takes the command of space-patrol's active profile.
    A resume runs that command with `--resume`, in the config folder that holds the session.
- **To `Planning`**: `Plan` launches a session that runs `/spec-flow:feature` with the card's title and description.
  A drag does the same. **Not built**
  A card from an issue sends the issue number instead. **Not built**
- **To `Building`**: `Build` runs `/spec-flow:build <branch>`, with the feature branch from the log.
  A drag does the same. **Not built**
  With the log off, or with no branch in the log, it runs `/spec-flow:build` with no branch, and the skill asks the owner.
  - A live session of the card gets the command, the latest one when there are several.
    The send confirm asks first, and `Show session` there shows the session and sends nothing.
    The board types the command with `hc send`, never with `--force`.
    The card moves before the text goes in, and goes back when the session does not take it.
    A session whose turn ended with an error gets the command, as a free one does.
  - A draft holds the send until 60 seconds after the last key.
    The card says `busy` only when more than 10 seconds of that wait remain.
    Otherwise the unsent text is sent along with the command, as the send confirm says.
  - A `hc send` that has not returned after 10 seconds is stopped, and types nothing later.
    It may have typed before, so the card says to check the session.
  - A board copy that goes away during a send leaves the card `Building`.
    After 45 seconds, the card then goes back, unless the log confirms the build.
  - With no live session, a dialog offers to resume the card's session or to start a new one.
    Either one gets the command as its first message, in a new tab, as under "Launch".
    A card with no session starts a new one at once.
  - The board checks the session again when `Build` is pressed, and again after each dialog.
    A session that is live by then gets the send confirm, and a busy one gets nothing.
- **To `Done`**: `Land…` first opens a confirm that, with the log on, names the project, the branch and the push.
  A drag opens the same confirm. **Not built**
  Only a confirmed land sends `/spec-flow:land <branch>`.
  - A live session of the card gets it by the rules of a `Build` send.
    A busy one gets nothing, and the card says `busy` or `needs you`.
    The card has no land session then, and no `Show land session`.
    A send that fails shows its error on the card.
  - With no live session, it goes to a new tab in the project's main checkout.
  - When the live session differs from the one that the confirm named, the confirm opens again.
  With the log on, the card then stays in `Built`, marked `landing`, and moves to `Done` only on the land event.
  While the land session is open, the card has no `Land…`, so no second one starts.
  A new drag to `Done` shows that session. **Not built**
  `landing` clears when that session ends with no land event, and the card can be landed again.
  With the log off, or with no branch in the log, the confirm names the project and the push, and says that `land` will ask for the branch.
  It then sends `/spec-flow:land` with no branch, `land` asks the owner, and the card moves to `Done` at once.
- **Busy session**: a session that is busy or waiting gets no text, and the card says `busy` or `needs you`.
  `Build` then starts nothing, and the card does not move.
  A drag does the same. **Not built**
- **Issue lookup**: a title that is only `#` and digits names an issue, when the folder's `origin` remote is on github.com. **Not built**
  - The mod reads the issue with `gh issue view`, with the owner's login, when the card is added or a lookup is retried. **Not built**
    An edit of the title runs no lookup, and a read issue is not refreshed. **Not built**
  - The issue's title and body fill the card's empty fields, and a title that is only the number counts as empty. **Not built**
  - A failed lookup keeps the title as typed, and can be tried again. **Not built**
  - For a remote project, the `origin` remote is read on that machine, and `gh` runs on this Mac. **Not built**
- **Chart**: the chart button runs spec-flow's `scripts/progress-chart-html.sh` for the card, and opens the page. **Not built**
  - The page covers both the card's planning session and its build sessions. **Not built**
  - It costs no tokens, and it works after the session ended. **Not built**
  - The script writes the page in the chart folder, by default in the spec-flow data folder. **Not built**
  - For a remote card, the script runs on the card's machine. **Not built**
    The mod reads the page from there, writes a copy in this Mac's temporary folder, and opens the copy. **Not built**
  - When the script fails, the board shows the script's error line. **Not built**
- **Land session open**: `Clear Done` keeps a card whose land session is open.
  The card says `Clear Done keeps this card while its land session is open.`
  `Move back` and `Remove` are refused for that card.
  A land launch that still waits for its session counts as open.
  When the card's machine gives no answer, the two ask for the unknown-state confirm instead, so no card locks.
- **Refused drag**: a target that takes no drop moves nothing, and says why in these cases. **Not built**
  - A column that the log fills says `The log moves cards here. A drop does nothing.` **Not built**
  - After such a drop, a line says `The log moves cards to <column>. Nothing moved.` with `Dismiss`. **Not built**
  - A drag back of a card with a live session says `The session is live. The card cannot move back.` **Not built**
  - Any other refused drop shows no text, as two columns forward with the log off, or back with a land session open. **Not built**
- **Launch error texts**, on the card, where `<button>` is `Plan`, or `Resume session` after a resume:
  After a build, it is `Build`.
  After a land, it is `Land…`.
  - `Folder not found: <folder>. Restore it, then press <button>.`
    In `Backlog` only, the text reads `Restore it, or edit the card to change it, then press <button>.`
  - `claude was not found on <machine>. Install it or fix the Claude command of the space, then press <button>.`
    `<machine>` is `this Mac` for a local card.
  - `The session ended before its first stage task. Resume it to read why, or press <button>.`
  - `The board cannot tell whether the command was typed. Show the session, or press <button>.`, after a send that was left.
  - `No Claude session after 60 seconds. The tab may wait at a prompt.`
  - `The land session did not appear in 60 seconds.`, and ` Its tab is open.` after it while the tab is open.
  - `The launch failed: <reason>. Press <button> to try again.` for any other failure, as with a machine that does not answer.
  - A dismissed launch error gives way to a failed land, with its error and its buttons.
  - `Dismiss` removes a launch error.
    `Show tab` stays after it, and a late session still ties.
- **Busy texts**: `busy. Nothing was sent. Show the session, and press Build when it is free.`
  Or `needs you. Nothing was sent. Show the session, answer, then press Build.`
  After a stopped send: `busy. Show the session to check what was typed, and press Build when it is free.`
  A warning mark stands before the text, and `busy` or `needs you` is bold.
  `busy` and `needs you` clear when the agent is free.
  For an agent that already reads as free, they clear when its status next changes.
  Each board copy keeps them for itself, so another copy and a reload do not show them.
- **Errors clear**: an error on a card also clears at the card's next launch or move, `Move up` and `Move down` too.
- **Other card texts**: `Log off. Run /spec-flow:progress-log on.` with the log off.
  - During a lookup, `Reading issue <n>…`. **Not built**
  - After a failed one, `gh could not read issue <n>. Check gh auth status.` with `Retry lookup`. **Not built**
  - After a chart failure, the script's error line, `Press the chart button to try again.` and `Dismiss`. **Not built**
- **Demo mode** covers the board.
- **Network**: the mod's only network call of its own is a lookup that the owner asks for. **Not built**

## Built from

- `mods/spec-flow/mod.json`: `place: "none"`, `focusable` and three palette entries.
  - `Spec flow board` runs `tab.new` with `args: {"mod": "spec-flow", "name": "Spec flow board", "props": {"board": true}}`.
  - `Spec flow` runs `mod.open` with `args: {"name": "spec-flow"}`.
  - The demo entry runs `spec-flow.demo`.
  - `mod.json` names the tab icon, `stages.svg`, a checklist file in the mod folder, with its `"icon"` entry.
  - A shown copy waits on `nextCommand()` for the command.
  - `herdr-app do spec-flow.demoN` shows scenario N of `mods/spec-flow/demo.js`, from 1 up, with no click.
    A board copy shows scenario N of `board-demo.js`: the space's cards, the `All` view, a first run, then the menus and dialogs.
    Then they show the log off, the first load, failed reads and the Add step of a run.
    After those come the remove confirm and the move back confirm for a card with an unknown session.
    Then they show cards after a launch and the resume confirm.
    Then come `Planned` cards with the busy texts, the build dialog and the send confirm.
    The last five show the land states, a card menu there and the land confirm.
  - A scenario stands in for the focused tab, the probe, the listing, the logs and the profile, so the focused tab does not matter.
  - Its tab is a remote one, so the panel reads again every 10 seconds and shows a failed read as the error line.
  - Scenarios 23 to 25 show an active box below the fold, a box taller than the list, and a log that grows by one step at each read.
  - Scenarios 26 to 34 show odd log lines with every time format, stage 3 of 6, and picker ages with a long subject.
  - They also show runs after a lost stage, a deleted newest run, an over-limit log with the log off, and no folder with the log off.
  - They also show the newer of two folder-matched logs, and each separator next to `round N` in a subject.
  - Scenario 35 shows a resumed agent whose unstamped span adds to its row in the call's box, and one whose stamp names a skipped box.
  - It also shows a resumed agent whose unstamped span is still open: it runs in the call's box, with the sum of both spans.
  - Scenario 36 shows waits in a log, for the waiting toggle: a closed wait, an open wait, and two waits that overlap.
    The session is live, so the open wait's figure ticks.
  - Scenarios 37 and 38 show the tasks of one step in one box, in a live and a dead session.
  - Scenario 39 shows late review, verify and report tasks that join the box of their step, and a review that moves back while another task holds its new run.
  - Scenario 40 shows agents resumed after a new run opened, with one agent for each case of "Agent rows", "Run by stamp".
    Its late review opens a run that moves back and is dropped.
- `look.js` finds the LCARS marker in `layout()`, and `lcars.js` has the look's card, pill and capitals.
  The main view's look check includes the marker, so its tick redraws the panel.
- The layout: a block is appended to the `children` of the stack `sidebar-right-tabs`.
  - The block is `{ "id": "spec-flow", "type": "block", "title": "Spec flow", "size": { "weight": 1 }, "content": { "mod": "spec-flow" } }`.
  - That stack is the only child of the `sidebar-right` column in `layouts/space-patrol.json`.
  - With space-patrol's setting "Right sidebar panels in tabs" on, a block added to the column itself joins the stack as a tab.
    With it off, every block of the column, the stack's too, is a separate row.
  - The owner merges this change into the layout by hand, and the mod never edits a layout.
  - The tab strip shows each child of the stack as a tab.
- `init()` starts nothing while `checking()` is true.
- Precondition: two changes land in `~/Code/spec-flow/README.md`, "Progress log", in one spec-flow commit, before this mod's code does.
  - One says a `task_update`'s `metadata` holds only the keys that call set, with a null key deleted.
    It also says a reader merges them as `TaskUpdate` merges, and that the hook logs only a non-null `stage` and `round`.
  - The other changes the bullet that says the Herdr reader "reads local files only".
  - It must say the reader reads the log on the agent's machine, through Herdr, and writes nothing.
- The panel's `exec` programs are `sh`, `cat`, `stat` and `printf`, plus the `read` builtin, and all of them only read.
  - The board also runs `herdr-app` and `hc`, as said below.
    `herdr-app do` and `hc send` do not only read.
  - It runs `git` and `true`, and its scripts run `find`, `grep`, `tail`, `kill -0`, `command -v` and `sleep`.
  - Its chart button adds `open` and the chart script, and its issue lookup adds `gh`. **Not built**
  - The scripts are for macOS and Linux, since a remote machine may be either.
  - Pids, folders and session ids pass to `exec` as arguments, never inside a shell string.
- State is in memory only, with no `shared(...)` store.
  - The board is the exception: its cards are in the `shared(...)` key `spec-flow.board`.
    It holds `{ cards: [{ id, title, description, folder, machine, column, added }], gone }`, and a missing key is an empty board.
    A card with a run also has `sessions`, its session ids with the latest last, and `seen` and `landed`.
    `seen` counts, per session, the log lines read up to the last column mark, and `landed` is the time of the last land read.
    `gone` holds the sessions of removed cards.
    `spec-flow.board-panes` lists the pane ids that are boards.
    A change keeps an entry that it cannot read, and changes nothing in a value it cannot read.
  - `spec-flow.board-focus` holds `{ opener, id, start, said, at }`: a dialog asks its board copy to focus a card.
    With `start`, the board copy also starts a session: `resume`, or `new` or `continue` for a build.
    `send` types the build command into the confirmed session, and `land` lands the branch.
    `said` is what the dialog showed: the session state for a build, the session id for a send, and `{ branch, log }` for a land.
  - A card with a launch also has `launch`, and one with a land session `land`, as `board-launch-rules.js` says.
  - The state of the waiting toggle is in memory too, and starts off.
- The `Open board` button finds the board tab with `boardPanes` in `board-store.js`. **Not built**
  It runs `tab.select` for that tab, else `tab.new` with the arguments of the `Spec flow board` palette entry. **Not built**
  An overlay copy closes itself with `closeOverlay(props().overlay)`. **Not built**
  Its icon is a new file in the mod folder. **Not built**
- The panel reloads the log when it starts a watch. **Not built**
- Herdr calls: `agents()`, `focused()`, `panes()`, `terminals()`, `spaces()` for a space's `machine`, `nextCommand()`, `exec`, `readTextFile`, `watchFolder`, `window()`, `theme()`, `settings()` and `checking()`.
  - The board also calls `props()`, `shared()`, `setShared()`, `home()`, `pickFolder()`, `openOverlay()` and `closeOverlay()`.
  - It calls `run` with `tab.select`, `tab.close`, `pane.close` and `agent.focus`.
  - The panel also calls `props()`, `shared()`, `panes()` and `closeOverlay()`, and `run` with `tab.new` and `tab.select`. **Not built**
  - It starts agents with `herdr-app do tab.new` and `space.new`, through `exec`.
  - It types the build command into a live session with `exec`: `hc get`, then `hc send`.
    `typeWhenFree` in `board-launch-rules.js` guards the send.
  - `board-launch-rules.js` holds the pure launch rules, and `board-launch.js` starts the sessions.
    Its `exec` scripts run `test`, `grep`, `kill -0` and a login shell's `command -v`, and all of them only read.
  - To follow runs, it also runs `find`, `grep`, `tail` and `git worktree list` with `exec`, and all of them only read.
  - A remote machine that `exec` cannot reach counts as not reachable.
  - An open board that is in sight loads again when its cards or an agent's status change.
    It also loads every 5 seconds, or every 10 with a remote machine in view.
    While a launch waits for its session, it asks for that session every 2 seconds, also with another tab shown.
  - `settings()` gives the zoom and the font sizes, which a clamped offset needs to know about.
- Colors come from `theme()`.
- The in-progress mark is a static triangle and never animates, though Herdr's `AGENTS.md` recommends native animation.
  - The timers are the 5 s clock, the 500 ms check, the polls, the waits of the watch, and the 8 s guard on each call.
  - One more timer, `cx.timer.after(0, …)`, fires once in `render` to ask for the second render of the follow rules.
  - The waits of the watch are 300 ms to join a burst, 2 s before a new watch, and 10 s after a watch that fails.
  - The 500 ms check reads Herdr state only, and starts a load only while the window is visible.
  - The guard races each `readTextFile` call against `cx.sleep(8000)`, and `exec` takes an 8 s timeout.
  - The board gives its check before a launch 20 s, `herdr-app do` 30 s and `hc send` 10 s.
  - A board copy also ticks each second.
    It waits 800 ms to find its pane, and in steps of 200 ms for the first load.
  - The build holds every other load while the window is hidden, and runs it when the window is visible again. **Not built**
- Toolkit points behind the rules above:
  - The two-line cut of a subject and a `description`: gpui-kit has no line-clamp, only `text_ellipsis` and `truncate`.
  - The fallback is a clip at two line heights with no ellipsis, which gives no sign that text was cut.
  - The picker age is `age()` in `fmt.js`, a small function of its own, not space-patrol's `ago()`.
  - The stage count drops with `flex_wrap`, `overflow_hidden` and `flex_row_reverse`, since gpui-kit has no text measuring. **Not built**
  - The switch to two lines comes from the width that `on_size_change` reports and an estimate of the text width. **Not built**
  - The command's no-wrap element: gpui-kit has no word-break control. **Not built**
  - At 150% text and 260 px together its first part can run past the panel's edge, and the full command is in the label. **Not built**
  - The tab title comes from the layout block's `"title"`, since space-patrol reads `c.title ?? … ?? c.content?.mod`.
  - A plain `div` with an `accessibility_label` must be reachable by a screen reader. **Not built**
  - A cut line has no tooltip.
  - The focus ring: gpui-kit has no outline or offset, so one hint is a wrapper with 2 px of padding and a 2 px `foreground` border. **Not built**
  - As the list's direct child, the wrapper sits inside the child's bounds and does not clip at the list's edge. **Not built**
  - For a box taller than the list, the reveal gives what `scroll_to_item` gives, which is the top of the box at the top of the list.
  - With several agents probed, the profile folder comes from the session file of the first probed agent, in `targets` order. **Not built**
  - The recorded offset of step 4 is read in the second render after the request, also after the scroll to the top.
    The first render draws the change and its layout runs the request, and the first render starts one timer that fires once and asks for the second.
    Only a render starts it, so at most two renders follow each request, and no polling runs whether the window is hidden or not.
    The second render reads the offset of that layout.
  - The same read follows a line that leaves following on, and a zoom, text size or list size change, so a clamp is not read as a user scroll.
    Until that read has run, a step adopts the offset and does not compare it. **Not built**
  - The list's children are a 2 px spacer, then the boxes, so `scroll_to_item(0)` shows the top and box i is child i + 1.
  - A content change can clamp the offset and cause a false pause. **Not built**
  - Such changes are a box removed, a fold, a run switch and a zoom change. **Not built**
  - Event sizes are window pixels. **Not built**
- The modules in `mods/spec-flow/`:
  - `main.js` is the view: the root, the fixed rows, the list, the picker state and the follow glue.
  - `refresh.js` runs the actions of `plan.js`, which decides when to load: the watch, the polls and the burst wait.
  - `source.js` runs the `exec` scripts and `readTextFile`; `load.js` probes, lists, reads and settles one view; `state.js` picks candidates and the switch state.
  - `log.js` turns log lines into runs, boxes and agent rows.
    A box is one task, or the tasks of one step; a late review, verify or report task joins the run of its step there.
  - `follow.js` holds the follow rules.
  - `boxes.js`, `agents-view.js`, `runs-view.js`, `picker.js`, `strip.js`, `messages.js`, `marks.js` and `control.js` draw; `box-text.js`, `runs-text.js` and `fmt.js` make their text.
  - `wait-toggle.js` draws the waiting toggle.
  - `agents.js` finds the tab's agents; `demo.js` holds the demo scenarios and a fake `Source`.
- A copy of the mod is the board, one of its dialogs or the panel, by its `props()`: `{ board }`, `{ dialog }` or neither.
  - `board-view.js` draws the board, and `board-menu.js` the card menu, in a `Popup`.
  - `board-dialogs.js` draws each dialog of the board in an `openOverlay` copy.
    The add dialog, the card editor and the delete, remove and move back confirms write the store themselves.
    The land, resume, build and send dialogs ask their board copy to act, through `spec-flow.board-focus`.
  - `board-store.js` reads and writes the cards, and reads the space; `board-cards.js` picks and changes the cards; `board-demo.js` holds made-up cards.
  - `board-sessions.js` reads the logs, the agents' sessions, session titles and main checkouts.
    `board-log.js` reads the column marks, the branch and the land events from a log.
    `board-runs.js` moves the cards, gives their agent states and picks the runs with no card.
    `board-notices.js` draws the banners and the list of those runs.
  - A mod tab's `props()` name no pane, so a board copy finds its pane after its first layout or a mouse press.
    It waits 800 ms, since a new tab shows late, and looks again up to 5 times while no pane is there.
    It takes no pane when the owner moved to another tab meanwhile.
    It takes this mod's pane in the shown tab, a claimed one first, and its space is the space of that pane.
  - A new board copy in a space that has a board selects that tab and closes its own.
    A terminal split into its tab stays, and only the board pane closes.
- `install.sh` copies `mods/spec-flow` into `~/.config/herdr-app/mods/`, as space-patrol's does.
- Screenshots and `preview.png` use demo data only, since a log line can hold project text.

### The board

- spec-flow's `/spec-flow:build` skill gives fixed stages that the board reads, and the owner can also run it by hand.
- spec-flow's `/spec-flow:feature` writes its plan to a local file that git ignores.
  `/spec-flow:build` reads that file, also in a new session, so the board can start a build in one.
  spec-flow chooses the file path, and the board does not read the file.
- The log contract in `~/Code/spec-flow/README.md`, "Progress log", has the branch, a land event and a build end mark.
  The end mark is one distinct mark that says that `/spec-flow:build` ended the whole build.
  The branch is the feature branch, not the checked-out branch.
  The land event is written only after the push succeeds, and carries the feature branch and the main checkout.
  The board reads that event for `Done`, and reads the end mark for `Built`.
  The board lands that branch.
  spec-flow chooses the key and event names, and how its hook learns the feature branch.
- spec-flow's `scripts/progress-chart-html.sh` takes session ids.
  It takes several sessions, so that one page covers a card's planning and build sessions.
  It charts the given sessions, also with no `clarify` task, and nothing outside them.
  With no session it charts only the last run of a project.
- The store also keeps what stops a removed or cleared card's run from coming back.
- The board adds `gh issue view` for a lookup, and a read of the folder's `origin` remote. **Not built**
  It picks a folder with `pickFolder`.
  It finds a folder's main checkout with `git worktree list`.
  It starts agents with `herdr-app do tab.new` and `space.new`.
  It types into a live session with `hc send`, and reads its status with `hc get`.
  It also runs the chart script. **Not built**
- The agent command and its settings come from space-patrol's shared store, as its `launch.js` and `store.js` read them.
- A space's folder follows `folderOf` in space-patrol's `store.js`.
- The session title of an added card is the one that `sessionTitle` in space-patrol's `launch.js` reads.
- The mod has icon files for the `state unknown` mark and the card's edit, session, resume and menu buttons.
- It gets the icon file for the chart button. **Not built**
- A machine with no space gets one from `space.new`, with its `machine` and `focus: false`.

## Watch out

- `stamped_task_id` is a best guess; the contract names four wrong cases.
- Spec-flow's hook (`~/Code/spec-flow/scripts/progress-log.sh`) logs only a non-null `stage` and `round`.
  A deleted `stage` key never reaches the log, so a task cannot lose `stage` in a real log.
  In Claude's own task list a task can lose `stage`, but the log never shows it, so the panel keeps that box.
  Only the `deleted` status removes a box, and the rules on a lost `stage` and a null key stay as tolerance.
- A missing `session_end` does not prove a session is live.
- A panel so short that the toggle fills the 40% leaves no room for the note, the error line and `Sessions`.
  The toggle sits in the footer row and takes nothing of the 40%. **Not built**
  This replaces the line above. **Not built**
- A permission prompt writes no wait line, so its time counts as work.
- Steps match within a run.
  If the coordinator creates the next milestone's `build` task before every task of the last milestone is done, "Runs" keeps both in one run.
  A reused `step` value then joins their tasks into one box.
- A coordinator may resume an agent for a later step after a new run opened.
  Its spans then show in the boxes of the runs its stamps name, so one agent may have rows in several runs.
- A late task can move back to the run before while another task still holds the run it opened.
  It then lands in a run that is not the newest, so the run is not live.
  An open task there shows the square and `no end recorded`, and its clock stops.
  The real flow sets `step` at once, so this is rare.
- One wait can count in two boxes, so their waiting times may add up to more than the wall time.
- An agent that crashes leaves no `subagent_stop`, so its open span looks like a running agent.
  An open wait on its side then ticks with no end while its own run is the live run.
  It spoils only the rest of that run, and stops counting when a later run starts.
  The panel gives no hint of it.
- `readTextFile` reads one file, and the `herdr` module has no call that lists a folder.
- `terminals()` is typed `Record<string, any>`, so its `foreground.pid` field is untyped; space-patrol reads it in `agents.js`.
- `watchFolder` takes no machine, is shared by every mod with at most 64 at once, and an idle watch can be reclaimed.
- Timers run while the mod is hidden.
  Herdr gives a mod no call that tells whether its tab is the shown one in a stack, so a hidden tab may still tick.
- A plugin's data folder can be missing while the plugin is installed, as with an installed plugin that has not written yet.
- Uninstalling spec-flow deletes the data folder, and a log is never pruned.
- `herdr-app check` runs `init()` for real.
- A mod reached through a symlink is not reloaded: run `./install.sh`.

### The board

- `run("tab.new", …)` returns null, so the board starts tabs with `herdr-app do`, which prints `{space, tab, terminal}`.
  It exits 1 with `{error}` when it makes nothing.
  The board ties the card by the session id it chooses.
  A card's new session joins `sessions` once it shows, and until then only `launch` holds its id.
- `claude --session-id <uuid>` keeps the id on `--resume <uuid>`, and `/clear` gives the same process a new id.
- A resumed session keeps its id also while the first one is live, so two session files can hold one id.
- `<config>/sessions/<pid>.json` shows within about a second, before any message, with `sessionId` and a `status`.
  The transcript shows only at the first message.
- The session file goes at `/exit` and `hc kill`.
  After `SIGKILL` it can stay, so it proves that a session existed, not that it is live.
- At a trust prompt there is no session file, and `hc get` shows `blocked` with the kind `permission`.
- With the log off, a session that starts and exits while no board copy is in sight reads as never started.
- `tab.new {argv, task}` puts `task` last in `argv`, and keeps quotes, newlines, `$` and backticks.
  `argv` can start with `env K=V`.
- The tab starts the agent through an interactive login shell, so a prompt from that shell holds the launch.
  An oh-my-zsh update question is such a prompt.
- `hc send --if idle` matches the core's state.
  An agent that the app shows as `idle` can still be `done` there, and `--if idle` then refuses it.
- `hc send` without `--if` types to a `done` agent, and Claude queues it for a `working` one.
  It refuses a `blocked` one.
- `hc send` waits for a person's unfinished draft, for 60 seconds after their last key, and judges `--if` only after it.
  An older draft does not hold it, and is submitted with the sent text.
  `--if` takes `idle` or `working`, so it refuses a finished agent, which is `done` in the core also once seen.
  Stopping the `hc send` process during that wait cancels the send.
- `hc send` returns when the turn starts, or about 5 seconds after the text is in when none starts.
  It can also wait about 3 seconds for quiet first, so the board stops a call only after 10 seconds.
  A stopped call can still have typed its text.
- The plain send to a `done` session has no status guard.
  A turn that starts between the refused `--if idle` send and the plain one gets the text.
- `hc send` run inside a Herdr terminal wraps the text in `<hc from>`, so a slash command does not run.
  Sent by the mod, it runs as typed.
- `foreground.pid` in `terminals()` is the pid in the session file, and for a remote terminal the remote pid.
- `agent.focus` shows the terminal's space and tab.
- `run("space.new", …)` returns null too; `herdr-app do space.new` prints the ids.
  Its `machine` must be `""` for this computer, and `focus: false` keeps the shown space.
- space-patrol gives a new local space its active profile and records its folder, and adds no home tab.
- A remote `exec` has a plain `PATH`, so `claude` in `~/.local/bin` is not found without a login shell.
- space-patrol's `sessionTitle` reads on this machine only, so a remote run's title is read on its machine.
- With no session id, the chart script charts from a `clarify` task, so a build session alone gives no chart there.
- A click on a button inside a clickable card, and a drag made from mouse events, are not tried by hand.
- A tooltip shows for the pointer only, not on keyboard focus.
- To scroll, `ScrollHandle` only has `scroll_to_item`, on direct children, so an edge drag can scroll by whole columns only.
  It cannot reveal one card inside a row that is a single child.
- `focus()` on an element that is out of view does not scroll to it.
- `cx.notify()` is not allowed in `render`: the board stops at its last good frame, and `herdr-app check` still passes.
- A mod tab starts only when it is first shown, and `<mod>.<command>` reaches every shown copy and no hidden one.
  With no shown copy the command fails, so the palette entry that opens the board is `tab.new {mod, props}`.
- A copy gets no id of its own tab.
  In `init`, `focused()` and `panes()` can still show the state from before the new tab.
- The mod does not get `CLAUDE_PLUGIN_ROOT`, so it has to find the installed chart script. **Not built**
  `claude plugin list --json` gives `installPath`, and `readFromFolder` for a plugin that Claude reads from a folder.
  A session then uses `readFromFolder`, and the older copy in `installPath` can lack the script.
  A session with its own `CLAUDE_CONFIG_DIR` logs in that folder, which the script must be told. **Not built**
- `/spec-flow:land` and `/spec-flow:feature` are slash commands.
  A slash command as `task`, or sent by the mod with `hc send`, runs as typed, with its arguments over several lines.
  This holds also with `disable-model-invocation: true`, which `land` sets, so the model cannot call it in its place.
- `/spec-flow:land` refuses to run from the feature worktree.
  It stops when the profile's "Merge" line holds a command, and it may ask the owner before it goes on.
- The coordinator runs in the main checkout and builds in worktrees, so its checked-out branch is not the feature's branch.
- A space has two folders: Herdr's `folder`, and the one space-patrol keeps for it.
  Herdr's is where the space was made, often another project, so the board uses space-patrol's.
- With no branch argument, `/spec-flow:land` lists the branches and asks, even when there is only one.
- The event of a land in a new tab comes from another session than the card's run.
  So the board ties that event by machine, branch and main checkout.
- gpui-kit's `on_drop` takes only files, so a card drag is built from mouse events. **Not built**
- A card holds project text, so `preview.png` uses made-up cards.

## Done when

Each check is an action and the result a tester sees.
The rule's text is above.

- Choose `Spec flow` in the command palette, in a layout with no block for the panel: the panel opens over the window.
  Choose it again: it closes.
- Run a session at stage 3 of 6: six boxes in creation order, the third active with its agents.
- Log a task with no `stage` key: no box, no run.
  Then give it `stage`: a box from that line.
- Delete a task: its box goes, and the run test counts it as deleted.
- Try a hand-made log line that deletes a `stage` key: the box goes, and the run test counts it as deleted.
- Make a stage task after all earlier ones are completed, deleted or no longer stage tasks: a new run starts.
- Log an update for an unseen task, and a `task_create` with no `task_id`: the panel does not change.
- Log a `metadata` with a null key: that key goes and the others stay.
- Complete and reopen a review task: its time is the sum of both spans.
  With waits in the log, it is the work time of both spans.
- Log a second `in_progress` on an `in_progress` task: no new span starts.
- Log an agent with an `agent_call` stamp, then a resumed start with no stamp: the resumed span adds its time to the call's box, and no row shows in "Other agents".
- Log `deleted` on an open task: its span ends there.
- Open a log with a wait inside a span, the toggle off: the box's time is its spans less the wait, and no waiting figure shows.
- Turn the toggle on: the box adds the waiting figure, and its main time stays the same.
- Reload the panel: the toggle is off again.
- Open a log with no wait lines: the toggle shows, and no box has a waiting figure.
- Open a message, the picker or an error line alone: the toggle does not show.
- Open an earlier run and its boxes, with waits in the log, the toggle on and then off.
  Its boxes show the work time and the waiting figure as the current run's do.
  The run's line keeps its wall-time total.
- Scroll the list with the toggle on: the toggle stays put, and the fixed rows with it still stop at 40% of the panel's height.
  This replaces the check above with the footer row checks on scrolling and on the 40%. **Not built**
- Tab to the toggle and press Enter or Space: it changes.
  Its label reads `Waiting time, on` or `Waiting time, off`.
- Run `herdr-app do spec-flow.demo36`: the toggle and the waiting figures can be tried.
- Run `herdr-app do spec-flow.demo40`: each agent of the session shows in the place that "Agent rows", "Run by stamp" gives it.
  Its description names its case.
  Run 1 has a skipped box.
  Run 2 has the boxes that its agents are stamped to.
  The late review's run is dropped, so only two runs show.
- Check the toggle's state in grayscale: it reads from the knob side, and no word shows.
- Look at the toggle at rest, on hover, pressed and with keyboard focus: no frame or fill at rest, then the `hover` fill, the `selected` fill and the focus ring.
- Look at the toggle at 150% text and 260 px: it keeps its own row, above the `Sessions` row.
  This replaces the check above with the next one. **Not built**
- Look at the toggle with stage boxes: it is at the right of the footer row. **Not built**
- Look at the footer row in the standard and the LCARS look: a 1 px `border` line runs along its top. **Not built**
- Look at the button and the toggle: each is 36 px high. **Not built**
- Look at the button icon: a framed board with columns, 16 px, and on hover a 28 px fill. **Not built**
- Press the button: it has the `selected` fill and a `foreground` icon. **Not built**
- Narrow the panel with stage boxes: the text wraps to two lines, then the toggle moves above the button, which stays bottom left. **Not built**
- Narrow the panel under about 114 px: the text is clipped, the switch stays whole, and the label still reads `Waiting time, on` or `off`. **Not built**
- Tab through the footer row when it has two lines: the button comes first, then the toggle above it. **Not built**
- Narrow the LCARS panel until the text has two lines: the toggle is 44 px high. **Not built**
- Point at and click the empty part of the footer row: no fill shows and the toggle does not change. **Not built**
  Point at the text or the switch: both take the `hover` fill. **Not built**
- Scroll the list with the toggle on: the footer row stays at the bottom. **Not built**
- Open a message, the picker, an error line alone and the first load: the footer row shows with `Open board` at the left and no toggle. **Not built**
- Look at `Open board` in the standard and the LCARS look: a kanban-columns icon in a button with no text, border or fill at rest. **Not built**
- Point at it: the `hover` fill, the icon in `foreground` and the tooltip `Open board`. **Not built**
- Tab to it: the focus ring shows, its label reads `Open board`, and Enter or Space acts. **Not built**
- Click it in a space with no board tab: a board tab opens in that space. **Not built**
- Click it from another tab of a space with a board tab: that tab shows, and no second one opens. **Not built**
- Click it on the board tab: nothing changes. **Not built**
- Open the panel as an overlay over the board tab and click it: the overlay closes, and the board tab stays. **Not built**
- Turn on demo mode and click it: the real board shows. **Not built**
- Open the panel from the palette as an overlay and click it: the overlay closes, and the board tab shows. **Not built**
- Turn the toggle on in a box with a waiting time: `waiting 2h 25m` shows under the work time, with `waiting` in `muted` and the time bold in `foreground`.
- Log a `wait_start` with `wait` of `AskUserQuestion`, `ExitPlanMode` and `Elicitation`, each with a `wait_end`: each counts.
- Log a `wait_start` with no `wait_end`: the next line of its side ends it.
- Log a `wait_end` with no open wait on its side, and a line that is not JSON inside a wait: neither changes the box, and the wait goes on.
- Log a `session_start` or `session_end` inside a wait: it does not end the wait.
- Log a wait inside an agent, with `in_agent_id`: the next line of that agent ends it, not a main session line.
- Log a wait that starts before a box's span and ends inside it, or the reverse: only the part inside the span counts.
- Log one wait while two boxes are in progress: it counts in both boxes.
- Log a main-session wait and an agent wait that overlap in a box: the waiting figure counts the union once, and the work time is not below zero.
- Open a live session with a wait that has no later line: the box's work time stops and the waiting figure ticks.
- Open the same log in a session that is not live: the open wait adds nothing.
- Open a dead session with a box that has a closed span and an open span, and a closed wait inside the open span: the box shows only the closed span's work time and waits.
- Log a wait whose ending `ts` is earlier than its starting `ts`: it counts as 0 seconds.
- Log a `task_update` for an unseen task inside a wait: it ends the wait.
- Log an event the panel does not know, with no `in_agent_id`, inside a main-session wait: it does not end the wait.
- Open a dead session with a wait that never ends and an unreadable `ts` on its start line: no box is blanked, and the closed spans keep their times.
- Log two `wait_start` lines in a row on one side: the second line ends the first wait.
- Open a live session with a wait still open, its start line's `ts` unreadable, and a box span that opens after that line and is still open: the span so far counts as waiting time, adds no work time, and the box is not blanked.
- Open a live session with a wait still open, its start line's `ts` unreadable, and a box span that opens and closes after that line: the whole span counts as waiting time, adds no work time, and the box is not blanked.
- Log an agent's open wait in the live last run: the box's work time stops and the figure ticks.
- Log an agent's open wait in a run that a later run follows: neither run gets anything from it, and the earlier run keeps the work time of its closed spans.
- Log the same wait with an unreadable `ts` on its start line: nothing blanks in either run.
- Log an open wait that starts before the first run: it counts in no run.
- Log a `wait_start` with a missing or unknown `wait` value: it counts as a wait.
- Log an unreadable `ts` on a `wait_start` or `wait_end` while a box's span is open: that box's waiting figure and work time are blank.
- Open a dead session with a box that has a closed span and an open span, and a wait line with an unreadable `ts` inside the open span: the closed span's work time and waits still show.
- Log a wait with an unreadable `ts` on its end line, and a span that opens and closes wholly between its two lines: the whole span counts as waiting time, adds no work time, and the box is not blanked.
- Log an unreadable `ts` on a `turn_end` that ends a wait: the boxes open at the wait's start or at that line are blank.
- Close a box's span between a wait's start and its ending line, with the ending line's `ts` unreadable: that box is blank too.
- Log such a line while no span is open at either line: no box changes.
- Log waits whose raw total, before rounding, is less than 1 second in a box, the toggle on: it shows no waiting figure.
- Look at a pending and a skipped box with the toggle on: neither has a waiting figure.
- Look at an agent row and an earlier-run total with waits in the log: they match the log with no waits.
- Read the label of a stage box with the toggle on and off: it speaks the work time.
  It speaks `waiting` and the waiting time only when the figure shows, as in `49 minutes, waiting 2 hours 25 minutes`.
- Log a build, a review and a report task with one `step`: one box shows, at the build task's place.
- Complete a build, then create a review task with a `stage` and the same `step` in its `task_create`: it joins the build's box and run, and opens no new run.
- Create the review task with a `stage` and no `step`, then a `task_update` that sets the same `step`, with no other task joining the new run in between: the result is the same box, and no new run shows.
- Log a hand-made `task_update` line with a null `step`: the task has its own box.
- Create a review task with a `stage`, so it opens a new run, and create another stage task in that run.
  Then set the review task's `step` to match the earlier run: only the review task moves to that run and its box, and the other task stays in the new run.
- Create a review task with a `stage`, so it opens a run, then another run starts after it, then set the review task's `step` to match the first run: the task stays where it is.
- Set a `step` that matches only an older run: the task stays in its own run and box.
- Create a stage task with no matching `step`, after every earlier task is completed: a new run starts, as today.
- Delete a task of a step, or remove its `stage`: it counts in no status, time, subject, round, place, id or agent of the box.
- Set a joined task back to `pending` after it ran: the box still counts it as started.
- Set a task with no `step` back to `pending` after it ran: its box shows pending.
- Delete every stage task of the newest run.
  Then create a `review` task with a `step` that matches the run before it: no match, so a new run opens.
- Move a late task back to the run before, with an agent and an open wait logged in the run it opened.
  The agent row and the open wait count in the run it joined, as with a `step` in the `task_create` line.
- After a move-back drops a run, create a later late task with a `step` that matches the earlier run: it matches that run.
- Log an agent that worked twice in one step box: one row, sorted by its first start in the box.
- Log two tasks with no `step`: each keeps its own box.
- Log a `task_update` that sets a new `step` on a task: it moves to that step's box.
- End the last run with step `s1` done, then start a `build` task with step `s1`: a new run starts, with its own `s1` box.
- Do the same with a `review` task with step `s1`: it joins the last run's `s1` box.
- Create a `verify` task, and then a `report` task, each after the last run ended, with a `step` that matches a task of that run: each joins that run's box.
- Create a `build` task that opens a new run with its stage only, then set a `step` that matches the run before in a later `task_update`: it stays in its own run.
- Join a stage task to an open run by "Runs", then set a `step` that matches the run before: the task stays.
- Start the build task of a step, finish it, and leave the review pending: the box stays in progress, and its clock stops in the gap.
- Finish every task of a step, one of them skipped: the box is completed.
  Skip every task: the box is skipped.
- Run two tasks of a step over the same minute: the box counts that minute once.
- Log waits across two tasks of one step: the waiting figure is their union, cut to the spans.
- Look at a step box: the subject is the latest build subject, or the first-created task's subject with no build task.
  The round line is the review task's round.
- Open a dead session with an open span in one task of a step: the box shows `no end recorded` and the time of its closed spans.
- Open a dead session with a step whose build is done and review pending: the box shows the square and `no end recorded`, and the build's time.
- Log a step with every task skipped: the box is skipped.
  Log one done task among skipped ones: the box is completed.
- Log a step with two `build` tasks and two `review` tasks: the subject is the first build's, the round is the later review's.
- Log an agent stamped to a skipped task of an in-progress or completed step: its row is in that box. Stamp it to a task of an all-skipped or pending box: "Other agents".
- Open a candidate whose latest `in_progress` task is a review of a joined step: the picker row shows that review task's subject.
- Log an agent in the build task and again in the review task of one step: one row in the box, with the sum of both.
- Log an agent stamped to a pending task of an in-progress or completed step: its row is in that box, not in "Other agents".
- Log run 1 with its stage tasks, all completed.
  Log a task T1 of step 1 with no `stage`, and start an agent stamped to T1.
  Then give the build tasks, T2 of step 2 among them, their `stage`: a new run 2 opens.
  T1 never gets a `stage`.
  Resume the agent, stamped to T2: the step 2 box of run 2 shows the agent with the resumed span's time, and run 1 does not show that span.
  The first span names T1, which has no run, so it is in "Other agents" of the run current at its start line.
- Log the same agent, but T1 also gets a `stage` in run 2, in the step 1 box: the first span goes to the step 1 box of run 2, as the task's run decides, and not to run 1.
- Log an agent with spans stamped to tasks of two runs: one row in a box of each run, and each row's time is only its spans there.
  The row of the earlier run, if open, shows `no end recorded` and counts its closed spans.
- Log an agent with only `subagent_stop` lines, one with an `agent_type`: it shows one row with no start and no time, in "Other agents" of the run current at its first stop.
- Log an agent with an `agent_call` stamped to a task of run 1, no `subagent_start`, and the current run 2: its row, with no start, is in the box of that task in run 1, and not in run 2.
- Log an agent with an `agent_call` with no stamp, no `subagent_start`, and a `subagent_stop` in a later run: its row is in "Other agents" of the run current at the `agent_call` line, not at the stop.
- Log an agent with an `agent_call` with no usable stamp and no start, with no run current at the `agent_call` line, and a `subagent_stop` in a later run: it shows nowhere.
- Log an agent with an `agent_call` with no stamp and no start in a run that a move-back then drops: its row is in "Other agents" of the run the moved task joined.
- Log an agent with an `agent_call` stamped to a task of a pending or skipped box, and no start: its row is in "Other agents" of that task's run.
- Log an agent with an `agent_call` with no stamp and no `subagent_start`: it shows one row with no start, in "Other agents" of the run current at the `agent_call` line.
- Log an agent with spans that land in "Other agents" of two runs: one row in each group, each with its own spans only.
- Log an agent whose stamp names a task that is deleted, never got `stage` or lost it, or does not exist: its span is in "Other agents" of the run current at its start line.
- Log a span stamped to a pending or skipped box of an earlier run: it is in "Other agents" of that run, not of the run current at its start.
- Move a late task back while another task joined its new run, with an agent stamped to the moved task: the agent is in the box of the run the task joined, and not in the new run's "Other agents".
- Log an agent with no stamp in a run that a move-back then drops: its span is in "Other agents" of the run the moved task joined, and the dropped run is not listed.
- Check an earlier-run line with a joined step: the stage count counts boxes.
- Check a joined box's label: subject, state, round and time, in that order.
- Rename a review to a new round: the box shows the new round, from `metadata.round` or else the subject.
- Give a subject `Round 2`, `round 2:` or only `round 2`: the first two lose it, and the third stays as logged with no round line.
- Complete a task with `SKIPPED` in its subject: it shows as skipped.
- Look at a pending, a skipped and a never-started completed box: none shows a time.
- Set two stages `in_progress`: both boxes are active and tick.
- Log a line with two active boxes: only the first is revealed. **Not built**
- Set a log `ts` ahead of the clock: no time shows below zero.
- Open a dead session with an open stage span and one closed span: the box shows the closed time and `no end recorded`.
- Open one with no closed span: the time slot is empty.
  Add a round: `round N` comes first.
- Open a dead session with a started agent and no stop: its row shows `no end recorded` and no time.
- Open a live session with a started agent and no stop: its row ticks and shows `running`.
- Log an agent with no stamp, or a stamp that names no box, a pending box or a skipped box: it is in its run's "Other agents".
- Log an agent before the first stage task: it is not shown.
  An agent from an earlier run shows under that run.
- Log a task, then `deleted`, then a later update or a `task_create` with the same `task_id`: it stays deleted and shows no box.
- Log a `subagent_start` with a missing `ts`, or one `Date.parse` cannot read: its row shows `no start recorded` and still sits in its stamped box.
- Log a `subagent_stop` with an unreadable `ts`: the row is stopped, not running, and its time is blank.
- Log an agent with three start-and-stop pairs in one box, minutes apart: its time is the sum of the three spans, not first start to last stop.
- Log pairs for one agent that name two boxes: it shows one row in each box, and each row's time is only that box's spans.
- Log a pair that names a pending box, a skipped box or no box: that row is in "Other agents".
- Log another `subagent_start` for it in one box, with no stop:
  in a live session that row ticks and shows `running`, and its time counts the earlier spans in that box.
  The other rows do not tick.
- Open the same log in a session that is not live: that row shows `no end recorded` and the time of its closed spans.
- Log a `subagent_start` or `subagent_stop` with an unreadable `ts` on a later span: that row's time is blank, and the agent's other rows keep theirs.
- Make that unreadable start the first span the agent has in that box: the row shows `no start recorded` and sorts last.
- Log an unreadable `ts` on a line that opens or closes a counted span: that box's time is blank.
- Make that line a run's first `in_progress` or last `completed`: the run's total is blank too.
- Open a live session with an open span whose start `ts` is unreadable: the box's time is blank.
- Open a dead session with an open span whose start `ts` is unreadable, and a closed span: the closed spans' time still shows.
- Log an unreadable `ts` on a repeated `in_progress` that starts no span: the box's time still shows.
- Log an `agent_call` with no `agent_id`, or an agent with no start: a row with `no start recorded` and no time.
- Log a `subagent_stop` with no `agent_type` for an agent with no other line: no row shows.
  Give that stop an `agent_type`: a row with `no start recorded` shows.
- Log an agent with no `description`: its row has the type and time only.
- Log agents with start times out of file order: rows follow the start `ts`, no-start rows last, in a box and in "Other agents".
- Give a long `agent_type`, `description` and subject: the type is cut at one line, the other two at two lines.
- Give a long subject on a picker row: it stays on one line.
- Check an agent row and a box: monospace `agent_type`, `description` below, time at the right, and a header only for an active box with no agents.
- Check the `Other agents` label: 12 px, weight 600, `muted`, no uppercase.
- Fold and open: a done box shows its agents on one click and folds on the next. **Not built**
- Click a pending, active or skipped box, or a done box with no agents: nothing happens, and the done box shows no chevron. **Not built**
- Reload with boxes and earlier runs open: all are folded. **Not built**
- Check the chevron and hover: it points right closed and down open in `foreground`, and a hovered header or earlier-run line takes `hover`. **Not built**
- View the five states in grayscale: five distinct shapes tell them apart.
- Check the mark colors: pending and skipped `idle`, in progress `working`, completed `done`, no end `blocked`.
- Trigger an error line and an over-limit log: each shows the outline warning triangle, not the in-progress triangle.
- Open a live active box: it has the `accent` 1 px edge.
- Open a no-end box in a dead session: it has the plain `border` edge.
- Check the subjects: bold when active, regular `foreground` when done, regular `muted` when pending or skipped, and a no-end box in its earlier style.
- Check a stage box: mark, subject, time or `skipped`, a chevron when it folds, and `round N` under the subject.
- Check the times: `0s`, `41s`, `4m 12s`, `3m 02s`, `1h 08m` and `1d 02h` for matching spans.
- Check start times: `11:20`, `8 Dec 14:05` and `8 Dec 2025 14:05` for today, this year and an earlier year, in local time, also in a remote space.
- Check picker ages: `<1m ago`, `Nm ago`, `Nh ago` and `Nd ago`.
- Watch the clock: it ticks every 5 seconds.
- Open a session log with the switch off: the log shows with the note on top, also for a log over 1 MiB.
- Use switch values `on`, `ON`, ` on` and no line: only the exact line turns it on. **Not built**
- Open with no candidate log and the switch off: the log-off message shows, with or without a `progress/` folder.
- Open with the switch on and no candidate log: a missing and an existing `progress/` folder show their own messages.
- Turn the log on with no `progress/` folder: the first log line shows within 10 seconds. **Not built**
- Open candidates that all lack a stage task, or whose stage tasks were all deleted: the no-stage-task message shows, with the note above if the switch is off.
- Read the profile: it comes from the probed session file's `cwd`, else the focused Claude pane's `cwd`, else the first Claude agent pane's, never a parent. **Not built**
- Open a tab with only non-Claude agents, and then one with no agent: each shows its message.
- Check each message: title and help line as given, centered, with the glyph, no spinner.
- Change tabs before the probe returns: the first-load message shows, never the other tab's view. **Not built**
- Fail a read over a good view, then read well: the old-view error line shows, then clears. **Not built**
- Fail the first load: the error line shows alone at the top of the list area, in the given style.
- Open a log over 1 MiB alone: its error text shows.
- Open a tab with two Claude agents, one probe failing: both are probed, and the failed one adds its folder-match logs. **Not built**
- Open a tab with a Claude agent and a shell, with the shell focused: the Claude agent's session shows. **Not built**
- Focus a Claude pane in a tab with several: its session wins over the tab's other agents. **Not built**
- Run an agent with `app` of `claude-code`, and one with `program.key` of `claude`: both count as Claude agents. **Not built**
- Start an agent with `CLAUDE_CONFIG_DIR` set to a `~/.claude-*` folder: the probe finds its session, and its log shows and updates.
- Use a pane `cwd` that is a subfolder of a log's `project`: no match. **Not built**
- Check the log folder: it follows `CLAUDE_CODE_PLUGIN_CACHE_DIR`. **Not built**
- Have logs in `~/.claude` and a `~/.claude-*` folder for one project: the folder match finds both, and the picker lists them.
- Open two candidates with stage tasks: the picker lists them newest first, with the heading, a bold folder name, the age and the cleaned subject.
- Look at the shown session's row: `current` stands at the right end of its second line.
- Log `in_progress` on two stage tasks of a candidate: its row shows the subject of the most recent one, even if done now.
- Open a candidate where no stage task went `in_progress`: its row shows the first stage task's subject.
- Open one candidate with a stage task: its session shows with no picker and no control.
- Open an over-limit candidate: it has an error row, a click shows its error alone, and the folder match finds it. **Not built**
- Click a picker row, open the picker again, change agents, reload: the choice holds until the agents change and not across a reload. **Not built**
- Press `Close` and `Escape` in the picker: the earlier view returns, and with the picker as the first view `Close` is hidden and `Escape` does nothing. **Not built**
- Open `Sessions`: the up-down glyph, the word and the count show.
- Read its label: `Sessions, N candidates, choose another`. **Not built**
- Open the picker: the heading row replaces `Sessions`.
- Open the picker with an error line and the switch off: no note shows, and the error line stays above the heading row.
- Scroll the list: the fixed rows stay put.
- Show the note, an error line over a good view and `Sessions`: they stand in that order.
- Fill the fixed rows past 40% of the panel's height: they stop at the cap and scroll inside it.
- Turn the toggle on in a box with a waiting time: its time column has two lines, and its subject is narrower.
- Show the toggle with the other fixed rows past what is left of the 40%: the toggle stays in view and the others scroll.
  This replaces the check above with the next one. **Not built**
- Fill the fixed rows past 40% of the panel's height, with stage boxes: they scroll inside the cap, and the toggle stays in the footer row. **Not built**
- Read the note: its text is as given.
- Look at the note: no fill, a 1 px `border` edge and an 8 px radius.
- Narrow the panel or enlarge the text: the note wraps to more lines. **Not built**
- Check the command: plain 12 px monospace, never ellipsized, whole on its own line when it does not fit. **Not built**
- Read the project text on screen: only subjects, types, descriptions, folder names and picker subjects.
- Read each label: full text, state, round and time in that order, with spelled-out times, and the full text of a cut line. **Not built**
- Tab through the panel: foldable headers, earlier-run lines, picker rows, `Sessions` and `Close` stop, and Enter or Space acts. **Not built**
- Tab past pending, active and skipped boxes and agent rows: none stops, and nor does a done box with no agents. **Not built**
- Focus a control: a 2 px `foreground` ring sits 2 px outside it, and the ring at the list's bottom edge does not clip. **Not built**
- Raise the text size: marks and chevrons keep 14 px and 12 px, and `Sessions` and `Close` keep their text and a target of at least 28 px. **Not built**
- Open two folder-matched logs with the agent open: the newer ticks and the older shows `no end recorded`.
- Read files: only probed or folder-matched logs are read in full, and a file is read again only when its size or time changed.
- Delete every stage task of an earlier run: it is not listed.
- Delete every stage task of the newest run: the run before it shows open with no clock.
- Open an earlier run with a missing `in_progress` or `completed` line: no total time shows.
- Open a run with both lines: the total is the wall time from the first `in_progress` to the last `completed`.
- Make a run's first stage task: the run's start time is the `ts` of that line.
- Check an earlier-run line: clock glyph and start time, stage count without deleted tasks, total time and chevron.
- Open runs with start times out of order and one with a blank start time: the lines are newest first, and the blank one keeps its place in the log.
  Its line shows no glyph and no start time.
- Check earlier runs: newest first under `Earlier runs`, with the given label on each line, and a click shows and folds its boxes and "Other agents". **Not built**
- Narrow an earlier-run line: the stage count drops first, then two lines with neither time cut. **Not built**
- Open a run with no total time: its line shows the start time and stage count only.
- Append a log line: the panel changes with no manual reload. **Not built**
- Fail a probe, listing or read after a good view: the view stays, with an error line, and retries at the next refresh.
- Open a remote space's tab: it shows that machine's session, reads again within 10 seconds, and at once on a status change. **Not built**
- Hide Herdr's window: the clock stops and a remote tab stops reading. **Not built**
- Merge the layout block into the stack's `children`: the panel is a tab beside the other tabs, with the title `Spec flow` and a checklist icon.
- Scroll to a far box, then log a line: the list reveals the active box by the smallest move, and a box in view does not move. **Not built**
- Change the picker choice, tab, agent set or focused agent: the list reveals the active box, and an agent status change alone does not count. **Not built**
- Scroll the list by hand, or fold a box by click or key, then log a line: the list stays put.
  Tabbing alone leaves following on. **Not built**
- Log a line in each case of steps 1 to 4: the clear and record, the pause test, the reveal and the offset record run in that order. **Not built**
- Open a session whose active box is already in view, then log a line: following is not paused, since the offset was recorded at the session change. **Not built**
- Turn a new box active, or one active again after a status change: following resumes. **Not built**
- Log a line with no active box: the list stays.
  Change session with none active: it scrolls to the top. **Not built**
- Watch a reveal: it jumps and never animates. **Not built**
- Watch an in-progress box: its mark does not animate.
- Check the `exec` programs: they run on macOS and Linux, and pids, folders and session ids pass as arguments. **Not built**
- Check the contract: both precondition changes are in `~/Code/spec-flow/README.md` before this mod's code lands.
- Check the keys: the panel has none, and `keys.json` does not change.
- Run `herdr-app do spec-flow.demo`: demo data shows, and again hides it.
- Run the panel: no file in the spec-flow data folder or a project's profile changes.
- Run `./install.sh` then `herdr-app check ~/.config/herdr-app/mods/spec-flow`: it passes.

### The board

- Open the board: it is a Herdr tab of its own with the six columns in order, and the side panel still works.
- Add a card with a title and a description: it shows in `Backlog`.
- Edit, reorder and delete a Backlog card: the delete asks first.
- Reload Herdr: the cards are still there.
- Show the board in a space over several projects, then in one project's space: the first shows the cards of all, the second only its own.
- Open the `All` view: it holds only the cards that the space's board hides.
- Give a space a space-patrol folder that differs from Herdr's: the board filters by space-patrol's.
- Add a card: its folder is the space's folder, and the picker changes it. In a remote space, type it.
- Choose `Spec flow board` in the command palette: the board tab opens in the current space.
  Choose it again: the same tab shows, and no second one opens.
- Press `Plan`: a new tab opens in the card's folder without focus.
  It runs `/spec-flow:feature` with the title and description.
- Drag a card to `Planning`: the same happens. **Not built**
- Do the same with an issue card: the command gets the issue number. **Not built**
- Launch in a space with a space-patrol Claude command and settings, then in one without: the first uses them, the second runs `claude`.
- Make a launch fail: the card goes back to its column, and an error shows.
- Start a launch whose session does not appear: after 60 seconds it counts as failed.
  The tab stays open. Let the session appear then: the card ties to it and moves forward again.
- Do the same with the log off: the session file alone decides.
- After 60 seconds with no session, press `Show tab`: the first tab shows, and no second run starts.
- Make a land launch fail: the card stays in `Built`. With its tab open, `Show land tab` shows that tab.
  A new drag shows it too. **Not built**
  Let its session appear: the card shows `landing` again, and moves to `Done` only on the land event.
  Do the same with the log off: the card goes back to `Built`, and moves to `Done` again when the session appears.
- End a new session before its first stage task: the card goes back, and an error shows.
- Press `Plan` with the log on: the card moves at once and shows `starting`, until the log confirms it.
- Drag a card to `Planning` or `Building` with the log on: it does the same. **Not built**
- Launch from `All`: the tab opens in the best matching space, else in the current one.
- Launch a card whose machine has no Herdr space: a space appears on that machine, and focus stays where it was.
  The new space starts in the card's folder.
- From a space on another machine, launch a card whose machine has spaces but none matches: its first space takes it, and none is made.
  The first space is the first in Herdr's space order.
- Land a branch, then make a new card whose run uses the same branch name: the old land event does not move it to `Done`.
- Give a card's run a progress log over 1 MiB: the board shows the read-failure state.
- Plan a card, end the session, then drag to `Building` with a new session: `/spec-flow:build` finds the plan. **Not built**
  `git status` in the project does not show the plan file.
- Log a `clarify` task in progress, `hand-over` completed, a `build` task in progress, the build's end mark and the land event.
  The card moves to `Planning`, `Planned`, `Building`, `Built` and `Done` in turn.
- Complete the `report` task of one step: the card stays in `Building`.
- Let every task pause or complete with no new column mark: the card stays in its column.
- Reopen a `review-spec` task on a `Planned` card: the card stays in `Planned`.
- Drag a card backwards, then log a mark for an earlier column: it stays. Log one further on: it moves. **Not built**
- Start a run by hand: it shows as `not on the board` with `Add`, and no card appears by itself.
  Add it: the card follows that session's run, and no other run in the same folder.
  Its title is the Claude session title, and its folder is the log's `project`.
  Both can be edited in the `Add` step, and later only while the card is in `Backlog`.
  It stands in the column that the log gives.
- Add a run with no session title: the card takes the folder name.
- Have a run with no column mark: it is not offered as `not on the board`.
- Remove or clear a card: its run does not show as `not on the board`.
- Look at a space's board and at `All`: each lists only its own runs, remote machines included.
- Start a session from the board: its id in the log is the one the board chose.
  Resume it: the card still follows it. Type `/clear`: the new run shows as `not on the board`.
- Have a live and an ended run with no card, each last written in the last 7 days, and an older one: only the first two are offered.
  A run that started earlier but wrote in the last 7 days is offered.
- Log a build for a card: the log has the feature branch, though the main checkout stays on its own branch.
- Turn the log off: the card names `/spec-flow:progress-log on`, moves by hand, and the profile does not change.
- With the log off, press `Plan`: it launches, and the card moves at once.
- With the log off, drag to `Planning` and to `Building`: each launches, and the card moves at once. **Not built**
- With the log off, press `Land…`: the confirm names the project and the push, and says that `land` will ask for the branch.
  Confirm it: `/spec-flow:land` is sent with no branch, `land` asks, and the card moves at once.
- With the log off, press `Build`: `/spec-flow:build` is sent with no branch, and the skill asks.
- Do the same with a drag. **Not built**
- Press `Build` with a live planning session: a confirm warns that unsent text is sent along, with focus on `Cancel`.
  Press `Cancel` or `Escape`: nothing is sent.
  Press `Send`: the session gets `/spec-flow:build <branch>`, and the card moves to `Building`.
  Press `Show session`: the session shows, and nothing is sent.
- Press `Build` with no live session: the board offers to resume it or start a new one, and either runs the same command.
- Drag a card to `Building`: the same as `Build`. **Not built**
- Press `Build` while the session is busy, then while it waits: it gets no text, and the card says `busy` or `needs you`.
  The card does not move.
- Type in an idle session and in a finished one, then press `Build` and `Send` within 30 seconds: the card says `busy`.
- Do the same with a drag. **Not built**
- Press `Land…` in `Built` with the log on: a confirm names the project, the branch and the push.
  Cancel it: nothing is sent.
  With no live session, confirm it with the log on: a new tab in the main checkout gets `/spec-flow:land <branch>`.
  The card stays in `Built`, marked `landing`, and moves to `Done` when the log has the land event.
- With a free live session, press `Land…` and confirm: that session gets the command, and no tab opens.
  The card shows `landing` while the session works.
- Press `Land…` while the card's session works: no confirm opens, and the card says `busy`.
- Make a land stop before its end: the card does not move to `Done`.
  Drag it again while that session is open: the session shows, and no second one starts. **Not built**
  End the session: `landing` clears, and `Land…` shows again.
- Type `/spec-flow:land <branch>` by hand: the card with that machine, main checkout and branch moves to `Done`.
  After a land from the board, a click on the card still shows its planning or build session.
  A card with the same branch name in another project or on another machine does not move.
- Make a push fail: the log gets no land event.
- Drag two columns forward: the card does not move. **Not built**
- With the log on, drag to `Planned` or `Built`: the board refuses. **Not built**
- Drag backwards with a live session: the card does not move. **Not built**
  With none, it moves, and nothing starts or stops. **Not built**
  It stays there until the log gets a new column mark, and other log lines do not move it. **Not built**
- Add `#123` in a folder with a github.com `origin`: the mod runs `gh issue view` once. **Not built**
  The card gets the issue's title, and its body when the description is empty. **Not built**
- Do the same for a remote project: `origin` is read on that machine, and `gh` runs on this Mac. **Not built**
- Make that lookup fail: the title stays `#123`, and a retry is offered. **Not built**
- Edit a card's title to `#123`: no lookup runs. **Not built**
- Add `Fix #123`, and `#123` in a folder with no github.com `origin`: no lookup runs. **Not built**
- Launch from a remote space: the agent runs on that machine, and the card stays on this Mac.
- Do every drag with its button and with the keyboard: each gives the same result. **Not built**
- Click a card: its session shows. With none, the card editor opens.
  With an ended session, it offers to resume it.
- Open the card editor outside `Backlog`: only the description can be changed.
- Press the chart button on a card with a run: the page opens in the browser, with its planning and build sessions. **Not built**
  It holds no other session. A card with only a build session gets a page too. **Not built**
  Do it after the session ended, and for a remote card: each opens. A card with no run has no button. **Not built**
- Make the chart script fail: the board shows its error line. **Not built**
- Look at the agent states in grayscale: each has its own shape.
- Press `Clear Done`: the Done cards go with no confirm, and until then they stay.
- Remove a card outside `Backlog`: it asks first.
  With a live session, it cannot be removed.
- With a session state unknown, press `Remove…`, `Delete…` and `Move back to …`:
  each asks first and says that the session may still run.
- Confirm a move back: focus is on the card's first button.
- Press `Cancel` or `Escape` while a confirm says `Checking the session…`: nothing changes.
- Turn demo mode on: the board shows made-up cards.
- Run a whole card: the board posts no notification.
- Add a card with no title: the add button is off, with its reason.
- Clear a Backlog title: it cannot be saved.
- Edit a Backlog card's folder: it changes. Outside `Backlog`, only the description changes.
- Narrow the window: the board scrolls sideways.
- Drag near an edge of a narrow board: it scrolls. **Not built**
- Look at a card's edit and session controls: small icons, each with a 28 px target, a tooltip and a name with the card title.
- Look at a card's chart control: it is the same. **Not built**
- Press the pointer on a card and move 3 px: it is a click. Move 4 px: a drag starts. **Not built**
- Open a card menu: it has the items for its column.
  Refused items are dimmed with the reason.
- Choose `Move back to` two columns earlier on a card with no live session: it moves there.
- Look at the move buttons with the log on and off: `Plan`, then `Mark planned` and `Mark built` with the log off.
- After a launch with no session, `Show tab` takes the place of the move button.
- Look at `Build`: the label is as given.
- Look at `Land…` and `Show land tab`: the labels are as given.
- Open a land session: its card shows its state, and `Show land session` shows it, from the card and the menu.
- Press `Clear Done` with a land session open: that card stays and says why. `Move back` and `Remove` are refused.
- Look at an agent that Herdr reports as `done`: the card says `finished`.
- Tab through the board: no card stops, and after a move or an add focus is on the card's first button.
- Cut a long word in a title: the tooltip and the accessible name give it all.
- Have five runs not on the board: three show, newest first. Press `Show all 5`, then `Show 3`.
- Look at a run row: title, project, column, age, agent state and `Add…`.
  Its age counts from the run's last log write.
- Press `Hide`: one row stays at the bottom, with the heading and `Show`.
- Scroll a tall board: the columns and the list move together, and no column or list scrolls on its own.
- Look at each column header: it shows the card count, and a `Done` with cards holds `Clear Done`.
- Open each dialog: its buttons read as given.
- Open the land confirm with the log on, on a remote card and with the log off: each shows its text.
- Tab through the columns: left to right, top to bottom, and in a card the move button before the icons.
- Look at an agent that Herdr reports as `blocked`: the card says `waiting`.
- With the log off, drag two columns forward, and drag back with a land session open: nothing moves, and no text shows. **Not built**
- Make each planning launch error: its text is as given, naming the button that failed, and `Dismiss` removes it.
- Make each build launch error: the same, with `Build`.
- Make each land launch error: the same.
- Make a folder missing for a `Backlog` card and for a `Planned` one: only the `Backlog` text says to edit the card.
- Launch or move a card that shows an error: the error clears.
- Let a `busy` or `needs you` agent become free: the text clears.
- Look at `Show tab`: it is a text button.
- Look at `Show land session` and `Show land tab`: they are text buttons.
- Close the board tab after `Hide` and open the board again: the runs not on the board show.
- Look at the board, then tab through it: the runs not on the board sit below the columns and come after them.
- Raise the text size: the columns grow.
- Open the add dialog: focus is on `Cancel`, and `Escape` closes it.
- Open the card editor and the delete, remove and move back confirms: focus is on `Cancel`, and `Escape` closes each.
- Open each other dialog: focus is on `Cancel`, and `Escape` closes it.
- Drag to `Planned` with the log on: the column says why, and the line after the drop has `Dismiss`. **Not built**
- Open the board with no cards, while it loads, with an unreadable log and with a machine off: each shows its text.
- Press `Retry` after a read failure, and `Retry now` for a machine: the board reads again.
