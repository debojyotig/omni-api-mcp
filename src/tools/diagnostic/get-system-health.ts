import { z } from 'zod';
import type { HealthChecker, SystemHealthReport } from '../../engine/health-checker.js';

/**
 * Input schema for get_system_health tool
 */
export const GetSystemHealthInputSchema = z.object({
  includeServiceCheck: z
    .boolean()
    .optional()
    .describe('Whether to perform health checks on configured services (default: true)'),
  timeout: z
    .number()
    .positive()
    .optional()
    .describe('Timeout for service health checks in milliseconds (default: 5000)'),
});

export type GetSystemHealthInput = z.infer<typeof GetSystemHealthInputSchema>;

/**
 * Response format for get_system_health tool
 */
export interface GetSystemHealthResponse {
  success: boolean;
  health?: SystemHealthReport;
  error?: {
    message: string;
    code: string;
    details?: any;
  };
}

/**
 * get_system_health tool implementation
 * Provides comprehensive health status for the MCP server and all components
 */
export class GetSystemHealthTool {
  constructor(private healthChecker: HealthChecker) {}

  /**
   * Get tool definition for MCP
   */
  static getDefinition() {
    return {
      name: 'get_system_health',
      description: `Gets comprehensive health status of the MCP server including services, cache, and pattern learning.

WHEN TO USE:
- Before making critical API calls (check if services are available)
- After experiencing errors (diagnose system state)
- To understand system capacity (cache size, pattern count)
- When troubleshooting performance issues (check latencies)
- To proactively inform users of service outages
- At the start of a workflow (ensure all required services are up)

WHAT IT RETURNS:
- success (boolean): Whether health check completed successfully
- health (object): Complete health report containing:
  - status: "healthy" | "degraded" | "down" (overall system status)
  - timestamp: When the health check was performed
  - services: Per-service health with latency and status
  - cacheStats: Cache statistics (entries, size)
  - patternLearning: Pattern statistics (total patterns, usage, success rate)
  - uptime: Server uptime in milliseconds

HOW TO INTERPRET RESULTS:
- status="healthy": All services operational, proceed normally
- status="degraded": Some services slow/down, may need fallbacks
- status="down": Critical services unavailable, inform user
- services[x].status="up": Service is responsive
- services[x].status="degraded": Service is slow (>80% of timeout)
- services[x].status="down": Service is unreachable
- services[x].latency: Response time in ms (higher = slower)
- cacheStats.entries: Number of cached items (higher = better performance)
- patternLearning.totalPatterns: Learned patterns available for reuse
- patternLearning.avgSuccessRate: Success rate of learned patterns (0.0-1.0)

EXAMPLE USAGE:
Check full health with service pings:
{
  "includeServiceCheck": true,
  "timeout": 5000
}

Quick health check without service pings:
{
  "includeServiceCheck": false
}

LIMITATIONS:
- Service health checks add latency (5-10 seconds for multiple services)
- Lightweight health endpoints may not reflect full service health
- Does not check authentication credentials (only connectivity)
- Cache stats reflect current state only (no historical data)
- Pattern learning stats are aggregated (not real-time per pattern)`,
      inputSchema: {
        type: 'object',
        properties: {
          includeServiceCheck: {
            type: 'boolean',
            description: 'Whether to perform health checks on configured services (default: true)',
          },
          timeout: {
            type: 'number',
            description: 'Timeout for service health checks in milliseconds (default: 5000)',
          },
        },
      },
    };
  }

  /**
   * Execute the tool
   */
  async execute(input: unknown): Promise<GetSystemHealthResponse> {
    try {
      // Validate input
      const validated = GetSystemHealthInputSchema.parse(input);

      // Configure health checker based on input
      const originalConfig = { ...this.healthChecker['config'] };
      if (validated.includeServiceCheck !== undefined) {
        this.healthChecker['config'].includeServiceCheck = validated.includeServiceCheck;
      }
      if (validated.timeout !== undefined) {
        this.healthChecker['config'].serviceTimeout = validated.timeout;
      }

      // Perform health check
      const health = await this.healthChecker.check();

      // Restore original configuration
      this.healthChecker['config'] = originalConfig;

      return {
        success: true,
        health,
      };
    } catch (error) {
      if (error instanceof z.ZodError) {
        return {
          success: false,
          error: {
            message: 'Invalid input parameters',
            code: 'VALIDATION_ERROR',
            details: error.errors,
          },
        };
      }

      return {
        success: false,
        error: {
          message: error instanceof Error ? error.message : 'Unknown error during health check',
          code: 'HEALTH_CHECK_ERROR',
          details: error instanceof Error ? error.stack : undefined,
        },
      };
    }
  }
}
