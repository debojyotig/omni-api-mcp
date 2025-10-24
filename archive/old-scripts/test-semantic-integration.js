import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { spawn } from 'child_process';

const client = new Client(
  {
    name: 'test-semantic-client',
    version: '1.0.0',
  },
  {
    capabilities: {},
  }
);

async function testSemanticSearch() {
  console.log('=== Testing Semantic Search Integration ===\n');

  const serverProcess = spawn('node', ['dist/index.js'], {
    stdio: ['pipe', 'pipe', 'inherit'],
  });

  const transport = new StdioClientTransport({
    reader: serverProcess.stdout,
    writer: serverProcess.stdin,
  });

  await client.connect(transport);

  try {
    console.log('📤 Step 1: Save a pattern about getting member orders');
    await client.callTool({
      name: 'save_api_pattern',
      arguments: {
        name: 'Get Member Orders',
        description: 'Retrieve all orders for a specific member by their member ID',
        service: 'orders',
        apiType: 'rest',
        pattern: {
          method: 'GET',
          path: '/api/members/{id}/orders',
          expectedStatus: 200,
        },
        tags: ['orders', 'members'],
      },
    });
    console.log('✅ Pattern 1 saved\n');

    console.log('📤 Step 2: Save a pattern with different words but similar meaning');
    await client.callTool({
      name: 'save_api_pattern',
      arguments: {
        name: 'Fetch Customer Purchases',
        description: 'Get purchase history for a customer using customer identifier',
        service: 'sales',
        apiType: 'rest',
        pattern: {
          method: 'GET',
          path: '/api/customers/{customerId}/purchases',
          expectedStatus: 200,
        },
        tags: ['sales', 'customers'],
      },
    });
    console.log('✅ Pattern 2 saved\n');

    console.log('📤 Step 3: Save an unrelated pattern');
    await client.callTool({
      name: 'save_api_pattern',
      arguments: {
        name: 'Delete User Account',
        description: 'Permanently remove a user account from the system',
        service: 'users',
        apiType: 'rest',
        pattern: {
          method: 'DELETE',
          path: '/api/users/{id}',
          expectedStatus: 204,
        },
        tags: ['users', 'delete'],
      },
    });
    console.log('✅ Pattern 3 saved\n');

    // Wait for embeddings to be generated
    await new Promise(resolve => setTimeout(resolve, 3000));

    console.log('📤 Step 4: Search with semantic query (different words, same meaning)');
    console.log('   Query: "retrieve customer order history"\n');
    const searchResult = await client.callTool({
      name: 'search_learned_patterns',
      arguments: {
        query: 'retrieve customer order history',
        limit: 5,
      },
    });

    console.log('📥 Search Results:');
    const results = searchResult.content[0].text;
    const parsedResults = JSON.parse(results);

    if (parsedResults.success && parsedResults.patterns) {
      console.log(`   Found ${parsedResults.patterns.length} pattern(s)\n`);
      parsedResults.patterns.slice(0, 3).forEach((pattern, i) => {
        console.log(`   ${i + 1}. ${pattern.name}`);
        console.log(`      Service: ${pattern.service}`);
        console.log(`      Description: ${pattern.description}`);
        if (parsedResults.suggestions?.scored && parsedResults.suggestions.scored[i]) {
          const scored = parsedResults.suggestions.scored[i];
          console.log(`      Score: ${scored.score.toFixed(2)}`);
          console.log(`      Match Type: ${scored.matchType || 'fuzzy'}`);
        }
        console.log();
      });

      console.log('\n✅ Semantic search integration test complete!');
      console.log('\nExpected: Patterns related to "orders" and "purchases" should rank high');
      console.log('even though the query uses different words (retrieve vs get/fetch)');
    } else {
      console.log('   No patterns found');
    }

  } catch (error) {
    console.error('❌ Error:', error.message);
  } finally {
    await client.close();
    serverProcess.kill();
  }
}

testSemanticSearch().catch(console.error);
