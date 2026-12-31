---
name: init-profile
description: Draft a project's .spec-flow/agent-profile.md, the file the spec-flow agents read for the project's paths, commands, write paths, protected tests and known traps. Use when a project adopts spec-flow, when an agent reports a missing profile heading, or when the owner asks to set up or refresh the profile.
---

# Draft the agent profile

The spec-flow agents hold the method; the profile holds the project's facts.
You read the repository, fill in the template, and mark each gap for the owner.
You write one file, and you do not commit it.

The template is [`${CLAUDE_PLUGIN_ROOT}/PROFILE-TEMPLATE.md`](${CLAUDE_PLUGIN_ROOT}/PROFILE-TEMPLATE.md).
Keep its headings and their order: the agents look them up by name.
When that path still shows a `CLAUDE_PLUGIN_ROOT` variable, as in Mistral Vibe,
use the folder two levels above this skill's base directory in its place.

## Rules

- If a profile exists, at `.spec-flow/agent-profile.md` or `.claude/agent-profile.md`, read it first, and change only what the repository proves wrong or missing.
  Show the owner the diff before you write it.
- If the profile is only at `.claude/agent-profile.md`, offer to move it to `.spec-flow/agent-profile.md`.
  Write it where it is when the owner declines.
- Write only facts you found, each one checked in the repository.
  Where you found nothing, write `TODO: ask the owner`, with what you looked for.
  Write "none" only when you checked and the project has none.
- Name sections of the rules file instead of copying their rules.
  A rule that is in two places drifts.
- Never read an `.env` file or any other secret.
  Name secret files from `.gitignore` and the docs, not from their contents.
- Do not run a test suite or a build to find a command.
  Read the scripts that define it.

## Steps

1. **Read the rules.**
   Read `CLAUDE.md`, `AGENTS.md`, `CONTRIBUTING.md` and the README.
   Map each kind of rule to the section that holds it: testing, comments, writing, commits, review, docs-follow-code, done-means and decisions.
   Find the owner: the person the rules file says decides.
2. **Read any existing agents.**
   Read `.claude/agents/*.md` and `.claude/skills/*/SKILL.md`.
   Each project fact in them belongs in the profile: a path, a command, a write path, a protected test, a trap.
   List each file whose facts you moved, so the owner can retire it.
   A project agent with the same bare name as a spec-flow agent takes its place.
3. **Find the paths.**
   Look for the spec, the decisions or ADR file, the glossary, workflows, API docs, runbooks, architecture docs, milestones and their archive, and a flakes registry.
   Where the project has no milestones folder, use `.spec-flow/milestones/`, and `.spec-flow/history/` as its archive.
   Find the marker that the spec uses for a planned rule, if it has one.
4. **Find the commands.**
   Read the package scripts, the Makefile or task files, the scripts folder and the CI workflows.
   Find the fast tier, one-file runs, typecheck, lint, the gate, any extended gate, the doc link check, and each generator with its check form.
   Note the folder each one runs from.
5. **Find the write paths.**
   Fill the table for each role from the source, test and doc folders you found.
6. **Find the limits.**
   For "Never", read `.gitignore` for secret files, and the docs and scripts for deploy commands and real hosts.
   For "Git", read the commit history for the author, the prefixes and the base branch.
   Read the remote URL and the rules file for the code host, the issue tracker and how work merges.
   A remote alone does not prove that the project uses its issues or pull requests.
   Fill the "Issues", "Pull requests" and "Merge" lines only from the history or the rules file.
   Replace the template's example on each line; never leave an example command that the project does not use.
   Write "none" where the history or the rules file shows that the project does not use one.
   Write `TODO: ask the owner` where they show nothing.
   If "Pull requests" is "none", write "the owner merges" on the "Merge" line.
   Look for a history tool other than plain `git`, such as a stacked-branch tool, in the rules file.
7. **Find the protected tests.**
   Read the rules file for tests it says must never be deleted, and find each one's file.
8. **Find the UI facts.**
   Read the project files and the docs for the platforms, the UI toolkit, and the theme and component files.
   Look for light and dark theme support, an accessibility target, and a preview or screenshot tool, such as a Slint viewer, SwiftUI previews or Storybook.
   Write "none" under "UI" only when the product has no screens.
   Leave "Priorities" as "the ui-design defaults" unless the rules file says otherwise.
   Put `.spec-flow/design/` under "Paths", unless the project already has a design folder.
9. **Find the extra checks and the traps.**
   Read the rules file, the decisions and any lessons log for checks that this product always needs:
   money, privacy, accessibility, multi-tenant settings, a mobile client, seed data.
   Read them also for traps that cost time when forgotten, and sort them under "Coding" and "Tests".
10. **Ask whether `.spec-flow/` goes in git.**
   Ask on a new draft.
   On a refresh, ask only when the profile has no "`.spec-flow/` in git" line.
   Write the answer on that line, under "Git".
   An empty answer writes `yes`.
   With `yes`, keep the folder out of every ignore file.
   With `no`, add `.spec-flow/` to `info/exclude` in `git rev-parse --git-common-dir`.
   Keep the section "A folder that is not in git" from the template.
   If git already tracks a file under `.spec-flow/`, tell the owner, and do not untrack it yourself.
11. **Ask about the progress log.**
   Ask the owner whether to turn the progress log on.
   Say that it logs task subjects and agent descriptions in the plugin data folder.
   Ask on a new draft.
   On a refresh, ask only when the profile has no `- Progress log:` line.
   Write the answer as `- Progress log: on` or `- Progress log: off`, under the heading "Progress log".
   An empty answer writes `off`.
   Then set `- Progress chart:` under the same heading.
   Keep an existing chart line.
   With no chart line and the log on, ask whether to turn the chart on.
   Say that the chart writes task subjects into the milestone file or the issue.
   An empty answer writes `off`.
   With no chart line and the log off, write `off` and do not ask.
12. **Write and report.**
   Write `.spec-flow/agent-profile.md`, unless the owner kept the old path.
   Tell the owner, in a short list: each `TODO`, each existing agent file whose facts moved, and each fact you are unsure of.
   The owner reviews the file and commits it.
