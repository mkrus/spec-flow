#!/usr/bin/env bash
# Tests for spec-flow-copy.sh, in a temporary repository.
set -u
script="$(cd "$(dirname "$0")" && pwd)/spec-flow-copy.sh"
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
failed=0

check() {
    local name=$1
    shift
    if "$@"; then echo "ok   $name"; else
        echo "FAIL $name"
        failed=1
    fi
}
holds() { [ "$(cat "$1" 2>/dev/null)" = "$2" ]; }

main="$tmp/main repo"
wt="$tmp/work tree"
git init -q "$main"
git -C "$main" -c user.name=t -c user.email=t@t commit -q --allow-empty -m init
echo ".spec-flow/" >>"$main/.git/info/exclude"
mkdir -p "$main/.spec-flow/milestones" "$main/.spec-flow/plan"
echo profile >"$main/.spec-flow/agent-profile.md"
echo one >"$main/.spec-flow/milestones/1.md"
echo plan >"$main/.spec-flow/plan/b.md"
touch -t 202001010000 "$main/.spec-flow/agent-profile.md" "$main/.spec-flow/milestones/1.md"
git -C "$main" worktree add -q "$wt" -b b

"$script" in "$wt"
check in-copies holds "$wt/.spec-flow/milestones/1.md" one
check in-skips-plans test ! -e "$wt/.spec-flow/plan"
check worktree-stays-clean test -z "$(git -C "$wt" status --porcelain)"

echo changed-in-main >"$main/.spec-flow/agent-profile.md"
echo changed-in-worktree >"$wt/.spec-flow/milestones/1.md"
echo new >"$wt/.spec-flow/milestones/2.md"
"$script" back "$wt"
check back-copies-change holds "$main/.spec-flow/milestones/1.md" changed-in-worktree
check back-copies-new holds "$main/.spec-flow/milestones/2.md" new
check back-keeps-newer-main holds "$main/.spec-flow/agent-profile.md" changed-in-main
check back-keeps-plans holds "$main/.spec-flow/plan/b.md" plan

check main-is-a-no-op "$script" in "$main"
rm -rf "$main/.spec-flow"
"$script" in "$wt"
check no-folder-is-a-no-op test ! -e "$main/.spec-flow"

exit $failed
