/**
 * discover_datasets MCP tool
 * Discovers all available datasets/services with their capabilities and metadata
 */

import { z } from 'zod';
import type { ServiceCatalog } from '../../services/service-catalog.js';
import type { DiscoverDatasetsResponse, DiscoverDatasetsOptions } from '../../types/dataset.js';

/**
 * Input schema for discover_datasets tool
 */
export const DiscoverDatasetsInputSchema = z.object({
  category: z.string().optional().describe('Optional: Filter by category (monitoring, code, payments, etc.)'),
  tags: z.array(z.string()).optional().describe('Optional: Filter by tags (any match)'),
  includeExamples: z.boolean().optional().describe('Include example queries (default: false)'),
  includeDataModel: z.boolean().optional().describe('Include data model information (default: false)'),
});

export type DiscoverDatasetsInput = z.infer<typeof DiscoverDatasetsInputSchema>;

/**
 * discover_datasets tool implementation
 * Uses ServiceCatalog to discover available datasets
 */
export class DiscoverDatasetsTool {
  constructor(private catalog: ServiceCatalog) {}

  /**
   * Get tool definition for MCP
   */
  static getDefinition() {
    return {
      name: 'discover_datasets',
      description: `Discover all available datasets/services with their capabilities and metadata.

WHEN TO USE:
- User asks "what services are available" or "what APIs can I access"
- Before starting an investigation (discover available data sources)
- To understand service capabilities (query, mutate, aggregate, etc.)
- To find services by category or tags
- When building queries (check what data sources support your needs)

WHAT IT RETURNS:
- success (boolean): Whether discovery succeeded
- total (number): Total number of datasets found
- datasets (array): List of dataset information with:
  - id: Service identifier
  - name: Human-readable name
  - description: Service description
  - type: "rest" or "graphql"
  - capabilities: {query, mutate, aggregate, stream, search}
  - tags: Array of tags for categorization
  - category: Primary category (monitoring, code, payments, etc.)
  - status: "available" | "degraded" | "unavailable"
  - baseUrl: API base URL
  - authType: Authentication type required

HOW TO INTERPRET RESULTS:
- Use datasets[].id with call_rest_api or call_graphql tools
- Check capabilities to see what operations are supported
- Filter by category or tags to find relevant services
- status="available": Service is ready to use
- status="unavailable": Service is disabled or down

EXAMPLE USAGE:

1. Discover all services:
{
}

2. Find monitoring services:
{
  "category": "monitoring"
}

3. Find services with specific tags:
{
  "tags": ["metrics", "apm"]
}

4. Get detailed information with examples:
{
  "includeExamples": true,
  "includeDataModel": true
}

LIMITATIONS:
- Returns configuration only (not real-time health)
- For health status, use get_system_health tool
- For pattern statistics, use get_service_stats tool
- Response size optimized (< 10k tokens for 30+ services)`,
      inputSchema: {
        type: 'object',
        properties: {
          category: {
            type: 'string',
            description: 'Optional: Filter by category (monitoring, code, payments, etc.)',
          },
          tags: {
            type: 'array',
            items: { type: 'string' },
            description: 'Optional: Filter by tags (any match)',
          },
          includeExamples: {
            type: 'boolean',
            description: 'Include example queries (default: false)',
          },
          includeDataModel: {
            type: 'boolean',
            description: 'Include data model information (default: false)',
          },
        },
      },
    };
  }

  /**
   * Execute the tool
   */
  async execute(input: unknown): Promise<DiscoverDatasetsResponse> {
    try {
      // Validate input
      const validated = DiscoverDatasetsInputSchema.parse(input);

      // Build discovery options (only include defined fields)
      const options: DiscoverDatasetsOptions = {};

      if (validated.category !== undefined) {
        options.category = validated.category;
      }
      if (validated.tags !== undefined) {
        options.tags = validated.tags;
      }
      if (validated.includeExamples !== undefined) {
        options.includeExamples = validated.includeExamples;
      }
      if (validated.includeDataModel !== undefined) {
        options.includeDataModel = validated.includeDataModel;
      }

      // Discover datasets using catalog
      const datasets = this.catalog.discover(options);

      // Serialize dates to ISO strings for JSON compatibility
      const serializedDatasets = datasets.map((dataset) => ({
        ...dataset,
        lastChecked: dataset.lastChecked.toISOString(),
      }));

      return {
        success: true,
        total: datasets.length,
        datasets: serializedDatasets as any,
      };
    } catch (error) {
      // Handle validation errors
      if (error instanceof z.ZodError) {
        return {
          success: false,
          total: 0,
          datasets: [],
          error: {
            message: 'Invalid input parameters',
            code: 'VALIDATION_ERROR',
            details: error.errors,
          },
        };
      }

      // Handle other errors
      return {
        success: false,
        total: 0,
        datasets: [],
        error: {
          message: error instanceof Error ? error.message : 'Unknown error during discovery',
          code: 'DISCOVERY_ERROR',
          details: error instanceof Error ? error.stack : undefined,
        },
      };
    }
  }
}
