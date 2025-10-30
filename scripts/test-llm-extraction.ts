#!/usr/bin/env tsx
/**
 * Test script for LLM-based intent extraction
 *
 * Usage:
 *   ANTHROPIC_API_KEY=sk-... npm run build && tsx scripts/test-llm-extraction.ts
 */

import { IntentParser } from '../dist/query-builder/intent-parser.js';
import { LLMIntentExtractor } from '../dist/query-builder/llm-extractor.js';

async function main() {
  const userQuery = '4-5 hrs ago all of our monitors triggered. Can you check what happened to our service mcu-claims-aggregate-api in k8s-prod from Datadog. Start with APM.';

  console.log('=== LLM Intent Extraction Test ===');
  console.log(`Query: "${userQuery}"\n`);

  // Test 1: Regex-based extraction (fallback)
  console.log('📊 Test 1: Regex-based extraction (no LLM)');
  const regexParser = new IntentParser();
  const regexResult = await regexParser.parse(userQuery);

  console.log('Results:');
  console.log(`  Action: ${regexResult.action}`);
  console.log(`  Entity: ${regexResult.entity}`);
  console.log(`  Service: ${regexResult.filters.find(f => f.field === 'service')?.value || 'NOT FOUND ❌'}`);
  console.log(`  Env: ${regexResult.filters.find(f => f.field === 'env')?.value || 'NOT FOUND ❌'}`);
  console.log('');

  // Test 2: LLM-based extraction (if API key available)
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (apiKey) {
    console.log('🤖 Test 2: LLM-based extraction (with Claude Haiku)');
    try {
      const llmExtractor = new LLMIntentExtractor({ apiKey });
      const llmParser = new IntentParser(llmExtractor);
      const llmResult = await llmParser.parse(userQuery);

      console.log('Results:');
      console.log(`  Action: ${llmResult.action}`);
      console.log(`  Entity: ${llmResult.entity}`);
      console.log(`  Service: ${llmResult.filters.find(f => f.field === 'service')?.value || 'NOT FOUND ❌'}`);
      console.log(`  Env: ${llmResult.filters.find(f => f.field === 'env')?.value || 'NOT FOUND ❌'}`);

      console.log('\n✅ LLM extraction successful!');
    } catch (error: any) {
      console.error('\n❌ LLM extraction failed:', error.message);
    }
  } else {
    console.log('⚠️  Test 2: Skipped (ANTHROPIC_API_KEY not set)');
    console.log('   To test LLM extraction, run:');
    console.log('   ANTHROPIC_API_KEY=sk-... tsx scripts/test-llm-extraction.ts');
  }
}

main().catch(console.error);
