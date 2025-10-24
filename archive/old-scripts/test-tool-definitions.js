#!/usr/bin/env node

/**
 * Test script to verify tool definitions are loaded correctly
 * Usage: node scripts/test-tool-definitions.js
 */

import { ToolRegistry } from '../dist/tools/registry.js';
import { APIClientManager } from '../dist/engine/client-manager.js';

// Create a mock registry for testing
const mockRegistry = {
  services: {
    test: {
      name: 'test',
      type: 'rest',
      enabled: true,
      baseUrl: 'http://test.example.com',
      auth: { type: 'none' }
    }
  }
};

const clientManager = new APIClientManager(mockRegistry);
const toolRegistry = new ToolRegistry(clientManager);

console.log('\n═══════════════════════════════════════════════════════════');
console.log('🔍 MCP Tool Definitions Test');
console.log('═══════════════════════════════════════════════════════════\n');

const definitions = toolRegistry.getToolDefinitions();

console.log(`Found ${definitions.length} tools:\n`);

definitions.forEach((tool, index) => {
  const hasEnhancements = tool.description.includes('WHEN TO USE');
  const sections = {
    when: tool.description.includes('WHEN TO USE'),
    what: tool.description.includes('WHAT IT RETURNS'),
    how: tool.description.includes('HOW TO INTERPRET'),
    example: tool.description.includes('EXAMPLE USAGE'),
    limitations: tool.description.includes('LIMITATIONS')
  };

  const sectionCount = Object.values(sections).filter(Boolean).length;
  const status = sectionCount === 5 ? '✅' : sectionCount > 0 ? '🟡' : '❌';

  console.log(`${index + 1}. ${status} ${tool.name}`);
  console.log(`   Sections: ${sectionCount}/5 (WHEN/WHAT/HOW/EXAMPLE/LIMITATIONS)`);

  // Show first line of description
  const firstLine = tool.description.split('\n')[0];
  console.log(`   ${firstLine.substring(0, 70)}${firstLine.length > 70 ? '...' : ''}`);

  if (sectionCount < 5) {
    const missing = Object.entries(sections)
      .filter(([_, present]) => !present)
      .map(([name]) => name.toUpperCase());
    console.log(`   Missing: ${missing.join(', ')}`);
  }
  console.log('');
});

console.log('═══════════════════════════════════════════════════════════');
console.log('Summary:');
console.log(`Total tools: ${definitions.length}`);
const enhanced = definitions.filter(d => d.description.includes('WHEN TO USE')).length;
console.log(`Enhanced: ${enhanced}/${definitions.length} (${Math.round(enhanced/definitions.length*100)}%)`);
console.log('═══════════════════════════════════════════════════════════\n');

// Exit code: 0 if all enhanced, 1 otherwise
process.exit(enhanced === definitions.length ? 0 : 1);
