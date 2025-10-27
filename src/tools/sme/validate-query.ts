/**
 * validate_query MCP Tool
 *
 * Validates DataDog queries (metrics or APM) against service knowledge base
 * with automatic error correction and helpful suggestions.
 */

import { z } from 'zod';
import { KnowledgeBase } from '../../sme/types.js';
import { QueryValidator } from '../../sme/validator.js';

const ValidateQueryInputSchema = z.object({
  service: z.string().describe('Service identifier (e.g., "datadog")'),
  query: z.string().describe('The query to validate'),
  queryType: z
    .enum(['metrics', 'apm', 'logs'])
    .describe('Type of query to validate'),
});

type ValidateQueryInput = z.infer<typeof ValidateQueryInputSchema>;

interface ValidateQueryOutput {
  success: boolean;
  valid: boolean;
  errors: Array<{
    field: string;
    error: string;
    suggestion: string;
    correctedValue?: string;
    severity: 'critical' | 'warning' | 'info';
    position?: number;
  }>;
  warnings: Array<{
    field: string;
    error: string;
    suggestion: string;
    severity: 'critical' | 'warning' | 'info';
  }>;
  correctedQuery?: string;
  queryType?: 'metrics' | 'apm' | 'logs';
  error?: string;
}

export class ValidateQueryTool {
  private knowledgeBase: KnowledgeBase;
  private validator: QueryValidator;

  constructor(knowledgeBase: KnowledgeBase) {
    this.knowledgeBase = knowledgeBase;
    this.validator = new QueryValidator(knowledgeBase);
  }

  getDefinition() {
    return {
      name: 'validate_query',
      description: `Validates DataDog queries against service knowledge base with automatic error correction.

**WHEN TO USE:**
- Before executing a query to ensure it's syntactically correct
- When a query returns unexpected results or errors
- To get automatic corrections for common syntax mistakes
- To verify aggregation functions, operators, and attribute syntax

**WHAT IT RETURNS:**
- success (boolean): Whether validation completed successfully
- valid (boolean): Whether the query is valid
- errors (array): List of validation errors with suggestions
- warnings (array): Non-critical issues that should be reviewed
- correctedQuery (string): Auto-corrected version of the query (if errors found)
- queryType (string): Detected or confirmed query type

**HOW TO INTERPRET RESULTS:**
- valid=true: Query is correct, safe to execute
- valid=false with correctedQuery: Use correctedQuery instead
- errors with severity="critical": Must be fixed before execution
- errors with severity="warning": Query may work but could be improved
- Check each error's suggestion field for specific fix recommendations

**COMMON ERRORS DETECTED:**
- Invalid aggregation functions (e.g., "invalid_agg" → suggests "avg", "sum", etc.)
- Missing @ prefix for custom attributes (e.g., "http.status_code:500" → "@http.status_code:500")
- Invalid operators (e.g., "=" → ":", "=>" → ":>=")
- Malformed tag filters
- Invalid comparison operators

**EXAMPLES:**

Example 1: Valid metrics query
\`\`\`json
{
  "service": "datadog",
  "query": "avg:system.cpu.user{*}",
  "queryType": "metrics"
}
\`\`\`
Returns: { valid: true, errors: [] }

Example 2: Invalid query with auto-correction
\`\`\`json
{
  "service": "datadog",
  "query": "service:api http.status_code:500",
  "queryType": "apm"
}
\`\`\`
Returns: {
  valid: false,
  correctedQuery: "service:api @http.status_code:500",
  errors: [{
    field: "http.status_code",
    error: "Missing @ prefix",
    suggestion: "Add @ prefix for custom attributes"
  }]
}

Example 3: Multiple errors
\`\`\`json
{
  "service": "datadog",
  "query": "service=api http.status_code=>500",
  "queryType": "apm"
}
\`\`\`
Returns: {
  valid: false,
  correctedQuery: "service:api @http.status_code:>=500",
  errors: [
    { field: "operator", error: "Invalid operator '='", suggestion: "Use ':' for equality" },
    { field: "operator", error: "Invalid operator '=>'", suggestion: "Use ':>=' for comparison" },
    { field: "http.status_code", error: "Missing @ prefix", suggestion: "Add @ prefix" }
  ]
}

**LIMITATIONS:**
- Only validates syntax, not semantic correctness (e.g., metric existence)
- Cannot validate if metric names exist in your account
- Does not check if tag keys are valid for your infrastructure
- Requires service knowledge base to be loaded`,
      inputSchema: {
        type: 'object',
        properties: {
          service: {
            type: 'string',
            description: 'Service identifier (e.g., "datadog")',
          },
          query: {
            type: 'string',
            description: 'The query to validate',
          },
          queryType: {
            type: 'string',
            enum: ['metrics', 'apm', 'logs'],
            description: 'Type of query to validate',
          },
        },
        required: ['service', 'query', 'queryType'],
      },
    };
  }

  async execute(input: ValidateQueryInput): Promise<ValidateQueryOutput> {
    try {
      // Validate input
      const validated = ValidateQueryInputSchema.parse(input);

      // Validate service matches knowledge base
      if (validated.service !== this.knowledgeBase.service.id) {
        return {
          success: false,
          valid: false,
          errors: [],
          warnings: [],
          error: `Unknown service: ${validated.service}. This tool is configured for ${this.knowledgeBase.service.id}`,
        };
      }

      // Validate query based on type
      let result;
      if (validated.queryType === 'metrics') {
        result = this.validator.validateMetricsQuery(validated.query);
      } else if (validated.queryType === 'apm') {
        result = this.validator.validateApmQuery(validated.query);
      } else {
        // logs type - not yet implemented
        return {
          success: false,
          valid: false,
          errors: [],
          warnings: [],
          error: `Query type '${validated.queryType}' is not yet supported. Supported types: metrics, apm`,
        };
      }

      return {
        success: true,
        valid: result.valid,
        errors: result.errors,
        warnings: result.warnings,
        correctedQuery: result.correctedQuery,
        queryType: result.queryType,
      };
    } catch (error: any) {
      return {
        success: false,
        valid: false,
        errors: [],
        warnings: [],
        error: `Validation failed: ${error.message}`,
      };
    }
  }
}
