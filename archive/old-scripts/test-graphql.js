/**
 * Test the call_graphql tool with the MCP server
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
  console.log(`\n📤 Sending: ${method}`);
  server.stdin.write(JSON.stringify(request) + '\n');
}

// Listen for responses
rl.on('line', (line) => {
  try {
    const response = JSON.parse(line);
    if (response.result && response.result.content) {
      // Pretty print tool responses
      console.log('📥 Response:');
      const content = response.result.content[0].text;
      const data = JSON.parse(content);
      console.log(JSON.stringify(data, null, 2));
    } else {
      console.log('📥 Response:', JSON.stringify(response, null, 2));
    }
  } catch (e) {
    // Ignore non-JSON lines (server logs)
  }
});

// Wait for server to start, then run tests
setTimeout(async () => {
  console.log('\n=== Testing MCP Server with GraphQL Support ===\n');

  // 1. Initialize
  sendRequest('initialize', {
    protocolVersion: '2024-11-05',
    capabilities: { roots: { listChanged: true }, sampling: {} },
    clientInfo: { name: 'test-client', version: '1.0.0' }
  });

  // 2. List tools (should show both call_rest_api and call_graphql)
  setTimeout(() => {
    console.log('\n--- Listing Tools ---');
    sendRequest('tools/list');
  }, 500);

  // 3. Test call_graphql with Countries API
  setTimeout(() => {
    console.log('\n--- Testing call_graphql with Countries API ---');
    sendRequest('tools/call', {
      name: 'call_graphql',
      arguments: {
        service: 'countries',
        query: '{ countries(filter: { code: { in: ["US", "CA", "MX"] } }) { code name capital currency } }'
      }
    });
  }, 1000);

  // 4. Test call_graphql with variables
  setTimeout(() => {
    console.log('\n--- Testing call_graphql with Variables ---');
    sendRequest('tools/call', {
      name: 'call_graphql',
      arguments: {
        service: 'countries',
        query: 'query GetCountry($code: ID!) { country(code: $code) { code name capital emoji languages { code name } } }',
        variables: { code: 'US' }
      }
    });
  }, 1500);

  // 5. Test call_graphql with SpaceX API
  setTimeout(() => {
    console.log('\n--- Testing call_graphql with SpaceX API ---');
    sendRequest('tools/call', {
      name: 'call_graphql',
      arguments: {
        service: 'spacex',
        query: '{ company { name ceo founder founded employees headquarters { city state } } }'
      }
    });
  }, 2000);

  // 6. Test REST API still works
  setTimeout(() => {
    console.log('\n--- Testing call_rest_api (verify REST still works) ---');
    sendRequest('tools/call', {
      name: 'call_rest_api',
      arguments: {
        service: 'coingecko',
        method: 'GET',
        path: '/simple/price',
        queryParams: {
          ids: 'bitcoin,ethereum',
          vs_currencies: 'usd'
        }
      }
    });
  }, 2500);

  // Exit after tests
  setTimeout(() => {
    console.log('\n✅ All tests complete!\n');
    server.kill();
    process.exit(0);
  }, 4000);
}, 1000);
