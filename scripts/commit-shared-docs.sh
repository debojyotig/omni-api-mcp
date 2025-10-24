#!/bin/bash
# Commit documentation changes from omni-api-mcp repo
# Can be called from anywhere

# Usage: ./commit-shared-docs.sh "commit message"

OMNI_API_DIR="$HOME/code/omni-api-mcp"
COMMIT_MSG="${1:-docs: update shared documentation}"

if [ ! -d "$OMNI_API_DIR" ]; then
  echo "❌ Error: omni-api-mcp not found at $OMNI_API_DIR"
  exit 1
fi

cd "$OMNI_API_DIR"

# Check if there are doc changes
if ! git diff --quiet docs/ || ! git diff --cached --quiet docs/; then
  echo "📝 Committing documentation changes from omni-api-mcp..."
  git add docs/
  git status --short docs/

  git commit -m "$COMMIT_MSG

🤖 Generated with [Claude Code](https://claude.com/claude-code)

Co-Authored-By: Claude <noreply@anthropic.com>
"

  echo "✅ Documentation changes committed!"
  echo ""
  echo "Recent commits:"
  git log --oneline -3 -- docs/
else
  echo "ℹ️  No documentation changes to commit."
fi
