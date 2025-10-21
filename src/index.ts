import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from '@modelcontextprotocol/sdk/types.js';
import { loadServiceRegistry } from './config/loader.js';
import { APIClientManager } from './engine/client-manager.js';
import { ToolRegistry } from './tools/registry.js';
import { PatternLearningEngine } from './engine/pattern-learning.js';
import { SQLitePatternStore } from './storage/stores/sqlite-store.js';
import { CacheManager } from './engine/cache-manager.js';
import { HealthChecker } from './engine/health-checker.js';
import { fileURLToPath } from 'url';
import { dirname, resolve } from 'path';

// Get __dirname equivalent for ESM
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Resolve paths relative to the project root (one level up from dist/)
const PROJECT_ROOT = resolve(__dirname, '..');
const CONFIG_PATH = resolve(PROJECT_ROOT, 'config', 'services.json');
const DATA_PATH = resolve(PROJECT_ROOT, 'data', 'patterns.db');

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
let learningEngine: PatternLearningEngine;
let healthChecker: HealthChecker;

/**
 * Initialize the server with configuration
 */
async function initializeServer() {
  try {
    // Load service configuration
    console.error('Loading service configuration...');
    const { registry } = await loadServiceRegistry({
      configPath: CONFIG_PATH,
      validateEnvVars: false, // Don't fail if env vars missing (will fail at request time)
    });

    console.error(`Loaded ${registry.services ? Object.keys(registry.services).length : 0} services`);

    // Initialize client manager
    const clientManager = new APIClientManager(registry);

    // Initialize cache manager
    console.error('Initializing cache manager...');
    const cacheManager = CacheManager.create();
    console.error('Cache manager initialized');

    // Initialize pattern learning engine
    console.error('Initializing pattern learning engine...');
    const patternStore = new SQLitePatternStore(DATA_PATH);
    await patternStore.initialize();
    learningEngine = new PatternLearningEngine(patternStore, {
      enabled: true,
      autoSave: false, // Manual save only for now
      minSuccessCount: 1,
      maxPatterns: 10000,
      semanticSearch: {
        enabled: true, // Enable semantic search with embeddings
        hybridWeights: {
          fuzzy: 0.6,    // 60% weight for fuzzy matching
          semantic: 0.4, // 40% weight for semantic similarity
        },
      },
    });
    await learningEngine.initialize();
    console.error('Pattern learning engine initialized (semantic search enabled)');

    // Initialize health checker
    console.error('Initializing health checker...');
    healthChecker = new HealthChecker(
      clientManager,
      cacheManager,
      learningEngine,
      {
        serviceTimeout: 5000,
        includeServiceCheck: true,
      }
    );
    console.error('Health checker initialized');

    // Initialize tool registry
    toolRegistry = new ToolRegistry(clientManager, learningEngine, healthChecker);

    console.error(`Registered ${toolRegistry.getToolNames().length} tools: ${toolRegistry.getToolNames().join(', ')}`);
  } catch (error) {
    console.error('Failed to initialize server:', error);
    throw error;
  }
}

/**
 * Cleanup on shutdown
 */
async function cleanup() {
  console.error('Shutting down server...');
  if (learningEngine) {
    await learningEngine.close();
    console.error('Pattern learning engine closed');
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

// Handle shutdown signals
process.on('SIGINT', async () => {
  await cleanup();
  process.exit(0);
});

process.on('SIGTERM', async () => {
  await cleanup();
  process.exit(0);
});

// Start server
main().catch((error) => {
  console.error('Server error:', error);
  process.exit(1);
});
