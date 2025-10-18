/**
 * save_api_pattern tool tests
 */

import { SaveApiPatternTool } from '../../../../src/tools/learning/save-pattern.js';
import type { PatternLearningEngine } from '../../../../src/engine/pattern-learning.js';
import type { APIPattern } from '../../../../src/types/pattern.js';

// Mock PatternLearningEngine
class MockPatternLearningEngine {
  private patterns: Map<string, APIPattern> = new Map();

  async savePattern(pattern: APIPattern): Promise<void> {
    this.patterns.set(pattern.id, pattern);
  }

  getPattern(id: string): APIPattern | undefined {
    return this.patterns.get(id);
  }

  clear(): void {
    this.patterns.clear();
  }
}

describe('SaveApiPatternTool', () => {
  let tool: SaveApiPatternTool;
  let mockEngine: MockPatternLearningEngine;

  beforeEach(() => {
    mockEngine = new MockPatternLearningEngine();
    tool = new SaveApiPatternTool(mockEngine as unknown as PatternLearningEngine);
  });

  afterEach(() => {
    mockEngine.clear();
  });

  describe('getDefinition', () => {
    it('should return tool definition', () => {
      const definition = SaveApiPatternTool.getDefinition();

      expect(definition.name).toBe('save_api_pattern');
      expect(definition.description).toContain('Saves a successful API');
      expect(definition.inputSchema.type).toBe('object');
      expect(definition.inputSchema.required).toContain('name');
      expect(definition.inputSchema.required).toContain('service');
      expect(definition.inputSchema.required).toContain('apiType');
      expect(definition.inputSchema.required).toContain('pattern');
    });
  });

  describe('execute', () => {
    it('should save a REST pattern successfully', async () => {
      const input = {
        name: 'Get Orders',
        description: 'Fetch all orders',
        service: 'orders',
        apiType: 'rest' as const,
        pattern: {
          method: 'GET',
          path: '/api/orders',
          expectedStatus: 200,
        },
        tags: ['orders', 'list'],
      };

      const response = await tool.execute(input);

      expect(response.success).toBe(true);
      expect(response.patternId).toBeTruthy();
      expect(response.message).toContain('saved successfully');
      expect(response.pattern).toBeDefined();
      expect(response.pattern?.name).toBe('Get Orders');
      expect(response.pattern?.service).toBe('orders');
      expect(response.pattern?.apiType).toBe('rest');
      expect(response.pattern?.tags).toEqual(['orders', 'list']);
    });

    it('should save a GraphQL pattern successfully', async () => {
      const input = {
        name: 'Get Member',
        description: 'Fetch member details',
        service: 'catalog',
        apiType: 'graphql' as const,
        pattern: {
          query: 'query GetMember($id: ID!) { member(id: $id) { name } }',
          variables: { id: '123' },
          operationName: 'GetMember',
        },
        tags: ['member', 'query'],
      };

      const response = await tool.execute(input);

      expect(response.success).toBe(true);
      expect(response.patternId).toBeTruthy();
      expect(response.pattern?.apiType).toBe('graphql');
      expect(response.pattern?.pattern).toHaveProperty('query');
    });

    it('should save REST pattern with all optional fields', async () => {
      const input = {
        name: 'Create Order',
        description: 'Create a new order',
        service: 'orders',
        apiType: 'rest' as const,
        pattern: {
          method: 'POST',
          path: '/api/orders',
          pathParams: { id: '123' },
          queryParams: { notify: true },
          body: { items: [] },
          expectedStatus: 201,
        },
        tags: ['orders', 'create'],
      };

      const response = await tool.execute(input);

      expect(response.success).toBe(true);
      expect(response.pattern?.pattern).toHaveProperty('method', 'POST');
      expect(response.pattern?.pattern).toHaveProperty('path', '/api/orders');
      expect(response.pattern?.pattern).toHaveProperty('pathParams');
      expect(response.pattern?.pattern).toHaveProperty('queryParams');
      expect(response.pattern?.pattern).toHaveProperty('body');
    });

    it('should use default description if not provided', async () => {
      const input = {
        name: 'Get Products',
        service: 'catalog',
        apiType: 'rest' as const,
        pattern: {
          method: 'GET',
          path: '/api/products',
        },
      };

      const response = await tool.execute(input);

      expect(response.success).toBe(true);
      expect(response.pattern?.description).toContain('REST pattern for catalog');
    });

    it('should use empty tags array if not provided', async () => {
      const input = {
        name: 'Get Members',
        service: 'members',
        apiType: 'rest' as const,
        pattern: {
          method: 'GET',
          path: '/api/members',
        },
      };

      const response = await tool.execute(input);

      expect(response.success).toBe(true);
      expect(response.pattern?.tags).toEqual([]);
    });

    it('should use status 200 as default for REST', async () => {
      const input = {
        name: 'Get Data',
        service: 'test',
        apiType: 'rest' as const,
        pattern: {
          method: 'GET',
          path: '/api/data',
        },
      };

      const response = await tool.execute(input);

      expect(response.success).toBe(true);
      expect(response.pattern?.pattern).toHaveProperty('expectedStatus', 200);
    });

    it('should initialize metadata correctly', async () => {
      const input = {
        name: 'Test Pattern',
        service: 'test',
        apiType: 'rest' as const,
        pattern: {
          method: 'GET',
          path: '/test',
        },
      };

      const response = await tool.execute(input);

      expect(response.success).toBe(true);
      expect(response.pattern?.metadata.successCount).toBe(0);
      expect(response.pattern?.metadata.failureCount).toBe(0);
      expect(response.pattern?.metadata.avgResponseTime).toBe(0);
      expect(response.pattern?.metadata.createdAt).toBeTruthy();
      expect(response.pattern?.metadata.lastUsed).toBeTruthy();
    });

    it('should reject missing name', async () => {
      const input = {
        service: 'orders',
        apiType: 'rest',
        pattern: {
          method: 'GET',
          path: '/api/orders',
        },
      };

      const response = await tool.execute(input);

      expect(response.success).toBe(false);
      expect(response.error?.code).toBe('VALIDATION_ERROR');
      expect(response.error?.details).toBeDefined();
    });

    it('should reject missing service', async () => {
      const input = {
        name: 'Test Pattern',
        apiType: 'rest',
        pattern: {
          method: 'GET',
          path: '/api/test',
        },
      };

      const response = await tool.execute(input);

      expect(response.success).toBe(false);
      expect(response.error?.code).toBe('VALIDATION_ERROR');
    });

    it('should reject invalid apiType', async () => {
      const input = {
        name: 'Test Pattern',
        service: 'test',
        apiType: 'soap',
        pattern: {
          method: 'GET',
          path: '/api/test',
        },
      };

      const response = await tool.execute(input);

      expect(response.success).toBe(false);
      expect(response.error?.code).toBe('VALIDATION_ERROR');
    });

    it('should reject REST pattern without method and path', async () => {
      const input = {
        name: 'Invalid REST',
        service: 'test',
        apiType: 'rest',
        pattern: {},
      };

      const response = await tool.execute(input);

      expect(response.success).toBe(false);
      expect(response.error?.code).toBe('VALIDATION_ERROR');
    });

    it('should reject GraphQL pattern without query', async () => {
      const input = {
        name: 'Invalid GraphQL',
        service: 'test',
        apiType: 'graphql',
        pattern: {
          variables: { id: '123' },
        },
      };

      const response = await tool.execute(input);

      expect(response.success).toBe(false);
      expect(response.error?.code).toBe('VALIDATION_ERROR');
    });

    it('should generate unique pattern IDs', async () => {
      const input1 = {
        name: 'Pattern 1',
        service: 'test',
        apiType: 'rest' as const,
        pattern: { method: 'GET', path: '/test' },
      };

      const input2 = {
        name: 'Pattern 2',
        service: 'test',
        apiType: 'rest' as const,
        pattern: { method: 'GET', path: '/test' },
      };

      const response1 = await tool.execute(input1);
      const response2 = await tool.execute(input2);

      expect(response1.success).toBe(true);
      expect(response2.success).toBe(true);
      expect(response1.patternId).not.toBe(response2.patternId);
    });

    it('should handle pattern save errors gracefully', async () => {
      // Create a mock that throws an error
      const errorEngine = {
        async savePattern() {
          throw new Error('Database error');
        },
      };

      const errorTool = new SaveApiPatternTool(errorEngine as unknown as PatternLearningEngine);

      const input = {
        name: 'Test Pattern',
        service: 'test',
        apiType: 'rest' as const,
        pattern: { method: 'GET', path: '/test' },
      };

      const response = await errorTool.execute(input);

      expect(response.success).toBe(false);
      expect(response.error?.code).toBe('SAVE_ERROR');
      expect(response.error?.message).toContain('Database error');
    });
  });
});
