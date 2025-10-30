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

**IMPORTANT USAGE:**
- **USE THE RETURNED QUERY DIRECTLY** - Do NOT explore or try alternative endpoints
- **HIGH CONFIDENCE (>0.8)**: Use the query immediately with call_rest_api/call_graphql
- **MEDIUM CONFIDENCE (0.5-0.8)**: Review the explanation, then use the query
- **LOW CONFIDENCE (<0.5)**: Check alternatives or ask user to clarify intent
- **DO NOT use explore_rest_patterns** for services with templates (DataDog, GitHub, Stripe)

**For Multi-Entity Investigation:**
If you need to query multiple entity types (e.g., traces + monitors + metrics):
1. Call build_query SEPARATELY for each entity type
2. Use the returned queries directly (one call_rest_api per entity)
3. Then correlate results using summarize_multi_api_results

Example: To investigate an incident in DataDog:
- build_query("Find traces for service X") → call_rest_api with returned query
- build_query("Find monitors for service X") → call_rest_api with returned query
- build_query("Get metrics for service X") → call_rest_api with returned query
- summarize_multi_api_results to correlate all data

**Key Features:**
- Auto-detects target service from intent (DataDog, GitHub, Stripe, etc.)
- Translates to service-specific query format
- Returns confidence score indicating query accuracy
- Suggests alternatives for ambiguous intents
- Supports complex queries with filters, time ranges, and aggregations

**Intent Patterns Supported:**
- Error monitoring: "Find 500 errors in production", "Count errors by service"
- Performance: "Show slow requests", "Average latency for auth service"
- APM/Traces: "Find traces for service X", "Show spans with errors"
- Monitors: "Get monitor status", "Find triggered monitors"
- Metrics: "Query CPU usage", "Get memory metrics for service X"
- Infrastructure: "Check kubernetes pods", "Get database metrics"
- GitHub: "List open issues", "Show commits from last week"
- Stripe: "Find failed charges", "List unpaid invoices"

**Example Intents:**
- "Find all 500 errors in production API from the last 24 hours"
- "Count errors in staging from last week"
- "Show top 10 slow requests in auth service"
- "Find traces for mcu-claims-aggregate-api service"
- "Get monitor status for production environment"
- "Query CPU metrics for kubernetes pods"
- "List open issues in my repository"
- "Find failed charges from last month"

**Output:**
Returns a structured query that can be directly passed to call_rest_api or call_graphql, along with:
- Confidence score (0-1) indicating query accuracy
- Human-readable explanation of what the query does
- Alternative interpretations (if confidence < 0.8)
- **IMPORTANT**: The restQuery or graphqlQuery field contains the COMPLETE, READY-TO-USE query

**Use Cases:**
- Rapid investigation query building
- Natural language to API query translation
- Multi-service investigation workflows
- Query template discovery

**Related Tools:**
- call_rest_api: Execute the generated REST query
- call_graphql: Execute the generated GraphQL query
- summarize_multi_api_results: Correlate results from multiple queries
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

      // Add usage instructions based on confidence
      let usageInstructions = '';
      if (response.confidence >= 0.8) {
        usageInstructions = `\n\n✅ HIGH CONFIDENCE (${response.confidence.toFixed(2)})\n` +
          `→ USE THIS QUERY DIRECTLY with call_rest_api or call_graphql\n` +
          `→ DO NOT explore or try alternative endpoints\n` +
          `→ Pass the ${response.queryType === 'rest' ? 'restQuery' : 'graphqlQuery'} object directly to the API call`;
      } else if (response.confidence >= 0.5) {
        usageInstructions = `\n\n⚠️ MEDIUM CONFIDENCE (${response.confidence.toFixed(2)})\n` +
          `→ Review the explanation below, then use the query\n` +
          `→ Pass the ${response.queryType === 'rest' ? 'restQuery' : 'graphqlQuery'} object to call_rest_api/call_graphql`;
      } else {
        usageInstructions = `\n\n❌ LOW CONFIDENCE (${response.confidence.toFixed(2)})\n` +
          `→ Check alternatives below or ask user to clarify intent\n` +
          `→ If alternatives exist, try one of them`;
      }

      // Format response with instructions
      const formattedResponse = {
        ...response,
        _instructions: usageInstructions.trim()
      };

      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify(formattedResponse, null, 2)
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
