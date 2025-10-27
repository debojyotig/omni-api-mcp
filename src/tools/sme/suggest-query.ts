/**
 * suggest_query MCP Tool
 *
 * Generates DataDog query suggestions from natural language intent
 * using knowledge base, filter patterns, and use case matching.
 */

import { z } from 'zod';
import { KnowledgeBase, QuerySuggestion, IntentAnalysis } from '../../sme/types.js';
import { QuerySuggester } from '../../sme/suggester.js';

const SuggestQueryInputSchema = z.object({
  service: z.string().describe('Service identifier (e.g., "datadog")'),
  intent: z
    .string()
    .describe('Natural language description of what you want to find or monitor'),
  category: z
    .string()
    .optional()
    .describe(
      'Optional: Filter suggestions by category (e.g., "error_monitoring", "performance")'
    ),
  maxSuggestions: z
    .number()
    .optional()
    .default(5)
    .describe('Maximum number of suggestions to return (default: 5)'),
  minConfidence: z
    .number()
    .optional()
    .default(0.3)
    .describe('Minimum confidence threshold 0-1 (default: 0.3)'),
  includeExamples: z
    .boolean()
    .optional()
    .default(false)
    .describe('Include complete example API requests (default: false)'),
});

type SuggestQueryInput = {
  service: string;
  intent: string;
  category?: string;
  maxSuggestions?: number;
  minConfidence?: number;
  includeExamples?: boolean;
};

interface SuggestQueryOutput {
  success: boolean;
  suggestions?: QuerySuggestion[];
  totalFound: number;
  intent: string;
  intentAnalysis?: IntentAnalysis;
  error?: string;
}

export class SuggestQueryTool {
  private knowledgeBase: KnowledgeBase;
  private suggester: QuerySuggester;

  constructor(knowledgeBase: KnowledgeBase) {
    this.knowledgeBase = knowledgeBase;
    this.suggester = new QuerySuggester(knowledgeBase);
  }

  getDefinition() {
    return {
      name: 'suggest_query',
      description: `Generates intelligent query suggestions from natural language intent using service knowledge base.

**WHEN TO USE:**
- Converting natural language requirements to DataDog queries
- Exploring what queries are possible for a monitoring scenario
- Finding the right syntax for a specific use case
- Getting started with query construction
- Learning query patterns for common monitoring tasks

**WHAT IT RETURNS:**
- success (boolean): Whether suggestion generation succeeded
- suggestions (array): List of query suggestions ranked by confidence
- totalFound (number): Total number of suggestions found
- intent (string): The original intent provided
- intentAnalysis (object): Breakdown of keywords, entities, and query type detected

**HOW TO INTERPRET RESULTS:**
- Suggestions are ranked by confidence (0-1 scale)
- confidence > 0.7: High confidence, ready to use
- confidence 0.5-0.7: Good match, may need minor adjustments
- confidence 0.3-0.5: Moderate match, review carefully
- confidence < 0.3: Low confidence, filtered out by default
- Check filters_used to understand which patterns matched
- Review explanation for what the query does

**SUGGESTION FIELDS:**
- rank: Position in results (1 = best)
- query: The suggested DataDog query
- explanation: Plain English description
- filters_used: Which filter patterns matched
- endpoint: Recommended API endpoint to use
- confidence: Match quality score (0-1)
- use_case_id: Reference to use case if matched
- example_request: Complete API request (if includeExamples=true)

**EXAMPLES:**

Example 1: Error monitoring
\`\`\`json
{
  "service": "datadog",
  "intent": "Find all 500 errors in production API"
}
\`\`\`
Returns:
- Query: "service:api env:production @http.status_code:>=500"
- Explanation: "APM query to find traces with HTTP 500+ errors in production"
- Confidence: 0.85

Example 2: Performance monitoring
\`\`\`json
{
  "service": "datadog",
  "intent": "Show slow database queries over 1 second",
  "includeExamples": true
}
\`\`\`
Returns:
- Query: "service:database @duration:>1000"
- Example request with full API call details

Example 3: With filters
\`\`\`json
{
  "service": "datadog",
  "intent": "Monitor API performance",
  "category": "performance",
  "maxSuggestions": 3,
  "minConfidence": 0.5
}
\`\`\`
Returns: Top 3 performance-related queries with confidence >= 0.5

Example 4: Metrics query
\`\`\`json
{
  "service": "datadog",
  "intent": "Average CPU usage by host"
}
\`\`\`
Returns: Metrics query like "avg:system.cpu.user{*} by {host}"

**INTENT ANALYSIS:**
The tool analyzes your intent to extract:
- keywords: Important terms ("error", "production", "slow")
- entities: Specific values (service names, environments)
- queryType: Whether metrics or APM query is more appropriate

**CONFIDENCE SCORING:**
Confidence is calculated based on:
- Number of keyword matches
- Quality of use case match
- Filter pattern relevance
- Specificity of intent

**TIPS FOR BETTER RESULTS:**
- Be specific: "500 errors in production" > "errors"
- Mention service names: "API service" > "service"
- Include metrics: "slow (>1s)" > "slow"
- Specify environment: "production" vs "staging"
- Use technical terms: "APM traces", "latency", "throughput"

**LIMITATIONS:**
- Cannot validate if metric names exist in your account
- May suggest queries that don't match your infrastructure
- Confidence scores are heuristic, not guaranteed
- Requires comprehensive knowledge base for best results
- Does not learn from your actual data`,
      inputSchema: {
        type: 'object',
        properties: {
          service: {
            type: 'string',
            description: 'Service identifier (e.g., "datadog")',
          },
          intent: {
            type: 'string',
            description:
              'Natural language description of what you want to find or monitor',
          },
          category: {
            type: 'string',
            description:
              'Optional: Filter suggestions by category (e.g., "error_monitoring", "performance")',
          },
          maxSuggestions: {
            type: 'number',
            description: 'Maximum number of suggestions to return (default: 5)',
            default: 5,
          },
          minConfidence: {
            type: 'number',
            description: 'Minimum confidence threshold 0-1 (default: 0.3)',
            default: 0.3,
            minimum: 0,
            maximum: 1,
          },
          includeExamples: {
            type: 'boolean',
            description: 'Include complete example API requests (default: false)',
            default: false,
          },
        },
        required: ['service', 'intent'],
      },
    };
  }

  async execute(input: SuggestQueryInput): Promise<SuggestQueryOutput> {
    try {
      // Validate input
      const validated = SuggestQueryInputSchema.parse(input);

      // Validate service matches knowledge base
      if (validated.service !== this.knowledgeBase.service.id) {
        return {
          success: false,
          totalFound: 0,
          intent: validated.intent,
          error: `Unknown service: ${validated.service}. This tool is configured for ${this.knowledgeBase.service.id}`,
        };
      }

      // Generate suggestions
      const suggestions = this.suggester.suggestQueries(validated.intent, {
        category: validated.category,
        maxSuggestions: validated.maxSuggestions,
        minConfidence: validated.minConfidence,
        includeExamples: validated.includeExamples,
      });

      // Analyze intent
      const intentAnalysis = this.suggester.analyzeIntent(validated.intent);

      return {
        success: true,
        suggestions,
        totalFound: suggestions.length,
        intent: validated.intent,
        intentAnalysis,
      };
    } catch (error: any) {
      return {
        success: false,
        totalFound: 0,
        intent: input.intent,
        error: `Suggestion generation failed: ${error.message}`,
      };
    }
  }
}
