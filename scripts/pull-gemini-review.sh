#!/usr/bin/env bash
set -euo pipefail

# 1. Fetch the latest review comment posted by Gemini on the current branch's PR
INSTRUCTIONS=$(gh pr view --json comments --jq '
  [.comments[] | select(.body | contains("VERDICT:"))] | last | .body
')

if [[ -z "$INSTRUCTIONS" ]]; then
  echo "No Gemini review comment found on this PR yet."
  exit 1
fi

echo "=== Latest Gemini Architect review ==="
echo "$INSTRUCTIONS"
echo "======================================"

if echo "$INSTRUCTIONS" | grep -q "VERDICT: APPROVE"; then
  echo "Gemini approved this PR. Ready to merge."
  exit 0
fi

# 2. Hand Gemini's instructions to the local Claude Code
claude -p "Apply the following review instructions from our Gemini Architect, verify the build and tests pass, and commit and push the fixes to this PR branch:

$INSTRUCTIONS"
