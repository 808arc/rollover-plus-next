#!/usr/bin/env bash
# Creates labels, the v5.2.0 milestone and the 11 step issues (in order) from docs/issues/*.md.
# Usage: bash scripts/create-issues.sh [owner/repo]   (default: current repo)
set -euo pipefail
cd "$(dirname "$0")/.."
REPO_ARGS=(); [[ $# -ge 1 ]] && REPO_ARGS=(--repo "$1")
REPO=${1:-$(gh repo view --json nameWithOwner -q .nameWithOwner)}

for l in "step:0e8a16" "refactor:5319e7" "feat:1d76db" "chore:c5def5" "blocked:b60205" "follow-up:fbca04"; do
  gh label create "${l%%:*}" --color "${l##*:}" --force "${REPO_ARGS[@]}"
done
gh api "repos/$REPO/milestones" -f title="v5.2.0" -f description="Rollover Plus 3.1 → 5.2 in 11 gated steps" >/dev/null 2>&1 || true

for f in docs/issues/[0-9][0-9]-*.md; do
  title=$(head -1 "$f" | sed 's/^# //')
  labels=$(grep -m1 '^Labels:' "$f" | sed 's/^Labels: //; s/ ·.*//; s/ //g')
  if gh issue list --state all --search "\"$title\" in:title" --json title -q '.[].title' "${REPO_ARGS[@]}" | grep -qxF "$title"; then
    echo "exists: $title"; continue
  fi
  gh issue create --title "$title" --body-file "$f" --label "$labels" --milestone "v5.2.0" "${REPO_ARGS[@]}"
done
