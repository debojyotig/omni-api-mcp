import { z, ZodError } from 'zod';
import type { APIClientManager } from '../../engine/client-manager.js';
import type { HttpMethod } from '../../types/client.js';
import type { AIFriendlyError } from '../../types/error.js';
import type { ResponseSizeManager } from '../../safety/response-size-manager.js';
import { ErrorHandler } from '../../engine/error-handler.js';

/**
 * Input schema for call_rest_api tool
 */
export const CallRestApiInputSchema = z.object({
  service: z.string().min(1, 'Service identifier is required'),
  method: z.enum(['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS']),
  path: z.string().min(1, 'API path is required'),
  pathParams: z.record(z.string(), z.string()).optional(),
  queryParams: z.record(z.string(), z.any()).optional(),
  body: z.any().optional(),
  headers: z.record(z.string(), z.string()).optional(),
});

export type CallRestApiInput = z.infer<typeof CallRestApiInputSchema>;

/**
 * Response format for call_rest_api tool
 */
export interface CallRestApiResponse {
  success: boolean;
  statusCode: number;
  data?: any;
  headers: Record<string, string>;
  requestDetails: {
    url: string;
    method: string;
    duration: number;
  };
  error?: AIFriendlyError | {
    message: string;
    code: string;
    details?: any;
  };
}

/**
 * call_rest_api tool implementation
 * Makes authenticated REST API calls to registered services
 */
export class CallRestApiTool {
  constructor(
    private clientManager: APIClientManager,
    private responseSizeManager?: ResponseSizeManager
  ) {}

  /**
   * Get tool definition for MCP
   */
  static getDefinition() {
    return {
      name: 'call_rest_api',
      description: `Makes a REST API call to any registered service with automatic authentication.

SUPPORTED SERVICES (REST only):
- datadog - Monitoring and observability platform
- github - Repository and code management
- jsonplaceholder - Testing API
- httpbin - HTTP testing service
- coingecko, coinbase, coincap - Cryptocurrency data
- tmdb - Movie database
- (See get_service_stats for full list)

WHEN TO USE:
- User asks for specific data from a REST service (NOT GraphQL services)
- After discovering an endpoint with explore_rest_patterns
- When you know the exact API endpoint path and service name

WRONG TOOL:
- For GraphQL services (countries, spacex), use call_graphql instead

WHAT IT RETURNS:
- success (boolean): Whether the API call succeeded
- statusCode (number): HTTP status code (200 = success, 404 = not found, 401 = auth failed, etc.)
- data (any): The API response body (JSON, text, or other format)
- headers (object): Response headers from the API
- requestDetails: Information about the request (URL, method, duration in ms)
- error (if failed): AI-friendly error with recovery suggestions and alternative tools

HOW TO INTERPRET RESULTS:
- statusCode 200-299: Success - use the data field for your answer
- statusCode 404: Resource not found - suggest alternatives or check if ID/path is correct
- statusCode 401/403: Authentication/permission issue - verify service credentials
- statusCode 429: Rate limited - wait before retrying, or reduce request frequency
- statusCode 500-599: Server error - try again later or use alternative service
- Check error.recovery.suggestions for AI-actionable next steps

EXAMPLE USAGE:
{
  "service": "coingecko",
  "method": "GET",
  "path": "/api/v3/simple/price",
  "queryParams": { "ids": "bitcoin", "vs_currencies": "usd" }
}

LIMITATIONS:
- Only works with services configured in services.json (use get_service_stats to list)
- Cannot call arbitrary URLs (security restriction)
- Respects service rate limits and timeouts
- Path parameters must be substituted using pathParams field
- Authentication is automatic but requires valid credentials in environment`,
      inputSchema: {
        type: 'object',
        properties: {
          service: {
            type: 'string',
            description: 'Service identifier (e.g., "orders", "catalog")',
          },
          method: {
            type: 'string',
            enum: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS'],
            description: 'HTTP method',
          },
          path: {
            type: 'string',
            description: 'API path (e.g., "/api/v1/members/{id}"). Use {param} for path parameters.',
          },
          pathParams: {
            type: 'object',
            description: 'Path parameter substitutions (e.g., {"id": "12345"})',
            additionalProperties: { type: 'string' },
          },
          queryParams: {
            type: 'object',
            description: 'Query string parameters (e.g., {"limit": 10, "status": "active"})',
            additionalProperties: true,
          },
          body: {
            type: 'object',
            description: 'Request body for POST/PUT/PATCH requests',
          },
          headers: {
            type: 'object',
            description: 'Additional HTTP headers',
            additionalProperties: { type: 'string' },
          },
        },
        required: ['service', 'method', 'path'],
      },
    };
  }

  /**
   * Execute the tool
   */
  async execute(input: unknown): Promise<CallRestApiResponse> {
    const startTime = Date.now();

    try {
      // Validate input
      const validatedInput = CallRestApiInputSchema.parse(input);

      // Check if service exists
      if (!this.clientManager.hasService(validatedInput.service)) {
        const availableServices = this.clientManager.listServices();
        const aiError = ErrorHandler.enhance(
          'SERVICE_NOT_FOUND',
          `Service "${validatedInput.service}" not found or not available`,
          {
            service: validatedInput.service,
            tool: 'call_rest_api',
            userIntent: 'make REST API call',
            input: validatedInput,
            availableServices,
          }
        );

        return {
          success: false,
          statusCode: 0,
          headers: {},
          requestDetails: {
            url: validatedInput.path,
            method: validatedInput.method,
            duration: Date.now() - startTime,
          },
          error: aiError,
        };
      }

      // Substitute path parameters
      const path = this.substitutePath(validatedInput.path, validatedInput.pathParams);

      // Estimate response size if manager available
      if (this.responseSizeManager) {
        const estimate = this.responseSizeManager.estimateResponseSize({
          service: validatedInput.service,
          method: validatedInput.method,
          path,
          queryParams: validatedInput.queryParams,
          body: validatedInput.body,
        });

        // If recommendation is to abort, return error
        if (estimate.recommendation === 'abort') {
          const aiError = ErrorHandler.enhance(
            'RESPONSE_TOO_LARGE',
            `API call would exceed safe token limit (estimated: ${estimate.estimatedTokens} tokens)`,
            {
              service: validatedInput.service,
              tool: 'call_rest_api',
              userIntent: 'make REST API call',
              input: validatedInput,
              additionalContext: {
                estimatedTokens: estimate.estimatedTokens,
                suggestedChanges: estimate.suggestedChanges,
              },
            }
          );

          return {
            success: false,
            statusCode: 0,
            headers: {},
            requestDetails: {
              url: path,
              method: validatedInput.method,
              duration: Date.now() - startTime,
            },
            error: aiError,
          };
        }
      }

      // Execute request
      const response = await this.clientManager.executeRequest(validatedInput.service, {
        method: validatedInput.method as HttpMethod,
        path,
        params: validatedInput.queryParams,
        body: validatedInput.body,
        headers: validatedInput.headers,
      });

      // Format response
      if (response.success) {
        // Track actual response size if manager available
        if (this.responseSizeManager && response.data) {
          const actualTokens = Math.ceil(JSON.stringify(response.data).length / 4);
          this.responseSizeManager.trackActualSize({
            service: validatedInput.service,
            method: validatedInput.method,
            path,
            queryParams: validatedInput.queryParams,
            body: validatedInput.body,
          }, actualTokens);
        }

        return {
          success: true,
          statusCode: response.status,
          data: response.data,
          headers: response.headers,
          requestDetails: {
            url: path,
            method: validatedInput.method,
            duration: response.metadata.duration,
          },
        };
      } else {
        // API error - enhance with AI-friendly error
        const aiError = ErrorHandler.enhanceAPIError(
          response.status,
          response.error?.message || 'Request failed',
          validatedInput.service,
          {
            tool: 'call_rest_api',
            userIntent: 'make REST API call',
            input: validatedInput,
            additionalContext: {
              statusCode: response.status,
              apiMessage: response.error?.message || 'Request failed',
            },
          }
        );

        return {
          success: false,
          statusCode: response.status,
          headers: response.headers,
          requestDetails: {
            url: path,
            method: validatedInput.method,
            duration: response.metadata.duration,
          },
          error: aiError,
        };
      }
    } catch (error) {
      // Handle validation errors
      if (error instanceof ZodError) {
        const aiError = ErrorHandler.enhanceValidationError(error, {
          tool: 'call_rest_api',
          userIntent: 'make REST API call',
          input: input as any,
        });

        return {
          success: false,
          statusCode: 0,
          headers: {},
          requestDetails: {
            url: '',
            method: '',
            duration: Date.now() - startTime,
          },
          error: aiError,
        };
      }

      // Unexpected error
      const aiError = ErrorHandler.enhance(
        'EXECUTION_ERROR',
        error instanceof Error ? error.message : 'Unknown error occurred',
        {
          tool: 'call_rest_api',
          userIntent: 'make REST API call',
          input: input as any,
        },
        error instanceof Error ? error : undefined
      );

      return {
        success: false,
        statusCode: 0,
        headers: {},
        requestDetails: {
          url: '',
          method: '',
          duration: Date.now() - startTime,
        },
        error: aiError,
      };
    }
  }

  /**
   * Substitute path parameters in the path template
   * Example: "/api/users/{id}" with {id: "123"} -> "/api/users/123"
   */
  private substitutePath(path: string, params?: Record<string, string>): string {
    if (!params) {
      return path;
    }

    let result = path;
    for (const [key, value] of Object.entries(params)) {
      result = result.replace(`{${key}}`, encodeURIComponent(value));
    }

    return result;
  }
}
