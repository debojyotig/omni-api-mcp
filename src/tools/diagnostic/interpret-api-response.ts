/**
 * interpret_api_response MCP Tool
 *
 * Provides structured interpretation of API responses to help AI agents
 * extract meaning, identify anomalies, and determine next steps.
 */

import { z } from 'zod';
import { ResponseInterpreter, type InterpretationResult } from '../../engine/response-interpreter.js';

/**
 * Input schema
 */
export const InterpretApiResponseInputSchema = z.object({
  response: z.any().describe('The API response to interpret'),
  intent: z.string().optional().describe('The intended purpose of the API call'),
  schema: z.any().optional().describe('Optional JSON schema to validate response against'),
});

export type InterpretApiResponseInput = z.infer<typeof InterpretApiResponseInputSchema>;

/**
 * Output schema
 */
export interface InterpretApiResponseResponse {
  success: boolean;
  interpretation?: InterpretationResult;
  error?: string;
}

/**
 * InterpretApiResponseTool class
 */
export class InterpretApiResponseTool {
  private interpreter: ResponseInterpreter;

  constructor() {
    this.interpreter = new ResponseInterpreter();
  }

  /**
   * Get tool definition
   */
  getDefinition() {
    return {
      name: 'interpret_api_response',
      description: `
Interprets API responses to extract meaning, identify issues, and suggest next steps.

**WHEN TO USE:**
- After receiving an API response that's complex or unclear
- To validate data quality before using it
- When you need to extract key information from nested responses
- To identify potential issues or anomalies in API data
- When deciding what to do next based on API response

**WHAT IT RETURNS:**
- success (boolean): Whether interpretation succeeded
- interpretation (object): Structured analysis with:
  - summary: Human-readable description of response
  - mainResult: The main data extracted from response
  - confidence: Score 0-1 indicating interpretation reliability
  - dataQuality: "high", "medium", or "low" quality assessment
  - anomalies: List of detected issues or unexpected values
  - suggestedFollowUp: Recommended next actions
  - keyFields: Important fields extracted from response
  - pattern: Identified response pattern (paginated_list, single_resource, etc.)

**HOW TO INTERPRET RESULTS:**
- confidence > 0.8: High confidence, safe to use data
- confidence 0.5-0.8: Medium confidence, verify key fields
- confidence < 0.5: Low confidence, investigate anomalies
- dataQuality "low": Response has critical issues, handle errors first
- Check anomalies array for specific problems to address
- Follow suggestedFollowUp for recommended next steps

**EXAMPLES:**

Example 1: Interpret paginated list response
\`\`\`json
{
  "response": {
    "data": [{"id": 1, "name": "Product A"}, {"id": 2, "name": "Product B"}],
    "total": 100,
    "page": 1
  },
  "intent": "fetch product list"
}
\`\`\`

Returns:
- summary: "Intent: fetch product list. Received array with 2 item(s). Identified as paginated list pattern."
- mainResult: [{"id": 1, "name": "Product A"}, {"id": 2, "name": "Product B"}]
- confidence: 0.9
- dataQuality: "high"
- suggestedFollowUp: [{"action": "fetch_next_page", "reason": "Paginated response may have more data"}]

Example 2: Interpret response with error
\`\`\`json
{
  "response": {
    "error": "Not Found",
    "code": 404
  },
  "intent": "fetch user details"
}
\`\`\`

Returns:
- summary: "Intent: fetch user details. Received object with 2 field(s)."
- confidence: 0.2 (low due to error)
- dataQuality: "low"
- anomalies: [{"field": "error", "severity": "critical", "message": "API returned error: Not Found"}]
- suggestedFollowUp: [{"action": "investigate_error", "priority": "high"}]

Example 3: Interpret with schema validation
\`\`\`json
{
  "response": {"id": "123", "name": "Product", "price": "invalid"},
  "intent": "fetch product",
  "schema": {
    "type": "object",
    "properties": {
      "id": {"type": "string"},
      "name": {"type": "string"},
      "price": {"type": "number"}
    }
  }
}
\`\`\`

Returns:
- confidence: 0.6 (reduced due to schema validation failure)
- anomalies: [{"field": "/price", "severity": "warning", "message": "Schema validation failed: must be number"}]

**LIMITATIONS:**
- Only interprets structure, doesn't understand business logic
- Schema validation requires valid JSON Schema format
- Pattern recognition limited to common REST/GraphQL patterns
- Confidence scores are heuristic, not statistically validated
- Cannot detect semantic errors (e.g., negative prices)
- Limited to synchronous interpretation (no async validation)
`.trim(),
      inputSchema: {
        type: 'object',
        properties: {
          response: {
            description: 'The API response to interpret (can be object, array, or primitive)',
          },
          intent: {
            type: 'string',
            description: 'Optional: The intended purpose of the API call',
          },
          schema: {
            description: 'Optional: JSON schema to validate response against',
          },
        },
        required: ['response'],
      },
    };
  }

  /**
   * Execute the tool
   */
  async execute(input: unknown): Promise<InterpretApiResponseResponse> {
    try {
      // Validate input
      const validated = InterpretApiResponseInputSchema.parse(input);

      // Interpret response
      const interpretation = this.interpreter.interpret(
        validated.response,
        validated.intent,
        validated.schema
      );

      return {
        success: true,
        interpretation,
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : String(error),
      };
    }
  }
}
