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
 * Focused on pattern learning statistics only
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
 * Gets pattern learning statistics (use discover_datasets for service catalog)
 */
export class GetServiceStatsTool {
  constructor(private learningEngine: PatternLearningEngine) {}

  /**
   * Get tool definition for MCP
   */
  static getDefinition() {
    return {
      name: 'get_service_stats',
      description: `Gets pattern learning statistics showing which API patterns have been learned and their success rates.

WHEN TO USE:
- To check pattern learning statistics (how many patterns saved, success rates)
- To see top performing API patterns
- To understand which services have learned patterns
- To get service-specific pattern statistics
- When deciding whether to use a learned pattern vs exploring new endpoints

WHAT IT RETURNS:
- success (boolean): Whether stats retrieval succeeded
- stats (object): Pattern learning statistics including:
  - totalPatterns: Total number of learned patterns
  - byService: Pattern count per service
  - byApiType: Pattern count by type (REST/GraphQL)
  - totalUsages: Total times patterns have been used
  - avgSuccessRate: Average success rate across all patterns
- topPatterns: Array of top performing patterns with success rates

HOW TO INTERPRET RESULTS:
- Use topPatterns to find proven API call patterns
- High usageCount indicates frequently used patterns
- High successRate indicates reliable patterns
- Use search_learned_patterns to find specific patterns by criteria
- Use discover_datasets to see available services (not this tool)

COMPLEMENTARY TOOLS:
- discover_datasets: Get service catalog with capabilities
- search_learned_patterns: Find patterns by service/tags/query
- get_system_health: Check real-time service health

EXAMPLE USAGE:

Get global pattern statistics:
{}

Get patterns for specific service:
{
  "service": "datadog"
}

LIMITATIONS:
- Only shows learned patterns (not all possible API calls)
- Statistics are based on historical usage
- Does not show service catalog (use discover_datasets instead)
- Pattern success rates may be outdated if API changed`,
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

      // Get pattern learning statistics
      const stats = await this.learningEngine.getStatistics();

      // Prepare response with pattern statistics only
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
