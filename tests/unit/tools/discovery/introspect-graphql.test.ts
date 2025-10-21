import { describe, it, expect, jest, beforeEach } from '@jest/globals';
import {
  IntrospectGraphQLTool,
  IntrospectGraphQLInputSchema,
} from '../../../../src/tools/discovery/introspect-graphql';
import { APIClientManager } from '../../../../src/engine/client-manager';
import type { ServiceRegistry } from '../../../../src/types/config';

// Mock the client manager
jest.mock('../../../../src/engine/client-manager');

describe('IntrospectGraphQLTool', () => {
  let tool: IntrospectGraphQLTool;
  let mockClientManager: jest.Mocked<APIClientManager>;
  let mockGraphQLClient: any;

  beforeEach(() => {
    // Create mock GraphQL client
    mockGraphQLClient = {
      introspect: jest.fn(),
    };

    // Create mock client manager
    mockClientManager = {
      getGraphQLClient: jest.fn().mockReturnValue(mockGraphQLClient),
      getAvailableGraphQLServices: jest.fn().mockReturnValue(['countries', 'spacex', 'catalog']),
    } as any;

    tool = new IntrospectGraphQLTool(mockClientManager);
  });

  describe('getDefinition', () => {
    it('should return valid MCP tool definition', () => {
      const definition = IntrospectGraphQLTool.getDefinition();

      expect(definition.name).toBe('introspect_graphql_schema');
      expect(definition.description).toContain('GraphQL');
      expect(definition.description).toContain('schema');
      expect(definition.inputSchema.type).toBe('object');
      expect(definition.inputSchema.properties.service).toBeDefined();
      expect(definition.inputSchema.properties.typeName).toBeDefined();
      expect(definition.inputSchema.properties.includeDeprecated).toBeDefined();
      expect(definition.inputSchema.required).toEqual(['service']);
    });
  });

  describe('input validation', () => {
    it('should accept valid input with all fields', () => {
      const input = {
        service: 'countries',
        typeName: 'Country',
        includeDeprecated: true,
      };

      const result = IntrospectGraphQLInputSchema.safeParse(input);
      expect(result.success).toBe(true);
    });

    it('should accept valid input with only required fields', () => {
      const input = {
        service: 'countries',
      };

      const result = IntrospectGraphQLInputSchema.safeParse(input);
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.includeDeprecated).toBe(false); // default value
      }
    });

    it('should reject input without service', () => {
      const input = {};

      const result = IntrospectGraphQLInputSchema.safeParse(input);
      expect(result.success).toBe(false);
    });

    it('should reject empty service identifier', () => {
      const input = {
        service: '',
      };

      const result = IntrospectGraphQLInputSchema.safeParse(input);
      expect(result.success).toBe(false);
    });

    it('should default includeDeprecated to false', () => {
      const input = {
        service: 'countries',
      };

      const result = IntrospectGraphQLInputSchema.safeParse(input);
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.includeDeprecated).toBe(false);
      }
    });
  });

  describe('execute', () => {
    it('should execute successful introspection and return full schema', async () => {
      const mockIntrospectionData = {
        __schema: {
          queryType: { name: 'Query' },
          mutationType: null,
          subscriptionType: null,
          types: [
            {
              name: 'Query',
              kind: 'OBJECT',
              fields: [
                {
                  name: 'countries',
                  description: 'Get all countries',
                  args: [],
                  type: { kind: 'LIST', ofType: { kind: 'OBJECT', name: 'Country' } },
                  isDeprecated: false,
                },
              ],
            },
            {
              name: 'Country',
              kind: 'OBJECT',
              description: 'A country',
              fields: [
                {
                  name: 'code',
                  description: 'Country code',
                  args: [],
                  type: { kind: 'NON_NULL', ofType: { kind: 'SCALAR', name: 'String' } },
                  isDeprecated: false,
                },
                {
                  name: 'name',
                  description: 'Country name',
                  args: [],
                  type: { kind: 'NON_NULL', ofType: { kind: 'SCALAR', name: 'String' } },
                  isDeprecated: false,
                },
              ],
            },
          ],
        },
      };

      mockGraphQLClient.introspect.mockResolvedValue({
        success: true,
        data: mockIntrospectionData,
        metadata: { duration: 100, attempts: 1, timestamp: new Date().toISOString() },
      });

      const input = {
        service: 'countries',
      };

      const response = await tool.execute(input);

      expect(response.success).toBe(true);
      expect(response.schema).toBeDefined();
      expect(response.schema?.queryType).toBeDefined();
      expect(response.schema?.queryType?.name).toBe('Query');
      expect(response.schema?.queryType?.fields).toBeDefined();
      expect(response.schema?.types).toBeDefined();
      expect(response.schema?.types?.length).toBeGreaterThan(0);
      expect(mockClientManager.getGraphQLClient).toHaveBeenCalledWith('countries');
      expect(mockGraphQLClient.introspect).toHaveBeenCalled();
    });

    it('should filter to specific type when typeName provided', async () => {
      const mockIntrospectionData = {
        __schema: {
          queryType: { name: 'Query' },
          types: [
            {
              name: 'Query',
              kind: 'OBJECT',
              fields: [],
            },
            {
              name: 'Country',
              kind: 'OBJECT',
              description: 'A country',
              fields: [
                {
                  name: 'code',
                  args: [],
                  type: { kind: 'SCALAR', name: 'String' },
                  isDeprecated: false,
                },
              ],
            },
            {
              name: 'City',
              kind: 'OBJECT',
              fields: [],
            },
          ],
        },
      };

      mockGraphQLClient.introspect.mockResolvedValue({
        success: true,
        data: mockIntrospectionData,
        metadata: { duration: 100, attempts: 1, timestamp: new Date().toISOString() },
      });

      const input = {
        service: 'countries',
        typeName: 'Country',
      };

      const response = await tool.execute(input);

      expect(response.success).toBe(true);
      expect(response.schema?.types).toBeDefined();
      expect(response.schema?.types?.length).toBe(1);
      expect(response.schema?.types?.[0].name).toBe('Country');
    });

    it('should filter out deprecated fields when includeDeprecated is false', async () => {
      const mockIntrospectionData = {
        __schema: {
          queryType: { name: 'Query' },
          types: [
            {
              name: 'Query',
              kind: 'OBJECT',
              fields: [
                {
                  name: 'currentField',
                  args: [],
                  type: { kind: 'SCALAR', name: 'String' },
                  isDeprecated: false,
                },
                {
                  name: 'deprecatedField',
                  args: [],
                  type: { kind: 'SCALAR', name: 'String' },
                  isDeprecated: true,
                  deprecationReason: 'Use currentField instead',
                },
              ],
            },
          ],
        },
      };

      mockGraphQLClient.introspect.mockResolvedValue({
        success: true,
        data: mockIntrospectionData,
        metadata: { duration: 100, attempts: 1, timestamp: new Date().toISOString() },
      });

      const input = {
        service: 'countries',
        includeDeprecated: false,
      };

      const response = await tool.execute(input);

      expect(response.success).toBe(true);
      expect(response.schema?.queryType?.fields).toBeDefined();
      expect(response.schema?.queryType?.fields?.length).toBe(1);
      expect(response.schema?.queryType?.fields?.[0].name).toBe('currentField');
    });

    it('should include deprecated fields when includeDeprecated is true', async () => {
      const mockIntrospectionData = {
        __schema: {
          queryType: { name: 'Query' },
          types: [
            {
              name: 'Query',
              kind: 'OBJECT',
              fields: [
                {
                  name: 'currentField',
                  args: [],
                  type: { kind: 'SCALAR', name: 'String' },
                  isDeprecated: false,
                },
                {
                  name: 'deprecatedField',
                  args: [],
                  type: { kind: 'SCALAR', name: 'String' },
                  isDeprecated: true,
                  deprecationReason: 'Use currentField instead',
                },
              ],
            },
          ],
        },
      };

      mockGraphQLClient.introspect.mockResolvedValue({
        success: true,
        data: mockIntrospectionData,
        metadata: { duration: 100, attempts: 1, timestamp: new Date().toISOString() },
      });

      const input = {
        service: 'countries',
        includeDeprecated: true,
      };

      const response = await tool.execute(input);

      expect(response.success).toBe(true);
      expect(response.schema?.queryType?.fields).toBeDefined();
      expect(response.schema?.queryType?.fields?.length).toBe(2);
    });

    it('should handle introspection failure', async () => {
      mockGraphQLClient.introspect.mockResolvedValue({
        success: false,
        error: {
          code: 'GRAPHQL_ERROR',
          message: 'Introspection not allowed',
        },
        metadata: { duration: 100, attempts: 1, timestamp: new Date().toISOString() },
      });

      const input = {
        service: 'countries',
      };

      const response = await tool.execute(input);

      expect(response.success).toBe(false);
      expect(response.errors).toBeDefined();
      expect(response.errors?.[0].message).toContain('Introspection not allowed');
    });

    it('should handle service not found error', async () => {
      mockClientManager.getGraphQLClient.mockImplementation(() => {
        throw new Error('Service not found: invalid');
      });

      const input = {
        service: 'invalid',
      };

      const response = await tool.execute(input);

      expect(response.success).toBe(false);
      expect(response.errors).toBeDefined();
      expect(response.errors?.[0].message).toContain('Service not found');
    });

    it('should handle non-GraphQL service error', async () => {
      mockClientManager.getGraphQLClient.mockImplementation(() => {
        throw new Error('Service is not a GraphQL service: jsonplaceholder');
      });

      const input = {
        service: 'jsonplaceholder',
      };

      const response = await tool.execute(input);

      expect(response.success).toBe(false);
      expect(response.errors).toBeDefined();
      expect(response.errors?.[0].message).toContain('not a GraphQL service');
    });

    it('should handle validation errors', async () => {
      const input = {
        service: '',
      };

      const response = await tool.execute(input);

      expect(response.success).toBe(false);
      expect(response.errors).toBeDefined();
      expect(response.errors?.[0].message).toBe('Invalid input parameters');
      expect(response.errors?.[0].extensions?.validationErrors).toBeDefined();
    });

    it('should correctly format type references', async () => {
      const mockIntrospectionData = {
        __schema: {
          queryType: { name: 'Query' },
          types: [
            {
              name: 'Query',
              kind: 'OBJECT',
              fields: [
                {
                  name: 'testField',
                  args: [],
                  type: {
                    kind: 'NON_NULL',
                    ofType: {
                      kind: 'LIST',
                      ofType: { kind: 'OBJECT', name: 'Country' },
                    },
                  },
                  isDeprecated: false,
                },
              ],
            },
          ],
        },
      };

      mockGraphQLClient.introspect.mockResolvedValue({
        success: true,
        data: mockIntrospectionData,
        metadata: { duration: 100, attempts: 1, timestamp: new Date().toISOString() },
      });

      const input = {
        service: 'countries',
      };

      const response = await tool.execute(input);

      expect(response.success).toBe(true);
      expect(response.schema?.queryType?.fields?.[0].type).toBe('[Country]!');
    });

    it('should exclude built-in GraphQL types (starting with __)', async () => {
      const mockIntrospectionData = {
        __schema: {
          queryType: { name: 'Query' },
          types: [
            {
              name: 'Query',
              kind: 'OBJECT',
              fields: [],
            },
            {
              name: '__Schema',
              kind: 'OBJECT',
              fields: [],
            },
            {
              name: 'Country',
              kind: 'OBJECT',
              fields: [],
            },
          ],
        },
      };

      mockGraphQLClient.introspect.mockResolvedValue({
        success: true,
        data: mockIntrospectionData,
        metadata: { duration: 100, attempts: 1, timestamp: new Date().toISOString() },
      });

      const input = {
        service: 'countries',
      };

      const response = await tool.execute(input);

      expect(response.success).toBe(true);
      const typeNames = response.schema?.types?.map((t) => t.name) || [];
      expect(typeNames).not.toContain('__Schema');
      expect(typeNames).toContain('Country');
    });

    it('should handle mutation type if present', async () => {
      const mockIntrospectionData = {
        __schema: {
          queryType: { name: 'Query' },
          mutationType: { name: 'Mutation' },
          types: [
            {
              name: 'Query',
              kind: 'OBJECT',
              fields: [],
            },
            {
              name: 'Mutation',
              kind: 'OBJECT',
              fields: [
                {
                  name: 'updateCountry',
                  args: [],
                  type: { kind: 'OBJECT', name: 'Country' },
                  isDeprecated: false,
                },
              ],
            },
          ],
        },
      };

      mockGraphQLClient.introspect.mockResolvedValue({
        success: true,
        data: mockIntrospectionData,
        metadata: { duration: 100, attempts: 1, timestamp: new Date().toISOString() },
      });

      const input = {
        service: 'countries',
      };

      const response = await tool.execute(input);

      expect(response.success).toBe(true);
      expect(response.schema?.mutationType).toBeDefined();
      expect(response.schema?.mutationType?.name).toBe('Mutation');
      expect(response.schema?.mutationType?.fields?.length).toBeGreaterThan(0);
    });
  });
});
