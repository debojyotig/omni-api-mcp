/**
 * build_query MCP Tool
 *
 * MCP tool that exposes the QueryBuilder functionality to translate
 * natural language investigation intents into service-specific API queries.
 */

import { z } from 'zod';
import { QueryBuilder } from '../../query-builder/query-builder.js';
import type { ServiceCatalog } from '../../services/service-catalog.js';

// Input validation schema
const BuildQueryInputSchema = z.object({
  intent: z.string().min(1).describe('Natural language description of what to query'),
  targetService: z.string().optional().describe('Optional: Target service ID (auto-detected if not provided)'),
  context: z.object({
    timeRange: z.string().optional(),
    environment: z.string().optional(),
    filters: z.record(z.any()).optional()
  }).optional().describe('Optional: Additional context (time range, environment, filters)')
});

type BuildQueryInput = z.infer<typeof BuildQueryInputSchema>;

export class BuildQueryTool {
  private queryBuilder: QueryBuilder;

  constructor(serviceCatalog: ServiceCatalog) {
    this.queryBuilder = new QueryBuilder(serviceCatalog);
  }

  /**
   * Get tool definition for MCP registration
   */
  static getDefinition() {
    return {
      name: 'build_query',
      description: `Build service-specific API query from natural language intent.

This tool translates natural language investigation intents (e.g., "Find all 500 errors in production API from the last 24 hours") into service-specific API queries that can be executed with call_rest_api or call_graphql.

**Key Features:**
- Auto-detects target service from intent (DataDog, GitHub, Stripe, etc.)
- Translates to service-specific query format
- Returns confidence score indicating query accuracy
- Suggests alternatives for ambiguous intents
- Supports complex queries with filters, time ranges, and aggregations

**Intent Patterns Supported:**
- Error monitoring: "Find 500 errors in production", "Count errors by service"
- Performance: "Show slow requests", "Average latency for auth service"
- GitHub: "List open issues", "Show commits from last week"
- Stripe: "Find failed charges", "List unpaid invoices"

**Example Intents:**
- "Find all 500 errors in production API from the last 24 hours"
- "Count errors in staging from last week"
- "Show top 10 slow requests in auth service"
- "List open issues in my repository"
- "Find failed charges from last month"

**Output:**
Returns a structured query that can be directly passed to call_rest_api or call_graphql, along with:
- Confidence score (0-1) indicating query accuracy
- Human-readable explanation of what the query does
- Alternative interpretations (if confidence < 0.8)

**Use Cases:**
- Rapid investigation query building
- Natural language to API query translation
- Multi-service investigation workflows
- Query template discovery

**Related Tools:**
- call_rest_api: Execute the generated REST query
- call_graphql: Execute the generated GraphQL query
- discover_datasets: Find available services and capabilities`,
      inputSchema: {
        type: 'object',
        properties: {
          intent: {
            type: 'string',
            description: 'Natural language description of what to query (e.g., "Find 500 errors in production")'
          },
          targetService: {
            type: 'string',
            description: 'Optional: Target service ID (e.g., "datadog", "github", "stripe"). Auto-detected if not provided.'
          },
          context: {
            type: 'object',
            description: 'Optional: Additional context',
            properties: {
              timeRange: {
                type: 'string',
                description: 'Time range (e.g., "last 24 hours"). Extracted from intent if not provided.'
              },
              environment: {
                type: 'string',
                description: 'Environment (e.g., "production", "staging"). Extracted from intent if not provided.'
              },
              filters: {
                type: 'object',
                description: 'Additional filters as key-value pairs'
              }
            }
          }
        },
        required: ['intent']
      }
    };
  }

  /**
   * Execute the tool
   */
  async execute(input: unknown) {
    try {
      // Validate input
      const validated = BuildQueryInputSchema.parse(input);

      // Build query
      const response = await this.queryBuilder.buildQuery(validated);

      // Format response
      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify(response, null, 2)
          }
        ]
      };
    } catch (error) {
      // Handle validation errors
      if (error instanceof z.ZodError) {
        return {
          content: [
            {
              type: 'text',
              text: `Invalid input: ${error.errors.map(e => e.message).join(', ')}`
            }
          ],
          isError: true
        };
      }

      // Handle other errors
      const errorMessage = error instanceof Error ? error.message : String(error);
      return {
        content: [
          {
            type: 'text',
            text: `Error building query: ${errorMessage}`
          }
        ],
        isError: true
      };
    }
  }
}
