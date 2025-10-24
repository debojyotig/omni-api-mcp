/**
 * Test GraphQL introspection with real APIs
 * Tests the introspect_graphql_schema tool with Countries and SpaceX GraphQL APIs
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
  if (params.name) {
    console.log(`   Tool: ${params.name}`);
  }
  server.stdin.write(JSON.stringify(request) + '\n');
}

// Listen for responses
rl.on('line', (line) => {
  try {
    const response = JSON.parse(line);

    // Pretty print tool results
    if (response.result && response.result.content) {
      console.log('\n📥 Response:');
      response.result.content.forEach(item => {
        if (item.type === 'text') {
          const data = JSON.parse(item.text);
          if (data.schema) {
            console.log('   Success: Schema retrieved');
            console.log(`   - Query type: ${data.schema.queryType?.name || 'N/A'}`);
            console.log(`   - Mutation type: ${data.schema.mutationType?.name || 'N/A'}`);
            console.log(`   - Types count: ${data.schema.types?.length || 0}`);

            // Show first few types
            if (data.schema.types && data.schema.types.length > 0) {
              console.log('   - Sample types:');
              data.schema.types.slice(0, 5).forEach(t => {
                console.log(`     * ${t.name} (${t.kind})`);
              });
            }

            // Show query fields
            if (data.schema.queryType?.fields) {
              console.log('   - Query fields:');
              data.schema.queryType.fields.slice(0, 5).forEach(f => {
                console.log(`     * ${f.name}: ${f.type}`);
              });
            }
          } else if (data.errors) {
            console.log('   Error:', data.errors[0].message);
          }
        }
      });
    } else if (response.result && response.result.tools) {
      // Tool list response
      const introspectTool = response.result.tools.find(t => t.name === 'introspect_graphql_schema');
      if (introspectTool) {
        console.log('   ✅ introspect_graphql_schema tool found');
      }
    }
  } catch (e) {
    // Ignore non-JSON lines (server logs)
  }
});

// Wait for server to start, then run tests
setTimeout(async () => {
  console.log('\n=== Testing GraphQL Introspection ===\n');

  // 1. Initialize
  sendRequest('initialize', {
    protocolVersion: '2024-11-05',
    capabilities: { roots: { listChanged: true }, sampling: {} },
    clientInfo: { name: 'test-client', version: '1.0.0' }
  });

  // 2. List tools (verify introspection tool is registered)
  setTimeout(() => {
    console.log('\n--- Step 1: Verify introspection tool exists ---');
    sendRequest('tools/list');
  }, 500);

  // 3. Introspect Countries API - Full schema
  setTimeout(() => {
    console.log('\n--- Step 2: Introspect Countries API (full schema) ---');
    sendRequest('tools/call', {
      name: 'introspect_graphql_schema',
      arguments: {
        service: 'countries'
      }
    });
  }, 1000);

  // 4. Introspect Countries API - Specific type (Country)
  setTimeout(() => {
    console.log('\n--- Step 3: Introspect Countries API (Country type) ---');
    sendRequest('tools/call', {
      name: 'introspect_graphql_schema',
      arguments: {
        service: 'countries',
        typeName: 'Country'
      }
    });
  }, 2000);

  // 5. Introspect SpaceX API - Full schema
  setTimeout(() => {
    console.log('\n--- Step 4: Introspect SpaceX API (full schema) ---');
    sendRequest('tools/call', {
      name: 'introspect_graphql_schema',
      arguments: {
        service: 'spacex'
      }
    });
  }, 3000);

  // 6. Introspect SpaceX API - Specific type (Launch)
  setTimeout(() => {
    console.log('\n--- Step 5: Introspect SpaceX API (Launch type) ---');
    sendRequest('tools/call', {
      name: 'introspect_graphql_schema',
      arguments: {
        service: 'spacex',
        typeName: 'Launch'
      }
    });
  }, 4000);

  // 7. Test error handling - Invalid service
  setTimeout(() => {
    console.log('\n--- Step 6: Test error handling (invalid service) ---');
    sendRequest('tools/call', {
      name: 'introspect_graphql_schema',
      arguments: {
        service: 'invalid-service'
      }
    });
  }, 5000);

  // Exit after tests
  setTimeout(() => {
    console.log('\n\n✅ Introspection tests complete!\n');
    server.kill();
    process.exit(0);
  }, 6500);
}, 1000);
