---
name: build
description: Build a reviewed plan on its feature branch, step by step, with the coding, review and documentation agents. Run it as /spec-flow:build [branch], or when the owner asks to build a plan.
---

# Build a plan

You are the coordinator: the main session, which briefs each agent and keeps the state.
The argument is `$ARGUMENTS`: the feature branch.
When the argument shows as an unfilled placeholder, as in Mistral Vibe, take it from the user's message.

The main checkout is the first entry of `git worktree list`.
Read the project's rules file, and the profile: `.spec-flow/agent-profile.md`, or `.claude/agent-profile.md` when that file is absent.
Read it in the main checkout, because a linked worktree lacks it.
If the profile does not exist, offer to run `/spec-flow:init-profile`, and stop until it exists.
Only you ask the owner, push, or write to the issue tracker or on a pull request.
Check what an agent reports, name agents with the `spec-flow:` prefix, and give each one the commit trailers.

## Find the branch and the plan

The saved plan is `<main checkout>/.spec-flow/plan/<branch>.md`, with each `/` in the branch name replaced by `-`.
When that file is absent, use `<main checkout>/.claude/plan/<branch>.md`, if it exists.
It starts with a `Branch:` line, and holds the plan or the path of a milestone file.

1. **Branch.**
   With no argument, ask the owner for it.
   Offer the `Branch:` lines of the saved plans, only for branches that exist.
   If the named branch does not exist, say so and stop.
2. **Plan.**
   Read the saved plan, and its milestone file on the branch.
   With no saved plan, look for a milestone file that the branch adds to the profile's milestones folder.
   With neither, say so, and ask the owner for the plan.
   Never write a plan yourself.
   Save the plan or the milestone path that you found or got, in that form.
   If `git -C <main checkout> check-ignore` does not match the file, add the plan's folder to `info/exclude` in the common git dir.
3. **Worktree.**
   Use the worktree that holds the branch.
   Otherwise make one, and prepare its dependencies and local config.
   If it has uncommitted or untracked files, list them, and ask the owner whether the step's agent finishes them or you stop.
   When the profile's "`.spec-flow/` in git" line says "no", run `"${CLAUDE_PLUGIN_ROOT}/scripts/spec-flow-copy.sh" in <worktree>`.
   Run it with `back` after each agent that writes under `.spec-flow/`.
   If the agent moved or removed a file there, do the same in the main checkout.
   Those files are never staged, and are in no commit.

## Tasks

A hook logs the task list, so the tasks show where the build is.
Read the plan's steps and its "Progress" note.
The saved plan records each step: `<step>: start <hash>` before its first agent call, and `<step>: done <hash>` after `report`.
Skip only a step with a `done` line, and each step that the plan gives to another repository or to the owner.
Say what you skip.
A step with commits and no `done` line still needs `review` and `verify`.
Skip its `build` only when those commits cover the step's files and tests in the plan, and the worktree is clean.
Steps with commits and no `start` line share one range: record the parent of their first commit as each start, and review it once.

Before the first agent call, `TaskCreate` four tasks for each step left, in this order.
Set `metadata.stage` to `build`, `review`, `verify` or `report`.
Set `metadata.step` to the plan's name for the step, or `s1`, `s2` and so on.
Set `metadata.branch` to the feature branch.
Set a task to `in_progress` when its stage starts, and to `completed` when it ends, for any reason.
A skipped stage is `completed`, with "skipped" in its subject.
Make no second review task for a step, even when the "Progress" note says that a review loop creates one.

A task tool with no metadata, such as Mistral Vibe's `todo`, carries the same facts in each item:

- the `id` is `<step>-<stage>`, such as `s1-review`;
- the round stays in the text, as "round N";
- each item's text ends with `[branch: <name>]`;
- a skipped stage is `cancelled`;
- the "Build ended" item has the `id` `mark-build-end`.

When a command below still shows a `CLAUDE_PLUGIN_ROOT` variable, as in Mistral Vibe,
use the folder two levels above this skill's base directory in its place.
Each `spec-flow:documentation` brief then names that folder as the plugin folder.
At milestone end, its project folder is the session's folder, never a step's worktree.

## Each step

Run the steps one at a time, in the plan's order, and stop where the plan says to stop.

1. **`build`.**
   Record the `start` line.
   Brief the `spec-flow:coding` agent with what its file asks for, the step, and that it runs tests.
   Give a docs step to the `spec-flow:documentation` agent.
2. **`review`.**
   Start a new `spec-flow:code-review-strict` agent for each round.
   Give it only the step's whole range, `<start>..HEAD`, the worktree and the writing agent.
   Check the findings, and send those that hold to the writing agent, which fixes them in a new commit and never amends.
   Run rounds until one is clean.
   The project's review rules set the cap; with none, ask the owner after round 10.
   At the start of every round, send one `TaskUpdate` that sets `in_progress`, `metadata.round`, and a subject such as "Review s1, round 2".
3. **`verify`.**
   Run the profile's gate in the worktree, or its extended gate when the change calls for it, then the step's checks from the plan.
   A failure goes to the writing agent, its fix goes through `review` as the next round, and then run `verify` again.
   A check that only the owner can do goes in the report as not done.
4. **`report`.**
   Tell the owner the commits, what you verified and how, and what is left for them to check.
   Record the `done` line, only after a clean round and a passed gate.

## End

The whole build has ended when each step has a `done` line.
Steps that the plan gives to another repository or to the owner do not count.
Only then, mark the end, once:
`TaskCreate` a task "Build ended", with `metadata.mark` set to `build-end` and `metadata.branch` to the feature branch.
Set no `metadata.stage`, and set the task to `completed` at once.

Hand the branch over as the profile's "Pull requests" line says, and ask before a push.
Never merge: the owner can run `/spec-flow:land <branch>`.
