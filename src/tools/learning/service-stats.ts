import { z } from 'zod';
import type { PatternLearningEngine } from '../../engine/pattern-learning.js';
import type { APIPattern } from '../../types/pattern.js';
import type { APIClientManager } from '../../engine/client-manager.js';

/**
 * Input schema for get_service_stats tool
 */
export const GetServiceStatsInputSchema = z.object({
  service: z.string().optional(),
});

export type GetServiceStatsInput = z.infer<typeof GetServiceStatsInputSchema>;

/**
 * Service information for response
 */
export interface ServiceInfo {
  name: string;
  type: 'rest' | 'graphql';
  enabled: boolean;
  baseUrl: string;
  authType?: string;
  description?: string;
}

/**
 * Response format for get_service_stats tool
 */
export interface GetServiceStatsResponse {
  success: boolean;
  service?: string;
  totalServices?: number;
  services?: ServiceInfo[];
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
  constructor(
    private learningEngine: PatternLearningEngine,
    private clientManager: APIClientManager
  ) {}

  /**
   * Get tool definition for MCP
   */
  static getDefinition() {
    return {
      name: 'get_service_stats',
      description: `Gets comprehensive statistics about configured services and learned API patterns.

WHEN TO USE:
- User asks "what services are available" or "what APIs can I access"
- Before calling any API (check which services are configured and enabled)
- When you get SERVICE_NOT_FOUND error (see available services)
- To check service configuration and pattern learning statistics
- To understand what data sources are available

WHAT IT RETURNS:
- success (boolean): Always true (even if no services configured)
- stats (object): Comprehensive statistics including:
  - totalServices: Number of configured services
  - services: Array of service details (name, type, enabled, baseUrl, auth type)
  - patterns: Pattern learning statistics (total saved, by service, recent usage)
  - cache: Cache usage statistics (if applicable)

HOW TO INTERPRET RESULTS:
- services array: Shows all available REST and GraphQL services
- Use service.name field with call_rest_api or call_graphql tools
- enabled=false: Service is configured but disabled (cannot be used)
- service.type: "rest" or "graphql" (determines which tool to use)
- Check baseUrl to understand which external API each service connects to
- patterns.total: Number of learned API patterns available

EXAMPLE USAGE:
{
  "service": "coingecko"
}

Or to get all services:
{}

LIMITATIONS:
- Shows configuration only, not real-time service health
- Does not test connectivity (services may be configured but down)
- Only shows services in services.json configuration file
- Statistics are point-in-time (not continuously updated)`,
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

      // Get service configuration information
      const serviceIds = this.clientManager.listServices();
      const allServiceIds = this.clientManager.listAllServices();

      const services: ServiceInfo[] = allServiceIds.map((serviceId) => {
        const config = this.clientManager.getServiceConfig(serviceId);
        if (!config) {
          return {
            name: serviceId,
            type: 'rest' as const,
            enabled: false,
            baseUrl: '',
          };
        }

        return {
          name: serviceId,
          type: config.type,
          enabled: config.enabled,
          baseUrl: config.baseUrl || '',
          authType: config.auth?.type,
          description: config.description,
        };
      });

      // Prepare response
      const response: GetServiceStatsResponse = {
        success: true,
        totalServices: services.filter((s) => s.enabled).length,
        services,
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
          totalServices: 0,
          services: [],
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
        totalServices: 0,
        services: [],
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
