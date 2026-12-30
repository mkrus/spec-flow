# Agent profile

<!--
Copy this file to `.spec-flow/agent-profile.md` in your project, or run the `init-profile` skill to draft it.
Every spec-flow agent reads it after the rules file.
Keep the headings: the agents look them up by name.
Write "none" under a heading that does not apply, so an agent can tell "none" from "missing".
Replace each example line.
-->

## Owner

The person who decides, and the name the agents use for them.

- Owner: Alex

## Rules file

The file every agent reads first, and the sections in it that each kind of rule lives in.

- Rules file: `CLAUDE.md`
- Testing: "Testing"
- Comments: "Code Comments"
- Writing: "Writing"
- Commits: "Commits"
- Review: "Review"
- Docs follow code: "Docs follow code"
- Done means: "Nothing ships half-built"
- Decisions: "Before proposing a change"

## Paths

- Spec: `docs/spec/`, one file per area
- Spec format: `docs/spec/README.md`
- Planned-rule marker: **Not built**
- Decisions: `docs/decisions.md`, numbered `ADR-NNN`, with an index table at the top
- Glossary: `docs/glossary.md`
- Workflows: `docs/workflows/`
- API docs: `docs/api/`
- Runbooks: `docs/operations/`
- Architecture: `docs/architecture/`
- Designs: `.spec-flow/design/`, one folder per feature
- Milestones: `.spec-flow/milestones/`, archived to `.spec-flow/history/`
- Milestone tables: `.spec-flow/milestones/README.md`, `README.md`
- Product summary: `README.md`, `FEATURES.md`
- Flakes registry: `docs/development/testing.md`

## Commands

Run from the folder named in brackets.

- Fast tier (before each commit): `npm test -- unit`, the specs you touched, typecheck, lint (`app/`)
- One spec file: `npm test -- --files=<name>` (`app/`)
- Typecheck: `npm run typecheck` (`app/`)
- Lint: `./node_modules/.bin/eslint <files>`, files named by hand (`app/`)
- Gate (before a push and before work is presented): `npm run check` (`app/`)
- Full tier (by hand, at a milestone end): the gate, the slow suites, and a rerun of each failed file alone
- Extended gate, and when it is needed: `scripts/check.sh`, when a route, the API contract or a doc link changes (root)
- Doc link check: `node scripts/check-doc-links.mjs` (root)
- Generators, each with its check form:
  - after a route change: `npm run docs:api`, check with `npm run docs:api -- --check` (`app/`)

## Write paths

The folders each role may change.
The reviewer checks each diff against this table.

| Role | Writes to |
|---|---|
| Clarification | its reply only |
| Specification | the spec; a new ADR and glossary terms when the brief asks |
| UI design | the designs folder |
| UI design review | its reply only |
| Planning | the milestones folder and the milestone tables |
| Coding | `app/`, `scripts/`, and the doc pages its change touches |
| Review | its reply only |
| Documentation | `README.md`, `FEATURES.md`, `docs/`, and generated files |
| Test maintenance | `app/tests/` and the flakes registry |

## UI

The facts for the UI design stage.
Write "none" for a product with no UI, and the stage never runs.

- Platforms and toolkit: macOS and iOS, SwiftUI
- Guidelines: the Apple Human Interface Guidelines
- Accessibility target: WCAG 2.2 AA
- Themes: light and dark, from the system setting
- Theme and component files: `app/Theme/`, `app/Components/`
- Render method: one self-contained HTML file per design, light and dark side by side
- Screenshot command: none
- Priorities: the ui-design defaults.
  Or list the changes, such as "Discoverability before usability" or "Dark theme only".

## Never

- Never read `.env` files, or anything in `secrets/` other than its README.
- Never run `deploy.sh`, or any command that reaches a real host.

## Git

- Commit author: `alex@example.com`
- `.spec-flow/` in git: yes.
  With "no", follow "A folder that is not in git" below.
- Commit prefixes: `feat:`, `fix:`, `docs:`, `test:`, `refactor:`, `chore:`
- Subagents work in the worktree the brief names, with plain `git`.
- The coordinator's history tool: plain `git`
- Branches start from: `origin/main`
- Issues: GitHub, read with `gh issue view <n>`, filed with `gh issue create`.
  Write "none" when requests come only in the owner's words.
- Pull requests: `gh pr create --head <branch> --base main`, assigned to the owner.
  Write "none" when the owner merges the branch by hand.
- Merge: after the owner approves, `gh pr merge <n> --rebase --delete-branch`.
  Write "the owner merges" when only the owner merges.

### A folder that is not in git

These rules hold when the "in git" line above says "no".

- After each `git worktree add`, copy the folder in: `spec-flow-copy.sh in <worktree>`.
- After a change under `.spec-flow/` in a worktree, and before the worktree is removed, copy it back: `spec-flow-copy.sh back <worktree>`.
- Never stage or commit a file under `.spec-flow/`, and never force-add one.

The script is in the spec-flow plugin's `scripts/` folder.

## Protected tests

Tests that must exist and must never be deleted or loosened.
Give each one's file, so an agent can find it.

1. Ten simultaneous bookings for one place produce exactly one booking. (`app/tests/functional/booking.spec.ts`)

## Extra checks

### Clarification

Questions this product always raises, on top of the generic list.

- **Money:** an effect on a price, a charge, a refund or a payout.

### Planning flags

Changes a plan must call out.

- a database migration, and what it does to existing rows;
- a new environment variable.

### Review

Checklist items on top of the generic ones.

- **Money:** the billing rules hold, and the protected tests still exist.

### Documentation

Rules for the end-of-milestone docs pass.

- A deploy status names the sites where the work runs, from the brief.

## Known traps

Facts about this code base that cost time when forgotten.

### Coding

- Never roll back the development database; write a new migration instead.

### Tests

- Two test runs share one database, so never run two at once.

## Progress log

Whether the spec-flow hook logs task, agent, session, turn and wait events for this project.
The value is `on` or `off`.
A missing line means off.

The chart of a run also needs the log on.
A missing chart line means off.
Its task subjects reach the milestone file or the issue.

The HTML progress page goes to `charts/` in the plugin data folder.
A `- Progress chart folder:` line names another folder, such as `~/charts`.
A missing line means the default.

- Progress log: off
- Progress chart: off
- Progress chart folder:
