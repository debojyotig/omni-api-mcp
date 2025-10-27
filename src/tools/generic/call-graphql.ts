import { z, ZodError } from 'zod';
import type { APIClientManager } from '../../engine/client-manager.js';
import type { AIFriendlyError } from '../../types/error.js';
import type { ResponseSizeManager } from '../../safety/response-size-manager.js';
import { ErrorHandler } from '../../engine/error-handler.js';

/**
 * Input schema for call_graphql tool
 */
export const CallGraphQLInputSchema = z.object({
  service: z.string().min(1, 'Service identifier is required'),
  query: z.string().min(1, 'GraphQL query is required'),
  variables: z.record(z.string(), z.any()).optional(),
  operationName: z.string().optional(),
});

export type CallGraphQLInput = z.infer<typeof CallGraphQLInputSchema>;

/**
 * GraphQL error format (follows GraphQL spec)
 */
export interface GraphQLError {
  message: string;
  path?: string[];
  extensions?: any;
}

/**
 * Response format for call_graphql tool
 */
export interface CallGraphQLResponse {
  success: boolean;
  data?: any;
  errors?: GraphQLError[];
  aiError?: AIFriendlyError;
  requestDetails: {
    operationName?: string;
    duration: number;
  };
}

/**
 * call_graphql tool implementation
 * Executes GraphQL queries and mutations against registered services
 */
export class CallGraphQLTool {
  constructor(
    private clientManager: APIClientManager,
    private responseSizeManager?: ResponseSizeManager
  ) {}

  /**
   * Get tool definition for MCP
   */
  static getDefinition() {
    return {
      name: 'call_graphql',
      description: `Executes a GraphQL query or mutation against a registered service with automatic authentication.

SUPPORTED SERVICES (GraphQL only):
- countries - Country information (public API)
- spacex - Space missions and launches (public API)

WHEN TO USE:
- User asks for data from a GraphQL API (e.g., "get country information", "list SpaceX launches")
- After using introspect_graphql_schema to discover available fields
- When you need to fetch related data in a single request (GraphQL strength)
- For mutations that create/update data via GraphQL

WRONG TOOL:
- For REST services (datadog, github, etc.), use call_rest_api instead
- If you try a REST service with this tool, you'll get WRONG_API_TYPE error

WHAT IT RETURNS:
- success (boolean): Whether the GraphQL query executed successfully
- data (any): The GraphQL response data matching your query structure
- errors (array): GraphQL errors if query failed (field errors, validation errors, etc.)
- aiError (if failed): AI-friendly error with recovery suggestions
- requestDetails: Operation name and duration in ms

HOW TO INTERPRET RESULTS:
- success=true: Use data field directly (structure matches your query)
- errors array present: Check error messages for field/validation issues
- Use introspect_graphql_schema if you get "field doesn't exist" errors
- Check aiError.recovery for alternative tools or next steps
- GraphQL returns partial data even with errors (check both data and errors)

EXAMPLE USAGE:
{
  "service": "countries",
  "query": "query GetCountry($code: ID!) { country(code: $code) { name capital currency } }",
  "variables": { "code": "US" },
  "operationName": "GetCountry"
}

LIMITATIONS:
- Only works with GraphQL services configured in services.json
- Requires valid GraphQL syntax (use introspect_graphql_schema to see schema)
- Cannot execute subscriptions (queries and mutations only)
- Variables must match query parameter types exactly
- Authentication is automatic but requires valid credentials`,
      inputSchema: {
        type: 'object',
        properties: {
          service: {
            type: 'string',
            description: 'Service identifier for the GraphQL endpoint (e.g., "catalog", "members")',
          },
          query: {
            type: 'string',
            description:
              'GraphQL query or mutation string. Example: "query GetUser($id: ID!) { user(id: $id) { id name } }"',
          },
          variables: {
            type: 'object',
            description: 'Variables for the GraphQL query (e.g., {"id": "123"})',
            additionalProperties: true,
          },
          operationName: {
            type: 'string',
            description: 'Optional operation name when the query contains multiple operations',
          },
        },
        required: ['service', 'query'],
      },
    };
  }

  /**
   * Execute the tool
   */
  async execute(input: unknown): Promise<CallGraphQLResponse> {
    const startTime = Date.now();

    try {
      // Validate input
      const validatedInput = CallGraphQLInputSchema.parse(input);

      // Get GraphQL client for the service
      const client = this.clientManager.getGraphQLClient(validatedInput.service);

      // Estimate response size if manager available
      if (this.responseSizeManager) {
        const estimate = this.responseSizeManager.estimateResponseSize({
          service: validatedInput.service,
          method: 'POST',
          path: '/graphql',
          body: {
            query: validatedInput.query,
            variables: validatedInput.variables,
          },
        });

        // If recommendation is to abort, return error
        if (estimate.recommendation === 'abort') {
          const aiError = ErrorHandler.enhance(
            'RESPONSE_TOO_LARGE',
            `GraphQL query would exceed safe token limit (estimated: ${estimate.estimatedTokens} tokens)`,
            {
              service: validatedInput.service,
              tool: 'call_graphql',
              userIntent: 'execute GraphQL query',
              input: validatedInput,
              additionalContext: {
                estimatedTokens: estimate.estimatedTokens,
                suggestedChanges: estimate.suggestedChanges,
              },
            }
          );

          return {
            success: false,
            aiError,
            requestDetails: {
              operationName: validatedInput.operationName,
              duration: Date.now() - startTime,
            },
          };
        }
      }

      // Execute the GraphQL query
      const response = await client.query({
        query: validatedInput.query,
        variables: validatedInput.variables,
        operationName: validatedInput.operationName,
      });

      const duration = Date.now() - startTime;

      // Handle GraphQL response
      if (!response.success) {
        // Extract GraphQL errors from the response
        const gqlErrors: GraphQLError[] = response.error?.details?.errors || [
          {
            message: response.error?.message || 'Unknown GraphQL error',
            extensions: response.error?.details,
          },
        ];

        // Create AI-friendly error
        const errorMessage = gqlErrors[0]?.message || 'GraphQL query failed';
        const aiError = ErrorHandler.enhance(
          'GRAPHQL_ERROR',
          errorMessage,
          {
            service: validatedInput.service,
            tool: 'call_graphql',
            userIntent: 'execute GraphQL query',
            input: validatedInput,
            additionalContext: {
              graphqlError: errorMessage,
              errorCount: gqlErrors.length,
            },
          }
        );

        return {
          success: false,
          errors: gqlErrors,
          aiError,
          requestDetails: {
            operationName: validatedInput.operationName,
            duration,
          },
        };
      }

      // Track actual response size if manager available
      if (this.responseSizeManager && response.data) {
        const actualTokens = Math.ceil(JSON.stringify(response.data).length / 4);
        this.responseSizeManager.trackActualSize({
          service: validatedInput.service,
          method: 'POST',
          path: '/graphql',
          body: {
            query: validatedInput.query,
            variables: validatedInput.variables,
          },
        }, actualTokens);
      }

      // Success response
      return {
        success: true,
        data: response.data,
        requestDetails: {
          operationName: validatedInput.operationName,
          duration,
        },
      };
    } catch (error) {
      const duration = Date.now() - startTime;

      // Handle validation errors
      if (error instanceof ZodError) {
        const aiError = ErrorHandler.enhanceValidationError(error, {
          tool: 'call_graphql',
          userIntent: 'execute GraphQL query',
          input: input as any,
        });

        return {
          success: false,
          errors: [
            {
              message: 'Invalid input parameters',
              extensions: {
                validationErrors: error.errors,
              },
            },
          ],
          aiError,
          requestDetails: {
            duration,
          },
        };
      }

      // Handle wrong API type errors (GraphQL attempted on REST service)
      if (error instanceof Error && error.message.includes('not a GraphQL service')) {
        const availableServices = this.clientManager.getAvailableGraphQLServices();

        // Extract service name and type from error
        const serviceMatch = error.message.match(/Service is not a GraphQL service: (\w+) \(type: (\w+)\)/);
        const serviceName = serviceMatch ? serviceMatch[1] : 'unknown';
        const serviceType = serviceMatch ? serviceMatch[2] : 'unknown';

        const aiError = ErrorHandler.enhance(
          'WRONG_API_TYPE',
          `Service "${serviceName}" does not support GraphQL - it only supports ${serviceType.toUpperCase()} API`,
          {
            service: serviceName,
            tool: 'call_graphql',
            userIntent: 'execute GraphQL query',
            input: input as any,
            availableServices: availableServices,
            additionalContext: {
              serviceType,
              availableGraphQLServices: availableServices,
              recommendation: serviceType === 'rest' ?
                `Use call_rest_api tool instead to query ${serviceName}` :
                `${serviceName} does not support API queries`,
            }
          },
          error
        );

        return {
          success: false,
          errors: [
            {
              message: `Service "${serviceName}" does not support GraphQL - use ${serviceType.toUpperCase()} API instead`,
              extensions: {
                serviceType,
                availableGraphQLServices: availableServices.length > 0 ?
                  `GraphQL is only available for: ${availableServices.join(', ')}` :
                  'No GraphQL services are currently available',
                suggestion: serviceType === 'rest' ?
                  `Use call_rest_api instead` :
                  `Service does not support API queries`
              }
            },
          ],
          aiError,
          requestDetails: {
            duration,
          },
        };
      }

      // Handle service not found errors
      if (error instanceof Error && error.message.includes('Service not found')) {
        const availableServices = this.clientManager.getAvailableGraphQLServices();
        // Extract service name from error message
        const serviceMatch = error.message.match(/Service not found: (\w+)/);
        const serviceName = serviceMatch ? serviceMatch[1] : 'unknown';

        const aiError = ErrorHandler.enhance(
          'SERVICE_NOT_FOUND',
          error.message,
          {
            service: serviceName,
            tool: 'call_graphql',
            userIntent: 'execute GraphQL query',
            input: input as any,
            availableServices,
          },
          error
        );

        return {
          success: false,
          errors: [
            {
              message: error.message,
            },
          ],
          aiError,
          requestDetails: {
            duration,
          },
        };
      }

      // Handle other errors (network errors, etc.)
      const errorMessage = error instanceof Error ? error.message : String(error);
      const aiError = ErrorHandler.enhance(
        'EXECUTION_ERROR',
        errorMessage,
        {
          tool: 'call_graphql',
          userIntent: 'execute GraphQL query',
          input: input as any,
        },
        error instanceof Error ? error : undefined
      );

      return {
        success: false,
        errors: [
          {
            message: errorMessage,
            extensions: {
              error: error instanceof Error ? error.toString() : error,
            },
          },
        ],
        aiError,
        requestDetails: {
          duration,
        },
      };
    }
  }
}
