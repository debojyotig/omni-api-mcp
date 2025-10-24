#!/usr/bin/env node
/**
 * Test MCP Server - Verify the server starts and lists tools correctly
 */

import { spawn } from 'child_process';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

async function testMCPServer() {
  console.log('🧪 Testing MCP Server Startup\n');

  // Start the MCP server
  console.log('📦 Starting MCP server...');
  const serverProcess = spawn('node', ['dist/index.js'], {
    cwd: __dirname,
    stdio: ['pipe', 'pipe', 'pipe'],
  });

  let output = '';
  let errorOutput = '';

  // Capture stdout
  serverProcess.stdout.on('data', (data) => {
    output += data.toString();
  });

  // Capture stderr (where server logs go)
  serverProcess.stderr.on('data', (data) => {
    errorOutput += data.toString();
  });

  // Wait for server to initialize
  await new Promise((resolve) => setTimeout(resolve, 2000));

  // Check if server started successfully
  console.log('\n📋 Server Logs:');
  console.log('---');
  console.log(errorOutput);
  console.log('---\n');

  // Send list_tools request via stdio
  console.log('🔧 Requesting tool list via MCP protocol...\n');

  const listToolsRequest = JSON.stringify({
    jsonrpc: '2.0',
    id: 1,
    method: 'tools/list',
    params: {},
  }) + '\n';

  serverProcess.stdin.write(listToolsRequest);

  // Wait for response
  await new Promise((resolve) => setTimeout(resolve, 1000));

  // Parse and display tools
  try {
    const lines = output.split('\n').filter((line) => line.trim());

    for (const line of lines) {
      try {
        const response = JSON.parse(line);

        if (response.id === 1 && response.result?.tools) {
          console.log('✅ MCP Server responded successfully!\n');
          console.log(`📊 Tools Available: ${response.result.tools.length}\n`);

          response.result.tools.forEach((tool, index) => {
            console.log(`${index + 1}. ${tool.name}`);
            console.log(`   ${tool.description}`);
            console.log('');
          });

          console.log('🎉 MCP Server is working correctly!');
          serverProcess.kill();
          process.exit(0);
        }
      } catch (e) {
        // Not JSON or not the response we want
      }
    }

    // If we get here, we didn't get a valid response
    console.log('❌ No valid response from server');
    console.log('Raw output:', output);
    serverProcess.kill();
    process.exit(1);
  } catch (error) {
    console.error('❌ Error testing server:', error);
    serverProcess.kill();
    process.exit(1);
  }
}

// Handle process exit
process.on('SIGINT', () => {
  console.log('\n\n👋 Shutting down...');
  process.exit(0);
});

// Run the test
testMCPServer().catch((error) => {
  console.error('Fatal error:', error);
  process.exit(1);
});
