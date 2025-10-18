#!/usr/bin/env node

/**
 * Integration test for analyze_rest_response tool
 *
 * Tests the response analyzer with real API responses from JSONPlaceholder.
 */

const { analyzeRestResponse } = require('./dist/tools/discovery/analyze-rest-response.js');

async function testResponseAnalyzer() {
  console.log('Testing analyze_rest_response tool...\n');

  // Test 1: Analyze a user object response
  console.log('Test 1: Analyze user object response');
  console.log('=====================================');

  const userResponse = {
    id: 1,
    name: 'Leanne Graham',
    username: 'Bret',
    email: 'Sincere@april.biz',
    address: {
      street: 'Kulas Light',
      suite: 'Apt. 556',
      city: 'Gwenborough',
      zipcode: '92998-3874',
      geo: {
        lat: '-37.3159',
        lng: '81.1496'
      }
    },
    phone: '1-770-736-8031 x56442',
    website: 'hildegard.org',
    company: {
      name: 'Romaguera-Crona',
      catchPhrase: 'Multi-layered client-server neural-net',
      bs: 'harness real-time e-markets'
    }
  };

  try {
    const result = await analyzeRestResponse({
      service: 'jsonplaceholder',
      response: userResponse,
      endpoint: '/users/1',
    });

    console.log('✓ Analysis successful');
    console.log('  Structure type:', result.structure.type);
    console.log('  Depth:', result.structure.depth);
    console.log('  Total fields:', result.structure.totalFields);
    console.log('  Schema type:', result.structure.schema.type);
    console.log('  Top-level keys:', Object.keys(result.structure.schema.properties || {}).join(', '));

    if (result.relatedEndpoints.length > 0) {
      console.log('  Related endpoints found:', result.relatedEndpoints.slice(0, 3).join(', '));
    }

    if (result.suggestions.length > 0) {
      console.log('  Suggestions:', result.suggestions.length);
    }

    console.log('');
  } catch (error) {
    console.error('✗ Test failed:', error.message);
    console.log('');
  }

  // Test 2: Analyze an array response
  console.log('Test 2: Analyze posts array response');
  console.log('======================================');

  const postsResponse = [
    {
      userId: 1,
      id: 1,
      title: 'sunt aut facere repellat provident',
      body: 'quia et suscipit\nsuscipit recusandae'
    },
    {
      userId: 1,
      id: 2,
      title: 'qui est esse',
      body: 'est rerum tempore vitae\nsequi sint'
    }
  ];

  try {
    const result = await analyzeRestResponse({
      service: 'jsonplaceholder',
      response: postsResponse,
      endpoint: '/posts',
    });

    console.log('✓ Analysis successful');
    console.log('  Structure type:', result.structure.type);
    console.log('  Item count:', result.structure.itemCount);
    console.log('  Item schema type:', result.structure.schema.items?.type);

    if (result.structure.schema.items?.properties) {
      console.log('  Item keys:', Object.keys(result.structure.schema.items.properties).join(', '));
    }

    if (result.relatedEndpoints.length > 0) {
      console.log('  Related endpoints found:', result.relatedEndpoints.length);
      console.log('  Examples:', result.relatedEndpoints.slice(0, 3).join(', '));
    }

    console.log('');
  } catch (error) {
    console.error('✗ Test failed:', error.message);
    console.log('');
  }

  // Test 3: Analyze response with pagination
  console.log('Test 3: Analyze paginated response');
  console.log('====================================');

  const paginatedResponse = {
    data: [
      { id: 1, title: 'Post 1' },
      { id: 2, title: 'Post 2' }
    ],
    page: 1,
    pageSize: 10,
    totalPages: 5,
    total: 50
  };

  try {
    const result = await analyzeRestResponse({
      service: 'jsonplaceholder',
      response: paginatedResponse,
      endpoint: '/posts',
    });

    console.log('✓ Analysis successful');
    console.log('  Structure type:', result.structure.type);

    if (result.patterns.pagination) {
      console.log('  Pagination detected:', result.patterns.pagination.type);
      console.log('  Pagination keys:', result.patterns.pagination.keys.join(', '));
    } else {
      console.log('  No pagination detected');
    }

    if (result.suggestions.length > 0) {
      console.log('  Suggestions:');
      result.suggestions.slice(0, 3).forEach(s => console.log('    -', s));
    }

    console.log('');
  } catch (error) {
    console.error('✗ Test failed:', error.message);
    console.log('');
  }

  // Test 4: Analyze response with HAL links
  console.log('Test 4: Analyze response with HAL links');
  console.log('=========================================');

  const halResponse = {
    id: 1,
    name: 'Product',
    price: 99.99,
    _links: {
      self: { href: '/products/1' },
      manufacturer: { href: '/manufacturers/42' },
      category: { href: '/categories/electronics' },
      reviews: { href: '/products/1/reviews' }
    }
  };

  try {
    const result = await analyzeRestResponse({
      service: 'test-api',
      response: halResponse,
      endpoint: '/products/1',
    });

    console.log('✓ Analysis successful');
    console.log('  Structure type:', result.structure.type);

    if (result.patterns.links) {
      console.log('  HAL links found:', result.patterns.links.length);
      console.log('  Link relations:', result.patterns.links.map(l => l.rel).join(', '));
    }

    if (result.relatedEndpoints.length > 0) {
      console.log('  Related endpoints:', result.relatedEndpoints.length);
      console.log('  Examples:', result.relatedEndpoints.slice(0, 3).join(', '));
    }

    console.log('');
  } catch (error) {
    console.error('✗ Test failed:', error.message);
    console.log('');
  }

  // Test 5: Analyze response with embedded resources
  console.log('Test 5: Analyze response with embedded resources');
  console.log('=================================================');

  const embeddedResponse = {
    id: 1,
    name: 'User',
    _embedded: {
      orders: [
        { id: 'ORD-1', total: 100 },
        { id: 'ORD-2', total: 200 }
      ],
      profile: {
        avatar: 'avatar.jpg',
        bio: 'User bio'
      }
    }
  };

  try {
    const result = await analyzeRestResponse({
      service: 'test-api',
      response: embeddedResponse,
      endpoint: '/users/1',
    });

    console.log('✓ Analysis successful');
    console.log('  Structure type:', result.structure.type);

    if (result.patterns.embedded) {
      console.log('  Embedded resources found:', result.patterns.embedded.length);
      console.log('  Resource names:', result.patterns.embedded.join(', '));
    }

    if (result.suggestions.length > 0) {
      console.log('  Suggestions:');
      result.suggestions.forEach(s => console.log('    -', s));
    }

    console.log('');
  } catch (error) {
    console.error('✗ Test failed:', error.message);
    console.log('');
  }

  // Test 6: Analyze response with offset-based pagination
  console.log('Test 6: Analyze offset-based pagination');
  console.log('=========================================');

  const offsetPaginatedResponse = {
    data: [
      { id: 1, title: 'Item 1' },
      { id: 2, title: 'Item 2' }
    ],
    offset: 0,
    limit: 20,
    total: 100
  };

  try {
    const result = await analyzeRestResponse({
      service: 'test-api',
      response: offsetPaginatedResponse,
      endpoint: '/items',
    });

    console.log('✓ Analysis successful');

    if (result.patterns.pagination) {
      console.log('  Pagination type:', result.patterns.pagination.type);
      console.log('  Pagination keys:', result.patterns.pagination.keys.join(', '));

      if (result.patterns.pagination.type === 'offset-based') {
        console.log('  ✓ Correctly identified offset-based pagination');
      } else {
        console.log('  ✗ Expected offset-based, got', result.patterns.pagination.type);
      }
    }

    console.log('');
  } catch (error) {
    console.error('✗ Test failed:', error.message);
    console.log('');
  }

  console.log('All integration tests completed!');
  console.log('================================\n');
}

// Run tests
testResponseAnalyzer().catch(error => {
  console.error('Fatal error:', error);
  process.exit(1);
});
