---
name: land
description: Merge one finished feature branch into the target branch, check the result, push it, and remove the branch. Run it as /spec-flow:land [branch].
disable-model-invocation: true
---

# Land a feature branch

The owner typed this command, and that is the approval to merge and push.
It holds when the profile's "Merge" line says that the owner merges.
The argument is `$ARGUMENTS`.
When the argument shows as an unfilled placeholder, as in Mistral Vibe, take it from the user's message.
Take every project fact from the profile, from `git worktree list`, or from git.
Hard-code no command and no branch name.

## Rules

**Main checkout.**
It is the first entry of `git worktree list`.
Read the profile in that folder, not in the session's folder.
It is at `.spec-flow/agent-profile.md`, or at `.claude/agent-profile.md` when that file is absent.
The profile is untracked, so a linked worktree does not have it.
Run every git command and the Gate from the main checkout.
The one exception is `git rev-parse --show-toplevel` in stage 2, which runs in the session's own folder.
Three commands name the feature worktree's path, and they run from the main checkout too:
`git worktree remove <path>`, `git -C <worktree> status --porcelain` and `git -C <worktree> ls-files`.
Never switch the main checkout.

**Failure.**
Stop at the first failed step, report the exact state, and undo nothing.
After any failure past the worktree removal, say that the worktree stays removed, and that the branch and its commits stay.
The owner decides what to do next.

When a command below still shows a `CLAUDE_PLUGIN_ROOT` variable, as in Mistral Vibe,
use the folder two levels above this skill's base directory in its place.

## Stages

Run the stages in this order.

1. **Target.**
   If `git loom status` succeeds in the main checkout, the repository uses git-loom.
   Then read the last stdout line of `git loom status --agent` as JSON, and take `graph.integration_branch` as the target.
   With plain git, take the profile's "Branches start from" branch, without the `origin/` prefix.
   If that line is missing, or names no branch, ask the owner.
   In both modes, the upstream remote is `git config branch.<target>.remote`.
   The upstream branch is `git config branch.<target>.merge`, without `refs/heads/`.
   A remote of `.` names a local branch, so it is no upstream to push to.
   Treat it as a missing upstream.
2. **Input.**
   Stages 1 to 3 change nothing.
   - With an argument, take it as the branch.
     If it names no local branch, or names the target, stop and report.
   - With no argument, list the candidates with `git for-each-ref refs/heads` and `git rev-list --count <target>..<branch>`.
     List only branches with commits that are not on the target, each with its count, and ask the owner to pick one.
     Ask even when there is only one candidate.
     The owner's pick is the approval for that branch.
     If there are none, report "nothing to land" and stop.
   - Find the picked branch's worktree path in `git worktree list --porcelain`, on the entry with `branch refs/heads/<branch>`.
   - Run `git rev-parse --show-toplevel` in the session's own folder, not in the main checkout, and compare it with that path.
     If they are equal, the session runs in the feature worktree.
     Stop, and ask the owner to run the skill from the main checkout.
   - Show the branch and its commit count before the merge, as `<branch>: <n> commits`.
3. **Preflight.**
   Check all of these, in this order, before any change.
   - The profile has a "Gate" line.
     If not, ask the owner.
   - The target has an upstream.
     If not, ask the owner for the remote and the branch to push to, and use the answer.
   - The "Merge" line holds no command in backticks.
     A line that says the owner merges is fine, and so is a missing line.
     If it holds a command, stop, name the command for the owner to run, and merge nothing.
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
     When the profile's "`.spec-flow/` in git" line says "no", leave `.spec-flow/` out of this list: stage 4 copies it back.
     If it prints any, list them, say that the removal deletes them, and ask the owner before any change.
     Then continue only on "go ahead".
4. **Feature worktree.**
   Only when the branch has a worktree, run `git worktree remove <path>`.
   When the profile's "`.spec-flow/` in git" line says "no", first run `"${CLAUDE_PLUGIN_ROOT}/scripts/spec-flow-copy.sh" back <path>`.
   Use no force option.
   If the branch has no worktree, skip this stage and say so in the report.
5. **Merge.**
   With git-loom, run `git loom merge <branch>`.
   With plain git, run `git merge --no-ff --no-edit <branch>`.
   Never run a raw `git merge` into git-loom's integration branch.
   A conflict stops the run and leaves the merge in progress.
   After the merge, record the target's tip with `git rev-parse refs/heads/<target>`.
   That commit is this run's merge commit.
6. **Gate.**
   Run each command of the profile's "Gate" line, in order, from the main checkout.
   A command can fail and print nothing, so read its exit status.
   Run it as `<command>; echo "exit $?"`.
   Any exit status other than 0 is a failure.
   If any one fails, stop before the push.
   The merge stays.
7. **Push.**
   Run `git fetch <remote>`.
   Show the outgoing commits with `git log <remote>/<upstream branch>..<target>`.
   List the commits that are not the feature's with `git rev-list <remote>/<upstream branch>..refs/heads/<target> --not refs/heads/<branch>`.
   Drop this run's merge commit from stage 5.
   Mark each commit left as not the feature's, in the list above.
   If any other commit would go out, stop and ask the owner.
   Then continue only on "go ahead".
   If the owner declines, push and delete nothing, and report that the merge stays.
   Run `git push <remote> <target>:refs/heads/<upstream branch>`, with the remote and the branch from stage 1, or the owner's answer in stage 3.
   Never use a force option.
   Never split `<remote>/<branch>` at the first `/`, because a remote name can hold a slash.
   Never use `git loom push`, because it pushes feature branches and opens pull requests.
   A rejected push stops the run.
   Only after the push succeeds, mark the land, before the cleanup:
   `TaskCreate` a task "Landed <branch>", with `metadata.mark` set to `land`,
   `metadata.branch` to the feature branch, and `metadata.checkout` to the main checkout's absolute path.
   Set no `metadata.stage`, and set the task to `completed` at once.
   A task tool with no metadata, such as Mistral Vibe's `todo`, takes one `completed` item instead,
   with the `id` `mark-land` and the text "Landed <branch> [branch: <branch>]".
8. **Cleanup.**
   A tip passes when it is an ancestor of the target.
   - Local rule.
     Run `git show-ref --verify --quiet refs/heads/<branch>`.
     If the branch exists, run `git merge-base --is-ancestor refs/heads/<branch> refs/heads/<target>`.
     If the tip passes, run `git branch -D <branch>`.
     If the branch is missing or the tip fails, the local branch stays.
     Then make no remote call, leave the remote branch, and report "remote not checked".
   - Remote rule, only when the local tip passed.
     Run `git ls-remote --heads <remote> refs/heads/<branch>`, with the full name.
     If it prints nothing, the branch is gone or was never pushed.
     You cannot tell which, so delete nothing and report "gone or never pushed".
     Otherwise run `git fetch <remote> refs/heads/<branch>`, then `git merge-base --is-ancestor FETCH_HEAD refs/heads/<target>`.
     Test `FETCH_HEAD`, not the `ls-remote` tip, because the remote branch can move between the calls.
     The remote branch can hold commits that the local branch lacks, so its tip needs its own check.
     If the tip passes, run `git push <remote> --delete refs/heads/<branch>`, with no force option.
     If it fails, the remote branch stays.
9. **Report.**
   List the commits pushed, and the branches and worktrees removed.
   Name each step that was skipped, and why.
   Say what was deleted, what stayed, and why.
