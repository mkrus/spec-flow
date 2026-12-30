#!/usr/bin/env bash
# Copy .spec-flow/ between the main checkout and a linked worktree, for a project that keeps it out of git.
# Usage: spec-flow-copy.sh in|back <worktree>
# A newer file at the destination stays. Nothing is deleted. Saved plans stay in the main checkout.
set -euo pipefail

usage() {
    echo "usage: $0 in|back <worktree>" >&2
    exit 2
}

[ $# -eq 2 ] || usage
worktree=$(git -C "$2" rev-parse --show-toplevel)
main=$(git -C "$2" worktree list --porcelain | sed -n '1s/^worktree //p')

case $1 in
    in) from=$main to=$worktree ;;
    back) from=$worktree to=$main ;;
    *) usage ;;
esac

[ "$from" != "$to" ] && [ -d "$from/.spec-flow" ] || exit 0
mkdir -p "$to/.spec-flow"
rsync -au --exclude=/plan/ "$from/.spec-flow/" "$to/.spec-flow/"
