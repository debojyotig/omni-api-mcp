/**
 * Test Pattern Learning Tools with real MCP server
 * Tests save_api_pattern, search_learned_patterns, and get_service_stats tools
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
          let data;
          try {
            data = JSON.parse(item.text);
          } catch (e) {
            console.log(`   Raw response: ${item.text}`);
            return;
          }

          // save_api_pattern response
          if (data.patternId) {
            console.log(`   ✅ Pattern saved successfully!`);
            console.log(`      Pattern ID: ${data.patternId}`);
            console.log(`      Message: ${data.message}`);
            if (data.pattern) {
              console.log(`      Service: ${data.pattern.service}`);
              console.log(`      API Type: ${data.pattern.apiType}`);
              console.log(`      Tags: ${data.pattern.tags?.join(', ') || 'none'}`);
            }
          }

          // search_learned_patterns response
          else if (data.patterns !== undefined) {
            console.log(`   Found ${data.total} pattern(s)`);
            if (data.patterns.length > 0) {
              data.patterns.forEach((p, i) => {
                console.log(`\n   Pattern ${i + 1}:`);
                console.log(`     ID: ${p.id}`);
                console.log(`     Name: ${p.name}`);
                console.log(`     Service: ${p.service}`);
                console.log(`     Type: ${p.apiType}`);
                console.log(`     Tags: ${p.tags?.join(', ') || 'none'}`);
                const successRate = p.usageCount > 0 ? ((p.successCount / p.usageCount) * 100).toFixed(0) : '0';
                console.log(`     Success Rate: ${p.successCount}/${p.usageCount} (${successRate}%)`);
                console.log(`     Quality: ${p.quality.toFixed(2)}`);
              });
              if (data.suggestions?.topMatch) {
                console.log(`\n   🌟 Top Suggestion: ${data.suggestions.topMatch.name}`);
              }
              if (data.suggestions?.scored && data.suggestions.scored.length > 0) {
                const top = data.suggestions.scored[0];
                console.log(`   Best Match Score: ${top.score.toFixed(2)} (${top.matchReasons.join(', ')})`);
              }
            }
          }

          // get_service_stats response
          else if (data.statistics) {
            console.log(`   Statistics Summary:`);
            console.log(`     Total Patterns: ${data.statistics.totalPatterns}`);
            console.log(`     Success Rate: ${(data.statistics.successRate * 100).toFixed(1)}%`);
            console.log(`     Total Usage: ${data.statistics.totalUsage}`);
            console.log(`     By API Type: REST=${data.statistics.byApiType.rest || 0}, GraphQL=${data.statistics.byApiType.graphql || 0}`);

            if (data.servicePatterns) {
              console.log(`\n   Service Patterns: ${data.servicePatterns.length}`);
            }

            if (data.topPatterns && data.topPatterns.length > 0) {
              console.log(`\n   Top Patterns:`);
              data.topPatterns.slice(0, 3).forEach((p, i) => {
                console.log(`     ${i + 1}. ${p.name} (quality: ${p.quality.toFixed(2)}, ${p.successCount}/${p.usageCount} success)`);
              });
            }
          }

          // Error response
          else if (data.error) {
            console.log(`   ❌ Error: ${typeof data.error === 'object' ? JSON.stringify(data.error, null, 2) : data.error}`);
          }

          // Unknown response structure - print it
          else {
            console.log(`   Response data:`, JSON.stringify(data, null, 2));
          }
        }
      });
    } else if (response.result && response.result.tools) {
      // Tool list response
      const learningTools = response.result.tools.filter(t =>
        t.name === 'save_api_pattern' ||
        t.name === 'search_learned_patterns' ||
        t.name === 'get_service_stats'
      );
      console.log(`   Found ${learningTools.length} learning tool(s):`);
      learningTools.forEach(t => console.log(`   ✅ ${t.name}`));
    }
  } catch (e) {
    // Ignore non-JSON lines (server logs)
  }
});

// Wait for server to start, then run tests
setTimeout(async () => {
  console.log('\n=== Testing Pattern Learning Tools ===\n');

  // 1. Initialize
  sendRequest('initialize', {
    protocolVersion: '2024-11-05',
    capabilities: { roots: { listChanged: true }, sampling: {} },
    clientInfo: { name: 'test-client', version: '1.0.0' }
  });

  // 2. List tools (verify learning tools are registered)
  setTimeout(() => {
    console.log('\n--- Step 1: Verify learning tools exist ---');
    sendRequest('tools/list');
  }, 500);

  // 3. Get initial statistics (should be empty or have existing patterns)
  setTimeout(() => {
    console.log('\n--- Step 2: Get initial global statistics ---');
    sendRequest('tools/call', {
      name: 'get_service_stats',
      arguments: {}
    });
  }, 1000);

  // 4. Save a REST API pattern - Bitcoin price
  setTimeout(() => {
    console.log('\n--- Step 3: Save Bitcoin price pattern (REST) ---');
    sendRequest('tools/call', {
      name: 'save_api_pattern',
      arguments: {
        name: 'Get Bitcoin Price in USD',
        description: 'Fetch current Bitcoin price in US dollars',
        service: 'coingecko',
        apiType: 'rest',
        pattern: {
          method: 'GET',
          path: '/simple/price',
          queryParams: {
            ids: 'bitcoin',
            vs_currencies: 'usd'
          },
          expectedStatus: 200
        },
        tags: ['crypto', 'bitcoin', 'price']
      }
    });
  }, 1500);

  // 5. Save another REST pattern - Ethereum price
  setTimeout(() => {
    console.log('\n--- Step 4: Save Ethereum price pattern (REST) ---');
    sendRequest('tools/call', {
      name: 'save_api_pattern',
      arguments: {
        name: 'Get Ethereum Price in USD',
        description: 'Fetch current Ethereum price in US dollars',
        service: 'coingecko',
        apiType: 'rest',
        pattern: {
          method: 'GET',
          path: '/simple/price',
          queryParams: {
            ids: 'ethereum',
            vs_currencies: 'usd'
          },
          expectedStatus: 200
        },
        tags: ['crypto', 'ethereum', 'price']
      }
    });
  }, 2500);

  // 6. Save a GraphQL pattern - Country query
  setTimeout(() => {
    console.log('\n--- Step 5: Save country query pattern (GraphQL) ---');
    sendRequest('tools/call', {
      name: 'save_api_pattern',
      arguments: {
        name: 'Get Country Details by Code',
        description: 'Query country information using country code',
        service: 'countries',
        apiType: 'graphql',
        pattern: {
          query: '{ country(code: "CA") { name capital currency languages { name } } }'
        },
        tags: ['graphql', 'country', 'lookup']
      }
    });
  }, 3500);

  // 7. Search for all patterns (no filters)
  setTimeout(() => {
    console.log('\n--- Step 6: Search for all patterns ---');
    sendRequest('tools/call', {
      name: 'search_learned_patterns',
      arguments: {
        limit: 10
      }
    });
  }, 4500);

  // 8. Search by service
  setTimeout(() => {
    console.log('\n--- Step 7: Search patterns by service (coingecko) ---');
    sendRequest('tools/call', {
      name: 'search_learned_patterns',
      arguments: {
        service: 'coingecko',
        limit: 5
      }
    });
  }, 5500);

  // 9. Search by tags
  setTimeout(() => {
    console.log('\n--- Step 8: Search patterns by tags (crypto, price) ---');
    sendRequest('tools/call', {
      name: 'search_learned_patterns',
      arguments: {
        tags: ['crypto', 'price'],
        limit: 5
      }
    });
  }, 6500);

  // 10. Search by API type
  setTimeout(() => {
    console.log('\n--- Step 9: Search GraphQL patterns ---');
    sendRequest('tools/call', {
      name: 'search_learned_patterns',
      arguments: {
        apiType: 'graphql',
        limit: 5
      }
    });
  }, 7500);

  // 11. Search by text query
  setTimeout(() => {
    console.log('\n--- Step 10: Search patterns by text query (bitcoin) ---');
    sendRequest('tools/call', {
      name: 'search_learned_patterns',
      arguments: {
        query: 'bitcoin',
        limit: 5
      }
    });
  }, 8500);

  // 12. Get global statistics (after adding patterns)
  setTimeout(() => {
    console.log('\n--- Step 11: Get updated global statistics ---');
    sendRequest('tools/call', {
      name: 'get_service_stats',
      arguments: {}
    });
  }, 9500);

  // 13. Get service-specific statistics
  setTimeout(() => {
    console.log('\n--- Step 12: Get coingecko service statistics ---');
    sendRequest('tools/call', {
      name: 'get_service_stats',
      arguments: {
        service: 'coingecko',
        includeTopPatterns: true
      }
    });
  }, 10500);

  // 14. Test validation error - missing required field
  setTimeout(() => {
    console.log('\n--- Step 13: Test validation error (missing service) ---');
    sendRequest('tools/call', {
      name: 'save_api_pattern',
      arguments: {
        name: 'Invalid Pattern',
        apiType: 'rest',
        // Missing 'service' and 'pattern' fields
        tags: ['test']
      }
    });
  }, 11500);

  // 15. Test search with invalid limit
  setTimeout(() => {
    console.log('\n--- Step 14: Test validation error (invalid limit) ---');
    sendRequest('tools/call', {
      name: 'search_learned_patterns',
      arguments: {
        limit: 999  // Exceeds max of 100
      }
    });
  }, 12500);

  // Exit after tests
  setTimeout(() => {
    console.log('\n\n✅ Pattern learning tools tests complete!\n');
    console.log('Summary:');
    console.log('- Saved 3 patterns (2 REST, 1 GraphQL)');
    console.log('- Searched patterns by: service, tags, API type, text query');
    console.log('- Retrieved global and service-specific statistics');
    console.log('- Tested validation error handling');
    console.log('\nPattern database location: ./data/patterns.db');
    console.log('You can inspect it with: sqlite3 data/patterns.db "SELECT * FROM patterns;"\n');

    server.kill();
    process.exit(0);
  }, 13500);
}, 1000);
