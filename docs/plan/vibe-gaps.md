# Plan: close the Vibe gaps, and split the log with Codex

The goal is a spec-flow run that works in Mistral Vibe, shown by a live run.
The split of the progress log waits for Codex support.

## Steps

### 1. Skill text

Each rule is a short note in the skill.
Claude Code must behave as it does now.

- **Plugin folder.**
  `init-profile` links the template through `CLAUDE_PLUGIN_ROOT`.
  Add the note that `progress-chart` has.
- **Arguments.**
  `build`, `land` and `progress-log` read a placeholder that Vibe does not fill.
  Add a note: when the placeholder shows as written, take the argument from the user's message.
  The note must not spell the placeholder, because Claude Code would replace it there too.
- **Review loop tasks.**
  `repeated-code-review-and-fix` asks for task metadata, which Vibe's `todo` does not have.
  Add a note: the item's `id` is `review`, and the round stays in its text.
  `scripts/progress-log-vibe.jq` gives that `id` the stage `review`.
  `scripts/test-progress-log-vibe.sh` covers it.

Update the "In Mistral Vibe" section of `README.md` for the new `id`.

Check: all `scripts/test-*.sh` pass, and `claude plugin validate .` passes.

### 2. Live run in Vibe

The owner starts it, because it costs model calls.
Use a scratch repository with a local remote, and set the progress log to on.

| Run | Check |
|---|---|
| `init-profile` | It finds the template. |
| `progress-log on`, then with no argument | The profile line changes, then the state shows. |
| `feature` with one small change | The stages, rounds and branch are in the log. Each agent gets its tools. A follow-up reaches the same agent. |
| `build` on that branch | The step, stage and build-end lines are in the log. |
| `repeated-code-review-and-fix` on one commit | The review task has its stage and round. |
| `land` to the scratch target | The land mark is in the log. |
| `progress-chart` | The page shows the run. |
| The Herdr panel on the Vibe pane | It follows the run. |

Also check that a read-only agent cannot edit a file.

Note each row as passed, failed or not run.
A row that fails or cannot run does not stop the other rows.

### 3. Fix what the run shows

One commit for each cause.
Add a case to `scripts/test-progress-log-vibe.sh` for each log fault.
Run the failed rows again.
Then update `README.md`, which says that `progress-log` does not work in Vibe.
Bump the version.

## Later: Codex

Start with the facts: how Codex loads plugins, skills, agents and hooks, and what a hook receives.
Then split the log, as the first code step.

- A core script takes one log event, and does the switch, the stamp, the lock and the append.
  The events are the log's fields, as `README.md` gives them under "Progress log".
- `scripts/progress-log.sh` stays as the Claude Code adapter.
- The Vibe and Codex adapters send events to the core directly.
- The log lines are the same before and after, apart from the time.

## Out of scope

- A generic source for the skill and agent text.
- The `feature/host-neutral-core` branch.
- The Herdr board starting or resuming Vibe sessions.
