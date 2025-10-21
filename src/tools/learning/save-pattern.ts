import { z } from 'zod';
import type { PatternLearningEngine } from '../../engine/pattern-learning.js';
import type { APIPattern, RestPattern, GraphQLPattern } from '../../types/pattern.js';

/**
 * Input schema for save_api_pattern tool
 */
export const SaveApiPatternInputSchema = z.object({
  name: z.string().min(1, 'Pattern name is required'),
  description: z.string().optional(),
  service: z.string().min(1, 'Service identifier is required'),
  apiType: z.enum(['rest', 'graphql'], {
    errorMap: () => ({ message: 'API type must be "rest" or "graphql"' }),
  }),
  pattern: z.object({
    // REST fields
    method: z.string().optional(),
    path: z.string().optional(),
    pathParams: z.record(z.string(), z.string()).optional(),
    queryParams: z.record(z.string(), z.any()).optional(),
    body: z.any().optional(),
    expectedStatus: z.number().optional(),
    responseShape: z.any().optional(),
    // GraphQL fields
    query: z.string().optional(),
    variables: z.record(z.string(), z.any()).optional(),
    operationName: z.string().optional(),
  }).refine(
    (data) => {
      // Validate REST pattern has required fields
      if (data.method && data.path) return true;
      // Validate GraphQL pattern has required fields
      if (data.query) return true;
      return false;
    },
    {
      message: 'Pattern must have either (method + path) for REST or (query) for GraphQL',
    }
  ),
  tags: z.array(z.string()).optional(),
});

export type SaveApiPatternInput = z.infer<typeof SaveApiPatternInputSchema>;

/**
 * Response format for save_api_pattern tool
 */
export interface SaveApiPatternResponse {
  success: boolean;
  patternId: string;
  message: string;
  pattern?: APIPattern;
  error?: {
    message: string;
    code: string;
    details?: any;
  };
}

/**
 * save_api_pattern tool implementation
 * Saves a successful API interaction pattern for future reference
 */
export class SaveApiPatternTool {
  constructor(private learningEngine: PatternLearningEngine) {}

  /**
   * Get tool definition for MCP
   */
  static getDefinition() {
    return {
      name: 'save_api_pattern',
      description: `Saves a successful API interaction pattern for future reference and reuse by AI agents.

WHEN TO USE:
- After successfully calling an API (save the working pattern for reuse)
- To remember working API patterns for similar future requests
- Building a knowledge base of tested and validated API calls
- When you want other AI instances to benefit from your discoveries

WHAT IT RETURNS:
- success (boolean): Pattern saved successfully
- pattern (object): The saved pattern with auto-generated ID and metadata
- message: Confirmation message or error details if save failed

HOW TO INTERPRET RESULTS:
- success=true: Pattern is saved and immediately searchable via search_learned_patterns
- Pattern includes: name, service, apiType, request structure, tags
- Saved patterns track: usage count, last used timestamp, success rate
- Use search_learned_patterns to find this pattern later

EXAMPLE USAGE:
{
  "name": "Get Bitcoin Price from CoinGecko",
  "service": "coingecko",
  "apiType": "rest",
  "pattern": {
    "method": "GET",
    "path": "/api/v3/simple/price",
    "queryParams": { "ids": "bitcoin", "vs_currencies": "usd" }
  },
  "tags": ["cryptocurrency", "price", "bitcoin"],
  "description": "Fetches current Bitcoin price in USD"
}

LIMITATIONS:
- Patterns are stored locally in SQLite database (not shared across instances)
- Duplicate patterns are allowed (use unique descriptive names)
- Storage limited by available disk space
- Does not validate if pattern still works (saved at time of success)`,
      inputSchema: {
        type: 'object',
        properties: {
          name: {
            type: 'string',
            description: 'Pattern name (e.g., "Get Member Orders")',
          },
          description: {
            type: 'string',
            description: 'Optional description of what this pattern does',
          },
          service: {
            type: 'string',
            description: 'Service identifier (e.g., "orders", "catalog")',
          },
          apiType: {
            type: 'string',
            enum: ['rest', 'graphql'],
            description: 'API type',
          },
          pattern: {
            type: 'object',
            description: 'Pattern details (REST or GraphQL)',
            properties: {
              method: { type: 'string', description: 'HTTP method (REST only)' },
              path: { type: 'string', description: 'API path (REST only)' },
              pathParams: {
                type: 'object',
                description: 'Path parameters (REST only)',
                additionalProperties: { type: 'string' },
              },
              queryParams: {
                type: 'object',
                description: 'Query parameters (REST only)',
                additionalProperties: true,
              },
              body: { description: 'Request body (REST only)' },
              expectedStatus: {
                type: 'number',
                description: 'Expected HTTP status code (REST only)',
              },
              query: { type: 'string', description: 'GraphQL query (GraphQL only)' },
              variables: {
                type: 'object',
                description: 'GraphQL variables (GraphQL only)',
                additionalProperties: true,
              },
              operationName: {
                type: 'string',
                description: 'GraphQL operation name (GraphQL only)',
              },
            },
          },
          tags: {
            type: 'array',
            items: { type: 'string' },
            description: 'Tags for categorization (e.g., ["orders", "members"])',
          },
        },
        required: ['name', 'service', 'apiType', 'pattern'],
      },
    };
  }

  /**
   * Execute the tool
   */
  async execute(input: unknown): Promise<SaveApiPatternResponse> {
    try {
      // Validate input
      const validated = SaveApiPatternInputSchema.parse(input);

      // Generate pattern ID
      const patternId = this.generatePatternId(validated);

      // Create pattern object
      const pattern = this.createPattern(validated, patternId);

      // Save pattern
      await this.learningEngine.savePattern(pattern);

      return {
        success: true,
        patternId,
        message: `Pattern "${validated.name}" saved successfully`,
        pattern,
      };
    } catch (error) {
      if (error instanceof z.ZodError) {
        return {
          success: false,
          patternId: '',
          message: 'Invalid input',
          error: {
            message: 'Validation failed',
            code: 'VALIDATION_ERROR',
            details: error.errors,
          },
        };
      }

      return {
        success: false,
        patternId: '',
        message: 'Failed to save pattern',
        error: {
          message: error instanceof Error ? error.message : 'Unknown error',
          code: 'SAVE_ERROR',
        },
      };
    }
  }

  /**
   * Generate a unique pattern ID
   */
  private generatePatternId(input: SaveApiPatternInput): string {
    const timestamp = Date.now();
    const servicePart = input.service.toLowerCase().replace(/[^a-z0-9]/g, '-');
    const namePart = input.name.toLowerCase().replace(/[^a-z0-9]/g, '-');
    return `${servicePart}-${namePart}-${timestamp}`;
  }

  /**
   * Create an APIPattern object from input
   */
  private createPattern(input: SaveApiPatternInput, patternId: string): APIPattern {
    const now = new Date().toISOString();

    // Build pattern based on API type
    let patternData: RestPattern | GraphQLPattern;

    if (input.apiType === 'rest') {
      patternData = {
        method: input.pattern.method!,
        path: input.pattern.path!,
        pathParams: input.pattern.pathParams,
        queryParams: input.pattern.queryParams,
        body: input.pattern.body,
        expectedStatus: input.pattern.expectedStatus || 200,
        responseShape: input.pattern.responseShape,
      };
    } else {
      patternData = {
        query: input.pattern.query!,
        variables: input.pattern.variables,
        operationName: input.pattern.operationName,
        responseShape: input.pattern.responseShape,
      };
    }

    return {
      id: patternId,
      name: input.name,
      description: input.description || `${input.apiType.toUpperCase()} pattern for ${input.service}`,
      service: input.service,
      apiType: input.apiType,
      pattern: patternData,
      tags: input.tags || [],
      metadata: {
        createdAt: now,
        lastUsed: now,
        successCount: 0,
        failureCount: 0,
        avgResponseTime: 0,
      },
    };
  }
}
