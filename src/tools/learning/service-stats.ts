import { z } from 'zod';
import type { PatternLearningEngine } from '../../engine/pattern-learning.js';
import type { APIPattern } from '../../types/pattern.js';

/**
 * Input schema for get_service_stats tool
 */
export const GetServiceStatsInputSchema = z.object({
  service: z.string().optional(),
});

export type GetServiceStatsInput = z.infer<typeof GetServiceStatsInputSchema>;

/**
 * Response format for get_service_stats tool
 */
export interface GetServiceStatsResponse {
  success: boolean;
  service?: string;
  stats: {
    totalPatterns: number;
    byService: Record<string, number>;
    byApiType: Record<string, number>;
    totalUsages: number;
    avgSuccessRate: number;
  };
  topPatterns?: Array<{
    id: string;
    name: string;
    service: string;
    apiType: string;
    successRate: number;
    usageCount: number;
    avgResponseTime: number;
  }>;
  servicePatterns?: APIPattern[];
  error?: {
    message: string;
    code: string;
    details?: any;
  };
}

/**
 * get_service_stats tool implementation
 * Gets statistics and health information for patterns
 */
export class GetServiceStatsTool {
  constructor(private learningEngine: PatternLearningEngine) {}

  /**
   * Get tool definition for MCP
   */
  static getDefinition() {
    return {
      name: 'get_service_stats',
      description:
        'Gets statistics about learned patterns including total patterns, usage metrics, success rates, ' +
        'and top patterns by quality. Can be filtered by service to get service-specific stats. ' +
        'Use this to monitor pattern learning effectiveness and identify most reliable patterns.',
      inputSchema: {
        type: 'object',
        properties: {
          service: {
            type: 'string',
            description:
              'Optional: Service identifier to get stats for. Omit to get global stats across all services.',
          },
        },
      },
    };
  }

  /**
   * Execute the tool
   */
  async execute(input: unknown): Promise<GetServiceStatsResponse> {
    try {
      // Validate input
      const validated = GetServiceStatsInputSchema.parse(input);

      // Get statistics
      const stats = await this.learningEngine.getStatistics();

      // Prepare response
      const response: GetServiceStatsResponse = {
        success: true,
        stats,
      };

      // If service specified, get service-specific data
      if (validated.service) {
        response.service = validated.service;
        response.servicePatterns = await this.learningEngine.getPatternsByService(
          validated.service
        );

        // Get top patterns for this service
        const serviceSuggestions = await this.learningEngine.suggestPatterns({
          service: validated.service,
          limit: 10,
        });

        response.topPatterns = serviceSuggestions.map((sp) => {
          const successRate =
            sp.pattern.metadata.successCount /
            (sp.pattern.metadata.successCount + sp.pattern.metadata.failureCount || 1);

          return {
            id: sp.pattern.id,
            name: sp.pattern.name,
            service: sp.pattern.service,
            apiType: sp.pattern.apiType,
            successRate,
            usageCount: sp.pattern.metadata.successCount + sp.pattern.metadata.failureCount,
            avgResponseTime: sp.pattern.metadata.avgResponseTime,
          };
        });
      } else {
        // Global stats - get overall top patterns
        const topSuggestions = await this.learningEngine.suggestPatterns({
          limit: 10,
        });

        response.topPatterns = topSuggestions.map((sp) => {
          const successRate =
            sp.pattern.metadata.successCount /
            (sp.pattern.metadata.successCount + sp.pattern.metadata.failureCount || 1);

          return {
            id: sp.pattern.id,
            name: sp.pattern.name,
            service: sp.pattern.service,
            apiType: sp.pattern.apiType,
            successRate,
            usageCount: sp.pattern.metadata.successCount + sp.pattern.metadata.failureCount,
            avgResponseTime: sp.pattern.metadata.avgResponseTime,
          };
        });
      }

      return response;
    } catch (error) {
      if (error instanceof z.ZodError) {
        return {
          success: false,
          stats: {
            totalPatterns: 0,
            byService: {},
            byApiType: {},
            totalUsages: 0,
            avgSuccessRate: 0,
          },
          error: {
            message: 'Invalid input',
            code: 'VALIDATION_ERROR',
            details: error.errors,
          },
        };
      }

      return {
        success: false,
        stats: {
          totalPatterns: 0,
          byService: {},
          byApiType: {},
          totalUsages: 0,
          avgSuccessRate: 0,
        },
        error: {
          message: error instanceof Error ? error.message : 'Unknown error',
          code: 'STATS_ERROR',
        },
      };
    }
  }
}
