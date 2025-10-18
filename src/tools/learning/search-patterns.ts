import { z } from 'zod';
import type { PatternLearningEngine } from '../../engine/pattern-learning.js';
import type { APIPattern } from '../../types/pattern.js';
import type { ScoredPattern } from '../../engine/pattern-matcher.js';

/**
 * Input schema for search_learned_patterns tool
 */
export const SearchLearnedPatternsInputSchema = z.object({
  query: z.string().optional(),
  service: z.string().optional(),
  apiType: z.enum(['rest', 'graphql']).optional(),
  tags: z.array(z.string()).optional(),
  limit: z.number().int().positive().max(100).optional(),
});

export type SearchLearnedPatternsInput = z.infer<typeof SearchLearnedPatternsInputSchema>;

/**
 * Response format for search_learned_patterns tool
 */
export interface SearchLearnedPatternsResponse {
  success: boolean;
  patterns: APIPattern[];
  total: number;
  suggestions?: {
    scored: Array<{
      pattern: APIPattern;
      score: number;
      matchReasons: string[];
    }>;
    topMatch?: APIPattern;
  };
  error?: {
    message: string;
    code: string;
    details?: any;
  };
}

/**
 * search_learned_patterns tool implementation
 * Searches for previously learned API patterns with intelligent matching
 */
export class SearchLearnedPatternsTool {
  constructor(private learningEngine: PatternLearningEngine) {}

  /**
   * Get tool definition for MCP
   */
  static getDefinition() {
    return {
      name: 'search_learned_patterns',
      description:
        'Searches for previously learned API patterns with intelligent matching and ranking. ' +
        'Provides suggestions based on service, tags, or text search with relevance scores. ' +
        'Use this to find successful API patterns that match your current needs.',
      inputSchema: {
        type: 'object',
        properties: {
          query: {
            type: 'string',
            description: 'Text search query (searches pattern names and descriptions)',
          },
          service: {
            type: 'string',
            description: 'Filter by service identifier (e.g., "orders", "catalog")',
          },
          apiType: {
            type: 'string',
            enum: ['rest', 'graphql'],
            description: 'Filter by API type',
          },
          tags: {
            type: 'array',
            items: { type: 'string' },
            description: 'Filter by tags (matches patterns with any of these tags)',
          },
          limit: {
            type: 'number',
            description: 'Maximum number of results to return (default: 10, max: 100)',
          },
        },
      },
    };
  }

  /**
   * Execute the tool
   */
  async execute(input: unknown): Promise<SearchLearnedPatternsResponse> {
    try {
      // Validate input
      const validated = SearchLearnedPatternsInputSchema.parse(input);

      // Determine if we should use intelligent suggestions or basic search
      const useIntelligentSearch =
        validated.query ||
        validated.service ||
        validated.apiType ||
        (validated.tags && validated.tags.length > 0);

      if (useIntelligentSearch) {
        // Use intelligent pattern matching with scores
        return await this.intelligentSearch(validated);
      } else {
        // Return top patterns by quality
        return await this.getTopPatterns(validated.limit);
      }
    } catch (error) {
      if (error instanceof z.ZodError) {
        return {
          success: false,
          patterns: [],
          total: 0,
          error: {
            message: 'Invalid input',
            code: 'VALIDATION_ERROR',
            details: error.errors,
          },
        };
      }

      return {
        success: false,
        patterns: [],
        total: 0,
        error: {
          message: error instanceof Error ? error.message : 'Unknown error',
          code: 'SEARCH_ERROR',
        },
      };
    }
  }

  /**
   * Perform intelligent pattern search with scoring
   */
  private async intelligentSearch(
    input: SearchLearnedPatternsInput
  ): Promise<SearchLearnedPatternsResponse> {
    const scoredPatterns = await this.learningEngine.suggestPatterns({
      service: input.service,
      apiType: input.apiType,
      tags: input.tags,
      searchText: input.query,
      limit: input.limit || 10,
    });

    const patterns = scoredPatterns.map((sp) => sp.pattern);
    const topMatch = scoredPatterns.length > 0 ? scoredPatterns[0].pattern : undefined;

    return {
      success: true,
      patterns,
      total: patterns.length,
      suggestions: {
        scored: scoredPatterns,
        topMatch,
      },
    };
  }

  /**
   * Get top patterns by quality when no search criteria
   */
  private async getTopPatterns(limit?: number): Promise<SearchLearnedPatternsResponse> {
    const scoredPatterns = await this.learningEngine.suggestPatterns({
      limit: limit || 10,
    });

    const patterns = scoredPatterns.map((sp) => sp.pattern);

    return {
      success: true,
      patterns,
      total: patterns.length,
    };
  }
}
