import { z } from 'zod';
import type { ResponseSizeManager } from '../../safety/response-size-manager.js';

/**
 * Input schema for get_response_statistics tool
 */
export const GetResponseStatisticsInputSchema = z.object({
  service: z.string().optional(),
});

export type GetResponseStatisticsInput = z.infer<typeof GetResponseStatisticsInputSchema>;

/**
 * get_response_statistics tool implementation
 * Returns size statistics for API endpoints
 */
export class GetResponseStatisticsTool {
  constructor(private responseSizeManager: ResponseSizeManager) {}

  /**
   * Get tool definition for MCP
   */
  static getDefinition() {
    return {
      name: 'get_response_statistics',
      description: `Get response size statistics for API endpoints tracked by the Response Size Manager.

WHEN TO USE:
- To understand typical response sizes for endpoints
- To investigate which endpoints return large responses
- To verify that size tracking is working
- To get historical data for capacity planning

WHAT IT RETURNS:
- statistics (array): List of endpoint statistics with:
  - endpoint: The endpoint key (service:method:path)
  - averageTokens: Average token count across all calls
  - maxTokens: Maximum token count observed
  - callCount: Number of times this endpoint has been called

HOW TO INTERPRET RESULTS:
- averageTokens gives you the typical response size
- maxTokens shows worst-case scenario
- callCount indicates confidence level (higher = more reliable average)
- Large maxTokens values indicate endpoints that may need optimization

EXAMPLE USAGE:
{
  "service": "datadog"
}

Or get all statistics:
{}

LIMITATIONS:
- Only shows statistics for endpoints that have been called since server started
- Statistics are in-memory only (reset on server restart)
- Maximum 10 historical entries per endpoint`,
      inputSchema: {
        type: 'object',
        properties: {
          service: {
            type: 'string',
            description: 'Filter by service identifier (optional). If not provided, returns stats for all services.',
          },
        },
      },
    };
  }

  /**
   * Execute the tool
   */
  async execute(input: unknown): Promise<any> {
    // Validate input
    const validatedInput = GetResponseStatisticsInputSchema.parse(input);

    // Get all statistics
    const stats = this.responseSizeManager.getStatistics();

    // Filter by service if specified
    let filteredStats: Array<{ endpoint: string; averageTokens: number; maxTokens: number; callCount: number }>;

    if (validatedInput.service) {
      filteredStats = Array.from(stats.entries())
        .filter(([key]) => key.startsWith(`${validatedInput.service}:`))
        .map(([endpoint, value]) => ({
          endpoint,
          averageTokens: value.avg,
          maxTokens: value.max,
          callCount: value.count,
        }));
    } else {
      filteredStats = Array.from(stats.entries()).map(([endpoint, value]) => ({
        endpoint,
        averageTokens: value.avg,
        maxTokens: value.max,
        callCount: value.count,
      }));
    }

    // Sort by average tokens (descending) to show largest responses first
    filteredStats.sort((a, b) => b.averageTokens - a.averageTokens);

    return {
      success: true,
      statistics: filteredStats,
      totalEndpoints: filteredStats.length,
      summary: {
        totalEndpointsTracked: stats.size,
        filteredBy: validatedInput.service || 'all services',
      },
    };
  }
}
