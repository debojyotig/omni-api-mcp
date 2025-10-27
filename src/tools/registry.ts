import { CallRestApiTool } from './generic/call-rest-api.js';
import { CallGraphQLTool } from './generic/call-graphql.js';
import { IntrospectGraphQLTool } from './discovery/introspect-graphql.js';
import { ExploreRestPatternsTool } from './discovery/explore-rest-patterns.js';
import { AnalyzeRestResponseTool } from './discovery/analyze-rest-response.js';
import { SaveApiPatternTool } from './learning/save-pattern.js';
import { SearchLearnedPatternsTool } from './learning/search-patterns.js';
import { GetServiceStatsTool } from './learning/service-stats.js';
import { GetSystemHealthTool } from './diagnostic/get-system-health.js';
import { InterpretApiResponseTool } from './diagnostic/interpret-api-response.js';
import { SummarizeMultiApiResultsTool } from './diagnostic/summarize-results.js';
import { GetResponseStatisticsTool } from './safety/get-response-statistics.js';
import { ValidateQueryTool } from './sme/validate-query.js';
import { SuggestQueryTool } from './sme/suggest-query.js';
import { ExplainQueryTool } from './sme/explain-query.js';
import { GetServiceCapabilitiesTool } from './sme/get-service-capabilities.js';
import type { APIClientManager } from '../engine/client-manager.js';
import type { PatternLearningEngine } from '../engine/pattern-learning.js';
import type { HealthChecker } from '../engine/health-checker.js';
import type { ResponseSizeManager } from '../safety/response-size-manager.js';
import type { KnowledgeBase } from '../sme/types.js';
import { toolLogger } from '../engine/logger.js';
import { logToolExecution } from '../middleware/logging-interceptor.js';

/**
 * Tool handler function type
 */
export type ToolHandler = (input: unknown) => Promise<any>;

/**
 * Tool definition for MCP
 */
export interface ToolDefinition {
  name: string;
  description: string;
  inputSchema: any;
}

/**
 * ToolRegistry - Manages all MCP tools
 */
export class ToolRegistry {
  private tools: Map<string, ToolHandler> = new Map();
  private definitions: Map<string, ToolDefinition> = new Map();

  constructor(
    private clientManager: APIClientManager,
    private learningEngine?: PatternLearningEngine,
    private healthChecker?: HealthChecker,
    private responseSizeManager?: ResponseSizeManager,
    private knowledgeBase?: KnowledgeBase
  ) {
    this.registerBuiltInTools();
  }

  /**
   * Register built-in tools
   */
  private registerBuiltInTools(): void {
    // Register call_rest_api tool
    const callRestApiTool = new CallRestApiTool(this.clientManager, this.responseSizeManager);
    this.registerTool(
      CallRestApiTool.getDefinition(),
      (input) => callRestApiTool.execute(input)
    );

    // Register call_graphql tool
    const callGraphQLTool = new CallGraphQLTool(this.clientManager, this.responseSizeManager);
    this.registerTool(
      CallGraphQLTool.getDefinition(),
      (input) => callGraphQLTool.execute(input)
    );

    // Register introspect_graphql_schema tool
    const introspectGraphQLTool = new IntrospectGraphQLTool(this.clientManager);
    this.registerTool(
      IntrospectGraphQLTool.getDefinition(),
      (input) => introspectGraphQLTool.execute(input)
    );

    // Register explore_rest_patterns tool
    const exploreRestPatternsTool = new ExploreRestPatternsTool(this.clientManager);
    this.registerTool(
      ExploreRestPatternsTool.getDefinition(),
      (input) => exploreRestPatternsTool.execute(input)
    );

    // Register analyze_rest_response tool
    const analyzeRestResponseTool = new AnalyzeRestResponseTool();
    this.registerTool(
      AnalyzeRestResponseTool.getDefinition(),
      (input) => analyzeRestResponseTool.execute(input)
    );

    // Register learning tools if learning engine is available
    if (this.learningEngine) {
      // Register save_api_pattern tool
      const saveApiPatternTool = new SaveApiPatternTool(this.learningEngine);
      this.registerTool(
        SaveApiPatternTool.getDefinition(),
        (input) => saveApiPatternTool.execute(input)
      );

      // Register search_learned_patterns tool
      const searchLearnedPatternsTool = new SearchLearnedPatternsTool(this.learningEngine);
      this.registerTool(
        SearchLearnedPatternsTool.getDefinition(),
        (input) => searchLearnedPatternsTool.execute(input)
      );

      // Register get_service_stats tool
      const getServiceStatsTool = new GetServiceStatsTool(this.learningEngine, this.clientManager);
      this.registerTool(
        GetServiceStatsTool.getDefinition(),
        (input) => getServiceStatsTool.execute(input)
      );
    }

    // Register diagnostic tools if health checker is available
    if (this.healthChecker) {
      // Register get_system_health tool
      const getSystemHealthTool = new GetSystemHealthTool(this.healthChecker);
      this.registerTool(
        GetSystemHealthTool.getDefinition(),
        (input) => getSystemHealthTool.execute(input)
      );
    }

    // Register safety tools if response size manager is available
    if (this.responseSizeManager) {
      // Register get_response_statistics tool
      const getResponseStatisticsTool = new GetResponseStatisticsTool(this.responseSizeManager);
      this.registerTool(
        GetResponseStatisticsTool.getDefinition(),
        (input) => getResponseStatisticsTool.execute(input)
      );
    }

    // Register interpretation tools (standalone, no dependencies)
    const interpretApiResponseTool = new InterpretApiResponseTool();
    this.registerTool(
      interpretApiResponseTool.getDefinition(),
      (input) => interpretApiResponseTool.execute(input)
    );

    const summarizeMultiApiResultsTool = new SummarizeMultiApiResultsTool();
    this.registerTool(
      summarizeMultiApiResultsTool.getDefinition(),
      (input) => summarizeMultiApiResultsTool.execute(input)
    );

    // Register SME tools if knowledge base is available
    if (this.knowledgeBase) {
      // Register validate_query tool
      const validateQueryTool = new ValidateQueryTool(this.knowledgeBase);
      this.registerTool(
        validateQueryTool.getDefinition(),
        (input) => validateQueryTool.execute(input as any)
      );

      // Register suggest_query tool
      const suggestQueryTool = new SuggestQueryTool(this.knowledgeBase);
      this.registerTool(
        suggestQueryTool.getDefinition(),
        (input) => suggestQueryTool.execute(input as any)
      );

      // Register explain_query tool
      const explainQueryTool = new ExplainQueryTool(this.knowledgeBase);
      this.registerTool(
        explainQueryTool.getDefinition(),
        (input) => explainQueryTool.execute(input as any)
      );

      // Register get_service_capabilities tool
      const getServiceCapabilitiesTool = new GetServiceCapabilitiesTool(this.knowledgeBase);
      this.registerTool(
        getServiceCapabilitiesTool.getDefinition(),
        (input) => getServiceCapabilitiesTool.execute(input as any)
      );
    }
  }

  /**
   * Register a tool
   */
  registerTool(definition: ToolDefinition, handler: ToolHandler): void {
    this.tools.set(definition.name, handler);
    this.definitions.set(definition.name, definition);
  }

  /**
   * Execute a tool
   */
  async executeTool(name: string, input: unknown): Promise<any> {
    const handler = this.tools.get(name);
    if (!handler) {
      throw new Error(`Tool not found: ${name}`);
    }

    // Wrap tool execution with logging
    return logToolExecution(toolLogger, name, handler, input);
  }

  /**
   * Get all tool definitions
   */
  getToolDefinitions(): ToolDefinition[] {
    return Array.from(this.definitions.values());
  }

  /**
   * Get a specific tool definition
   */
  getToolDefinition(name: string): ToolDefinition | undefined {
    return this.definitions.get(name);
  }

  /**
   * Check if a tool is registered
   */
  hasTool(name: string): boolean {
    return this.tools.has(name);
  }

  /**
   * Get list of registered tool names
   */
  getToolNames(): string[] {
    return Array.from(this.tools.keys());
  }
}
