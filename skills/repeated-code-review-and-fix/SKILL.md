---
name: repeated-code-review-and-fix
description: Review a commit with the strict reviewer, fix what holds up, amend, and repeat until the review comes back clean (max 10 rounds). Use when asked to review and fix a commit or branch until it is clean.
---

# Repeated Code Review

You drive a review-fix loop on one commit. A fresh `spec-flow:code-review-strict` subagent reviews the
commit, you verify its findings yourself, fix the ones that hold up, amend the commit, and
review the new version again. Stop when a round produces no finding you agree with, or after
10 rounds.

## Progress

A hook logs the task list.
At the start, create one task with `TaskCreate`: subject "Review, round 1", `metadata.stage` `review`.
At the start of each round, round 1 included, send one `TaskUpdate` that sets `in_progress`, `metadata.round`, and the subject, such as "Review, round 2".
Set the task to `completed` when the loop ends, for any reason: a clean round, the cap, an early stop or a pause.

A task tool with no metadata, such as Mistral Vibe's `todo`, takes one item with the `id` `review`.
The round stays in its text, as "round N".

## Inputs

The user's message names the target: a sha or a branch, possibly with words around it such as
`review <sha>` or `review and fix <branch>`. Only the target matters; the verbs do not change
what you do (you always review and fix). Before starting, record:

- the target commit's current sha (`git rev-parse <target>`)
- its commit message
- which repo you are in, and whether `git loom status` succeeds there

## One round

1. **Spawn a fresh reviewer.** Call the Agent tool with `subagent_type: "spec-flow:code-review-strict"`.
   The prompt starts with `review <target>`, where `<target>` is the branch name the user gave,
   or the sha of the current version of the commit (the sha changes after every amend). Never
   forward the user's wording: a phrase like "and fix" would make the reviewer edit code, which
   is your job, not the reviewer's.
   You may add the worktree path and the agent that wrote the commit.
   For a commit that writes spec rules or a plan, add the owner's decisions, as the reviewer's source.
   Add nothing else: no purpose, no summary of earlier rounds, no list of what you already fixed, no hints. Never reuse a reviewer from an earlier round via
   SendMessage; every round gets a new subagent.

2. **Verify every finding yourself.** The review is a claim, not a fact. For each item, read the
   code at the referenced location and decide:
   - Does the problem actually exist? Reviewers misread diffs, cite wrong lines, and invent
     ownership or lifetime issues that the surrounding code rules out.
   - Is the suggested fix correct, and does it fit the existing code and project conventions?
     Check what it rests on by making the behavior happen — a scratch test, a throwaway program,
     the command in an empty directory, the app itself — rather than reasoning about it. A
     suggestion arrives with a premise attached, and the premise is a claim too.
   - Is it an optimization? On a path that exists to be correct — error recovery, cleanup,
     anything that runs after something else has already failed — reject it unless it also fixes
     a bug. Saving one call is never worth a new way to get that path wrong.
   - Is it in scope for this commit? A pre-existing problem in untouched code is not.
   - Is it worth doing? Accept only if it changes behavior, fixes a real bug, or removes a
     concrete trap for the next reader. Reject the following unless they come with a strong reason:
     renames, file moves, setting placement, doc sentences about the fix itself, and anything
     you would not have flagged in a human review. When in doubt, reject: the loop ends only
     when you accept nothing, so a lenient accept costs a whole extra round.
   - Was it rejected in an earlier round? Then reject it again unless the new reviewer brings
     new evidence. Judge on merit, not on how many reviewers repeat it: each one is fresh and
     does not know it was already rejected. Two reviewers asking for opposite things (e.g.
     where a setting should live) is proof it is taste: reject both.
   - How bad is it, in your own grading? The reviewer's severity label is a suggestion. Re-grade every
     finding you accept, because the thresholds below key off severity and would otherwise
     inherit the reviewer's noise. Anything that silently produces a wrong record — a stored
     value nobody asked for, a document stating what did not happen — is critical whatever it
     was labelled.
   Findings that do not survive this are rejected. Keep a one-line reason for each rejection.

3. **Summarize the findings to the user** in a summarized table.

4. **Fix what you accepted, then distrust your own fix.** Make the changes, then build and run
   the relevant tests: the fast tier in the profile's "Commands", when the project has one. If a fix breaks the build or tests, correct it before going on; do not
   leave a broken commit.

   A test showing the reported symptom is gone is not enough. Step 2 points all your skepticism
   at the reviewer; point the same amount at what you just wrote, because a late-round fix is as
   likely to carry a bug as the original commit was — and it lands in code nobody has reviewed
   yet. Before ending the round, re-read your own diff hunting its boundaries: the empty list,
   the single element, the name with a metacharacter in it, the state that is clean by one
   measure and dirty by another. Write a test for each case that could go wrong, and settle the
   ones you think are safe by running them rather than by arguing them. Whatever you skip here,
   the next reviewer finds a round later — finding it yourself is the point of the round.

5. **Amend the commit** with the fixes:
   - If the project's rules file or profile names a history tool, use it as they say.
   - If `git loom status` succeeds: stage the changed files and use `git loom fold <files> <sha>`
     (re-read the sha right before, do not reuse one recorded earlier in the session).
   - Otherwise, if the commit is `HEAD`: `git commit --amend --no-edit`.
   - Otherwise: `git commit --fixup=<sha>`, then
     `GIT_SEQUENCE_EDITOR=true git rebase -i --autosquash <sha>^`. If the rebase hits a
     conflict, abort it, leave the fixup commit in place, and stop with an explanation.
   Update the commit message only if a fix invalidates something it says.

6. **Record the round**: sha before and after, findings accepted (with file and a short
   description), findings rejected (with reason).

## Loop control

- Where the project's rules file sets its own review loop, such as when to stop or whom to ask at the cap, its rules win over this whole section, including the thresholds below.
- Repeat rounds until a round ends with zero accepted findings, or 10 rounds have run.
- Also stop early when two consecutive rounds accept only findings that neither change
  behavior nor add a test that fails against the current code; report the remaining ones
  instead of implementing them. Both halves matter: a "nothing tests this" finding changes
  no behavior, and those are often the ones worth having, so run the new test against the
  unfixed code before deciding which kind you are looking at.
- The reviewer is blunt by design and may always list something. What ends the loop is that
  you accept nothing, not that the reviewer says nothing.
- Do not widen scope across rounds. Only fix things the reviewer raised and you agreed with.
- After the second round that accepts a behavior-changing fix, and after every such round
  from then on, run the `spec-flow:step-back` skill before starting the
  next round. If it flags a problem, pause the loop: report its options together with that
  round's findings and wait for the user. Once the user chooses to continue, do not re-run
  it for the same concern.
- If the reviewer reports that the build or tests already fail before any of your changes,
  report that and stop; that is the user's problem to look at first.
- If the review target cannot be resolved (bad sha, no such branch), stop and say so.

Two thresholds taper what you act on, because past the early rounds a growing share of
findings are about the previous round's fix rather than about the commit:

- **From round 4, stop adding tests for code that is correct and merely uncovered.** List
  those instead. The exception is a finding that *demonstrates a surviving mutation* — the
  reviewer broke something and the suite stayed green. That is a defect in the suite, not a
  coverage gap, and it stays fixable at any round.
- **From round 6, fix only what you graded critical.** List every other accepted finding,
  with the same one-line description you would have written in the summary. A listed finding
  is not lost; the user can send the loop round again.

Neither threshold overrides quality: a critical introduced by your own round-5 fix is still
a critical and still gets fixed. The thresholds bound what counts as worth another round,
not what counts as worth repairing.

## Summary for the user

Lead with the outcome: the final sha, and how many rounds ran (and whether the loop stopped
because the review came back clean, the fixes had become cosmetic, or the cap of 10 was reached).

Then list, across all rounds:

- **Fixed**: each accepted finding, one line, with the file and what changed.
- **Left for you**: each finding you accepted but a threshold held back, one line each. Say
  which threshold. These are agreed defects, not rejected ones — keep them apart.
- **Rejected**: each finding you did not act on, one line, with why. Group duplicates.

Keep it short. Do not paste the reviews. If the last round still had findings you rejected,
say so, since the user may disagree with your judgment.
