import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from '@modelcontextprotocol/sdk/types.js';
import { loadServiceRegistry } from './config/loader.js';
import { APIClientManager } from './engine/client-manager.js';
import { ToolRegistry } from './tools/registry.js';

// Initialize server
const server = new Server(
  {
    name: 'supply-chain-api-mcp',
    version: '1.0.0',
  },
  {
    capabilities: {
      tools: {},
    },
  }
);

// Global instances
let toolRegistry: ToolRegistry;

/**
 * Initialize the server with configuration
 */
async function initializeServer() {
  try {
    // Load service configuration
    console.error('Loading service configuration...');
    const { registry } = await loadServiceRegistry({
      validateEnvVars: false, // Don't fail if env vars missing (will fail at request time)
    });

    console.error(`Loaded ${registry.services ? Object.keys(registry.services).length : 0} services`);

    // Initialize client manager
    const clientManager = new APIClientManager(registry);

    // Initialize tool registry
    toolRegistry = new ToolRegistry(clientManager);

    console.error(`Registered ${toolRegistry.getToolNames().length} tools: ${toolRegistry.getToolNames().join(', ')}`);
  } catch (error) {
    console.error('Failed to initialize server:', error);
    throw error;
  }
}

/**
 * Handle list tools request
 */
server.setRequestHandler(ListToolsRequestSchema, async () => {
  const tools = toolRegistry.getToolDefinitions();
  return {
    tools: tools.map((tool) => ({
      name: tool.name,
      description: tool.description,
      inputSchema: tool.inputSchema,
    })),
  };
});

/**
 * Handle call tool request
 */
server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: args } = request.params;

  console.error(`Executing tool: ${name}`);

  try {
    const result = await toolRegistry.executeTool(name, args);
    return {
      content: [
        {
          type: 'text',
          text: JSON.stringify(result, null, 2),
        },
      ],
    };
  } catch (error) {
    console.error(`Tool execution error:`, error);
    return {
      content: [
        {
          type: 'text',
          text: JSON.stringify(
            {
              success: false,
              error: {
                message: error instanceof Error ? error.message : 'Unknown error',
                code: 'TOOL_EXECUTION_ERROR',
              },
            },
            null,
            2
          ),
        },
      ],
      isError: true,
    };
  }
});

/**
 * Main entry point
 */
async function main() {
  // Initialize server
  await initializeServer();

  // Connect to transport
  const transport = new StdioServerTransport();
  await server.connect(transport);

  console.error('Supply Chain API MCP Server running on stdio');
  console.error('Ready to accept requests');
}

// Start server
main().catch((error) => {
  console.error('Server error:', error);
  process.exit(1);
});
