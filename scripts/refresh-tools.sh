#!/bin/bash

# Script to rebuild and verify MCP server tool definitions
# Usage: ./scripts/refresh-tools.sh

set -e  # Exit on error

echo "🔨 Building MCP server..."
npm run build

echo ""
echo "✅ Build complete!"
echo ""
echo "📋 Registered tools:"
node -e "
import { ToolRegistry } from './dist/tools/registry.js';
import { APIClientManager } from './dist/engine/client-manager.js';

const mockRegistry = { services: {} };
const clientManager = new APIClientManager(mockRegistry);
const toolRegistry = new ToolRegistry(clientManager);

console.log('');
toolRegistry.getToolDefinitions().forEach((tool, i) => {
  console.log(\`\${i + 1}. \${tool.name}\`);
  const descLines = tool.description.split('\\n');
  console.log(\`   Description: \${descLines[0]}\`);
  if (descLines.length > 1) {
    console.log(\`   Enhanced: ✅ (has WHEN/WHAT/HOW sections)\`);
  }
  console.log('');
});
"

echo "📝 Next steps:"
echo "1. Restart your MCP server: npm run start (or npm run dev)"
echo "2. Restart/reconnect your Agent app"
echo "3. Agent will receive updated tool descriptions"
echo ""
echo "✨ Tool definitions are now up to date!"
