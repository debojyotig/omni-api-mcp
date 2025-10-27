/**
 * PatternLearningEngine - Intelligent pattern learning and suggestion
 * Records successful API interactions and provides smart pattern suggestions
 */

import type { PatternStore } from '../storage/pattern-store.js';
import type { APIPattern, RestPattern, GraphQLPattern, PatternQuery } from '../types/pattern.js';
import { PatternMatcher, type MatchContext } from './pattern-matcher.js';

// Conditional imports for semantic search (optional feature)
// Import types to avoid Jest/ESM issues
type EmbeddingGenerator = import('./embedding-generator.js').EmbeddingGenerator;
type SemanticSearch = import('./semantic-search.js').SemanticSearch;
type HybridPatternSearch = import('./hybrid-search.js').HybridPatternSearch;

/**
 * Configuration for pattern learning
 */
export interface LearningConfig {
  enabled: boolean;
  autoSave: boolean; // Automatically save successful patterns
  minSuccessCount: number; // Minimum successes before saving pattern
  maxPatterns: number; // Maximum patterns to store
  semanticSearch?: {
    enabled: boolean; // Enable semantic search with embeddings
    hybridWeights?: {
      fuzzy: number; // Weight for fuzzy matching (default: 0.6)
      semantic: number; // Weight for semantic similarity (default: 0.4)
    };
  };
}

/**
 * Context for recording an API interaction
 */
export interface InteractionContext {
  service: string;
  apiType: 'rest' | 'graphql';
  name?: string;
  description?: string;
  tags?: string[];
  pattern: RestPattern | GraphQLPattern;
  success: boolean;
  responseTime: number;
  error?: string;
}

/**
 * Pattern suggestion context
 */
export interface SuggestionContext {
  service?: string;
  apiType?: 'rest' | 'graphql';
  tags?: string[];
  searchText?: string;
  limit?: number;
}

/**
 * PatternLearningEngine
 * Manages pattern learning, storage, and intelligent suggestions
 */
export class PatternLearningEngine {
  private patternStore: PatternStore;
  private patternMatcher: PatternMatcher;
  private config: LearningConfig;
  private embeddingGenerator?: EmbeddingGenerator;
  private semanticSearch?: SemanticSearch;
  private hybridSearch?: HybridPatternSearch;

  constructor(patternStore: PatternStore, config?: Partial<LearningConfig>) {
    this.patternStore = patternStore;
    this.patternMatcher = new PatternMatcher();
    this.config = {
      enabled: true,
      autoSave: true,
      minSuccessCount: 2,
      maxPatterns: 10000,
      ...config,
    };
  }

  /**
   * Initialize the learning engine
   * Loads semantic search components if enabled
   */
  async initialize(): Promise<void> {
    await this.patternStore.initialize();

    // Dynamically import and initialize semantic search components if enabled
    if (this.config.semanticSearch?.enabled) {
      try {
        const { EmbeddingGenerator } = await import('./embedding-generator.js');
        const { SemanticSearch } = await import('./semantic-search.js');
        const { HybridPatternSearch } = await import('./hybrid-search.js');

        this.embeddingGenerator = new EmbeddingGenerator();
        this.semanticSearch = new SemanticSearch(this.embeddingGenerator);
        this.hybridSearch = new HybridPatternSearch(
          this.patternMatcher,
          this.semanticSearch,
          {
            enabled: true,
            weights: this.config.semanticSearch.hybridWeights || {
              fuzzy: 0.6,
              semantic: 0.4,
            },
          }
        );
      } catch (error) {
        console.error('Failed to initialize semantic search:', error);
        console.error('Semantic search will be disabled');
      }
    }
  }

  /**
   * Record an API interaction (success or failure)
   * Optionally auto-saves as a pattern if successful
   * @param context - Interaction details
   * @returns Pattern ID if saved, null otherwise
   */
  async recordInteraction(context: InteractionContext): Promise<string | null> {
    if (!this.config.enabled) {
      return null;
    }

    // Generate pattern ID from context
    const patternId = this.generatePatternId(context);

    // Check if pattern already exists
    const existingPattern = await this.patternStore.getPattern(patternId);

    if (existingPattern) {
      // Update existing pattern usage
      await this.patternStore.recordUsage({
        patternId,
        timestamp: new Date().toISOString(),
        success: context.success,
        responseTime: context.responseTime,
        error: context.error,
      });
      return patternId;
    }

    // If auto-save is enabled and interaction was successful, save as new pattern
    if (this.config.autoSave && context.success && this.isPatternWorthSaving(context)) {
      const pattern = this.createPatternFromInteraction(context, patternId);
      await this.savePattern(pattern);
      return patternId;
    }

    return null;
  }

  /**
   * Manually save a pattern
   * Generates embedding if semantic search is enabled
   * @param pattern - Pattern to save
   */
  async savePattern(pattern: APIPattern): Promise<void> {
    if (!this.config.enabled) {
      return;
    }

    // Generate embedding if semantic search is enabled
    if (this.embeddingGenerator && this.config.semanticSearch?.enabled) {
      const text = `${pattern.name}. ${pattern.description}`;
      const embedding = await this.embeddingGenerator.generate(text);
      (pattern as any).embedding = embedding;
    }

    // Check pattern limit
    const allPatterns = await this.patternStore.getAllPatterns();
    if (allPatterns.length >= this.config.maxPatterns) {
      // Remove lowest quality pattern
      const ranked = this.patternMatcher.rankByQuality(allPatterns);
      const lowestQuality = ranked[ranked.length - 1];
      await this.patternStore.deletePattern(lowestQuality.id);
    }

    await this.patternStore.savePattern(pattern);
  }

  /**
   * Search for patterns
   * @param query - Search query
   * @returns Matching patterns
   */
  async searchPatterns(query: PatternQuery): Promise<APIPattern[]> {
    if (!this.config.enabled) {
      return [];
    }

    return this.patternStore.searchPatterns(query);
  }

  /**
   * Suggest patterns based on context
   * Returns patterns ranked by relevance and quality
   * Uses hybrid search (fuzzy + semantic) when enabled
   * @param context - Suggestion context
   * @returns Suggested patterns with scores
   */
  async suggestPatterns(context: SuggestionContext) {
    if (!this.config.enabled) {
      return [];
    }

    // Get all patterns
    let patterns = await this.patternStore.getAllPatterns();

    // Apply basic filters if specified
    if (context.service || context.apiType || context.tags || context.searchText) {
      const matchContext: MatchContext = {
        service: context.service,
        apiType: context.apiType,
        tags: context.tags,
        searchText: context.searchText,
      };

      // Use hybrid search if semantic search is enabled and we have search text
      if (this.hybridSearch && context.searchText) {
        // Filter patterns that have embeddings
        const patternsWithEmbeddings = patterns.filter(p => (p as any).embedding);

        if (patternsWithEmbeddings.length > 0) {
          // Use hybrid search (fuzzy + semantic)
          return await this.hybridSearch.search(
            patternsWithEmbeddings,
            matchContext,
            context.limit || 10
          );
        }
        // If no patterns have embeddings yet, fall through to fuzzy-only
      }

      // Use pattern matcher (fuzzy-only) to find and score similar patterns
      return this.patternMatcher.findSimilar(
        patterns,
        matchContext,
        context.limit || 10
      );
    }

    // No specific context - return top patterns by quality
    patterns = this.patternMatcher.rankByQuality(patterns, context.limit || 10);
    return patterns.map((pattern) => ({
      pattern,
      score: this.patternMatcher.calculateQualityScore(pattern),
      matchReasons: ['High quality pattern'],
    }));
  }

  /**
   * Get patterns for a specific service
   * @param service - Service name
   * @returns Patterns for the service
   */
  async getPatternsByService(service: string): Promise<APIPattern[]> {
    if (!this.config.enabled) {
      return [];
    }

    return this.patternStore.getPatternsByService(service);
  }

  /**
   * Get a specific pattern by ID
   * @param patternId - Pattern ID
   * @returns Pattern or null if not found
   */
  async getPattern(patternId: string): Promise<APIPattern | null> {
    if (!this.config.enabled) {
      return null;
    }

    return this.patternStore.getPattern(patternId);
  }

  /**
   * Delete a pattern
   * @param patternId - Pattern ID
   * @returns True if deleted, false otherwise
   */
  async deletePattern(patternId: string): Promise<boolean> {
    if (!this.config.enabled) {
      return false;
    }

    return this.patternStore.deletePattern(patternId);
  }

  /**
   * Record usage of a pattern
   * @param patternId - Pattern ID
   * @param success - Whether the usage was successful
   * @param responseTime - Response time in ms
   * @param error - Error message if failed
   */
  async recordUsage(
    patternId: string,
    success: boolean,
    responseTime: number,
    error?: string
  ): Promise<void> {
    if (!this.config.enabled) {
      return;
    }

    await this.patternStore.recordUsage({
      patternId,
      timestamp: new Date().toISOString(),
      success,
      responseTime,
      error,
    });
  }

  /**
   * Get statistics for all patterns
   * @returns Pattern statistics
   */
  async getStatistics() {
    if (!this.config.enabled) {
      return {
        totalPatterns: 0,
        byService: {},
        byApiType: {},
        totalUsages: 0,
        avgSuccessRate: 0,
      };
    }

    const patterns = await this.patternStore.getAllPatterns();

    const byService: Record<string, number> = {};
    const byApiType: Record<string, number> = {};
    let totalUsages = 0;
    let totalSuccesses = 0;

    for (const pattern of patterns) {
      // Count by service
      byService[pattern.service] = (byService[pattern.service] || 0) + 1;

      // Count by API type
      byApiType[pattern.apiType] = (byApiType[pattern.apiType] || 0) + 1;

      // Aggregate usage stats
      const usages = pattern.metadata.successCount + pattern.metadata.failureCount;
      totalUsages += usages;
      totalSuccesses += pattern.metadata.successCount;
    }

    return {
      totalPatterns: patterns.length,
      byService,
      byApiType,
      totalUsages,
      avgSuccessRate: totalUsages > 0 ? totalSuccesses / totalUsages : 0,
    };
  }

  /**
   * Clear all patterns
   */
  async clearPatterns(): Promise<void> {
    if (!this.config.enabled) {
      return;
    }

    await this.patternStore.clear();
  }

  /**
   * Close the learning engine and storage backend
   * Disposes of embedding generator resources if enabled
   */
  async close(): Promise<void> {
    // Dispose of embedding generator resources
    if (this.embeddingGenerator) {
      await this.embeddingGenerator.dispose();
    }
    await this.patternStore.close();
  }

  /**
   * Generate a unique pattern ID from context
   * @param context - Interaction context
   * @returns Pattern ID
   */
  private generatePatternId(context: InteractionContext): string {
    if (context.apiType === 'rest') {
      const pattern = context.pattern as RestPattern;
      // Use service, method, and path to generate ID
      const path = this.normalizePath(pattern.path);
      return `${context.service}-${pattern.method.toLowerCase()}-${path}`;
    } else {
      const pattern = context.pattern as GraphQLPattern;
      // Extract operation name from query
      const operationName = pattern.operationName || this.extractOperationName(pattern.query);
      return `${context.service}-gql-${operationName}`;
    }
  }

  /**
   * Normalize a REST path for ID generation
   * Replaces dynamic segments with placeholders
   * @param path - Original path
   * @returns Normalized path
   */
  private normalizePath(path: string): string {
    return path
      .replace(/\/\d+/g, '/{id}') // Replace numeric IDs
      .replace(/\{[^}]+\}/g, '{param}') // Normalize all params to {param}
      .replace(/[^a-z0-9-]/gi, '-') // Replace non-alphanumeric with dash
      .replace(/-+/g, '-') // Collapse multiple dashes
      .replace(/^-|-$/g, ''); // Remove leading/trailing dashes
  }

  /**
   * Extract operation name from GraphQL query
   * @param query - GraphQL query string
   * @returns Operation name
   */
  private extractOperationName(query: string): string {
    // Try to extract operation name from query
    const match = query.match(/(?:query|mutation|subscription)\s+(\w+)/);
    if (match) {
      return match[1];
    }

    // Fall back to first field name
    const fieldMatch = query.match(/\{\s*(\w+)/);
    if (fieldMatch) {
      return fieldMatch[1];
    }

    return 'unknown';
  }

  /**
   * Create an APIPattern from an interaction context
   * @param context - Interaction context
   * @param patternId - Generated pattern ID
   * @returns API pattern
   */
  private createPatternFromInteraction(
    context: InteractionContext,
    patternId: string
  ): APIPattern {
    const now = new Date().toISOString();

    return {
      id: patternId,
      name: context.name || this.generatePatternName(context),
      description: context.description || this.generatePatternDescription(context),
      service: context.service,
      apiType: context.apiType,
      pattern: context.pattern,
      tags: context.tags || [],
      metadata: {
        createdAt: now,
        lastUsed: now,
        successCount: context.success ? 1 : 0,
        failureCount: context.success ? 0 : 1,
        avgResponseTime: context.responseTime,
      },
    };
  }

  /**
   * Generate a pattern name from context
   * @param context - Interaction context
   * @returns Generated name
   */
  private generatePatternName(context: InteractionContext): string {
    if (context.apiType === 'rest') {
      const pattern = context.pattern as RestPattern;
      return `${pattern.method} ${pattern.path}`;
    } else {
      const pattern = context.pattern as GraphQLPattern;
      const operationName = pattern.operationName || this.extractOperationName(pattern.query);
      return `GraphQL ${operationName}`;
    }
  }

  /**
   * Generate a pattern description from context
   * @param context - Interaction context
   * @returns Generated description
   */
  private generatePatternDescription(context: InteractionContext): string {
    if (context.apiType === 'rest') {
      const pattern = context.pattern as RestPattern;
      return `${pattern.method} request to ${pattern.path} on ${context.service} service`;
    } else {
      const pattern = context.pattern as GraphQLPattern;
      return `GraphQL query/mutation on ${context.service} service`;
    }
  }

  /**
   * Check if a pattern is worth saving
   * Rejects empty results, error responses, and null data
   * @param context - Interaction context
   * @returns true if pattern should be saved, false otherwise
   */
  private isPatternWorthSaving(context: InteractionContext): boolean {
    // Don't save if no response data
    if (!context.pattern) {
      return false;
    }

    // For REST patterns, check response data
    if (context.apiType === 'rest') {
      const restPattern = context.pattern as RestPattern;

      // Check if response exists in pattern
      const response = (restPattern as any).response;

      // Reject null/undefined
      if (response === null || response === undefined) {
        return false;
      }

      // Reject empty arrays
      if (Array.isArray(response) && response.length === 0) {
        return false;
      }

      // Reject error objects
      if (response.error || response.errors) {
        return false;
      }

      // Reject empty objects (no keys)
      if (typeof response === 'object' && Object.keys(response).length === 0) {
        return false;
      }
    }

    // For GraphQL patterns, check data field
    if (context.apiType === 'graphql') {
      const gqlPattern = context.pattern as GraphQLPattern;
      const response = (gqlPattern as any).response;

      // Reject if no data or errors present
      if (!response || !response.data || response.errors) {
        return false;
      }
    }

    return true;
  }
}
