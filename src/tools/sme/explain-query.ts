/**
 * explain_query MCP Tool
 *
 * Explains DataDog queries in plain English, breaking down filters,
 * operators, and estimating query scope.
 */

import { z } from 'zod';
import { KnowledgeBase, QueryExplanation } from '../../sme/types.js';
import { QuerySuggester } from '../../sme/suggester.js';
import { QueryParser } from '../../sme/query-parser.js';

const ExplainQueryInputSchema = z.object({
  service: z.string().describe('Service identifier (e.g., "datadog")'),
  query: z.string().describe('The query to explain'),
});

type ExplainQueryInput = {
  service: string;
  query: string;
};

interface ExplainQueryOutput {
  success: boolean;
  query: string;
  queryType?: 'metrics' | 'apm' | 'logs';
  explanation?: QueryExplanation;
  error?: string;
}

export class ExplainQueryTool {
  private knowledgeBase: KnowledgeBase;
  private suggester: QuerySuggester;
  private parser: QueryParser;

  constructor(knowledgeBase: KnowledgeBase) {
    this.knowledgeBase = knowledgeBase;
    this.suggester = new QuerySuggester(knowledgeBase);
    this.parser = new QueryParser();
  }

  getDefinition() {
    return {
      name: 'explain_query',
      description: `Explains DataDog queries in plain English, breaking down filters and scope.

**WHEN TO USE:**
- To understand what an existing query does
- To learn query syntax by example
- To verify a query's scope before executing it
- To understand query results
- When debugging unexpected query results

**WHAT IT RETURNS:**
- success (boolean): Whether explanation succeeded
- query (string): The query that was explained
- queryType (string): Detected query type (metrics, apm, logs)
- explanation (object): Detailed breakdown with:
  - explanation: Plain English description
  - filters: Array of filters with type, name, value, operator
  - scope: Description of what data the query targets
  - estimated_volume: Expected result volume (low/medium/high)
  - warnings: Potential issues or inefficiencies

**HOW TO INTERPRET RESULTS:**
- explanation: Read this first for overall understanding
- filters: Shows each condition in the query
- scope: Tells you how broad the query is
- estimated_volume: Helps anticipate response size
- warnings: Red flags to address (broad wildcards, etc.)

**FILTER TYPES:**
- aggregation: Metrics aggregation function (avg, sum, max)
- metric: Metric name being queried
- tag: Tag filter (key:value)
- attribute: APM attribute filter (service, env, @custom)
- operator: Comparison operator (:, :>, :>=, etc.)

**EXAMPLES:**

Example 1: Simple metrics query
\`\`\`json
{
  "service": "datadog",
  "query": "avg:system.cpu.user{*}"
}
\`\`\`
Returns:
- Explanation: "Average CPU user time across all hosts"
- Filters: [{type: "aggregation", value: "avg"}, {type: "metric", value: "system.cpu.user"}]
- Scope: "All hosts (wildcard filter)"
- Volume: "high"
- Warnings: ["Querying all hosts may return large data set"]

Example 2: APM query with filters
\`\`\`json
{
  "service": "datadog",
  "query": "service:api env:production @http.status_code:>=500"
}
\`\`\`
Returns:
- Explanation: "APM traces for 'api' service in production with HTTP status code >= 500"
- Filters: [
    {type: "attribute", name: "service", value: "api"},
    {type: "attribute", name: "env", value: "production"},
    {type: "attribute", name: "http.status_code", operator: ":>=", value: "500"}
  ]
- Scope: "Filtered to specific service and environment"
- Volume: "low"

Example 3: Complex query with OR
\`\`\`json
{
  "service": "datadog",
  "query": "service:api OR service:web env:prod"
}
\`\`\`
Returns:
- Explanation: "APM traces for 'api' OR 'web' services in production environment"
- Filters include OR operator details

**SCOPE ESTIMATES:**
- "All hosts/services" = Very broad, high volume
- "Filtered to specific service/environment" = Moderate scope
- "Highly specific filters" = Narrow scope, low volume

**ESTIMATED VOLUME:**
- "very high": May timeout or return 100k+ results
- "high": Large dataset, 10k-100k results
- "medium": Moderate dataset, 1k-10k results
- "low": Small dataset, <1k results

**USE CASES:**
- Learning: "What does this query do?"
- Verification: "Am I querying the right data?"
- Optimization: "Why is this query slow?"
- Debugging: "Why aren't results what I expected?"
- Documentation: Generate query descriptions

**LIMITATIONS:**
- Cannot verify if metric/attribute names exist in your account
- Estimated volume is heuristic, not actual
- Does not check if query will return data
- Explanation quality depends on query complexity`,
      inputSchema: {
        type: 'object',
        properties: {
          service: {
            type: 'string',
            description: 'Service identifier (e.g., "datadog")',
          },
          query: {
            type: 'string',
            description: 'The query to explain',
          },
        },
        required: ['service', 'query'],
      },
    };
  }

  async execute(input: ExplainQueryInput): Promise<ExplainQueryOutput> {
    try {
      // Validate input
      const validated = ExplainQueryInputSchema.parse(input);

      // Validate service matches knowledge base
      if (validated.service !== this.knowledgeBase.service.id) {
        return {
          success: false,
          query: validated.query,
          error: `Unknown service: ${validated.service}. This tool is configured for ${this.knowledgeBase.service.id}`,
        };
      }

      // Detect query type
      const queryType = this.parser.detectQueryType(validated.query);

      // Generate explanation
      const explanation = this.suggester.explainQuery(validated.query);

      return {
        success: true,
        query: validated.query,
        queryType,
        explanation,
      };
    } catch (error: any) {
      return {
        success: false,
        query: input.query,
        error: `Query explanation failed: ${error.message}`,
      };
    }
  }
}
