---
name: feature
description: Take a feature request from the owner's words to a reviewed spec, a chosen UI design when screens change, and a milestone plan, through the spec-flow clarification, specification, UI design, planning and review agents. Use when the owner asks for a new feature or a change in what the product does, or names an issue to plan. It stops before any code.
---

# From a request to a reviewed plan

You are the coordinator: the main session, which briefs each agent and keeps the state.
This skill runs the first stages of a feature: clarification, specification, UI design and planning, each reviewed.
It stops at a reviewed plan, handed over as the profile's "Git" says: in a pull request, or as a branch for the owner.
Building the plan is a separate request: `/spec-flow:build <branch>`.

The request is in the arguments: the owner's words, or an issue number.

## Before you start

Read the project's rules file and the profile: `.spec-flow/agent-profile.md`, or `.claude/agent-profile.md` when that file is absent.
If the profile does not exist, offer to run `/spec-flow:init-profile` first, and stop until it exists.
The agents need its paths, its commands and its write paths.

## Rules for the whole run

- Only you ask the owner questions, and only you push, open pull requests, or write to the issue tracker or on a pull request.
  The agents return their questions to you.
- Ask the owner one question at a time, with options and a recommendation.
  Each question stands on its own: name the issue, if there is one, and what the question is about.
- Check each fact an agent reports before you put it to the owner.
  An agent can be wrong about what the code does today.
- When a command below still shows a `CLAUDE_PLUGIN_ROOT` variable, as in Mistral Vibe,
  use the folder two levels above this skill's base directory in its place.
- When the profile's "`.spec-flow/` in git" line says "no":
  - After each `git worktree add`, run `"${CLAUDE_PLUGIN_ROOT}/scripts/spec-flow-copy.sh" in <worktree>`.
  - After each agent that writes under `.spec-flow/`, run the same script with `back`.
    If the agent moved or removed a file there, do the same in the main checkout.
  - Tell each agent that writes there to leave those files unstaged.
  - Those files are in no commit, so give a reviewer their paths instead of a hash.
    A pull request cannot hold them, so list their paths in the hand-over.
- Give each agent the brief its file asks for: the goal, the worktree, the files to read, what is ruled out, and the commit trailers.
  Do not give it your guess at the answer.
- To send an agent findings or answers, continue it with SendMessage.
  If it has ended, brief a new one with its commit, the findings and the answers.
- Name the agents with the plugin prefix, such as `spec-flow:clarification`.
  A project or user agent with the same bare name would take its place.
- Small work skips stages.
  Say which stages you skip, and why.

## Progress

A hook logs the task list, so the stage tasks show where the run is.
After step 1 finds the request, create one task per later step with `TaskCreate`.
Use the step name as the subject.
Set `metadata.stage` to one of these values, in step order:
`clarify`, `specify`, `review-spec`, `design`, `review-design`, `plan`, `review-plan`, `hand-over`.
Set a task to `in_progress` before the step's first agent call, and to `completed` when the step ends, for any reason.
A skipped step is `completed`, with "skipped" in its subject.

Each review step has one task.
At the start of every round, round 1 included, send one `TaskUpdate` that sets `in_progress`, `metadata.round`, and a subject such as "Review the spec, round 2".
A round covers every commit that the step reviews, and the count runs across the whole step.
Set `review-design` to `completed` before the owner chooses.
When step 6 reruns the spec review, set `review-spec` back to `in_progress` as round N+1, before the specification agent commits.
Create no new task.

As soon as the feature branch exists, send one `TaskUpdate` that sets `metadata.branch` to its name.

A task tool with no metadata, such as Mistral Vibe's `todo`, carries the same facts in each item:

- the step's stage value is the item's `id`;
- the round stays in the text, as "round N";
- the branch ends one stage item's text, as `[branch: <name>]`, and stays there;
- a skipped step is `cancelled`.
Send it to the task of the step that made the branch.

## Steps

1. **Find the request.**
   Read the "Issues" line in the profile's "Git".
   If it is missing or still says `TODO`, ask the owner where issues live.
   Then offer to fill the line.
   If there is an issue, read it and its comments with the tool that the line names.
   If there is none, write the owner's words down as they gave them.
   Then, unless the line says "none", ask the owner whether to file an issue before the plan.
2. **Clarify.**
   Run `git fetch`, then make a worktree off the profile's base branch.
   Run the `spec-flow:clarification` agent there, with the request, the area if you know it, and any settled decisions from your notes that are not in the repository.
   Check its facts.
   Put its questions to the owner, most important first.
   Skip a question that "Already settled" answers.
   Remove the clarification worktree once the owner has answered.
3. **Specify.**
   Make a branch for the spec in a new worktree off the base branch.
   Run the `spec-flow:specification` agent with the request, every answer from the owner, the area, whether to write a decision record, and the next free decision number.
   Find that number on the base branch and in the open branches or pull requests, and check it again before the merge.
   Put its "Open" points to the owner, and send the answers back to it to amend its commit.
4. **Review the spec.**
   Run the `spec-flow:code-review-strict` agent with the commit hash, the worktree, and the name of the agent that wrote it.
   Add the list of the owner's decisions, which the reviewer allows for a spec or plan commit; say nothing else about the purpose.
   Send the findings to the specification agent, and run rounds until one is clean, as the project's review rules say.
   If they set no cap, ask the owner after round 10.
   A rule that the review finds beyond the owner's decisions goes to the owner, not into the spec.
5. **Design the UI.**
   Skip this step when the profile's "UI" says "none", or when the rules add or change no screen.
   Say that you skip it, and why.
   Run the `spec-flow:ui-design` agent on the same branch, in the spec's worktree, after the spec commit,
   with the rules, the owner's decisions, the design folder and a short name for the feature.
   Do not tell it which design you prefer.
6. **Review the designs, and let the owner choose.**
   Run the `spec-flow:ui-design-review` agent with the design commit, the worktree and the owner's decisions.
   Send the findings to the design agent, and run rounds until one is clean, as in step 4.
   Then show the owner the designs: the renders of each one, the comparison, the recommendation and the review's last findings.
   Put the renders on one page side by side when you can, such as an artifact, and give the path of each file.
   Ask the owner to choose, or to ask for changes.
   Send the choice to the design agent, to fill "Chosen" in the design doc.
   Send each new rule that the chosen design needs to the `spec-flow:specification` agent, in a commit of its own on the same branch.
   Ask it to write a decision record for the choice, if the project records decisions.
   Run step 4 on that commit.
7. **Plan.**
   For a milestone, find the next free milestone number in the profile's milestones folder and its archive.
   Run the `spec-flow:planning` agent on the same branch, in the spec's worktree, after the spec commit, with the rules, the issue if there is one, the decision record and the number.
   Give it the design doc, if step 5 ran.
   Put its open questions to the owner.
   Send the answers back to it.
   Answers that are new rules go to the `spec-flow:specification` agent, in a commit of its own on the same branch.
8. **Review the plan.**
   Run the `spec-flow:code-review-strict` agent on each commit of the branch that step 6 did not review, with the hash, the worktree, the writing agent and the owner's decisions, as in step 4.
   Send each finding to the agent that wrote that commit, and run rounds until one is clean.
9. **Hand over.**
   Run the profile's doc link check, if it has one.
   Save the plan, so that a new session can build it.
   The file is `.spec-flow/plan/<branch>.md` in the main checkout, the first entry of `git worktree list`.
   Replace each `/` in the branch name with `-`.
   Write a `Branch: <branch>` line, then the whole task list or the path of the milestone file, and the "Progress" note.
   If `git -C <main checkout> check-ignore` does not match the file, add `.spec-flow/plan/` to `info/exclude` in `git rev-parse --git-common-dir`.
   If the "Pull requests" line is missing or still says `TODO`, ask the owner how to hand the plan over, and offer to fill the line.
   - **A pull request:** when the line names a command.
     Ask the owner before the push and the pull request, unless they have already approved that kind of action for this work.
     Push the branch from its worktree, then open the pull request as that line says.
     List the owner's decisions, the chosen design if there is one, and the plan's steps in it.
   - **A branch:** when the line says "none".
     Do not push.
     Give the owner the branch, its commits, the decisions and the plan's steps.
   Say in the hand-over that `/spec-flow:build <branch>` builds the plan.
   Never merge before the owner approves.
   Then merge as the "Merge" line in the profile's "Git" says.
   Leave the merge to the owner if that line is missing or says that the owner merges.
   Also leave it to the owner if the "Pull requests" line says "none".
   The owner can run `/spec-flow:land <branch>` to merge, push and clean up.

## Small work

When the change is one rule and a few files, the planning agent writes a task list instead of a milestone.
When the change does not alter a rule, such as a fix to code that breaks its spec, this skill does not apply.
Building is outside this skill: `/spec-flow:build <branch>` does it, when the owner asks.
