# Shared by the progress chart scripts. Source it; do not run it.
# The caller sets prog, the script name used in messages, before it calls any function.
lib_dir=${BASH_SOURCE[0]:-$0}
case $lib_dir in */*) lib_dir=${lib_dir%/*} ;; *) lib_dir=. ;; esac

fail() { echo "${prog:-progress-chart}: $2" >&2; exit "$1"; }

need_jq() { command -v jq >/dev/null || fail 2 "jq is not installed"; }

# Sets data, the plugin data folder.
find_data() {
  if [ -n "$CLAUDE_PLUGIN_DATA" ]; then
    data=$CLAUDE_PLUGIN_DATA
  else
    local root id plugins
    root=$(cd "$lib_dir/.." && pwd) || fail 2 "cannot find the plugin folder"
    id=$(jq -rn --slurpfile p "$root/.claude-plugin/plugin.json" --slurpfile m "$root/.claude-plugin/marketplace.json" \
      '"\($p[0].name // empty)@\($m[0].name // empty)" | select(. != "@") | gsub("[^A-Za-z0-9_-]"; "-")') 2>/dev/null
    [ -n "$id" ] || fail 2 "no plugin id in .claude-plugin"
    # CLAUDE_CONFIG_DIR is not in the data folder contract; it is a best guess.
    if [ -n "$CLAUDE_CODE_PLUGIN_CACHE_DIR" ]; then plugins=$CLAUDE_CODE_PLUGIN_CACHE_DIR
    elif [ -n "$CLAUDE_CONFIG_DIR" ]; then plugins=$CLAUDE_CONFIG_DIR/plugins
    else plugins=$HOME/.claude/plugins; fi
    data=$plugins/data/$id
  fi
}

# Sets files, the session files. Takes the project folder, for the message.
find_files() {
  files=("$data"/progress/*.jsonl)
  [ -f "${files[0]}" ] || fail 3 "no log data: no session file in $data/progress, project $1"
}
