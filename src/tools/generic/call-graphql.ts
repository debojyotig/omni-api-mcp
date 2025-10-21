import { z, ZodError } from 'zod';
import type { APIClientManager } from '../../engine/client-manager.js';
import type { AIFriendlyError } from '../../types/error.js';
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
  constructor(private clientManager: APIClientManager) {}

  /**
   * Get tool definition for MCP
   */
  static getDefinition() {
    return {
      name: 'call_graphql',
      description:
        'Executes a GraphQL query or mutation against a registered service with automatic authentication. ' +
        'Supports variables and operation names for complex queries.',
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
