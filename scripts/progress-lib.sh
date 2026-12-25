# Shared by the progress chart scripts. Source it; do not run it.
# The caller sets prog, the script name used in messages, before it calls any function.
lib_dir=${BASH_SOURCE[0]:-$0}
case $lib_dir in */*) lib_dir=${lib_dir%/*} ;; *) lib_dir=. ;; esac

fail() { echo "${prog:-progress-chart}: $2" >&2; exit "$1"; }

need_jq() { command -v jq >/dev/null || fail 2 "jq is not installed"; }

# Sets plugin_id, the name of the plugin data folder.
find_id() {
  local root
  root=$(cd "$lib_dir/.." && pwd) || fail 2 "cannot find the plugin folder"
  plugin_id=$(jq -rn --slurpfile p "$root/.claude-plugin/plugin.json" --slurpfile m "$root/.claude-plugin/marketplace.json" \
    '"\($p[0].name // empty)@\($m[0].name // empty)" | select(. != "@") | gsub("[^A-Za-z0-9_-]"; "-")') 2>/dev/null
  [ -n "$plugin_id" ] || fail 2 "no plugin id in .claude-plugin"
}

# Sets data, the plugin data folder.
find_data() {
  if [ -n "$CLAUDE_PLUGIN_DATA" ]; then
    data=$CLAUDE_PLUGIN_DATA
  else
    local plugins
    find_id
    # CLAUDE_CONFIG_DIR is not in the data folder contract; it is a best guess.
    if [ -n "$CLAUDE_CODE_PLUGIN_CACHE_DIR" ]; then plugins=$CLAUDE_CODE_PLUGIN_CACHE_DIR
    elif [ -n "$CLAUDE_CONFIG_DIR" ]; then plugins=$CLAUDE_CONFIG_DIR/plugins
    else plugins=$HOME/.claude/plugins; fi
    data=$plugins/data/$plugin_id
  fi
}

# Sets files, the session files. Takes the project folder, for the message.
find_files() {
  files=("$data"/progress/*.jsonl)
  [ -f "${files[0]}" ] || fail 3 "no log data: no session file in $data/progress, project $1"
}

# Whether the file $1 is a byte prefix of the file $2.
is_prefix() {
  local n=$(($(wc -c < "$1")))
  [ "$n" = 0 ] || head -c "$n" "$2" | cmp -s - "$1"
}

# Sets files, the log files of the chosen sessions, from the data folder and each Claude config folder.
# Takes the project folder, for the message, then the session ids. Call find_data first.
find_session_files() {
  local proj=$1 d id f i roots=()
  shift
  find_id
  if [ -n "$CLAUDE_CODE_PLUGIN_CACHE_DIR" ]; then roots=("$CLAUDE_CODE_PLUGIN_CACHE_DIR")
  else
    for d in ${CLAUDE_CONFIG_DIR:+"$CLAUDE_CONFIG_DIR"} "$HOME/.claude" "$HOME"/.claude-*; do roots+=("$d/plugins"); done
  fi
  files=()
  for d in "$data" "${roots[@]/%//data/$plugin_id}"; do
    d=$d/progress
    [ -d "$d" ] || continue
    [ -x "$d" ] || fail 2 "cannot enter $d"
    for id; do
      f=$d/$id.jsonl
      [ -f "$f" ] || continue
      [ -r "$f" ] || fail 2 "cannot read $f"
      # A linked, copied or backed up config folder holds the same lines, so the longest copy counts alone.
      for i in "${!files[@]}"; do
        if is_prefix "$f" "${files[i]}"; then continue 2; fi
        if is_prefix "${files[i]}" "$f"; then files[i]=$f; continue 2; fi
      done
      files+=("$f")
    done
  done
  [ ${#files[@]} -gt 0 ] || fail 3 "no log data: no log file of the chosen sessions, project $proj"
}
