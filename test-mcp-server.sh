#!/bin/bash

echo "=== Testing Supply Chain API MCP Server ==="
echo ""
echo "Starting MCP server..."
echo ""

# Start the server and test it
node dist/index.js << 'EOF'
{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2024-11-05","capabilities":{"roots":{"listChanged":true},"sampling":{}},"clientInfo":{"name":"test-client","version":"1.0.0"}}}
{"jsonrpc":"2.0","id":2,"method":"tools/list","params":{}}
{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"call_rest_api","arguments":{"service":"jsonplaceholder","method":"GET","path":"/posts/1"}}}
{"jsonrpc":"2.0","id":4,"method":"tools/call","params":{"name":"explore_rest_patterns","arguments":{"service":"jsonplaceholder","resource":"posts"}}}
EOF

echo ""
echo "=== Test Complete ==="
