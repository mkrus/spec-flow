# Milestone 7: The land skill

## The request

The owner wants one command that finishes a feature branch.
It merges the branch into the target branch, checks the result, pushes it, and removes the branch.
Today the owner does these by hand, after the coordinator hands over the branch.

The rules are the "Land skill" section of `README.md`, marked **Not built**.
There is no issue, no decision record and no UI design, because the profile's "UI" is "none".

## The problem

- The plugin stops at a reviewed branch.
  The merge, the gate on the merged result, the push and the cleanup are manual steps with no fixed order.
- With git-loom, a raw `git merge` into the integration branch is not allowed.
  `git loom merge` also refuses while the branch is checked out in a worktree.
- `README.md` says that only the coordinator merges, and the `feature` skill leaves the merge to the owner.
  A typed `/spec-flow:land` is the owner's approval, so those places need one named exception.

## Scope

- `skills/land/SKILL.md` (new): the command `/spec-flow:land [branch]`.
- `README.md`:
  - the sentence "Only the coordinator asks the owner questions, pushes, opens pull requests or merges." at the top;
  - a `land` row in "What it contains";
  - the skill in "How the agents fit together";
  - the section "What stays with the coordinator and the owner": its push bullet and its "A merge." bullet;
  - the **Not built** marker of the "Land skill" section, removed when the skill is built.
- `skills/feature/SKILL.md`, lines 121 and 122: the two lines that leave the merge to the owner.
- `.claude-plugin/plugin.json`: version 0.8.0 to 0.9.0, as earlier milestones did for a new command.

## Not in this milestone

- A profile heading or a profile line.
  The skill reads the "Gate", "Merge" and "Branches start from" lines that exist, and adds none.
  So `PROFILE-TEMPLATE.md` and `init-profile` do not change.
- A remote merge, such as `gh pr merge`.
  The skill stops on a "Merge" line that holds a command.
- A hook, a script or a test script.
  The skill is prose.
  The owner chose hand runs only.
- A change to any agent file.
  The skill is not an agent, and no agent calls it.
- Landing a sibling repository.
  The owner runs the skill again there.

## Design by part

### Part A: the skill file (`skills/land/SKILL.md`)

Follow `skills/progress-log/SKILL.md` and `skills/progress-chart/SKILL.md`.
The front matter has `name: land`, a one-sentence `description` that ends with "Run it as /spec-flow:land [branch].", and `disable-model-invocation: true`.
The body has two rules and nine numbered stages, in the spec's order:
target, input, preflight, feature worktree removal, merge, gate, push, cleanup, report.
The two rules are "Main checkout" and "Failure".
The argument is `$ARGUMENTS`.

The body loads on each run of the skill only.
The `description` loads in every project.
So keep the description to one sentence, and write the body as short imperative steps, not a copy of the spec.
Leave the rationale in the README.

The body holds no project fact.
Each command, branch and path comes from the profile, from `git worktree list`, or from `git loom status --agent`.

The rules and stages, with the facts that the build must keep:

Rule **Main checkout.**
It is the first entry of `git worktree list`.
Every git command and the Gate run there.
The skill never switches it.

Rule **Failure.**
Stop at the first failed step, report the exact state, and undo nothing.
After any failure past the worktree removal, the report says that the worktree stays removed and that the branch and its commits stay.

1. **Target.**
   `git loom status` succeeding in the main checkout means git-loom.
   Then read the last stdout line of `git loom status --agent` as JSON.
   The target is `graph.integration_branch`, and the upstream is `graph.upstream.label`.
   With plain git, the target is the profile's "Branches start from" branch without `origin/`, and the upstream is `@{upstream}`.
   Both give the same upstream as `git config branch.<target>.remote` with `branch.<target>.merge`.
   A missing or unusable line makes the skill ask the owner.
2. **Input.**
   The argument is the branch name.
   With no argument, list the local branches that have commits not on the target, and ask which one.
   No such branch: report "nothing to land" and stop.
   Session in the feature worktree: stop and ask the owner to run it from the main checkout.
   An argument that names no local branch, or the target: stop and report.
   Show the branch and its commit count before the merge.
3. **Preflight.**
   Check every fact before any change, and stop on the first failure:
   - a "Gate" line exists, else ask;
   - the target has an upstream, else ask for the remote and branch;
   - the "Merge" line holds no command in backticks, else name the command and stop;
   - the main checkout is on the target with no changes to tracked files;
   - the feature branch has commits not on the target;
   - the feature worktree, if any, has no uncommitted or untracked files; if it has, list them and stop;
   - the feature worktree, if any, has no ignored files.
     If it has, list their top-level paths, such as `.env` or `target/`, and ask the owner before any change.
     List them with `git -C <worktree> ls-files -oi --exclude-standard --directory`.
     The removal deletes them with no warning.
     "Go ahead" lets the run continue.
4. **Feature worktree.**
   Run `git worktree remove <path>` with no force option, only when the branch has a worktree.
5. **Merge.**
   With git-loom, run `git loom merge <branch>`.
   Else run `git merge --no-ff --no-edit <branch>`.
   Never run a raw `git merge` into loom's integration branch.
   A conflict stops the run and leaves the merge in progress.
6. **Gate.**
   Run each command of the profile's "Gate" line in order, in the main checkout.
   Any failure stops the run before the push, and the merge stays.
7. **Push.**
   Show the outgoing commits and mark those that are not the feature's.
   The merge commit counts as the feature's.
   Any other outgoing commit makes the skill ask, and the owner's "go ahead" lets the same run continue.
   Read the remote from `git config branch.<target>.remote`.
   Read the branch from `branch.<target>.merge`, without `refs/heads/`.
   Do not split `origin/main` at the first `/`, because a remote name can hold a slash.
   Then run `git push <remote> <target>:<upstream branch>`, never with a force option, also with git-loom.
   A rejected push stops the run.
8. **Cleanup.**
   First check that `refs/heads/<branch>` exists locally.
   If it does not, the branch is already gone and the ancestry check cannot run.
   Skip the local delete, keep the remote branch under the shared check, and the report says both.
   Else check after the push whether the local branch tip is an ancestor of the target.
   If it is not, keep both the local and the remote branch, and the report says so.
   If it is, run `git branch -D <branch>`.
   Under the same check, find whether the remote branch exists with `git ls-remote --heads <remote> refs/heads/<branch>`.
   Use the full `refs/heads/` name, because a short name also matches `refs/heads/x/<branch>`.
   If it exists, run `git push <remote> --delete refs/heads/<branch>`, with no force option.
   The full name cannot match a tag of the same name.
   If it does not, the branch is gone or was never pushed, so skip the delete, and the report says so.
9. **Report.**
   List the commits pushed, the branches and worktrees removed, and each skipped step with its reason.

The skill must not call `git loom push`.
That command pushes feature branches and opens pull requests.

### Part B: the README

Edits for the coding step, each one a place that the spec moved to this plan:

1. **Top sentence.**
   Add the one exception to "Only the coordinator asks the owner questions, pushes, opens pull requests or merges.":
   the owner's typed `/spec-flow:land` merges and pushes.
2. **"What it contains".**
   Add a row after `progress-chart`.
   Kind: Skill.
   Name: `land`.
   Job: "Merges one finished feature branch into the target, checks the result, pushes it, and removes the branch. The owner runs it."
3. **"How the agents fit together".**
   Add a short paragraph after the stage list.
   After the owner approves a built branch, the owner runs `/spec-flow:land`, and it does the merge, the gate, the push and the cleanup.
   The Mermaid chart does not change, because the skill is not an agent and the owner starts it.
4. **"What stays with the coordinator and the owner".**
   The first bullet ("Anything outward-facing ... a push ...") and the "A merge." bullet each get the exception.
   The exception is the push and merge that `/spec-flow:land` makes on the owner's typed call.
   The other bullets stay.
5. **"The project profile", the paragraph on which agents and skills need a profile.**
   Add `land`.
   It reads the "Gate", "Merge" and "Branches start from" lines.
   A missing fact makes it ask the owner.
   With no profile at all, each fact is missing, so `land` asks.
   It is not in the group that stops without a profile, and it does not fall back to `CLAUDE.md`.
   The spec's "Preflight" and "Target branch" give these rules, so no new rule is made.
6. **The "Land skill" section.**
   Remove **Not built** from its head.
   Its exception bullets list the places in 1 to 4 and in Part C.
   Once those places name the exception, the bullets stay true and the build keeps them.
7. The line that names "the standing approval" for a chart post does not change.

### Part C: the `feature` skill (`skills/feature/SKILL.md`)

Lines 121 and 122 read:

- "Leave the merge to the owner if that line is missing or says that the owner merges."
- "Also leave it to the owner if the "Pull requests" line says "none"."

The coordinator still never merges there.
Keep both lines, and add one short line after them: the owner can run `/spec-flow:land <branch>` to merge, push and clean up.
This file loads on every `/spec-flow:feature` run, so add nothing more.

### Part D: version

`.claude-plugin/plugin.json`: `"version": "0.9.0"`.

## Flags

- **A new skill:** a new command `/spec-flow:land`, with a new row and paragraph in `README.md`.
- **Token cost:** the `description` loads in every project, and `skills/feature/SKILL.md` loads on each feature run.
  The plan keeps the description to one sentence, and adds one line to `feature`.
- **A rule with an exception:** the rule "only the coordinator merges" gets one named exception.
  The typed call is the approval.
- **Not touched:** no new profile heading, so `PROFILE-TEMPLATE.md` is unchanged.
  No new hook or script, so the profile's two planning flags do not apply.
- No decision record, migration, API change, setting, environment variable or runbook change.

## Schema

None.

## The API

A new command, `/spec-flow:land [branch]`.
No other interface changes.

## Privacy

The skill pushes to the remote of the target's upstream, and deletes one remote branch.
It runs only on the owner's typed call.
It reads no secret and no `.env` file.

## Tests that must exist

The plugin has no test harness for skills.
The profile's "Done means" asks for a run of the changed skill in a test project, so most cases are hand runs.
Build a scratch project.
It has a bare `origin`, a clone with `main`, and a profile at `.claude/agent-profile.md` with a "Gate" line.
It also has a feature branch with two commits in a linked worktree.
Run it twice: once with plain git, and once with git-loom set up ("loom" below).

Static cases:

1. `claude plugin validate .` passes with the new skill.
2. The front matter of `skills/land/SKILL.md` has `name: land` and `disable-model-invocation: true`.
   Rule: only the owner starts the skill.
   A model-called run cannot be tested by hand, so this case covers it.
3. `skills/land/SKILL.md` holds no hard-coded gate command, branch name or profile path, and no `git loom push` or force option in a command line.
   The skill text names both as prohibitions, so grep for the command forms: `git loom push`, `git push --force`, `git push -f` and a `+<ref>` refspec.
   Check with `grep`, and read each hit.
   Rules: it reads project facts from the profile; the push is plain, with no force.
4. The skill has the nine stages in the spec's order, and the two rules.
5. `README.md` matches: the top sentence, the table row, the paragraph, the "What stays" bullets, and no **Not built** in "Land skill".
6. `skills/feature/SKILL.md` keeps lines 121 and 122 and adds the one line.

Hand runs, plain git.
Each case checks the report and the repository state.

7. **Happy path.**
   Argument given, feature worktree clean.
   The worktree is removed, and a merge commit exists.
   Every Gate command ran in order in the main checkout.
   The push went to the upstream, and the local and remote branch are gone.
   The report lists them.
8. **No argument, branches exist.**
   It lists only the branches with commits not on the target, and asks.
9. **No argument, no such branch.**
   It reports "nothing to land" and stops.
10. **Session in the feature worktree.**
    With and without an argument, it stops and asks for the main checkout.
11. **Bad argument.**
    A name that is no local branch, and the target's own name: it stops and reports, and changes nothing.
12. **Target from the profile.**
    "Branches start from" as `main`, as `origin/main`, and missing.
    The first two work.
    The last one asks the owner.
13. **Each preflight failure** changes nothing: the worktree stays, and there is no merge.
    One run per fact:
    - no "Gate" line;
    - no upstream;
    - the "Merge" line is a command in backticks;
    - the main checkout is on another branch;
    - the main checkout has a changed tracked file;
    - the branch has no commits that are not on the target;
    - the feature worktree has an uncommitted file;
    - the feature worktree has an untracked file.
14. **Merge line values.**
    "the owner merges", and "Pull requests: none" with "Merge: the owner merges", and a missing "Merge" line, each let the run continue.
15. **A branch with no worktree** skips the removal and says so.
16. **A merge conflict** stops the run.
    The merge stays in progress, the feature worktree stays removed, the branch stays, and the report says so.
17. **A Gate with two commands where the second fails** stops before the push.
    The merge stays, and nothing is pushed.
18. **An extra commit on the target that is not on `origin`** makes the skill ask before the push.
    No push happens until the owner says "go ahead".
    After "go ahead", the same run goes on to the push and the cleanup.
19. **A rejected push** (`origin` moved) stops the run.
    No branch is deleted, and the report says so.
20. **A branch never pushed, or already gone on the remote,** skips the remote delete, and the report says so.
    A second run: the local branch is gone before cleanup.
    Make it with a `pre-push` hook in the scratch repository that deletes the local branch.
    The skill skips the local delete, keeps the remote branch, and the report says both.
21. **No force option** appears in any command of a run.
    Check in the transcript.
22. **The ancestry check before both deletes.**
    A normal run cannot make a tip that is not an ancestor after the push.
    Make it with a `pre-push` hook in the scratch repository that adds a commit to the feature branch.
    Both the local and the remote branch stay, and the report says so.
    Also check that the skill text says that both the local and the remote branch stay when the check fails, and that the report says so.

Hand runs, loom:

23. **Happy path.**
    The target and the upstream come from `git loom status --agent`.
    The merge uses `git loom merge`, and the push is a plain `git push`.
    `git loom status` after the run shows no drift.
24. **The worktree refusal.**
    With the feature worktree present, `git loom merge` refuses.
    The skill removes the worktree first, so the merge works.
25. **No raw `git merge`** into the integration branch appears in a loom run.
26. **A failed `git loom status`** makes the skill use plain git.

Hand runs, plain git, more:

27. **Ignored files in the feature worktree.**
    Put an ignored `.env` and an ignored `target/` directory in the feature worktree.
    The skill lists `.env` and `target/` and asks before any change.
    Until the owner answers, the worktree, the branch and the target are as before.
    After "go ahead", it removes the worktree and goes on.
    A second run: the owner does not say "go ahead".
    The worktree, the branch and the target stay as before, and nothing is removed.
28. **A session in a third linked worktree,** neither the main checkout nor the feature worktree.
    The Gate and every git command run in the main checkout.
    Check the working folder of each command in the transcript.

## Progress

Tasks to create when building this milestone.
Each step has these tasks, all with the step's `metadata.step`:
a `build` task, a `review` task for the review loop, and a `report` task.
A step with hand runs also has a `verify` task.
The coordinator sets the review task's `metadata.step` with one `TaskUpdate`, after the loop creates the task.

| Step | `metadata.step` | Tasks (stage) |
|---|---|---|
| 1 | `s1` | build, review, verify, report |
| 2 | `s2` | build, report |

## Delivery

One branch, `feature/land-skill`.
Each step passes the gate: `claude plugin validate .`, `bash scripts/test-progress-log.sh`, `bash scripts/test-progress-chart.sh` and `bash scripts/test-progress-chart-html.sh`.

1. **The land skill.**
   Commit subject: `feat: add the land skill`.
   Files: `skills/land/SKILL.md`, `README.md`, `skills/feature/SKILL.md`, `.claude-plugin/plugin.json`.
   The skill and the README edits ship together.
   A skill with no README exception breaks the "only the coordinator merges" rule.
   The README without the skill describes a missing command.
   `README.md`: Part B.
   `skills/feature/SKILL.md`: Part C.
   Version 0.9.0.
   Tests: static cases 1 to 6, then hand runs 7 to 28 in a scratch project.
2. **Docs.**
   For the documentation agent.
   Check that `README.md` matches the skill.
   Archive this file to `docs/history/`.
   The profile has no milestone table, so no row changes.

Parallel: none.
Step 2 needs the built skill.
Step 1 is one skill with one set of README edits, so it has no independent part.

## Risks

- **A destructive skill.**
  It removes a worktree, merges, pushes and deletes a branch.
  The preflight, the typed call and the stop-at-first-failure rule are the guards.
  The preflight stops on uncommitted and untracked files.
  The removal also deletes ignored files, so the preflight lists them and asks.
  A bug in either check can lose a file, so cases 13 and 27 must pass in full.
- **The worktree removal.**
  The skill removes the feature worktree without a force option.
  If the removal fails, the run stops before any merge.
- **The loom output shape.**
  The skill reads the last stdout line of `git loom status --agent`.
  A change in git-loom's JSON would break the target step.
  Cases 23 and 26 catch it at build time only.
- **Plain `git push` in a loom repository.**
  The spec says to use it.
  Checked in a scratch git-loom repository: after `git loom merge`, a plain `git push origin main:main` pushed the integration branch.
  `git loom status --agent` then still said "ok", with `graph.upstream.commits_ahead` at 0.
  Case 23 stays as the build-time check.
- **Size.**
  The spec section is about 80 lines, and a skill that copies it costs tokens on each run.
  The plan asks for short steps, and the README keeps the reasons.
- **Cost against the rules.**
  The plan is one new file and three small edits.
  A cheaper design is to document the manual steps in the hand-over, but the owner chose the skill.
- **No automated test.**
  Hand runs prove the skill once.
  A later edit can break it with no gate failure.
- **The gate does not test the skill.**
  The profile's gate holds no check of the skill's text.
  Static case 3 is a one-time `grep`.

## Open questions

None.
The owner chose hand runs only, with no test script, and version 0.9.0 in the build step.
