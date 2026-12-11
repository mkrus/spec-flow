# Milestone 6: Zoom, overview strip and phase rules on the progress page

## The request

The owner finds the HTML progress page hard to read on a long run.
Rows are thin, one run can last hours, and the eye has no landmark.
The owner wants three things:

- time zoom, to read a few minutes of a long run;
- an overview strip, to move through the zoomed timeline;
- dotted phase rules, so the reader sees where a phase starts.

The owner saw a working sketch outside the repository, and answered a set of questions.
The answers are in the spec.

The rules are in `README.md`, "HTML progress page", in the "Planned" block at its end.
Each rule there is marked **Not built**.
The spec commit is `8176f44`.
There is no issue, no decision record and no UI design, because the profile's "UI" is "none".

## The problem

- A run of hours fits in one window, so a one-minute agent run is one pixel wide.
- The time axis scrolls away with the page, so a reader far down the timeline loses the times.
- Rows of one phase look like rows of the next.
  The reader cannot see where "Planning" turns into steps, or which review row belongs to which stage.

## Scope

- `scripts/progress-chart-html.sh`: phase classes on rows and on the "Build" heading, a sticky axis, and the CSS for rules, zoom and strip.
- `scripts/progress-zoom.js` (new): the zoom and strip code.
  The page script reads it and puts it in the page's one inline script.
- `scripts/test-progress-chart-html.sh`: the new cases.
- `README.md`: drop **Not built** as each rule lands, and rewrite the three lines that the "Planned" block names.
- `.claude-plugin/plugin.json`: version 0.7.0 to 0.8.0, as milestones 3, 4 and 5 did.

## Not in this milestone

- Any change to the log, the hook, the Mermaid chart, the shared reading code or the figures.
- A change to the page's content: cards, table, notes and "How this was measured" stay as they are.
- A server, a network call, or anything stored in the browser.
- Two-finger pinch on touch browsers that send no gesture events, such as Chrome on Android.
  The buttons and the double-tap cover them.
- A change to the `documentation` agent, the `progress-chart` skill or `PROFILE-TEMPLATE.md`.
- The Herdr mod and the kanban view.

## What the code may take from the prototype

The prototype is in `~/.claude/plugins/data/spec-flow-spec-flow/charts/zoom-prototype/`.
It is outside the repository, and nothing there is copied by a script.
The coding agent copies the text it needs into the files below, and edits it.

| Prototype file | Use |
|---|---|
| `zoom.js` | Take it as the base of `scripts/progress-zoom.js`, with the changes in the next table. |
| `zoom.css` | Take its rules for the strip, the buttons, the handles, the `.zw` wrapper and `.zoomed`. Put them in the CSS block of `progress-chart-html.sh`. Change the rules named in the next table. |
| `build.py` | Do not take. It patches a finished page, and the page script now builds its own script and hash. |
| `driver.js` | Do not put it in the repository. It reads `location.hash`, which the page must not do. Hand runs may load it in a copy of a page. |
| `git-loom-zoom.html`, `*.png` | The owner's renders. Use them to compare the look in the hand runs. |

What changes from the prototype, because the spec differs:

| Prototype | Plan |
|---|---|
| The script adds `ph` and `ph-major` from the row title, with a regular expression on "Review" and "Report step". | Delete. The page script gives each row its class from the row's stage, in `jq`. |
| The sticky axis needs `.tl.zoomable`, which the script adds. | The sticky axis is plain page CSS on `.tl-axis`. The script no longer adds `zoomable`. |
| A strip gap sits before each heading that follows a lane. With the orchestrator lane first, that puts a gap above "Planning". | The gap sits before each heading with the class `ph-major`, and nowhere else. |
| `color-mix()` in the rule color. | A CSS variable `--rule`, set in the light and the dark block. An old browser then still draws the rule. |
| The labels hold the characters U+2212 and U+00D7 typed in the file, at `zoom.js:65` (the button "−") and `zoom.js:158` (the "×" of the read-out). | Write them as the JavaScript escapes `\u2212` and `\u00d7` inside the strings, so the file is plain ASCII and its hash does not depend on the locale. |
| The script runs for any run. | Keep. The code's own `zmax >= 2` guard covers a short run; see "A short run". |

The rest of `zoom.js` stays as it is: the state, the render, the gestures, the pan, the strip, the keys, the steps, the limits and the tick rule.
Each of them matches the spec lines "The controls are", "Zoom is at most 200×", "The step sizes are these" and "Zoomed ticks use round steps".
The wheel handler listens on the whole `.tl`, as in the prototype, and the hand run checks that Ctrl with the wheel over a row label does no harm.

## Design by part

### Part A: phase rules and sticky axis (`progress-chart-html.sh`, no script)

**The stage of a row.**
`$rows` gains `stage`: the stage of `$ts[0]`, the earliest created task on the row.
The group already uses the same task.

**The class of a row.**
After `$rows` is built, each row gets `ph`, a boolean, from its place in the list.

- The first row of a group has no rule.
- In "Build", every other row has a rule.
- In "Planning", a row has a rule, unless it is a review row and the row just above it holds the stage that it reviews.
  The pairs are `specify` with `review-spec`, `design` with `review-design`, and `plan` with `review-plan`.
  `clarify` and `hand-over` stand alone, so each has a rule.
  A review row after another stage has a rule.
- The stage decides, never the title.
  A row titled "Review the spec" with stage `specify` follows the ordinary rule.

`trow` writes `class="tl-row ph"` for a row with a rule, and `class="tl-row"` for the others.
The existing test helpers find a row by `data-trow`, so they still work.
The orchestrator lane never gets a rule.

**The class of a heading.**
The "Build" heading is `class="tl-grp ph-major"` when a "Planning" group sits above it.
The "Planning" heading stays `class="tl-grp"`.
The "Build" heading always has a "Planning" group above it, so it always takes the strong rule.
The span starts at the `clarify` create, which is its first line.
So the `clarify` task is the first kept task, and it is in "Planning".

**The CSS.**

- `--rule` in `:root` and in the dark block, a muted color with the contrast of the page's `--line` or a little more.
- `.tl-row.ph { border-top: 1px dotted var(--rule); }`
- `.tl-grp.ph-major { margin-top: 12px; padding-top: 10px; border-top: 2px dotted var(--rule); }`
- `.tl-axis { position: sticky; top: 0; z-index: 2; background: var(--panel); }`, with a bottom border so a bar that slides under it is cut cleanly.
  Take the sticky line from the prototype and remove its `.zoomable` scope.
- It holds at every width, so no rule moves into the 600 px block.
- The 600 px block hides every second tick only while not zoomed: `.tl:not(.zoomed) .tl-axis .tick:nth-child(even)`.
  Zoomed ticks keep the rule of one tick per 90 px.
  The README has no rule on hidden ticks, so it needs no change.

The axis sticks only while the reader is in `.tl`, because a sticky box stays in its parent.
No ancestor of `.tl` has `overflow` set, so sticky works.
The hand run checks it.

**No script.**
Nothing here needs the script, so a page with no `openssl` has the rules and the sticky axis.

### Part B: the script file (`progress-chart-html.sh`, `progress-zoom.js`)

**The file.**
`scripts/progress-zoom.js` holds one function, `(function () { ... })();`, as the prototype does.
It holds no log data.
It reads `data-from` and `data-to` from `#timeline`, as the time script does.
It uses no storage, no `location`, no `history` and no `document.cookie`.
The page stores nothing, so each open or reload shows the whole run.

**The text of the script.**
The existing time script stays in the heredoc, and runs first, because the zoom code copies the converted tick text.
The page's one script is the time script, a newline, then the file.
Its one hash covers all of it, and the policy line keeps `script-src 'sha256-<hash>'`.
The page script reads the file from `$here/progress-zoom.js` on every run.
When the file is missing, it stops with exit 2 and "progress-zoom.js is missing", and writes no page.
This holds with no `openssl` too, because a plugin with a missing file is broken.
Without `openssl`, the hash is empty, the page has no script, and the policy says `script-src 'none'`, as today.

**A short run.**
The file has its own guard: the limit is `min(200, span / 60)`, and the code quits when it is under 2.
So a run under two minutes gets no `.zw` wrapper, no strip, no buttons and no hint.
The page script does not choose by length, because the spec has one script with no exception.

**The CSS for zoom and strip.**
It goes in the one CSS block, so every page has it, with or without the script.
Rules for classes that no markup has do nothing.

**What the file holds.**
Zoom of the tracks, from these parts of the prototype:

- the state `z`, `x`, the render by two CSS variables on `.tl`, and the `.zw` wrapper in each row's track;
- the limit `min(200, span / 60)`, and the guard that quits when it is under 2;
- Ctrl or Cmd with the wheel, Safari's gesture events, double-click, Shift with double-click, a drag, and Shift with the wheel;
- the zoomed ticks and grid lines: round steps from 1 second to 1 week, one tick per 90 px, seconds when the step is under a minute, the date when the run spans local days, and the page's own ticks back at Fit.

Row labels, the right-hand notes and the orchestrator lane's label stay fixed.
The lane's track zooms with the rows.
Part C adds the strip, the buttons, the keys and the hint to the same file.

### Part C: the strip, the buttons and the hint (`progress-zoom.js`)

- The strip row goes after `.tl`, as the prototype does, so it is outside the hidden timeline.
- Wide layout: "Overview" and the buttons −, + and Fit in the label column, the strip in the track column, the read-out in the notes column.
- At 600 px or less: the label and the buttons on a line above the strip.
  The prototype's `.ovrow` rule at 600 px does this, with the existing `.lbl` rule.
- The strip's tick copy never zooms, so at 600 px or less the CSS hides every second one: `.ov-axis .tick:nth-child(even) { display: none; }`.
  This is the page's own narrow rule, and it keeps the ticks of a run over days from overlapping.
- The strip is a small copy of every bar, with the orchestrator lane included, as the prototype does it.
  It is 56 px high in all, with rows of 1 to 3 px.
- The gap in the strip sits before each `.ph-major` heading.
- The page's ticks, copied after the time script converts them, sit under the strip.
- The frame is `role="slider"`, with a name, a value text and the keys.
  The buttons have `aria-label`.
  The strip's bars and ticks are `aria-hidden`.
- The strip row is `position: sticky; bottom: 0`, with the panel's background.
- The hint sentence is added to the end of the existing hint paragraph, with one space before it.
  The text is exactly the spec's sentence.
  It is added only after the strip exists, so it never names a frame that is not there.
- The prototype's behavior stays: a drag on the strip never scrolls the page, and a drag on a track scrolls it up and down (`touch-action: pan-y`, only while zoomed).

### Part D: README and version

Each step edits `README.md` in the same commit, as the profile says.
Step 2 rewrites the three lines that the "Planned" block lists, and removes the block.
Step 2 also sets the version to 0.8.0.

## Flags

- **A new file in `scripts/`.**
  `scripts/progress-zoom.js` ships with the plugin.
  Nothing runs it.
  The page script reads it.
  No hook entry is new.
- **No new decision record, migration, setting, environment variable or runbook change.**
  No change to a public API.
  The command and the script keep their calls and exit codes.
  One new message for exit 2: a missing `progress-zoom.js`.
- **A plugin version.**
  0.7.0 to 0.8.0.
- **A change in every page.**
  Each page holds about 3 KB of extra CSS, with or without `openssl`.
  Each page with a script holds about 11 KB of zoom code, for a run of any length.
  That is about 14 KB more for such a page.
- **No new heading in `PROFILE-TEMPLATE.md`, and no change in agent text that loads on every run.**
- **A change to three README lines.**
  They are named in the spec's "Planned" block, and rewritten in step 2.

## Schema

None.
The log and the page's data attributes stay as they are.
The only new markup is the classes `ph` and `ph-major`.

## The API

No public API.
`progress-chart-html.sh` keeps its call form and its exit codes.

## Privacy

- The script and the file hold no log data and no project path.
  The strip and the read-out come from the bars and the `data-from` and `data-to` attributes that the page already has.
- The page stores nothing in the browser.
- The test fixtures are invented.

## Tests that must exist

All new cases go in `scripts/test-progress-chart-html.sh`, by `grep` on fixed strings, as the milestone 5 cases do.
The gate has no browser.
The behavior of the code in the browser is covered by hand runs in the owner's browser.
There is no unit test in `node` and no DOM test.

| # | Rule | Test, kind |
|---|---|---|
| 1 | The chain of "Planning" | A run with rows `clarify`, `specify`, `review-spec`, `design`, `review-design`, `plan`, `review-plan`, `hand-over`, then a build row. `clarify` has no rule. `specify`, `design`, `plan` and `hand-over` have a rule. The three review rows have none. Page |
| 2 | A review row stands alone | `design`, then `review-plan`: a rule. `clarify`, then `review-spec` (no `specify` row): a rule. Page |
| 3 | The stage decides, not the title | A row titled "Review the spec" with stage `specify`, after a `specify` row: a rule. A row titled "Specify" with stage `review-spec`, after a `specify` row: no rule. Page |
| 4 | A shared row | A row with two tasks takes the stage of the one created first, for the pair rule and for the group. Page |
| 5 | "Build" rows | The first "Build" row has no rule. Each later one has. Page |
| 6 | The headings | The "Build" heading has `ph-major`. "Planning" never has it. A run with no non-feature stage has no "Build" heading and no `ph-major`. Page |
| 7 | The lane | The orchestrator lane row has no `ph`. Page |
| 8 | The rules and the sticky axis need no script | With a fake `openssl` that fails, the page has no `<script`, has the `ph` classes, and has the CSS for the sticky axis and the rules. Page |
| 9 | The CSS | The CSS has `--rule` in the light and the dark block, the dotted rule lines, and `position: sticky` on `.tl-axis`. No `color-mix`. The tick-hiding rule in the 600 px block has `.tl:not(.zoomed)`. Page |
| 10 | One script, one hash | The page has one `<script`, one policy line, and a hash that matches the whole script. The time code comes before the zoom code. Page |
| 11 | No script without `openssl` | The page made with a fake `openssl` that fails has no script and no zoom code, and the policy says `'none'`. It still has the `ph` classes. Page |
| 12 | The script is plain | The text of the script has only ASCII, no log data, no `Build it` (a title in the test fixtures), and none of: `localStorage`, `sessionStorage`, `indexedDB`, `cookie`, `location`, `history`. Page |
| 13 | Still self-contained | The forbidden strings of milestone 5 case 3 are still absent from the page, zoom code included. Page |
| 14 | A missing script file | A copy of the scripts folder without `progress-zoom.js`: exit 2, the message, no page. The same with a fake `openssl` that fails. Page |
| 15 | A syntax check | When `node` is on the path, `node --check` passes on the script text of the page. Without `node`, the case is skipped, with no failure. Page |
| 16 | The strip and the hint | The script text holds the exact hint sentence, the labels "Overview", "Zoom out", "Zoom in" and "Show the whole run", the frame name "Part of the run in view", and `ph-major`. Page |
| 17 | The strip's CSS | The CSS has `.ovrow` with `position: sticky` and `bottom: 0`. Its 600 px block puts the strip in column 1, and has `.ov-axis .tick:nth-child(even)` with `display: none`. Page |
| 18 | The three README lines | The README has no "Planned:" block, no **Not built** in "HTML progress page", and the line "The page's one inline script only converts times" is gone. Page |
| 19 | The plugin loads | `claude plugin validate .`. Gate |
| 20 | Earlier output unchanged | `bash scripts/test-progress-log.sh` and `bash scripts/test-progress-chart.sh` pass with no edit. Gate |
| 21 | Rules and sticky axis in a browser | Light, dark and a 400 px window. Scroll the timeline: the axis stays at the top. The rules sit where the owner's `phases-crop.png` shows them, with a review row joined to its stage and a stronger rule above "Build". Hand run |
| 22 | Zoom in a browser | On a long real run: each control, the limit of 200× and of one minute, the 2× steps, the tick rule at 90 px, seconds under a one-minute step, the date on a run over days, and the page's ticks back at Fit. Ctrl with the wheel over a row label does no harm. A page with no console error and no CSP report. Hand run |
| 23 | The strip in a browser | Frame drag, both handles, a new range, a click, a double-click, the keys, the read-out text, the gap at "Build", the sticky bottom, and the narrow layout with the label line above. At 600 px or less, a run over days has no overlapping ticks under the strip. A drag on a track still scrolls up and down on a touch screen or its emulation. Hand run |
| 24 | Names and storage | In the accessibility tree: the three buttons and the frame have names, and no row or strip bar shows. After a zoom and a reload, the page shows the whole run, and the browser holds no storage for the page. Hand run |
| 25 | Short run and no `openssl` | A page of a run under 2 minutes has no strip, buttons or hint, and has the rules and the sticky axis. A page made with no `openssl` is the same. Hand run |
| 26 | The command | Run `/spec-flow:progress-chart` with `--plugin-dir` in a test project. The page opens with the new features. Hand run |

Not covered by an automatic test: the gestures, the strip, the look, and the rule that a run under two minutes has no strip, buttons or hint.
Cases 21 to 26 cover them by hand, and case 25 covers the short run.

## Progress

Tasks to create when building this milestone.
Each step has these tasks, all with the step's `metadata.step`:
a `build` task, a `review` task for the review loop, a `verify` task for the hand runs when the step has them, and a `report` task.
The coordinator sets the review task's `metadata.step` with one `TaskUpdate`, after the loop creates the task.

| Step | `metadata.step` | Tasks (stage) |
|---|---|---|
| 1 | `s1` | build, review, verify, report |
| 2 | `s2` | build, review, verify, report |
| 3 | `s3` | build, report |

## Delivery

One branch, `feature/progress-page-zoom`.
Each step passes the gate: `claude plugin validate .`, `bash scripts/test-progress-log.sh`, `bash scripts/test-progress-chart.sh` and `bash scripts/test-progress-chart-html.sh`.
The first step can stand alone: it gives the phase rules and the sticky axis with no script.
Zoom and the strip are one step.
Zoom alone has no buttons, read-out or hint, and the strip is the other half of one feature.

1. **Phase rules and the sticky axis.**
   Commit subject: `feat: mark the phases and stick the axis on the progress page`.
   Files: `scripts/progress-chart-html.sh`, `scripts/test-progress-chart-html.sh`, `README.md`.
   The row `stage`, the `ph` and `ph-major` classes, `--rule`, and the sticky axis.
   `README.md`: drop **Not built** from the "Dotted rules" bullet.
   Split the "sticky" bullet in two: the axis, built, and the strip, still marked.
   Change the intro of the "Planned" block so it no longer names the phase rules.
   Tests: 1 to 9, 19, 20, 21.
2. **Zoom, the overview strip and the hint.**
   Commit subject: `feat: add zoom and an overview strip to the progress page`.
   Files: `scripts/progress-zoom.js`, `scripts/progress-chart-html.sh`, `scripts/test-progress-chart-html.sh`, `README.md`, `.claude-plugin/plugin.json`.
   The file with the state, the gestures, the pan, the ticks, the strip with its frame, handles, gap and ticks, the buttons, the keys, the read-out and the hint sentence.
   The page script reads the file into its one script and hash.
   The CSS: `.zw`, `.zoomed`, the strip, the sticky bottom, the narrow layout and the tick rules.
   `README.md`: drop the remaining markers.
   Rewrite the three lines of the "Planned" block as the spec says, and remove the block.
   The inline script converts times and holds the zoom code.
   The `openssl` line says that the page then has no zoom, strip or hint.
   The timeline line says that the buttons and the frame sit outside the hidden timeline.
   Version 0.8.0.
   Tests: 10 to 26.
3. **Docs.**
   For the documentation agent.
   Check that the README matches the code.
   Run the page on this milestone's own log, if the log is on, as a try-out.
   Archive this file to `docs/history/`.

Parallel: none.
Both code steps edit the same script, the same test and `README.md`, so parallel strands would clash.
Step 2 builds on the classes of step 1.

## Risks

- **Size against the request.**
  The rules are about 50 lines.
  The plan adds a script file of about 270 lines, about 45 lines of CSS, about 20 lines of `jq` and shell, and about 50 lines of test.
  The prototype exists, so the work is a port and a cut, not a design.
  A cheaper plan is step 1 alone: the phase rules and the sticky axis, with no script, and about 40 lines in all.
  It gives the landmarks, and not the zoom.
  The owner asked for all three, and step 1 can ship on its own, so the plan lets the owner stop there.
- **No browser in the gate.**
  The gestures, the strip and the look are tested by hand.
  A bug in the zoom code shows only in a browser.
  Case 15 catches a syntax error when `node` exists.
- **One hash covers all.**
  A wrong hash makes the browser block the whole script, time conversion included.
  Case 10 checks it.
- **Order of the two scripts.**
  The strip copies the converted tick text.
  If the zoom code ran first, the strip would hold UTC ticks.
  Case 10 checks the order.
- **Non-ASCII in the script.**
  `jq --arg` and the shell hash must see the same bytes as the file.
  The plan writes the escapes `\u2212` and `\u00d7`, and case 12 checks for ASCII.
- **Old browsers.**
  The code uses `replaceChildren`, `position: sticky` and `overflow-x: clip`.
  A browser without them loses zoom or the clip, and the page still reads.
  The plan removes `color-mix`, because a failure there would drop the rule.
- **A tall sticky strip.**
  On a short window, such as a phone turned sideways, the strip takes much of the height.
  The spec asks for the same features at every width, so the plan keeps it.
- **Touch pinch.**
  iOS and iPadOS Safari send `gesturestart` and `gesturechange` for a two-finger pinch, so the gesture handlers zoom there.
  Other touch browsers, such as Chrome on Android, send none, so a pinch does nothing.
  The buttons and the double-tap cover them.
  The hint sentence is fixed by the spec, so it says "pinch" for them too.
- **The wheel handler is wide.**
  It listens on the whole `.tl`, so Ctrl with the wheel over a row label zooms the tracks and blocks the browser's page zoom.
  This is the prototype's behavior, and case 22 checks it.
- **The strip blocks touch scroll.**
  A drag that starts on the strip does not scroll the page.
  The spec names only a drag on a track.
- **Sticky depends on the layout.**
  A future `overflow` on a parent of `.tl` would stop the sticky axis.
  Case 21 checks it by hand, and no test can.

## Open questions

None.
The owner settled the four questions of the first draft.
They are: grep cases, `node --check` and hand runs only; no tick thinning while zoomed at 600 px or less; no two-finger touch pinch; and no case of a "Build" heading with no "Planning" above it.

## Timeline

```mermaid
gantt
    dateFormat YYYY-MM-DD HH:mm:ss
    axisFormat %m-%d %H:%M
    section Clarify the request
    1h 17m 57s Clarify the request :t1, 2026-12-11 19:38:42, 2026-12-11 20:56:39
    50s spec-flow clarification :a1, 2026-12-11 19:56:19, 2026-12-11 19:57:09
    section Specify the rules
    4m 53s Specify the rules :t2, 2026-12-11 20:56:39, 2026-12-11 21:01:32
    43s spec-flow specification :a2, 2026-12-11 20:57:03, 2026-12-11 20:57:46
    14s spec-flow specification :a3, 2026-12-11 21:01:14, 2026-12-11 21:01:28
    section Review the spec round 3 (clean)
    1m 55s Review the spec round 1 :t3, 2026-12-11 21:01:33, 2026-12-11 21:03:28
    1m 23s Review the spec round 2 :t4, 2026-12-11 21:03:28, 2026-12-11 21:04:51
    15s Review the spec round 3 :t5, 2026-12-11 21:04:51, 2026-12-11 21:05:06
    41s spec-flow code-review-strict :a4, 2026-12-11 21:01:43, 2026-12-11 21:02:24
    14s spec-flow specification :a5, 2026-12-11 21:03:10, 2026-12-11 21:03:24
    17s spec-flow code-review-strict :a6, 2026-12-11 21:03:30, 2026-12-11 21:03:47
    13s spec-flow specification :a7, 2026-12-11 21:04:35, 2026-12-11 21:04:48
    10s spec-flow code-review-strict :a8, 2026-12-11 21:04:53, 2026-12-11 21:05:03
    section Design the UI (skipped)
    0s Design the UI (skipped) :t6, 2026-12-11 21:05:06, 2026-12-11 21:05:06
    section Review the designs (skipped)
    0s Review the designs (skipped) :t7, 2026-12-11 21:05:07, 2026-12-11 21:05:07
    section Plan the milestone
    7m 14s Plan the milestone :t8, 2026-12-11 21:05:12, 2026-12-11 21:12:26
    4m 21s spec-flow planning :a9, 2026-12-11 21:05:20, 2026-12-11 21:09:41
    25s spec-flow planning :a10, 2026-12-11 21:11:55, 2026-12-11 21:12:20
    section Review the plan round 3 (clean)
    4m 19s Review the plan round 1 :t9, 2026-12-11 21:12:27, 2026-12-11 21:16:46
    39s Review the plan round 2 :t10, 2026-12-11 21:16:46, 2026-12-11 21:17:25
    12s Review the plan round 3 :t11, 2026-12-11 21:17:25, 2026-12-11 21:17:37
    2m 18s spec-flow code-review-strict :a11, 2026-12-11 21:12:37, 2026-12-11 21:14:55
    1m 23s spec-flow planning :a12, 2026-12-11 21:15:18, 2026-12-11 21:16:41
    20s spec-flow code-review-strict :a13, 2026-12-11 21:16:48, 2026-12-11 21:17:08
    11s spec-flow planning :a14, 2026-12-11 21:17:12, 2026-12-11 21:17:23
    8s spec-flow code-review-strict :a15, 2026-12-11 21:17:26, 2026-12-11 21:17:34
    section Hand over the branch
    9s Hand over the branch :t12, 2026-12-11 21:17:37, 2026-12-11 21:17:46
    section Build step 1 phase rules and sticky axis
    3m 4s Build step 1 phase rules and sticky axis :t13, 2026-12-11 21:39:27, 2026-12-11 21:42:31
    2m 39s spec-flow coding :a16, 2026-12-11 21:39:33, 2026-12-11 21:42:12
    section Review step 1 (clean at round 1)
    47s Review step 1 round 1 :t14, 2026-12-11 21:42:32, 2026-12-11 21:43:19
    45s spec-flow code-review-strict :a17, 2026-12-11 21:42:33, 2026-12-11 21:43:18
    section Verify step 1 in a browser
    1m 17s Verify step 1 in a browser :t15, 2026-12-11 21:43:20, 2026-12-11 21:44:37
    section Report step 1 to the owner
    4s Report step 1 to the owner :t16, 2026-12-11 21:44:38, 2026-12-11 21:44:42
    section Build step 2 zoom overview strip and hint
    2m 45s Build step 2 zoom overview strip and hint :t17, 2026-12-11 21:44:42, 2026-12-11 21:47:27
    2m 22s spec-flow coding :a18, 2026-12-11 21:44:48, 2026-12-11 21:47:10
    section Review step 2 (clean at round 3)
    3m 52s Review step 2 round 1 :t18, 2026-12-11 21:47:28, 2026-12-11 21:51:20
    1m 16s Review step 2 round 2 :t19, 2026-12-11 21:51:20, 2026-12-11 21:52:36
    13s Review step 2 round 3 :t20, 2026-12-11 21:52:36, 2026-12-11 21:52:49
    53s spec-flow code-review-strict :a19, 2026-12-11 21:47:30, 2026-12-11 21:48:23
    43s spec-flow coding :a20, 2026-12-11 21:50:10, 2026-12-11 21:50:53
    15s spec-flow code-review-strict :a21, 2026-12-11 21:51:23, 2026-12-11 21:51:38
    24s spec-flow coding :a22, 2026-12-11 21:51:58, 2026-12-11 21:52:22
    6s spec-flow code-review-strict :a23, 2026-12-11 21:52:39, 2026-12-11 21:52:45
    section Verify step 2 in a browser (case 26 left to the owner)
    40s Verify step 2 in a browser :t21, 2026-12-11 21:52:49, 2026-12-11 21:53:29
    section Report step 2 to the owner
    6s Report step 2 to the owner :t22, 2026-12-11 21:53:29, 2026-12-11 21:53:35
    section Build step 3 docs and archive
    7s Build step 3 docs and archive :t23, 2026-12-11 21:53:35, 2026-12-11 21:53:42
    1s spec-flow documentation :a24, 2026-12-11 21:53:41, 2026-12-11 21:53:42
    section Report the milestone to the owner
    14m 17s Report the milestone to the owner :t24, 2026-12-11 21:39:25, 2026-12-11 21:53:42
```
Open at the end of the log: Build step 3 docs and archive, spec-flow documentation, Report the milestone to the owner.

**Busy time** (model and tool time, not wall clock time):

- Orchestrator: 15m 55s
- Working: 14m 43s
- Review: 5m 53s
- Total: 36m 31s

It counts everything in the span of this chart, later sessions and other work included.
A wait at a permission prompt counts as busy time.

Unfinished work: a turn or an agent run has no end, so the figures can leave out part of that work.
For an agent run, they can also include idle time.
