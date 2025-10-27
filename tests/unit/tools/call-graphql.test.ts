import { describe, it, expect, jest, beforeEach } from '@jest/globals';
import { CallGraphQLTool, CallGraphQLInputSchema } from '../../../src/tools/generic/call-graphql';
import { APIClientManager } from '../../../src/engine/client-manager';
import type { ServiceRegistry } from '../../../src/types/config';

// Mock the client manager
jest.mock('../../../src/engine/client-manager');

describe('CallGraphQLTool', () => {
  let tool: CallGraphQLTool;
  let mockClientManager: jest.Mocked<APIClientManager>;
  let mockGraphQLClient: any;

  beforeEach(() => {
    // Create mock GraphQL client
    mockGraphQLClient = {
      query: jest.fn(),
    };

    // Create mock client manager
    mockClientManager = {
      getGraphQLClient: jest.fn().mockReturnValue(mockGraphQLClient),
      getAvailableGraphQLServices: jest.fn().mockReturnValue(['countries', 'spacex', 'catalog']),
    } as any;

    tool = new CallGraphQLTool(mockClientManager);
  });

  describe('getDefinition', () => {
    it('should return valid MCP tool definition', () => {
      const definition = CallGraphQLTool.getDefinition();

      expect(definition.name).toBe('call_graphql');
      expect(definition.description).toContain('GraphQL');
      expect(definition.inputSchema.type).toBe('object');
      expect(definition.inputSchema.properties.service).toBeDefined();
      expect(definition.inputSchema.properties.query).toBeDefined();
      expect(definition.inputSchema.properties.variables).toBeDefined();
      expect(definition.inputSchema.properties.operationName).toBeDefined();
      expect(definition.inputSchema.required).toEqual(['service', 'query']);
    });
  });

  describe('input validation', () => {
    it('should accept valid input with all fields', () => {
      const input = {
        service: 'countries',
        query: 'query { countries { code name } }',
        variables: { id: '123' },
        operationName: 'GetCountries',
      };

      const result = CallGraphQLInputSchema.safeParse(input);
      expect(result.success).toBe(true);
    });

    it('should accept valid input with only required fields', () => {
      const input = {
        service: 'countries',
        query: 'query { countries { code } }',
      };

      const result = CallGraphQLInputSchema.safeParse(input);
      expect(result.success).toBe(true);
    });

    it('should reject input without service', () => {
      const input = {
        query: 'query { test }',
      };

      const result = CallGraphQLInputSchema.safeParse(input);
      expect(result.success).toBe(false);
    });

    it('should reject input without query', () => {
      const input = {
        service: 'countries',
      };

      const result = CallGraphQLInputSchema.safeParse(input);
      expect(result.success).toBe(false);
    });

    it('should reject empty service identifier', () => {
      const input = {
        service: '',
        query: 'query { test }',
      };

      const result = CallGraphQLInputSchema.safeParse(input);
      expect(result.success).toBe(false);
    });

    it('should reject empty query string', () => {
      const input = {
        service: 'countries',
        query: '',
      };

      const result = CallGraphQLInputSchema.safeParse(input);
      expect(result.success).toBe(false);
    });
  });

  describe('execute', () => {
    it('should execute a successful GraphQL query', async () => {
      const mockData = {
        countries: [
          { code: 'US', name: 'United States' },
          { code: 'CA', name: 'Canada' },
        ],
      };

      mockGraphQLClient.query.mockResolvedValue({
        success: true,
        data: mockData,
        metadata: { duration: 100, attempts: 1, timestamp: new Date().toISOString() },
      });

      const input = {
        service: 'countries',
        query: 'query { countries { code name } }',
      };

      const response = await tool.execute(input);

      expect(response.success).toBe(true);
      expect(response.data).toEqual(mockData);
      expect(response.requestDetails).toBeDefined();
      expect(response.requestDetails.duration).toBeGreaterThanOrEqual(0);
      expect(mockClientManager.getGraphQLClient).toHaveBeenCalledWith('countries');
      expect(mockGraphQLClient.query).toHaveBeenCalledWith({
        query: input.query,
        variables: undefined,
        operationName: undefined,
      });
    });

    it('should execute query with variables', async () => {
      const mockData = {
        country: { code: 'US', name: 'United States' },
      };

      mockGraphQLClient.query.mockResolvedValue({
        success: true,
        data: mockData,
        metadata: { duration: 100, attempts: 1, timestamp: new Date().toISOString() },
      });

      const input = {
        service: 'countries',
        query: 'query GetCountry($code: String!) { country(code: $code) { code name } }',
        variables: { code: 'US' },
      };

      const response = await tool.execute(input);

      expect(response.success).toBe(true);
      expect(response.data).toEqual(mockData);
      expect(mockGraphQLClient.query).toHaveBeenCalledWith({
        query: input.query,
        variables: input.variables,
        operationName: undefined,
      });
    });

    it('should execute query with operation name', async () => {
      const mockData = { countries: [] };

      mockGraphQLClient.query.mockResolvedValue({
        success: true,
        data: mockData,
        metadata: { duration: 100, attempts: 1, timestamp: new Date().toISOString() },
      });

      const input = {
        service: 'countries',
        query: 'query GetCountries { countries { code } } query GetContinents { continents { code } }',
        operationName: 'GetCountries',
      };

      const response = await tool.execute(input);

      expect(response.success).toBe(true);
      expect(response.requestDetails.operationName).toBe('GetCountries');
      expect(mockGraphQLClient.query).toHaveBeenCalledWith({
        query: input.query,
        variables: undefined,
        operationName: 'GetCountries',
      });
    });

    it('should handle GraphQL errors', async () => {
      mockGraphQLClient.query.mockResolvedValue({
        success: false,
        error: {
          code: 'GRAPHQL_ERROR',
          message: 'Field not found',
          details: {
            errors: [{ message: 'Cannot query field "invalid" on type "Query"' }],
          },
        },
        metadata: { duration: 100, attempts: 1, timestamp: new Date().toISOString() },
      });

      const input = {
        service: 'countries',
        query: 'query { invalid }',
      };

      const response = await tool.execute(input);

      expect(response.success).toBe(false);
      expect(response.errors).toBeDefined();
      expect(response.errors?.length).toBeGreaterThan(0);
      expect(response.errors?.[0].message).toContain('Cannot query field');
    });

    it('should handle service not found error', async () => {
      mockClientManager.getGraphQLClient.mockImplementation(() => {
        throw new Error('Service not found: invalid');
      });

      const input = {
        service: 'invalid',
        query: 'query { test }',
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
        query: 'query { test }',
      };

      const response = await tool.execute(input);

      expect(response.success).toBe(false);
      expect(response.errors).toBeDefined();
      expect(response.errors?.[0].message).toContain('does not support GraphQL');
    });

    it('should handle validation errors', async () => {
      const input = {
        service: '',
        query: 'query { test }',
      };

      const response = await tool.execute(input);

      expect(response.success).toBe(false);
      expect(response.errors).toBeDefined();
      expect(response.errors?.[0].message).toBe('Invalid input parameters');
      expect(response.errors?.[0].extensions?.validationErrors).toBeDefined();
    });

    it('should handle network errors', async () => {
      mockGraphQLClient.query.mockResolvedValue({
        success: false,
        error: {
          code: 'UNKNOWN_ERROR',
          message: 'ECONNREFUSED',
        },
        metadata: { duration: 100, attempts: 3, timestamp: new Date().toISOString() },
      });

      const input = {
        service: 'countries',
        query: 'query { countries { code } }',
      };

      const response = await tool.execute(input);

      expect(response.success).toBe(false);
      expect(response.errors).toBeDefined();
    });

    it('should include duration in request details', async () => {
      mockGraphQLClient.query.mockResolvedValue({
        success: true,
        data: { countries: [] },
        metadata: { duration: 100, attempts: 1, timestamp: new Date().toISOString() },
      });

      const input = {
        service: 'countries',
        query: 'query { countries { code } }',
      };

      const response = await tool.execute(input);

      expect(response.success).toBe(true);
      expect(response.requestDetails.duration).toBeGreaterThanOrEqual(0);
      expect(typeof response.requestDetails.duration).toBe('number');
    });

    it('should handle empty response data', async () => {
      mockGraphQLClient.query.mockResolvedValue({
        success: true,
        data: null,
        metadata: { duration: 100, attempts: 1, timestamp: new Date().toISOString() },
      });

      const input = {
        service: 'countries',
        query: 'query { countries { code } }',
      };

      const response = await tool.execute(input);

      expect(response.success).toBe(true);
      expect(response.data).toBeNull();
    });
  });
});
