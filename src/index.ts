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
import { ResponseSizeManager } from './safety/response-size-manager.js';
import { KnowledgeBaseLoader } from './sme/loader.js';
import { serverLogger } from './engine/logger.js';
import { fileURLToPath } from 'url';
import { dirname, resolve } from 'path';

// Get __dirname equivalent for ESM
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Resolve paths relative to the project root (one level up from dist/)
const PROJECT_ROOT = resolve(__dirname, '..');
const CONFIG_PATH = resolve(PROJECT_ROOT, 'config', 'services.json');
const DATA_PATH = resolve(PROJECT_ROOT, 'data', 'patterns.db');
const KNOWLEDGE_PATH = resolve(PROJECT_ROOT, 'knowledge');

// Initialize server
const server = new Server(
  {
    name: 'omni-api-mcp',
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
let responseSizeManager: ResponseSizeManager;
let knowledgeBaseLoader: KnowledgeBaseLoader;

/**
 * Initialize the server with configuration
 */
async function initializeServer() {
  try {
    // Load service configuration
    serverLogger.info('Loading service configuration...');
    const { registry } = await loadServiceRegistry({
      configPath: CONFIG_PATH,
      validateEnvVars: false, // Don't fail if env vars missing (will fail at request time)
    });

    const serviceCount = registry.services ? Object.keys(registry.services).length : 0;
    serverLogger.info({ serviceCount }, `Loaded ${serviceCount} services`);

    // Initialize client manager
    const clientManager = new APIClientManager(registry);
    serverLogger.debug('API client manager initialized');

    // Initialize cache manager
    serverLogger.info('Initializing cache manager...');
    const cacheManager = CacheManager.create();
    serverLogger.info('Cache manager initialized');

    // Initialize pattern learning engine
    serverLogger.info('Initializing pattern learning engine...');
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
    serverLogger.info('Pattern learning engine initialized (semantic search enabled)');

    // Initialize health checker
    serverLogger.info('Initializing health checker...');
    healthChecker = new HealthChecker(
      clientManager,
      cacheManager,
      learningEngine,
      {
        serviceTimeout: 5000,
        includeServiceCheck: true,
      }
    );
    serverLogger.info('Health checker initialized');

    // Initialize response size manager
    serverLogger.info('Initializing response size manager...');
    responseSizeManager = new ResponseSizeManager();
    serverLogger.info('Response size manager initialized');

    // Initialize knowledge base loader for SME system
    serverLogger.info('Initializing SME system (knowledge base loader)...');
    knowledgeBaseLoader = new KnowledgeBaseLoader(KNOWLEDGE_PATH);

    // Load DataDog knowledge base
    const datadogKB = await knowledgeBaseLoader.loadService('datadog');
    serverLogger.info(
      {
        endpoints: datadogKB.endpoints.length,
        filterPatterns: Object.keys(datadogKB.filterPatterns).length,
        useCases: datadogKB.useCases.length,
      },
      'DataDog knowledge base loaded'
    );

    // Initialize tool registry with SME system
    toolRegistry = new ToolRegistry(
      clientManager,
      learningEngine,
      healthChecker,
      responseSizeManager,
      datadogKB
    );

    const toolNames = toolRegistry.getToolNames();
    serverLogger.info(
      { toolCount: toolNames.length, tools: toolNames },
      `Registered ${toolNames.length} tools`
    );
  } catch (error) {
    serverLogger.error({ error }, 'Failed to initialize server');
    throw error;
  }
}

/**
 * Cleanup on shutdown
 */
async function cleanup() {
  serverLogger.info('Shutting down server...');
  if (learningEngine) {
    await learningEngine.close();
    serverLogger.info('Pattern learning engine closed');
  }
  serverLogger.info('Server shutdown complete');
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

  serverLogger.debug({ tool: name }, `Executing tool: ${name}`);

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
    serverLogger.error({ tool: name, error }, 'Tool execution error');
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

  serverLogger.info('Omni-API MCP Server running on stdio');
  serverLogger.info('Ready to accept requests');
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
  serverLogger.fatal({ error }, 'Server startup failed');
  process.exit(1);
});
