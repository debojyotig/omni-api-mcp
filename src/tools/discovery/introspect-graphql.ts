import { z, ZodError } from 'zod';
import type { APIClientManager } from '../../engine/client-manager.js';
import type { AIFriendlyError } from '../../types/error.js';
import { ErrorHandler } from '../../engine/error-handler.js';

/**
 * Input schema for introspect_graphql_schema tool
 */
export const IntrospectGraphQLInputSchema = z.object({
  service: z.string().min(1, 'Service identifier is required'),
  typeName: z.string().optional(),
  includeDeprecated: z.boolean().optional().default(false),
});

export type IntrospectGraphQLInput = z.infer<typeof IntrospectGraphQLInputSchema>;

/**
 * GraphQL type field structure
 */
export interface GraphQLField {
  name: string;
  description?: string;
  args: Array<{
    name: string;
    type: string;
    description?: string;
    defaultValue?: string;
  }>;
  type: string;
  isDeprecated?: boolean;
  deprecationReason?: string;
}

/**
 * GraphQL type structure
 */
export interface GraphQLType {
  name: string;
  kind: string;
  description?: string;
  fields?: GraphQLField[];
  inputFields?: GraphQLField[];
  interfaces?: string[];
  possibleTypes?: string[];
  enumValues?: Array<{
    name: string;
    description?: string;
    isDeprecated?: boolean;
    deprecationReason?: string;
  }>;
}

/**
 * Simplified schema structure for LLM consumption
 */
export interface SimplifiedSchema {
  queryType?: {
    name: string;
    fields: GraphQLField[];
  };
  mutationType?: {
    name: string;
    fields: GraphQLField[];
  };
  subscriptionType?: {
    name: string;
    fields: GraphQLField[];
  };
  types: GraphQLType[];
}

/**
 * Response format for introspect_graphql_schema tool
 */
export interface IntrospectGraphQLResponse {
  success: boolean;
  schema?: SimplifiedSchema;
  errors?: Array<{
    message: string;
    extensions?: any;
  }>;
  aiError?: AIFriendlyError;
}

/**
 * introspect_graphql_schema tool implementation
 * Discovers GraphQL API schema for self-discovery and exploration
 */
export class IntrospectGraphQLTool {
  constructor(private clientManager: APIClientManager) {}

  /**
   * Get tool definition for MCP
   */
  static getDefinition() {
    return {
      name: 'introspect_graphql_schema',
      description: `Discovers the complete GraphQL schema of a service including types, queries, mutations, and fields.

WHEN TO USE:
- BEFORE making GraphQL queries to unknown APIs (discover available fields first)
- User asks "what data is available" from a GraphQL service
- You get GraphQL errors about unknown fields (re-introspect to see current schema)
- To explore a new GraphQL API without documentation
- When building complex queries (see all available fields and relationships)

WHAT IT RETURNS:
- success (boolean): Whether introspection succeeded
- schema (object): Simplified GraphQL schema with:
  - queryType: Available queries (read operations)
  - mutationType: Available mutations (write operations)
  - subscriptionType: Available subscriptions (if supported)
  - types: All custom types with fields, args, descriptions
- errors (if failed): GraphQL introspection errors
- aiError (if failed): AI-friendly error with recovery suggestions

HOW TO INTERPRET RESULTS:
- schema.queryType.fields: List all available read operations
- schema.mutationType.fields: List all available write operations
- Each field shows: name, type, args (parameters), description
- Use field types to construct correct GraphQL queries
- Field args show required vs optional parameters

EXAMPLE USAGE:
{
  "service": "countries",
  "typeName": "Country",
  "includeDeprecated": false
}

LIMITATIONS:
- Only works with GraphQL services that allow introspection (some disable it for security)
- Large schemas may take 5-10 seconds to introspect
- Only shows schema structure, not actual data
- Use call_graphql to fetch actual data after discovering schema`,
      inputSchema: {
        type: 'object',
        properties: {
          service: {
            type: 'string',
            description: 'GraphQL service identifier (e.g., "catalog", "countries")',
          },
          typeName: {
            type: 'string',
            description:
              'Optional: Get details for a specific type only (e.g., "Country", "Company"). ' +
              'If not provided, returns full schema.',
          },
          includeDeprecated: {
            type: 'boolean',
            description: 'Include deprecated fields and types (default: false)',
            default: false,
          },
        },
        required: ['service'],
      },
    };
  }

  /**
   * Execute the tool
   */
  async execute(input: unknown): Promise<IntrospectGraphQLResponse> {
    try {
      // Validate input
      const validatedInput = IntrospectGraphQLInputSchema.parse(input);

      // Get GraphQL client for the service
      const client = this.clientManager.getGraphQLClient(validatedInput.service);

      // Execute introspection query
      const response = await client.introspect();

      if (!response.success || !response.data) {
        // Handle introspection failure
        const errorMessage = response.error?.message || 'Failed to introspect schema';
        const aiError = ErrorHandler.enhance(
          'GRAPHQL_ERROR',
          errorMessage,
          {
            service: validatedInput.service,
            tool: 'introspect_graphql_schema',
            userIntent: 'discover GraphQL schema',
            input: validatedInput,
          }
        );

        return {
          success: false,
          errors: response.error
            ? [
                {
                  message: response.error.message,
                  extensions: response.error.details,
                },
              ]
            : [{ message: 'Failed to introspect schema' }],
          aiError,
        };
      }

      // Parse and simplify the schema
      const schema = this.parseIntrospectionResponse(
        response.data,
        validatedInput.typeName,
        validatedInput.includeDeprecated
      );

      return {
        success: true,
        schema,
      };
    } catch (error) {
      // Handle validation errors and other exceptions
      if (error instanceof ZodError) {
        const aiError = ErrorHandler.enhanceValidationError(error, {
          tool: 'introspect_graphql_schema',
          userIntent: 'discover GraphQL schema',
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
        };
      }

      // Handle service not found errors
      if (error instanceof Error && error.message.includes('Service not found')) {
        const availableServices = this.clientManager.getAvailableGraphQLServices();
        const aiError = ErrorHandler.enhance(
          'SERVICE_NOT_FOUND',
          error.message,
          {
            tool: 'introspect_graphql_schema',
            userIntent: 'discover GraphQL schema',
            input: input as any,
            availableServices,
          },
          error
        );

        return {
          success: false,
          errors: [{ message: error.message }],
          aiError,
        };
      }

      const errorMessage = error instanceof Error ? error.message : String(error);
      const aiError = ErrorHandler.enhance(
        'EXECUTION_ERROR',
        errorMessage,
        {
          tool: 'introspect_graphql_schema',
          userIntent: 'discover GraphQL schema',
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
      };
    }
  }

  /**
   * Parse introspection response into simplified schema
   */
  private parseIntrospectionResponse(
    data: any,
    typeName?: string,
    includeDeprecated: boolean = false
  ): SimplifiedSchema {
    const rawSchema = data.__schema;
    const simplified: SimplifiedSchema = {
      types: [],
    };

    // If specific type requested, find and return only that type
    if (typeName) {
      const type = rawSchema.types.find((t: any) => t.name === typeName);
      if (type) {
        simplified.types = [this.parseType(type, includeDeprecated)];
      }
      return simplified;
    }

    // Parse query type
    if (rawSchema.queryType) {
      const queryType = rawSchema.types.find((t: any) => t.name === rawSchema.queryType.name);
      if (queryType) {
        simplified.queryType = {
          name: queryType.name,
          fields: this.parseFields(queryType.fields, includeDeprecated),
        };
      }
    }

    // Parse mutation type
    if (rawSchema.mutationType) {
      const mutationType = rawSchema.types.find((t: any) => t.name === rawSchema.mutationType.name);
      if (mutationType) {
        simplified.mutationType = {
          name: mutationType.name,
          fields: this.parseFields(mutationType.fields, includeDeprecated),
        };
      }
    }

    // Parse subscription type
    if (rawSchema.subscriptionType) {
      const subscriptionType = rawSchema.types.find(
        (t: any) => t.name === rawSchema.subscriptionType.name
      );
      if (subscriptionType) {
        simplified.subscriptionType = {
          name: subscriptionType.name,
          fields: this.parseFields(subscriptionType.fields, includeDeprecated),
        };
      }
    }

    // Parse all custom types (exclude built-in GraphQL types)
    simplified.types = rawSchema.types
      .filter((type: any) => !type.name.startsWith('__')) // Exclude introspection types
      .filter(
        (type: any) =>
          type.name !== rawSchema.queryType?.name &&
          type.name !== rawSchema.mutationType?.name &&
          type.name !== rawSchema.subscriptionType?.name
      )
      .map((type: any) => this.parseType(type, includeDeprecated));

    return simplified;
  }

  /**
   * Parse a GraphQL type
   */
  private parseType(type: any, includeDeprecated: boolean): GraphQLType {
    const parsed: GraphQLType = {
      name: type.name,
      kind: type.kind,
      description: type.description,
    };

    if (type.fields) {
      parsed.fields = this.parseFields(type.fields, includeDeprecated);
    }

    if (type.inputFields) {
      parsed.inputFields = this.parseFields(type.inputFields, includeDeprecated);
    }

    if (type.interfaces) {
      parsed.interfaces = type.interfaces.map((i: any) => i.name);
    }

    if (type.possibleTypes) {
      parsed.possibleTypes = type.possibleTypes.map((t: any) => t.name);
    }

    if (type.enumValues) {
      parsed.enumValues = type.enumValues
        .filter((ev: any) => includeDeprecated || !ev.isDeprecated)
        .map((ev: any) => ({
          name: ev.name,
          description: ev.description,
          isDeprecated: ev.isDeprecated,
          deprecationReason: ev.deprecationReason,
        }));
    }

    return parsed;
  }

  /**
   * Parse fields array
   */
  private parseFields(fields: any[], includeDeprecated: boolean): GraphQLField[] {
    if (!fields) return [];

    return fields
      .filter((field) => includeDeprecated || !field.isDeprecated)
      .map((field) => ({
        name: field.name,
        description: field.description,
        args: field.args
          ? field.args.map((arg: any) => ({
              name: arg.name,
              type: this.formatType(arg.type),
              description: arg.description,
              defaultValue: arg.defaultValue,
            }))
          : [],
        type: this.formatType(field.type),
        isDeprecated: field.isDeprecated,
        deprecationReason: field.deprecationReason,
      }));
  }

  /**
   * Format type reference into string (handles nested types, lists, non-null)
   */
  private formatType(type: any): string {
    if (!type) return 'Unknown';

    if (type.kind === 'NON_NULL') {
      return `${this.formatType(type.ofType)}!`;
    }

    if (type.kind === 'LIST') {
      return `[${this.formatType(type.ofType)}]`;
    }

    return type.name || 'Unknown';
  }
}
