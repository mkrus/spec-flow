---
name: progress-chart
description: Make the HTML progress page of the last feature run or build in this project, and open it. Run it as /spec-flow:progress-chart.
disable-model-invocation: true
---

# Progress page

When a command below still shows a `CLAUDE_PLUGIN_ROOT` variable, as in Mistral Vibe,
use the folder two levels above this skill's base directory in its place.

The page comes from the progress log.
It works with the `- Progress chart:` option on or off.
The script reads the `- Progress chart folder:` line itself.

1. Find the project folder.
   Run `git rev-parse --show-toplevel`.
   Use that folder, or the current folder when the command fails.
2. Run `bash "${CLAUDE_PLUGIN_ROOT}/scripts/progress-chart-html.sh" "<folder>"`.
3. On exit 2 or 3, show the stderr line and stop.
4. On exit 0, show the path that the script printed.
   Run `open` on that path on macOS, or `xdg-open` on Linux.
   With neither, show only the path.
