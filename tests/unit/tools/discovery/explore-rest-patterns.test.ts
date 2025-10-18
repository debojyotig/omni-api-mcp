/**
 * Tests for Explore REST Patterns Tool
 */

import { ExploreRestPatternsTool } from '../../../../src/tools/discovery/explore-rest-patterns.js';
import type { APIClientManager } from '../../../../src/engine/client-manager.js';
import type { RESTClient } from '../../../../src/engine/rest-client.js';
import type { APIResponse } from '../../../../src/types/client.js';

/**
 * Helper to create mock API response
 */
function createMockResponse(data?: any, status: number = 200): APIResponse {
  const success = status >= 200 && status < 300;
  return {
    success,
    status,
    statusText: success ? 'OK' : 'Error',
    headers: {},
    data,
    metadata: {
      duration: 100,
      attempts: 1,
      timestamp: '2024-01-01T00:00:00Z',
    },
  };
}

describe('ExploreRestPatternsTool', () => {
  let tool: ExploreRestPatternsTool;
  let mockClientManager: jest.Mocked<APIClientManager>;
  let mockRESTClient: jest.Mocked<RESTClient>;

  beforeEach(() => {
    // Create mock REST client
    mockRESTClient = {
      request: jest.fn(),
      get: jest.fn(),
      post: jest.fn(),
      put: jest.fn(),
      patch: jest.fn(),
      delete: jest.fn(),
      setHeaders: jest.fn(),
      addRequestInterceptor: jest.fn(),
      addResponseInterceptor: jest.fn(),
      addErrorInterceptor: jest.fn(),
    } as any;

    // Create mock client manager
    mockClientManager = {
      hasService: jest.fn(),
      getClient: jest.fn(),
      executeRESTRequest: jest.fn(),
    } as any;

    mockClientManager.hasService.mockReturnValue(true);
    mockClientManager.getClient.mockReturnValue(mockRESTClient);

    tool = new ExploreRestPatternsTool(mockClientManager);
  });

  describe('getDefinition', () => {
    it('should return correct tool definition', () => {
      const definition = ExploreRestPatternsTool.getDefinition();

      expect(definition.name).toBe('explore_rest_patterns');
      expect(definition.description).toContain('discover REST API endpoints');
      expect(definition.inputSchema.type).toBe('object');
      expect(definition.inputSchema.properties).toHaveProperty('service');
      expect(definition.inputSchema.properties).toHaveProperty('resource');
      expect(definition.inputSchema.properties).toHaveProperty('resourceId');
      expect(definition.inputSchema.properties).toHaveProperty('patterns');
      expect(definition.inputSchema.properties).toHaveProperty('includeSample');
      expect(definition.inputSchema.required).toEqual(['service', 'resource']);
    });
  });

  describe('input validation', () => {
    it('should accept valid input with all fields', async () => {
      mockRESTClient.request.mockResolvedValue(createMockResponse({ id: '123', name: 'Test' }, 200));

      const result = await tool.execute({
        service: 'test-service',
        resource: 'users',
        resourceId: '123',
        patterns: ['/custom/{resource}/{id}'],
        includeSample: true,
      });

      expect(result.success).toBe(true);
      expect(result.error).toBeUndefined();
    });

    it('should accept valid input with only required fields', async () => {
      mockRESTClient.request.mockResolvedValue(createMockResponse(undefined, 404));

      const result = await tool.execute({
        service: 'test-service',
        resource: 'users',
      });

      expect(result.success).toBe(true);
      expect(result.error).toBeUndefined();
    });

    it('should reject input without service', async () => {
      const result = await tool.execute({
        resource: 'users',
      });

      expect(result.success).toBe(false);
      expect(result.error).toContain('Invalid input');
    });

    it('should reject input without resource', async () => {
      const result = await tool.execute({
        service: 'test-service',
      });

      expect(result.success).toBe(false);
      expect(result.error).toContain('Invalid input');
    });

    it('should reject empty service identifier', async () => {
      const result = await tool.execute({
        service: '',
        resource: 'users',
      });

      expect(result.success).toBe(false);
      expect(result.error).toContain('Service identifier is required');
    });

    it('should reject empty resource name', async () => {
      const result = await tool.execute({
        service: 'test-service',
        resource: '',
      });

      expect(result.success).toBe(false);
      expect(result.error).toContain('Resource name is required');
    });

    it('should default includeSample to false', async () => {
      mockRESTClient.request.mockResolvedValue(createMockResponse({ id: '123', name: 'Test' }, 200));

      const result = await tool.execute({
        service: 'test-service',
        resource: 'users',
      });

      expect(result.success).toBe(true);
      // Sample should not be included
      if (result.foundPatterns.length > 0) {
        expect(result.foundPatterns[0].sampleResponse).toBeUndefined();
      }
    });
  });

  describe('execute', () => {
    it('should return error if service not found', async () => {
      mockClientManager.hasService.mockReturnValue(false);

      const result = await tool.execute({
        service: 'nonexistent',
        resource: 'users',
      });

      expect(result.success).toBe(false);
      expect(result.error).toBe('Service not found: nonexistent');
      expect(result.testedPatterns).toBe(0);
      expect(result.successfulPatterns).toBe(0);
    });

    it('should test default collection patterns without resourceId', async () => {
      mockRESTClient.request.mockResolvedValue(createMockResponse(undefined, 404));

      const result = await tool.execute({
        service: 'test-service',
        resource: 'members',
      });

      expect(result.success).toBe(true);
      // Should test 6 collection patterns
      expect(result.testedPatterns).toBe(6);
      expect(mockRESTClient.request).toHaveBeenCalledTimes(6);

      // Verify pattern substitution
      const calls = mockRESTClient.request.mock.calls;
      expect(calls[0][0].path).toBe('/api/v1/members');
      expect(calls[1][0].path).toBe('/api/v2/members');
      expect(calls[2][0].path).toBe('/api/members');
      expect(calls[3][0].path).toBe('/members');
      expect(calls[4][0].path).toBe('/v1/members');
      expect(calls[5][0].path).toBe('/v2/members');
    });

    it('should test collection and individual patterns with resourceId', async () => {
      mockRESTClient.request.mockResolvedValue(createMockResponse(undefined, 404));

      const result = await tool.execute({
        service: 'test-service',
        resource: 'members',
        resourceId: '12345',
      });

      expect(result.success).toBe(true);
      // Should test 6 collection + 6 individual = 12 patterns
      expect(result.testedPatterns).toBe(12);
      expect(mockRESTClient.request).toHaveBeenCalledTimes(12);

      // Verify individual pattern substitution
      const calls = mockRESTClient.request.mock.calls;
      expect(calls[6][0].path).toBe('/api/v1/members/12345');
      expect(calls[7][0].path).toBe('/api/v2/members/12345');
      expect(calls[11][0].path).toBe('/v2/members/12345');
    });

    it('should use custom patterns when provided', async () => {
      mockRESTClient.request.mockResolvedValue(createMockResponse(undefined, 404));

      const result = await tool.execute({
        service: 'test-service',
        resource: 'products',
        resourceId: '999',
        patterns: ['/custom/{resource}', '/v3/{resource}/{id}', '/api/legacy/{resource}'],
      });

      expect(result.success).toBe(true);
      expect(result.testedPatterns).toBe(3);

      const calls = mockRESTClient.request.mock.calls;
      expect(calls[0][0].path).toBe('/custom/products');
      expect(calls[1][0].path).toBe('/v3/products/999');
      expect(calls[2][0].path).toBe('/api/legacy/products');
    });

    it('should find successful pattern with object response', async () => {
      const mockResponse = {
        id: '123',
        name: 'John Doe',
        email: 'john@example.com',
      };

      mockRESTClient.request.mockImplementation(async (options) => {
        if (options.path === '/api/v1/members') {
          return createMockResponse(mockResponse, 200);
        }
        return createMockResponse(undefined, 404);
      });

      const result = await tool.execute({
        service: 'test-service',
        resource: 'members',
      });

      expect(result.success).toBe(true);
      expect(result.successfulPatterns).toBe(1);
      expect(result.foundPatterns).toHaveLength(1);

      const found = result.foundPatterns[0];
      expect(found.pattern).toBe('/api/v1/members');
      expect(found.fullPath).toBe('/api/v1/members');
      expect(found.statusCode).toBe(200);
      expect(found.method).toBe('GET');
      expect(found.responseStructure.isArray).toBe(false);
      expect(found.responseStructure.topLevelKeys).toEqual(['id', 'name', 'email']);
    });

    it('should find successful pattern with array response', async () => {
      const mockResponse = [
        { id: '1', name: 'User 1' },
        { id: '2', name: 'User 2' },
        { id: '3', name: 'User 3' },
      ];

      mockRESTClient.request.mockImplementation(async (options) => {
        if (options.path === '/api/users') {
          return createMockResponse(mockResponse, 200);
        }
        return createMockResponse(undefined, 404);
      });

      const result = await tool.execute({
        service: 'test-service',
        resource: 'users',
      });

      expect(result.success).toBe(true);
      expect(result.successfulPatterns).toBe(1);

      const found = result.foundPatterns[0];
      expect(found.responseStructure.isArray).toBe(true);
      expect(found.responseStructure.topLevelKeys).toEqual(['id', 'name']);
      expect(found.responseStructure.itemCount).toBe(3);
    });

    it('should find multiple successful patterns', async () => {
      mockRESTClient.request.mockImplementation(async (options) => {
        if (options.path === '/api/v1/orders' || options.path === '/api/v2/orders') {
          return createMockResponse([{ id: '1', status: 'shipped' }], 200);
          return createMockResponse([{ id: '1', status: 'shipped' }], 200);
        }
        return createMockResponse(undefined, 404);
      });
      const result = await tool.execute({
        service: 'test-service',
        resource: 'orders',
      });

      expect(result.success).toBe(true);
      expect(result.successfulPatterns).toBe(2);
      expect(result.foundPatterns).toHaveLength(2);
      expect(result.foundPatterns[0].pattern).toBe('/api/v1/orders');
      expect(result.foundPatterns[1].pattern).toBe('/api/v2/orders');
    });

    it('should include sample response when includeSample is true', async () => {
      const mockResponse = { id: '123', name: 'Test Product' };

      mockRESTClient.request.mockImplementation(async (options) => {
        if (options.path === '/api/products') {
          return createMockResponse(mockResponse, 200);
        }
        return createMockResponse(undefined, 404);
      });

      const result = await tool.execute({
        service: 'test-service',
        resource: 'products',
        includeSample: true,
      });

      expect(result.success).toBe(true);
      expect(result.successfulPatterns).toBe(1);
      expect(result.foundPatterns[0].sampleResponse).toEqual(mockResponse);
    });

    it('should not include sample response when includeSample is false', async () => {
      mockRESTClient.request.mockImplementation(async (options) => {
        if (options.path === '/api/products') {
          return createMockResponse({ id: '123', name: 'Test Product' }, 200);
        }
        return createMockResponse(undefined, 404);
      });

      const result = await tool.execute({
        service: 'test-service',
        resource: 'products',
        includeSample: false,
      });

      expect(result.success).toBe(true);
      expect(result.foundPatterns[0].sampleResponse).toBeUndefined();
    });

    it('should handle empty array response', async () => {
      mockRESTClient.request.mockImplementation(async (options) => {
        if (options.path === '/api/items') {
          return createMockResponse([], 200);
        }
        return createMockResponse(undefined, 404);
      });

      const result = await tool.execute({
        service: 'test-service',
        resource: 'items',
      });

      expect(result.success).toBe(true);
      expect(result.successfulPatterns).toBe(1);

      const found = result.foundPatterns[0];
      expect(found.responseStructure.isArray).toBe(true);
      expect(found.responseStructure.topLevelKeys).toEqual([]);
      expect(found.responseStructure.itemCount).toBe(0);
    });

    it('should handle primitive response', async () => {
      mockRESTClient.request.mockImplementation(async (options) => {
        if (options.path === '/api/count') {
          return createMockResponse(42, 200);
        }
        return createMockResponse(undefined, 404);
      });

      const result = await tool.execute({
        service: 'test-service',
        resource: 'count',
      });

      expect(result.success).toBe(true);
      expect(result.successfulPatterns).toBe(1);

      const found = result.foundPatterns[0];
      expect(found.responseStructure.isArray).toBe(false);
      expect(found.responseStructure.topLevelKeys).toEqual([]);
    });

    it('should handle request exceptions gracefully', async () => {
      mockRESTClient.request.mockRejectedValue(new Error('Network error'));

      const result = await tool.execute({
        service: 'test-service',
        resource: 'failing',
      });

      expect(result.success).toBe(true);
      expect(result.successfulPatterns).toBe(0);
      expect(result.foundPatterns).toHaveLength(0);
      expect(result.testedPatterns).toBe(6);
    });

    it('should return no patterns if all fail', async () => {
      mockRESTClient.request.mockResolvedValue(createMockResponse(undefined, 404));
      mockRESTClient.request.mockResolvedValue(createMockResponse(undefined, 404));
      mockRESTClient.request.mockResolvedValue(createMockResponse(undefined, 404));
      mockRESTClient.request.mockResolvedValue(createMockResponse(undefined, 404));

      const result = await tool.execute({
        service: 'test-service',
        resource: 'nonexistent',
      });

      expect(result.success).toBe(true);
      expect(result.successfulPatterns).toBe(0);
      expect(result.foundPatterns).toHaveLength(0);
      expect(result.testedPatterns).toBe(6);
    });

    it('should only consider 2xx status codes as successful', async () => {
      mockRESTClient.request.mockImplementation(async (options) => {
        // Return different status codes
        if (options.path === '/api/v1/items') {
          return createMockResponse({}, 200); // Success
        } else if (options.path === '/api/v2/items') {
          return createMockResponse(undefined, 404); // Not found
        } else if (options.path === '/api/items') {
          return createMockResponse(undefined, 500); // Server error
        }
        return createMockResponse(undefined, 403);
      });

      const result = await tool.execute({
        service: 'test-service',
        resource: 'items',
      });

      // Only the 200 response should be counted as successful
      expect(result.success).toBe(true);
      expect(result.successfulPatterns).toBe(1);
      expect(result.foundPatterns).toHaveLength(1);
      expect(result.foundPatterns[0].statusCode).toBe(200);
    });
  });
});
