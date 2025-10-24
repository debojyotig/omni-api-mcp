#!/bin/bash
# Check documentation change status

OMNI_API_DIR="$HOME/code/omni-api-mcp"

if [ ! -d "$OMNI_API_DIR" ]; then
  echo "❌ Error: omni-api-mcp not found at $OMNI_API_DIR"
  exit 1
fi

cd "$OMNI_API_DIR"

echo "📊 Documentation Status (from omni-api-mcp):"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo ""

# Show status
git status --short docs/

if ! git diff --quiet docs/ || ! git diff --cached --quiet docs/; then
  echo ""
  echo "⚠️  You have uncommitted documentation changes!"
  echo "   Run: ~/code/omni-api-mcp/scripts/commit-shared-docs.sh"
else
  echo "✅ No uncommitted documentation changes."
fi

echo ""
echo "📜 Recent documentation commits:"
git log --oneline -5 -- docs/
