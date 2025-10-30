/**
 * Explore REST Patterns Tool
 *
import type { AIFriendlyError } from '../../types/error.js';
import { ErrorHandler } from '../../engine/error-handler.js';
 * Discovers REST API endpoints using common patterns when documentation is unavailable.
 * Attempts multiple endpoint patterns and analyzes successful responses.
 */

import { z } from 'zod';
import type { APIClientManager } from '../../engine/client-manager.js';
import type { RESTClient } from '../../engine/rest-client.js';
import { StreamEventBuilder, StreamEvent } from '../../types/streaming.js';
import { generateTraceId } from '../../engine/logger.js';

/**
 * Input schema for explore_rest_patterns tool
 */
export const ExploreRestPatternsInputSchema = z.object({
  service: z.string().min(1, 'Service identifier is required'),
  resource: z.string().min(1, 'Resource name is required'),
  resourceId: z.string().optional(),
  patterns: z.array(z.string()).optional(),
  includeSample: z.boolean().optional().default(false),
});

export type ExploreRestPatternsInput = z.infer<typeof ExploreRestPatternsInputSchema>;

/**
 * Response structure analysis
 */
export interface ResponseStructure {
  isArray: boolean;
  topLevelKeys: string[];
  itemCount?: number;
}

/**
 * Found pattern information
 */
export interface FoundPattern {
  pattern: string;
  fullPath: string;
  statusCode: number;
  method: string;
  responseStructure: ResponseStructure;
  sampleResponse?: any;
}

/**
 * Response from explore_rest_patterns tool
 */
export interface ExploreRestPatternsResponse {
  success: boolean;
  foundPatterns: FoundPattern[];
  testedPatterns: number;
  successfulPatterns: number;
  events?: StreamEvent[]; // Progressive results/events
  progress?: {
    completed: number;
    total: number;
    percentComplete: number;
  };
  duration?: number; // Execution time in milliseconds
  error?: string;
}

/**
 * Default REST endpoint patterns to test
 */
const DEFAULT_PATTERNS = {
  collection: [
    '/api/v1/{resource}',
    '/api/v2/{resource}',
    '/api/{resource}',
    '/{resource}',
    '/v1/{resource}',
    '/v2/{resource}',
  ],
  individual: [
    '/api/v1/{resource}/{id}',
    '/api/v2/{resource}/{id}',
    '/api/{resource}/{id}',
    '/{resource}/{id}',
    '/v1/{resource}/{id}',
    '/v2/{resource}/{id}',
  ],
};

/**
 * Tool for discovering REST API endpoints using pattern matching
 */
export class ExploreRestPatternsTool {
  constructor(private clientManager: APIClientManager) {}

  /**
   * Get MCP tool definition
   */
  static getDefinition() {
    return {
      name: 'explore_rest_patterns',
      description: `Attempts to discover REST API endpoints using common patterns when the exact path is unknown.

**⚠️ WARNING: DO NOT USE THIS TOOL FOR SERVICES WITH QUERY BUILDER TEMPLATES**

**IMPORTANT USAGE RULES:**
1. **NEVER use for DataDog, GitHub, Stripe** - These have templates via build_query
2. **NEVER use when build_query returns confidence > 0.5** - Use the returned query directly
3. **ONLY use for completely unknown/undocumented APIs** without templates
4. **ONLY use as LAST RESORT** when build_query fails or returns low confidence

**Why NOT to use this tool:**
- Only tests GET requests (misses POST-only endpoints like DataDog queries)
- Takes 2-4 seconds to test 12 patterns
- Often finds wrong endpoints (e.g., ingestion instead of query endpoints)
- build_query with templates is faster and more accurate

WHEN TO USE (RARE):
- Discovering endpoints for custom internal APIs without templates
- User explicitly asks to "explore available endpoints"
- build_query returns confidence < 0.5 AND you need to discover alternatives

WHAT IT RETURNS:
- success (boolean): Whether pattern discovery found any working endpoints
- patterns (array): Successfully discovered endpoints with:
  - pattern: The URL pattern that worked (e.g., "/api/v1/posts")
  - statusCode: HTTP response code (200, 404, etc.)
  - method: HTTP method used (GET, POST, etc.)
  - responseType: Response format (JSON, XML, text)
  - sampleFields: Key field names found in response
- totalAttempted/successful: Discovery statistics (e.g., "tried 12, found 3")

HOW TO INTERPRET RESULTS:
- patterns array: Each entry is a working endpoint you can use with call_rest_api
- statusCode 200: Endpoint works and returns data - use this pattern
- Check sampleFields to understand what data the endpoint returns
- Use analyze_rest_response for deeper analysis of successful endpoints
- Multiple patterns may work - choose the most specific one

EXAMPLE USAGE:
{
  "service": "jsonplaceholder",
  "resource": "posts",
  "resourceId": "1"
}

LIMITATIONS:
- Only tries common REST patterns (12 default patterns: /resource, /api/resource, etc.)
- May take 10-30 seconds for full discovery (tests multiple patterns)
- Some APIs block discovery attempts (return 403 Forbidden or 429 Rate Limited)
- Does not guarantee endpoints are officially supported or documented
- Custom patterns may not be discovered`,
      inputSchema: {
        type: 'object',
        properties: {
          service: {
            type: 'string',
            description: 'Service identifier to explore',
          },
          resource: {
            type: 'string',
            description: 'Resource name to search for (e.g., "members", "orders", "products")',
          },
          resourceId: {
            type: 'string',
            description: 'Optional: Specific resource ID to test individual resource endpoints',
          },
          patterns: {
            type: 'array',
            items: { type: 'string' },
            description:
              'Optional: Custom patterns to test instead of defaults. Use {resource} and {id} placeholders.',
          },
          includeSample: {
            type: 'boolean',
            description: 'Optional: Include sample response data in results (default: false)',
            default: false,
          },
        },
        required: ['service', 'resource'],
      },
    };
  }

  /**
   * Execute the tool
   */
  async execute(input: unknown): Promise<ExploreRestPatternsResponse> {
    const startTime = Date.now();
    const traceId = generateTraceId();
    const eventBuilder = new StreamEventBuilder(traceId);
    const events: StreamEvent[] = [];

    // Validate input
    const validation = ExploreRestPatternsInputSchema.safeParse(input);
    if (!validation.success) {
      events.push(eventBuilder.error(
        `Invalid input: ${validation.error.errors.map((e) => e.message).join(', ')}`,
        'VALIDATION_ERROR'
      ));
      return {
        success: false,
        foundPatterns: [],
        testedPatterns: 0,
        successfulPatterns: 0,
        events,
        error: `Invalid input: ${validation.error.errors.map((e) => e.message).join(', ')}`,
      };
    }

    const { service, resource, resourceId, patterns: customPatterns, includeSample } = validation.data;

    // Warn against using this for services with query builder templates
    const templatedServices = ['datadog', 'github', 'stripe'];
    if (templatedServices.includes(service.toLowerCase())) {
      events.push(eventBuilder.error(
        `⚠️ WARNING: Service "${service}" has query builder templates. Use build_query instead of explore_rest_patterns. This tool only tests GET requests and may find wrong endpoints (e.g., ingestion instead of query endpoints).`,
        'TEMPLATED_SERVICE_WARNING'
      ));
      return {
        success: false,
        foundPatterns: [],
        testedPatterns: 0,
        successfulPatterns: 0,
        events,
        error: `Service "${service}" has query builder templates. Use build_query tool instead for better results.`,
      };
    }

    // Check if service exists
    if (!this.clientManager.hasService(service)) {
      events.push(eventBuilder.error(
        `Service not found: ${service}`,
        'SERVICE_NOT_FOUND'
      ));
      return {
        success: false,
        foundPatterns: [],
        testedPatterns: 0,
        successfulPatterns: 0,
        events,
        error: `Service not found: ${service}`,
      };
    }

    // Get REST client
    const client = this.clientManager.getClient(service);

    // Build patterns to test
    const patternsToTest = this.buildPatterns(resource, resourceId, customPatterns);

    // Emit started event
    events.push(eventBuilder.started('explore_rest_patterns', patternsToTest.length));

    // Test each pattern
    const foundPatterns: FoundPattern[] = [];
    let testedCount = 0;

    for (const pattern of patternsToTest) {
      testedCount++;

      // Emit progress event
      events.push(eventBuilder.progress(
        testedCount,
        patternsToTest.length,
        `Testing pattern: ${pattern}`
      ));

      const result = await this.testPattern(client, pattern, includeSample);
      if (result) {
        foundPatterns.push(result);
        // Emit partial result event
        events.push(eventBuilder.partial(
          result,
          `Found endpoint: ${result.fullPath} (${result.statusCode})`
        ));
      }
    }

    const duration = Date.now() - startTime;

    // Emit completed event
    events.push(eventBuilder.completed(
      { foundPatterns, testedPatterns: testedCount, successfulPatterns: foundPatterns.length },
      duration,
      `Tested ${testedCount} patterns, found ${foundPatterns.length} endpoints`
    ));

    return {
      success: true,
      foundPatterns,
      testedPatterns: testedCount,
      successfulPatterns: foundPatterns.length,
      events,
      progress: {
        completed: testedCount,
        total: patternsToTest.length,
        percentComplete: 100,
      },
      duration,
    };
  }

  /**
   * Build list of patterns to test
   */
  private buildPatterns(
    resource: string,
    resourceId: string | undefined,
    customPatterns: string[] | undefined,
  ): string[] {
    // If custom patterns provided, use those
    if (customPatterns && customPatterns.length > 0) {
      return customPatterns.map((p) =>
        p.replace('{resource}', resource).replace('{id}', resourceId || ''),
      );
    }

    // Otherwise use defaults
    const patterns: string[] = [];

    // Always test collection patterns
    patterns.push(...DEFAULT_PATTERNS.collection.map((p) => p.replace('{resource}', resource)));

    // If resourceId provided, also test individual resource patterns
    if (resourceId) {
      patterns.push(
        ...DEFAULT_PATTERNS.individual.map((p) =>
          p.replace('{resource}', resource).replace('{id}', resourceId),
        ),
      );
    }

    return patterns;
  }

  /**
   * Test a single pattern
   */
  private async testPattern(
    client: RESTClient,
    path: string,
    includeSample: boolean,
  ): Promise<FoundPattern | null> {
    try {
      // Try GET request
      const response = await client.request({
        method: 'GET',
        path: path,
      });

      // Only consider 2xx status codes as successful
      if (!response.success || !response.data) {
        return null;
      }

      // Analyze response structure
      const responseStructure = this.analyzeResponse(response.data);

      return {
        pattern: path,
        fullPath: path,
        statusCode: response.status,
        method: 'GET',
        responseStructure,
        ...(includeSample && { sampleResponse: response.data }),
      };
    } catch (error) {
      // Pattern failed, return null
      return null;
    }
  }

  /**
   * Analyze response structure
   */
  private analyzeResponse(data: any): ResponseStructure {
    const isArray = Array.isArray(data);

    if (isArray) {
      // Array response
      const itemCount = data.length;
      const topLevelKeys: string[] = [];

      // Get keys from first item if available
      if (itemCount > 0 && typeof data[0] === 'object' && data[0] !== null) {
        topLevelKeys.push(...Object.keys(data[0]));
      }

      return {
        isArray: true,
        topLevelKeys,
        itemCount,
      };
    } else if (typeof data === 'object' && data !== null) {
      // Object response
      return {
        isArray: false,
        topLevelKeys: Object.keys(data),
      };
    } else {
      // Primitive response (string, number, boolean, null)
      return {
        isArray: false,
        topLevelKeys: [],
      };
    }
  }
}
