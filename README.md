# spec-flow

A Claude Code plugin for spec-first work with subagents.
A request moves from the owner's words to a clarified request, a spec change, a plan, code, and true docs.
A strict review runs on every commit.

The main session is the coordinator.
Nine subagents do the work, and each one reports back to the coordinator.
Only the coordinator asks the owner questions, pushes, opens pull requests or merges.

## What it contains

| Kind | Name | Job |
|---|---|---|
| Agent | `clarification` | Finds what a request leaves open, and returns questions with options. Read-only. |
| Agent | `specification` | Writes the settled rules into the spec, marked as planned, before the code changes. |
| Agent | `ui-design` | Draws two or three UI designs for the planned rules, with renders in light and dark theme, and weighs them. It never chooses. |
| Agent | `ui-design-review` | Reviews the designs for readability, discoverability, accessibility, themes, platform fit and maintainability, before the owner chooses. Read-only. |
| Agent | `planning` | Turns a spec change into a milestone file, or a task list for small work. |
| Agent | `coding` | Builds one task and commits it, with tests that it proved can fail. |
| Agent | `code-review-strict` | Reviews one commit, blind to its purpose. Read-only. |
| Agent | `documentation` | Makes the product's descriptions match the code at the end of a milestone. |
| Agent | `test-maintenance` | Fixes flaky, failing or slow tests without changing what the product does. |
| Skill | `feature` | Runs clarification, specification, UI design and planning, each reviewed, up to a plan in a pull request or a branch. |
| Skill | `repeated-code-review-and-fix` | Reviews one commit, fixes what holds up, and repeats until a round is clean. |
| Skill | `step-back` | Weighs whether the current work is still worth it, and reports options to the owner. |
| Skill | `init-profile` | Drafts a project's `.claude/agent-profile.md` from its repository. |

Inside a project, the plugin's names carry its prefix: `spec-flow:coding`, `/spec-flow:feature`.

## The project profile

The agents hold the method.
The project holds the facts, in `.claude/agent-profile.md`:
the owner, the rules file, the doc paths, the test commands, the write paths per role,
the protected tests, the extra checks and the known traps.
[`PROFILE-TEMPLATE.md`](PROFILE-TEMPLATE.md) lists the headings.
Run `/spec-flow:init-profile` to draft one.

An agent that finds no profile, or a missing heading, says so in its report and does not guess.
A heading that says "none" is a fact, not a gap.
The `specification`, `planning` and `documentation` agents stop without a profile, because they cannot know where the docs live.
The other agents fall back to `CLAUDE.md` or `AGENTS.md`, with generic checks only.
The `step-back` and `repeated-code-review-and-fix` skills need no profile; the review loop runs the profile's fast tier when there is one.

The profile names sections of the project's rules file instead of copying them.
A rule that is in two places drifts.

## How the agents fit together

```mermaid
flowchart LR
    Owner([Owner]) <-->|requests, questions, approvals| Coord[Coordinator<br/>main session]
    Coord <-->|request / questions| Clar[Clarification]
    Coord <-->|settled request / spec commit| Spec[Specification]
    Coord <-->|spec change / designs| Design[UI design]
    Coord <-->|design commit / findings| DRev[UI design review]
    Coord <-->|spec change / milestone file| Plan[Planning]
    Coord <-->|task / commit| Code[Coding]
    Coord <-->|milestone end / commit| Docs[Documentation]
    Coord <-->|failing or slow tests / commit| Test[Test maintenance]
    Coord <-->|commit hash / findings| Rev[Review]
```

A full request moves through the stages in this order:

1. Clarification finds what the request leaves open, and the coordinator asks the owner.
2. Specification writes the new rules into the spec file.
3. UI design draws two or three designs for the screens the rules change, and the owner chooses one.
   It runs only when the rules add or change a screen, and the profile's "UI" is not "none".
4. Planning turns the spec change and the chosen design into a milestone, and the coordinator puts it to the owner.
5. Coding builds each task.
6. Documentation brings the descriptions up to date at the end of the milestone.

UI design comes after the spec review and before planning.
The designs need settled rules, and the plan needs a settled design.
The choice is the owner's, so it is a gate of its own, not a step inside the plan.
A rule that the chosen design needs goes back to the spec, in a commit of its own.

The UI design review runs on each design commit, before the owner sees the designs.
The strict review runs on every other commit that any agent makes.
The coordinator sends the findings back to the agent that wrote the commit, and runs rounds until one is clean.
Test maintenance runs when a test flakes, fails for a reason outside the change, or gets slow.

Small work skips stages.
A one-line fix goes straight to coding and review.
A question about the code goes to no agent at all.
The coordinator decides, and says which stages it skipped.

## What stays with the coordinator and the owner

- Anything outward-facing: a push, a pull request, an issue, a comment, a release, a deploy.
  The coordinator asks the owner first, unless the owner has approved that kind of action for the work.
- A merge.
- History rewrites in the main checkout.
  Subagents work in worktrees with plain `git`.
- A decision between options.
  The coordinator puts it to the owner with pros and cons, and records the answer in the decisions file.

## Briefs and reports

A brief names the goal, the worktree, the files to read, and what is already ruled out.
It says whether the agent runs tests.
It does not give the coordinator's guess at the answer.
For the reviewer, it gives the commit hash and nothing about the purpose.

Each agent ends with a report in a fixed shape.
Every report says what was checked and how, what was not checked, and every risk.

## Tests

Only one agent runs tests at a time, because test runs usually share a database.
The brief names that agent.
The others edit, typecheck and lint only.

| Tier | When | What runs |
|---|---|---|
| Fast | before each commit | the profile's fast tier |
| Gate | before each push, and before work is presented | the profile's gate |
| Full | by hand, at a milestone end or after a critical change | the profile's full tier |

## Install

From GitHub:

```
claude plugin marketplace add mkrus/spec-flow
claude plugin install spec-flow@spec-flow
```

To change the plugin, install it from a local clone instead.
Both sources use the name `spec-flow`, so remove the GitHub one first:

```
claude plugin marketplace remove spec-flow
claude plugin marketplace add ~/Code/spec-flow
claude plugin install spec-flow@spec-flow
```

A directory marketplace is read in place, so an edit to the clone applies at the next session.
Run `claude plugin validate ~/Code/spec-flow` after an edit.

To declare it for every contributor of a project, add it to the project's `.claude/settings.json`:

```json
{
  "extraKnownMarketplaces": {
    "spec-flow": { "source": { "source": "github", "repo": "mkrus/spec-flow" } }
  },
  "enabledPlugins": { "spec-flow@spec-flow": true }
}
```

Each contributor still runs `claude plugin install spec-flow@spec-flow` once, and trusts the folder.
The project entry overrides a contributor's own `spec-flow` marketplace, such as a local clone, inside that project.

## Names that clash

A project agent in `.claude/agents/`, or a user agent in `~/.claude/agents/`, with the same bare name wins over the plugin's agent.
So `code-review-strict` in either place takes the place of this plugin's reviewer wherever the bare name is used.
Delete or rename the old copy when you adopt the plugin, or always use the prefixed name.
The agents and skills here name each other with the prefix, such as `spec-flow:step-back`, for the same reason.

## Model choice

The agents run on Sonnet.
A documentation run that only regenerates pages and checks links can run on Haiku, when the coordinator sets the model for that call.
