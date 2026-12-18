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
  - the paragraph in "The project profile" on which agents and skills need a profile;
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
The argument is `$ARGUMENTS`.

The skill runs in other projects, where this plugin's `README.md` is not in the working tree.
So `SKILL.md` states each rule itself, as a short imperative.
It never cites the README or "the spec".
The "Land skill" section of `README.md` is the source for the builder, not for the skill's reader.
The builder writes these rules into `SKILL.md`:

- the preflight list, in the order of stage 3;
- the two cleanup rules, with "remote not checked" and "gone or never pushed";
- the ask before a push that sends other commits;
- the Failure and Report rules.

This part holds the "how": the commands per stage, and the rules that `SKILL.md` must state.
The body has two rules and nine numbered stages, in the order of the README's "Order" bullet.
It does not copy the README's reasons.
The `description` loads in every project, so keep it to one sentence.

The body holds no project fact.
Each command, branch and path comes from the profile, from `git worktree list`, or from git.

Rule **Main checkout.**
It is the first entry of `git worktree list`.
Read the profile at `.claude/agent-profile.md` in that folder, not at `git rev-parse --show-toplevel`.
The profile is untracked, so a linked worktree does not have it.
`skills/progress-log/SKILL.md` uses `git rev-parse --show-toplevel`, and `land` must not copy that.
Every git command and the Gate run from the main checkout.
Three commands also name the feature worktree's path: `git worktree remove <path>`, `git -C <worktree> status --porcelain` and `git -C <worktree> ls-files`.
They run from the main checkout too.
The skill never switches the main checkout.

Rule **Failure.**
Write this into `SKILL.md`:
stop at the first failed step, report the exact state, and undo nothing.
After any failure past the worktree removal, the report says that the worktree stays removed and that the branch and its commits stay.
The owner decides what to do next.

Stages:

1. **Target.**
   `git loom status` succeeding in the main checkout means git-loom.
   Then read the last stdout line of `git loom status --agent` as JSON, and take `graph.integration_branch`.
   With plain git, take the profile's "Branches start from" branch without `origin/`.
   The upstream, in both modes, is `git config branch.<target>.remote` and `git config branch.<target>.merge` without `refs/heads/`.
   One source for both modes is on purpose.
   It agrees with the README's `graph.upstream.label` for git-loom, and with `@{upstream}` for plain git.
   The skill does not read those two.
   A remote of `.` names a local branch, so there is no upstream to push to.
   Preflight then fails its upstream check, and the skill asks.
   A missing or unusable "Branches start from" line makes the skill ask the owner.
2. **Input.**
   The order matters, and nothing changes before the last step:
   - With an argument, take it as the branch.
     If it names no local branch, or names the target, stop and report.
   - With no argument, list the candidates with `git for-each-ref refs/heads` and `git rev-list --count <target>..<branch>`.
     List only branches with commits not on the target, and ask the owner to pick one.
     If there are none, report "nothing to land" and stop.
   - Find the picked branch's worktree path in `git worktree list --porcelain`, on the entry with `branch refs/heads/<branch>`.
   - Compare `git rev-parse --show-toplevel` with that path.
     If they are equal, the session runs in the feature worktree.
     Stop and ask the owner to run the skill from the main checkout.
   - Show the branch and its commit count before the merge, as `<branch>: <n> commits`.
3. **Preflight.**
   Write the facts into `SKILL.md` in this order.
   Check all of them before any change.
   A failed check stops the run, or asks the owner, as each line says.
   - The profile has a "Gate" line.
     If not, ask the owner.
   - The target has an upstream.
     If not, ask the owner for the remote and the branch to push to, and use the answer.
   - The "Merge" line holds no command in backticks.
     A line that says the owner merges is fine.
     For a command, stop, name the command for the owner to run, and merge nothing.
   - The main checkout is on the target, with no changes to tracked files.
     Check with `git status --porcelain --untracked-files=no`.
     If not, stop and report.
   - The feature branch has commits that are not on the target.
     If not, stop and report.
   - The feature worktree, if any, has no uncommitted or untracked files.
     Check with `git -C <worktree> status --porcelain`.
     If it has, stop and list them.
   - The feature worktree, if any, has no ignored files.
     List them with `git -C <worktree> ls-files -oi --exclude-standard --directory`.
     It prints top-level paths, such as `.env` and `target/`.
     If it prints any, list them, say that the removal deletes them, and ask the owner before any change.
     Only "go ahead" lets the run continue.
4. **Feature worktree.**
   Run `git worktree remove <path>` with no force option, only when the branch has a worktree.
5. **Merge.**
   With git-loom, run `git loom merge <branch>`.
   Else run `git merge --no-ff --no-edit <branch>`.
   Never run a raw `git merge` into loom's integration branch.
   A conflict stops the run and leaves the merge in progress.
6. **Gate.**
   Run each command of the "Gate" line in order from the main checkout.
   A failure of any one stops the run before the push, and the merge stays.
7. **Push.**
   Run `git fetch <remote>`.
   Show the outgoing commits with `git log <remote>/<upstream branch>..<target>`.
   Mark those that are not the feature's commits.
   The merge commit counts as the feature's.
   When any other commit would go out, stop and ask the owner.
   Continue only on "go ahead".
   Run `git push <remote> <target>:refs/heads/<upstream branch>`, with the remote and branch from stage 1.
   The full destination name cannot match a tag of the same name.
   Never use a force option.
   Do not split `origin/main` at the first `/`, because a remote name can hold a slash.
   Never use `git loom push`.
   It pushes feature branches and opens pull requests.
   A rejected push stops the run.
8. **Cleanup.**
   Write two per-branch rules into `SKILL.md`.
   The commands follow, in this order.
   A tip passes when it is an ancestor of the target.
   - Local rule: run `git show-ref --verify --quiet refs/heads/<branch>`.
     If the branch exists, test `git merge-base --is-ancestor refs/heads/<branch> refs/heads/<target>`.
     If the tip passes, run `git branch -D <branch>`.
     If the branch is missing or the tip fails, the local branch stays.
     Then make no remote call, and report "remote not checked".
     The remote branch stays in both cases.
   - Remote rule, only when the local tip passed:
     run `git ls-remote --heads <remote> refs/heads/<branch>`.
     The full name matters, because a short name also matches `refs/heads/x/<branch>`.
     No output means the branch is gone or was never pushed.
     The skill cannot tell them apart, so the report says "gone or never pushed", and nothing is deleted.
     Else run `git fetch <remote> refs/heads/<branch>`, and test `git merge-base --is-ancestor FETCH_HEAD refs/heads/<target>`.
     Test `FETCH_HEAD`, not the `ls-remote` tip, because the remote branch can move between the two calls.
     The fetch also makes a tip from another machine known locally.
     The remote branch can hold commits that the local branch lacks, so its tip needs its own check.
     If the tip passes, run `git push <remote> --delete refs/heads/<branch>`.
     The full name cannot match a tag of the same name.
     If it fails, the remote branch stays.
9. **Report.**
   Write this into `SKILL.md`:
   list the commits pushed, and the branches and worktrees removed.
   Name each step that was skipped, and why.
   Say what was deleted, what stayed, and why.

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
   With no profile, each fact is missing, so `land` asks the owner.
6. **The "Land skill" section.**
   Remove **Not built** from its head.
   Its exception bullets list the places that items 1 and 4 and Part C change.
   Once those places name the exception, the bullets stay true and the build keeps them.
7. The line that names "the standing approval" for a chart post does not change.

### Part C: the `feature` skill (`skills/feature/SKILL.md`)

Lines 121 and 122 read:

- "Leave the merge to the owner if that line is missing or says that the owner merges."
- "Also leave it to the owner if the "Pull requests" line says "none"."

The coordinator still never merges there.
Keep both lines, and add one short line after them: the owner can run `/spec-flow:land <branch>` to merge, push and clean up.
The new line keeps the 3-space indent of the "Then merge" bullet, and one sentence per line.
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
The feature branch is pushed to `origin`.
Every case has the remote feature branch, except case 20 (first run) and case 33.
Case 20 deletes it first with `git push origin --delete <branch>`.
The first run of case 20 deletes the local feature branch, so its second run needs a fresh scratch setup with the remote branch present.
Run it twice: once with plain git, and once with git-loom set up ("loom" below).

Static cases:

1. `claude plugin validate .` passes with the new skill.
2. The front matter of `skills/land/SKILL.md` has `name: land` and `disable-model-invocation: true`.
   Rule: only the owner starts the skill.
   A model-called run cannot be tested by hand, so this case covers it.
3. `skills/land/SKILL.md` holds no hard-coded gate command or branch name.
   Its only profile path is `.claude/agent-profile.md` in the main checkout.
   It has no `git loom push` or force option in a command line.
   The skill text names both as prohibitions, so grep for the command forms.
   They are `git loom push`, `git push --force`, `git push -f` and a `+<ref>` refspec.
   Check with `grep`, and read each hit.
   Rules: it reads project facts from the profile; the push is plain, with no force.
4. The skill has the nine stages in the README's order, and the two rules.
5. `README.md` matches: the top sentence, the table row, the paragraph, the "What stays" bullets, and no **Not built** in "Land skill".
6. `skills/feature/SKILL.md` keeps lines 121 and 122 and adds the one line.
   Case 34 is also a static case, listed with the last cases.

Hand runs, plain git.
Each case checks the report and the repository state.

7. **Happy path.**
   Argument given, feature worktree clean.
   Before the merge, the skill shows the branch and its commit count.
   The worktree is removed, and a merge commit exists.
   Every Gate command ran in order in the main checkout.
   The push went to the upstream, and the local and remote branch are gone.
   The report lists them.
8. **No argument, branches exist.**
   It lists only the branches with commits not on the target, each with its commit count, and asks.
9. **No argument, no such branch.**
   It reports "nothing to land" and stops.
10. **Session in the feature worktree.**
    With an argument, it stops and asks for the main checkout.
    With no argument, the owner picks the branch first, and then it stops and asks for the main checkout.
    In both runs nothing has changed.
11. **Bad argument.**
    A name that is no local branch, and the target's own name: it stops and reports, and changes nothing.
12. **Target from the profile.**
    "Branches start from" as `main`, as `origin/main`, and missing.
    The first two work.
    The last one asks the owner.
13. **Each preflight failure** changes nothing: the worktree stays, and there is no merge.
    One run per fact:
    - no "Gate" line;
    - no upstream, and an upstream whose remote is `.`;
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
20. **A branch already gone on the remote** skips the remote delete.
    Delete the remote feature branch with `git push origin --delete <branch>` before the run.
    The local branch is deleted, and the report says "gone or never pushed" for the remote branch.
    A second run, in a fresh scratch setup with the remote branch present: the local branch is gone before cleanup.
    Make it with a `pre-push` hook in the scratch repository that deletes the local branch.
    The skill skips the local delete, keeps the remote branch, and the report says both.
    The report says "remote not checked".
21. **No force option** appears in the push, the delete push and `git worktree remove` of a run.
    Check in the transcript.
    `git branch -D` is required by the README, so the check skips it.
22. **The ancestry check before both deletes.**
    A normal run cannot make a tip that is not an ancestor after the push.
    Make it with a `pre-push` hook in the scratch repository that adds a commit to the feature branch.
    Both the local and the remote branch stay, and the report says "remote not checked".
    Also check the skill text.
    It keeps both branches when the local check fails.
    When only the remote check fails, it deletes the local branch and keeps the remote branch, as case 29 shows.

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
    The feature worktree has no profile, and the main checkout has it.
    The skill reads the profile from the main checkout, and the run works.
    The three commands that name the feature worktree's path still run from the main checkout.
29. **The remote branch has a commit that the local branch lacks.**
    Push an extra commit to the remote feature branch from a second clone, before the run.
    The local tip is an ancestor, the remote tip is not.
    The local branch is deleted, the remote branch stays, and the report says so.
30. **A remote name with a slash,** such as `my/origin`.
    The push and the remote delete use the right remote and branch.
31. **The remote holds both `<branch>` and `x/<branch>`.**
    Only `refs/heads/<branch>` is checked and deleted, and `x/<branch>` stays.
32. **The owner declines "go ahead" at the push stage.**
    Make an extra commit on the target that is not on `origin`, and answer no.
    Nothing is pushed or deleted, the merge stays, and the report says so.
33. **The local tip passes and the branch was never pushed.**
    Make the feature branch and do not push it.
    Only the local branch is deleted, and the report says "gone or never pushed" for the remote branch.

Static case, listed last:

34. **`SKILL.md` is self-contained.**
    Run `grep -iwn 'README\|spec' skills/land/SKILL.md`, and drop hits that are only `spec-flow` names.
    It finds neither word.
    Also check that the file states each rule from Part A.
    They are the preflight list, the two cleanup rules, the two report phrases, the ask before a push, and the Failure and Report rules.

Hand run, plain git, listed last:

35. **The owner answers the upstream question.**
    Remove the target's upstream.
    The skill asks for the remote and the branch.
    After the owner gives them, the run goes on, and it pushes to that remote and branch.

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
   Tests: static cases 1 to 6 and 34, then hand runs 7 to 33 and 35 in a scratch project.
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
- **A window before the remote delete.**
  The remote branch can move between the fetch and `git push <remote> --delete`.
  The owner decided on no force option, so the delete has no lease.
  The plan accepts this risk, and the window is short.
- **Size.**
  The spec section is long, and a skill that copies it costs tokens on each run.
  The plan asks for short steps, and the README keeps the reasons.
- **Cost against the rules.**
  The plan is one new file and a few small edits.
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
