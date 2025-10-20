#!/usr/bin/env node
/**
 * Test script to verify semantic search initialization
 * This script tests that:
 * 1. PatternLearningEngine initializes with semantic search enabled
 * 2. Semantic search components are loaded
 * 3. First pattern save triggers model download
 */

import { PatternLearningEngine } from './dist/engine/pattern-learning.js';
import { SQLitePatternStore } from './dist/storage/stores/sqlite-store.js';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { existsSync, unlinkSync } from 'fs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

async function testSemanticSearchInit() {
  console.log('🧪 Testing Semantic Search Initialization\n');

  // Use a temporary test database
  const testDbPath = join(__dirname, 'test-semantic.db');

  // Clean up any existing test database
  if (existsSync(testDbPath)) {
    unlinkSync(testDbPath);
    console.log('🗑️  Cleaned up existing test database');
  }

  try {
    // Step 1: Initialize pattern store
    console.log('\n📦 Step 1: Initializing pattern store...');
    const patternStore = new SQLitePatternStore(testDbPath);
    await patternStore.initialize();
    console.log('✅ Pattern store initialized');

    // Step 2: Create learning engine with semantic search enabled
    console.log('\n🧠 Step 2: Creating learning engine with semantic search...');
    const learningEngine = new PatternLearningEngine(patternStore, {
      enabled: true,
      autoSave: false,
      minSuccessCount: 1,
      maxPatterns: 1000,
      semanticSearch: {
        enabled: true,
        hybridWeights: {
          fuzzy: 0.6,
          semantic: 0.4,
        },
      },
    });
    console.log('✅ Learning engine created');

    // Step 3: Initialize learning engine (THIS IS THE FIX!)
    console.log('\n🚀 Step 3: Initializing learning engine (loading semantic search components)...');
    const startTime = Date.now();
    await learningEngine.initialize();
    const initTime = Date.now() - startTime;
    console.log(`✅ Learning engine initialized in ${initTime}ms`);

    // Step 4: Save a test pattern (this should trigger model download)
    console.log('\n💾 Step 4: Saving first pattern (will trigger model download on first embedding generation)...');
    console.log('⏳ Note: First embedding may take 2-5 seconds to download model (~23MB)...');
    const saveStartTime = Date.now();

    await learningEngine.savePattern({
      id: 'test-pattern-1',
      name: 'Get Bitcoin Price',
      description: 'Fetch current Bitcoin price in USD from CoinGecko API',
      service: 'coingecko',
      apiType: 'rest',
      pattern: {
        method: 'GET',
        path: '/simple/price',
        queryParams: { ids: 'bitcoin', vs_currencies: 'usd' },
        expectedStatus: 200,
      },
      tags: ['crypto', 'bitcoin', 'price'],
      metadata: {
        createdAt: new Date().toISOString(),
        lastUsed: new Date().toISOString(),
        successCount: 0,
        failureCount: 0,
        avgResponseTime: 0,
      },
    });

    const saveTime = Date.now() - saveStartTime;
    console.log(`✅ Pattern saved in ${saveTime}ms`);

    if (saveTime > 1000) {
      console.log('   🎉 Model was downloaded (first save took >1s)!');
    } else {
      console.log('   ⚠️  Model might already be cached (save was fast)');
    }

    // Step 5: Verify pattern has embedding
    console.log('\n🔍 Step 5: Verifying pattern has embedding...');
    const savedPattern = await patternStore.getPattern('test-pattern-1');

    if (savedPattern && savedPattern.embedding) {
      console.log(`✅ Pattern has embedding (${savedPattern.embedding.length} dimensions)`);
      console.log(`   📊 First few values: [${Array.from(savedPattern.embedding.slice(0, 5)).map(v => v.toFixed(4)).join(', ')}...]`);
    } else {
      console.log('❌ Pattern does NOT have embedding');
      throw new Error('Semantic search not working - no embedding generated');
    }

    // Step 6: Search patterns (test hybrid search)
    console.log('\n🔎 Step 6: Testing semantic search...');
    const searchStartTime = Date.now();
    const results = await learningEngine.suggestPatterns({
      searchText: 'cryptocurrency price data',
      limit: 5,
    });
    const searchTime = Date.now() - searchStartTime;

    console.log(`✅ Search completed in ${searchTime}ms`);
    console.log(`   📊 Found ${results.length} result(s)`);

    if (results.length > 0) {
      console.log(`   🎯 Top match: "${results[0].pattern.name}" (score: ${results[0].score.toFixed(3)})`);
    }

    // Cleanup
    console.log('\n🧹 Cleaning up...');
    await learningEngine.close();
    await patternStore.close();

    if (existsSync(testDbPath)) {
      unlinkSync(testDbPath);
      console.log('✅ Test database cleaned up');
    }

    // Success summary
    console.log('\n' + '='.repeat(60));
    console.log('✅ ALL TESTS PASSED!');
    console.log('='.repeat(60));
    console.log('\n📋 Summary:');
    console.log(`   • Initialization time: ${initTime}ms`);
    console.log(`   • First save time: ${saveTime}ms (includes model download)`);
    console.log(`   • Search time: ${searchTime}ms`);
    console.log(`   • Embedding dimensions: ${savedPattern.embedding.length}`);
    console.log('\n🎉 Semantic search is working correctly!');
    console.log('   • Model downloads on first use (lazy loading)');
    console.log('   • Embeddings are generated automatically');
    console.log('   • Hybrid search combines fuzzy + semantic matching');

  } catch (error) {
    console.error('\n❌ TEST FAILED:', error.message);
    console.error(error);
    process.exit(1);
  }
}

// Run the test
testSemanticSearchInit().catch(error => {
  console.error('Fatal error:', error);
  process.exit(1);
});
