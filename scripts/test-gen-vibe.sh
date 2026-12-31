#!/bin/bash
# The Vibe files match their sources, and Vibe loads them.
root=$(cd "$(dirname "$0")/.." && pwd)
T=$(mktemp -d) || exit 1
trap 'rm -rf "$T"' EXIT
fails=0
ok() { if [ "$2" = "$3" ]; then echo "ok $1"; else echo "FAIL $1: got '$2', want '$3'"; fails=1; fi; }

bash "$root/scripts/gen-vibe.sh" "$T/gen"; ok generate $? 0
diff -r "$T/gen/ai.mistral.vibe/agents" "$root/ai.mistral.vibe/agents"; ok agents-current $? 0
diff "$T/gen/plugin.json" "$root/plugin.json"; ok manifest-current $? 0

py=${VIBE_PYTHON:-$HOME/.local/share/uv/tools/mistral-vibe/bin/python}
if [ -x "$py" ]; then
  got=$("$py" -I -c 'import sys
from pathlib import Path
from vibe.core.plugins.inspection import inspect_plugin
r = inspect_plugin(Path(sys.argv[1]))
bad = [d.code for d in r.diagnostics if d.severity != "info"]
print(r.source_format.value, len(r.skills), len(r.agents), bad)' "$root")
  count() { set -- $1; echo $#; }
  ok vibe-loads "$got" "agent_plugins_1_0 $(count "$(echo "$root"/skills/*/SKILL.md)") $(count "$(echo "$root"/agents/*.md)") []"
else
  echo "skip vibe-loads: no Vibe python at $py"
fi
exit $fails
