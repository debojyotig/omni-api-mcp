/**
 * Direct test of the MCP server without Inspector
 * This simulates what MCP Inspector does
 */

import { spawn } from 'child_process';
import { createInterface } from 'readline';

// Start the MCP server
const server = spawn('node', ['dist/index.js'], {
  stdio: ['pipe', 'pipe', 'inherit']
});

const rl = createInterface({
  input: server.stdout,
  crlfDelay: Infinity
});

let requestId = 1;

// Helper to send MCP requests
function sendRequest(method, params = {}) {
  const request = {
    jsonrpc: '2.0',
    id: requestId++,
    method,
    params
  };
  console.log('\n📤 Sending:', method);
  server.stdin.write(JSON.stringify(request) + '\n');
}

// Listen for responses
rl.on('line', (line) => {
  try {
    const response = JSON.parse(line);
    console.log('📥 Response:', JSON.stringify(response, null, 2));
  } catch (e) {
    // Ignore non-JSON lines (server logs)
  }
});

// Wait for server to start, then run tests
setTimeout(async () => {
  console.log('\n=== Testing MCP Server ===\n');

  // 1. Initialize
  sendRequest('initialize', {
    protocolVersion: '2024-11-05',
    capabilities: { roots: { listChanged: true }, sampling: {} },
    clientInfo: { name: 'test-client', version: '1.0.0' }
  });

  // 2. List tools
  setTimeout(() => {
    sendRequest('tools/list');
  }, 500);

  // 3. Call the REST API tool
  setTimeout(() => {
    sendRequest('tools/call', {
      name: 'call_rest_api',
      arguments: {
        service: 'jsonplaceholder',
        method: 'GET',
        path: '/posts/1'
      }
    });
  }, 1000);

  // 4. Another test - get Bitcoin price
  setTimeout(() => {
    sendRequest('tools/call', {
      name: 'call_rest_api',
      arguments: {
        service: 'coingecko',
        method: 'GET',
        path: '/simple/price',
        queryParams: {
          ids: 'bitcoin',
          vs_currencies: 'usd'
        }
      }
    });
  }, 1500);

  // Exit after tests
  setTimeout(() => {
    console.log('\n✅ Tests complete!\n');
    server.kill();
    process.exit(0);
  }, 3000);
}, 1000);
