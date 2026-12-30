# Plan: spec-flow on Mistral Vibe

The goal is one repository that installs in Claude Code as it does now, and also works in Mistral Vibe.

## Facts

Checked against the Vibe 3.2.9 source, its plugin inspector and `claude plugin validate`.
No step ran a model.

| Topic | Fact |
|---|---|
| Claude plugin in Vibe | Vibe imports the 8 skills and 3 hook events. It drops the 9 agents. |
| Native manifest | A root `plugin.json` with the Agent Plugins 1.0 schema wins over `.claude-plugin/` in Vibe. Claude Code still validates the repository. |
| Skills | Both tools read `skills/*/SKILL.md`. Vibe names them `spec-flow:<name>`, and honors `disable-model-invocation`. |
| Agents | Vibe reads `ai.mistral.vibe/agents/*.toml`, with the text inline and snake_case keys. Its `create-plugin` skill shows camelCase keys, which fail. |
| Agent names | Vibe names them `spec-flow:<file name>`, so the names in the skills work in both tools. |
| Agent depth | A Vibe subagent cannot start a subagent. spec-flow does not need that. |
| Models | `active_model` takes an alias from the user's config, and an unknown alias rejects the agent. With no key, the agent runs on the session's model. |
| Agent continuation | Vibe has `agents.send_message`. |
| Task list | Vibe has `todo`, with no metadata. |
| Placeholders | Vibe puts no `$ARGUMENTS` or `${CLAUDE_PLUGIN_ROOT}` value in skill text. It shows each skill's base folder. |
| Hooks | Vibe has no subagent, session or prompt events for the progress log. A native plugin's hooks come from `ai.mistral.vibe/hooks.toml`. |
| Rules file | Vibe loads `AGENTS.md`, not `CLAUDE.md`. |

## Decisions

- The Claude files stay the source. A script writes the Vibe files, and the repository holds them.
- The Vibe agents name no model.
- The profile is `.spec-flow/agent-profile.md`, a folder that belongs to neither tool.
- Hooks, progress charts and the Herdr mod stay Claude Code only, until step 4.

## Steps

1. **Manifest and agents.**
   `scripts/gen-vibe.sh` writes `plugin.json` and the agent files.
   `scripts/test-gen-vibe.sh` fails when they are stale.
2. **Live run.**
   Install in Vibe and run one small feature in a scratch repository.
   Check: skills start by `/`, each agent gets its tools, read-only agents cannot edit, and `send_message` continues an agent.
   This step costs model calls, so the owner starts it.
3. **Skill and agent text.**
   Fix what step 2 shows. Expected:
   - `$ARGUMENTS` in `build` and `progress-log`;
   - `${CLAUDE_PLUGIN_ROOT}` in `init-profile`, `progress-chart` and the `documentation` agent;
   - `TaskCreate` and `TaskUpdate` with `metadata` in `build`, `feature`, `land` and the review loop.

   Claude Code must get the same instructions as now.
   Then add the Vibe install steps to the README.
4. **Progress log, only if the owner wants it.**
   It needs Vibe hooks and a new way to mark stages, since `todo` has no metadata.

## Claude model choice

This does not depend on Vibe.
A "Models" heading in the profile can set the model that the coordinator passes on each `Agent` call.
The agent files keep `model: sonnet` as the default.

## Other branches

`feature/vibe-support` and `feature/host-neutral-core` exist in this repository.
This plan was written from `main` alone.
Compare them before merging any of them.
