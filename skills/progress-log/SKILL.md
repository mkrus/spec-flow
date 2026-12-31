---
name: progress-log
description: Turn the spec-flow progress log on or off for this project, or show its state. Run it as /spec-flow:progress-log on, off, or with no argument.
disable-model-invocation: true
---

# Progress log switch

The switch is the line `- Progress log: on` or `- Progress log: off` in the profile.
The argument is `$ARGUMENTS`.
When the argument shows as an unfilled placeholder, as in Mistral Vibe, take it from the user's message.

1. Find the profile.
   Run `git rev-parse --show-toplevel`.
   Use that folder, or the current folder when the command fails.
   The profile is `.spec-flow/agent-profile.md` there, or `.claude/agent-profile.md` when that file is absent.
2. A line is on when it is exactly `- Progress log: on`, ignoring trailing white space.
   Show `on` when any line is on, and `off` otherwise.
   Do this for no argument, and for any argument other than `on` or `off`.
   Change nothing.
3. For `on` or `off`, set the value of every `- Progress log:` line.
   Change nothing when the line already has that value.
   The heading is a line that is exactly `## Progress log`, ignoring trailing white space, case-sensitive.
   - `on` with no profile: stop, and tell the owner to run `/spec-flow:init-profile`.
   - `on` with the heading `## Progress log` and no line: add the line directly under the heading.
   - `on` with no heading: append `## Progress log` and the line at the end of the file.
   - `off` with no profile, no heading or no line: change nothing.
4. Reply with the profile path, the state, and whether you changed the file.
   Do not commit.
