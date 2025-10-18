/**
 * Test REST Pattern Discovery with real APIs
 * Tests the explore_rest_patterns tool with JSONPlaceholder API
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
          if (data.foundPatterns) {
            console.log(`   Success: Found ${data.successfulPatterns} patterns (tested ${data.testedPatterns})`);
            data.foundPatterns.forEach((p, i) => {
              console.log(`\n   Pattern ${i + 1}:`);
              console.log(`     Path: ${p.fullPath}`);
              console.log(`     Status: ${p.statusCode}`);
              console.log(`     Response: ${p.responseStructure.isArray ? 'Array' : 'Object'}`);
              if (p.responseStructure.isArray) {
                console.log(`     Items: ${p.responseStructure.itemCount || 0}`);
              }
              console.log(`     Keys: ${p.responseStructure.topLevelKeys.slice(0, 5).join(', ')}${p.responseStructure.topLevelKeys.length > 5 ? '...' : ''}`);
            });
          } else if (data.error) {
            console.log(`   Error: ${data.error}`);
          }
        }
      });
    } else if (response.result && response.result.tools) {
      // Tool list response
      const exploreTool = response.result.tools.find(t => t.name === 'explore_rest_patterns');
      if (exploreTool) {
        console.log('   ✅ explore_rest_patterns tool found');
      }
    }
  } catch (e) {
    // Ignore non-JSON lines (server logs)
  }
});

// Wait for server to start, then run tests
setTimeout(async () => {
  console.log('\n=== Testing REST Pattern Discovery ===\n');

  // 1. Initialize
  sendRequest('initialize', {
    protocolVersion: '2024-11-05',
    capabilities: { roots: { listChanged: true }, sampling: {} },
    clientInfo: { name: 'test-client', version: '1.0.0' }
  });

  // 2. List tools (verify discovery tool is registered)
  setTimeout(() => {
    console.log('\n--- Step 1: Verify explore_rest_patterns tool exists ---');
    sendRequest('tools/list');
  }, 500);

  // 3. Explore JSONPlaceholder - posts
  setTimeout(() => {
    console.log('\n--- Step 2: Discover /posts endpoint ---');
    sendRequest('tools/call', {
      name: 'explore_rest_patterns',
      arguments: {
        service: 'jsonplaceholder',
        resource: 'posts'
      }
    });
  }, 1000);

  // 4. Explore JSONPlaceholder - users
  setTimeout(() => {
    console.log('\n--- Step 3: Discover /users endpoint ---');
    sendRequest('tools/call', {
      name: 'explore_rest_patterns',
      arguments: {
        service: 'jsonplaceholder',
        resource: 'users'
      }
    });
  }, 2500);

  // 5. Explore with specific ID
  setTimeout(() => {
    console.log('\n--- Step 4: Discover /posts/1 endpoint ---');
    sendRequest('tools/call', {
      name: 'explore_rest_patterns',
      arguments: {
        service: 'jsonplaceholder',
        resource: 'posts',
        resourceId: '1'
      }
    });
  }, 4000);

  // 6. Explore with custom patterns
  setTimeout(() => {
    console.log('\n--- Step 5: Test custom patterns ---');
    sendRequest('tools/call', {
      name: 'explore_rest_patterns',
      arguments: {
        service: 'jsonplaceholder',
        resource: 'comments',
        patterns: ['/comments', '/api/comments', '/posts/1/comments']
      }
    });
  }, 5500);

  // 7. Test error handling - invalid service
  setTimeout(() => {
    console.log('\n--- Step 6: Test error handling (invalid service) ---');
    sendRequest('tools/call', {
      name: 'explore_rest_patterns',
      arguments: {
        service: 'nonexistent',
        resource: 'users'
      }
    });
  }, 7000);

  // Exit after tests
  setTimeout(() => {
    console.log('\n\n✅ REST pattern discovery tests complete!\n');
    server.kill();
    process.exit(0);
  }, 8500);
}, 1000);
