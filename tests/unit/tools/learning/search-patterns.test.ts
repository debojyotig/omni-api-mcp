/**
 * search_learned_patterns tool tests
 */

import { SearchLearnedPatternsTool } from '../../../../src/tools/learning/search-patterns.js';
import type { PatternLearningEngine } from '../../../../src/engine/pattern-learning.js';
import type { APIPattern } from '../../../../src/types/pattern.js';
import type { ScoredPattern } from '../../../../src/engine/pattern-matcher.js';

// Mock PatternLearningEngine
class MockPatternLearningEngine {
  private patterns: APIPattern[] = [];

  setPatterns(patterns: APIPattern[]): void {
    this.patterns = patterns;
  }

  async suggestPatterns(context: any): Promise<ScoredPattern[]> {
    let filtered = [...this.patterns];

    // Apply filters
    if (context.service) {
      filtered = filtered.filter((p) => p.service === context.service);
    }
    if (context.apiType) {
      filtered = filtered.filter((p) => p.apiType === context.apiType);
    }
    if (context.tags && context.tags.length > 0) {
      filtered = filtered.filter((p) =>
        p.tags.some((tag) => context.tags.includes(tag))
      );
    }
    if (context.searchText) {
      const search = context.searchText.toLowerCase();
      filtered = filtered.filter(
        (p) =>
          p.name.toLowerCase().includes(search) ||
          p.description.toLowerCase().includes(search)
      );
    }

    // Apply limit
    const limit = context.limit || 10;
    filtered = filtered.slice(0, limit);

    // Return as scored patterns
    return filtered.map((pattern, index) => ({
      pattern,
      score: 100 - index * 10, // Descending scores
      matchReasons: ['Test match'],
    }));
  }
}

describe('SearchLearnedPatternsTool', () => {
  let tool: SearchLearnedPatternsTool;
  let mockEngine: MockPatternLearningEngine;

  // Helper to create test patterns
  const createPattern = (overrides: Partial<APIPattern>): APIPattern => ({
    id: 'test-id',
    name: 'Test Pattern',
    description: 'Test description',
    service: 'test',
    apiType: 'rest',
    pattern: { method: 'GET', path: '/test', expectedStatus: 200 },
    tags: [],
    metadata: {
      createdAt: '2025-01-01',
      lastUsed: '2025-01-01',
      successCount: 5,
      failureCount: 0,
      avgResponseTime: 100,
    },
    ...overrides,
  });

  beforeEach(() => {
    mockEngine = new MockPatternLearningEngine();
    tool = new SearchLearnedPatternsTool(mockEngine as unknown as PatternLearningEngine);
  });

  describe('getDefinition', () => {
    it('should return tool definition', () => {
      const definition = SearchLearnedPatternsTool.getDefinition();

      expect(definition.name).toBe('search_learned_patterns');
      expect(definition.description).toContain('Searches for previously learned');
      expect(definition.inputSchema.type).toBe('object');
      expect(definition.inputSchema.properties.query).toBeDefined();
      expect(definition.inputSchema.properties.service).toBeDefined();
      expect(definition.inputSchema.properties.apiType).toBeDefined();
      expect(definition.inputSchema.properties.tags).toBeDefined();
      expect(definition.inputSchema.properties.limit).toBeDefined();
    });
  });

  describe('execute', () => {
    beforeEach(() => {
      // Setup test patterns
      const patterns = [
        createPattern({
          id: '1',
          name: 'Get Orders',
          service: 'orders',
          apiType: 'rest',
          tags: ['orders', 'list'],
        }),
        createPattern({
          id: '2',
          name: 'Get Member',
          service: 'members',
          apiType: 'graphql',
          tags: ['members', 'profile'],
        }),
        createPattern({
          id: '3',
          name: 'Get Order Details',
          service: 'orders',
          apiType: 'rest',
          tags: ['orders', 'details'],
        }),
      ];
      mockEngine.setPatterns(patterns);
    });

    it('should search by service', async () => {
      const input = { service: 'orders' };

      const response = await tool.execute(input);

      expect(response.success).toBe(true);
      expect(response.total).toBe(2);
      expect(response.patterns.every((p) => p.service === 'orders')).toBe(true);
      expect(response.suggestions).toBeDefined();
      expect(response.suggestions?.scored).toHaveLength(2);
    });

    it('should search by API type', async () => {
      const input = { apiType: 'graphql' as const };

      const response = await tool.execute(input);

      expect(response.success).toBe(true);
      expect(response.total).toBe(1);
      expect(response.patterns[0].apiType).toBe('graphql');
    });

    it('should search by tags', async () => {
      const input = { tags: ['profile'] };

      const response = await tool.execute(input);

      expect(response.success).toBe(true);
      expect(response.total).toBe(1);
      expect(response.patterns[0].tags).toContain('profile');
    });

    it('should search by query text', async () => {
      const input = { query: 'member' };

      const response = await tool.execute(input);

      expect(response.success).toBe(true);
      expect(response.total).toBe(1);
      expect(response.patterns[0].name).toContain('Member');
    });

    it('should combine multiple filters', async () => {
      const input = {
        service: 'orders',
        apiType: 'rest' as const,
        tags: ['list'],
      };

      const response = await tool.execute(input);

      expect(response.success).toBe(true);
      expect(response.total).toBe(1);
      expect(response.patterns[0].id).toBe('1');
    });

    it('should respect limit parameter', async () => {
      const input = { service: 'orders', limit: 1 };

      const response = await tool.execute(input);

      expect(response.success).toBe(true);
      expect(response.total).toBe(1);
      expect(response.patterns).toHaveLength(1);
    });

    it('should use default limit of 10', async () => {
      // Create more than 10 patterns
      const manyPatterns = Array.from({ length: 15 }, (_, i) =>
        createPattern({ id: `pattern-${i}`, service: 'test' })
      );
      mockEngine.setPatterns(manyPatterns);

      const input = { service: 'test' };

      const response = await tool.execute(input);

      expect(response.success).toBe(true);
      expect(response.total).toBeLessThanOrEqual(10);
    });

    it('should return top patterns when no filters', async () => {
      const input = {};

      const response = await tool.execute(input);

      expect(response.success).toBe(true);
      expect(response.total).toBeGreaterThan(0);
      expect(response.patterns).toBeDefined();
      // No suggestions when no criteria
      expect(response.suggestions).toBeUndefined();
    });

    it('should include suggestions with scores', async () => {
      const input = { service: 'orders' };

      const response = await tool.execute(input);

      expect(response.success).toBe(true);
      expect(response.suggestions).toBeDefined();
      expect(response.suggestions?.scored).toBeDefined();
      expect(response.suggestions?.scored[0].score).toBeDefined();
      expect(response.suggestions?.scored[0].matchReasons).toBeDefined();
    });

    it('should include top match in suggestions', async () => {
      const input = { service: 'orders' };

      const response = await tool.execute(input);

      expect(response.success).toBe(true);
      expect(response.suggestions?.topMatch).toBeDefined();
      expect(response.suggestions?.topMatch?.id).toBe(response.patterns[0].id);
    });

    it('should handle empty results', async () => {
      const input = { service: 'nonexistent' };

      const response = await tool.execute(input);

      expect(response.success).toBe(true);
      expect(response.total).toBe(0);
      expect(response.patterns).toEqual([]);
      expect(response.suggestions?.topMatch).toBeUndefined();
    });

    it('should reject invalid limit (negative)', async () => {
      const input = { limit: -1 };

      const response = await tool.execute(input);

      expect(response.success).toBe(false);
      expect(response.error?.code).toBe('VALIDATION_ERROR');
    });

    it('should reject invalid limit (zero)', async () => {
      const input = { limit: 0 };

      const response = await tool.execute(input);

      expect(response.success).toBe(false);
      expect(response.error?.code).toBe('VALIDATION_ERROR');
    });

    it('should reject invalid limit (too large)', async () => {
      const input = { limit: 101 };

      const response = await tool.execute(input);

      expect(response.success).toBe(false);
      expect(response.error?.code).toBe('VALIDATION_ERROR');
    });

    it('should reject invalid apiType', async () => {
      const input = { apiType: 'soap' };

      const response = await tool.execute(input);

      expect(response.success).toBe(false);
      expect(response.error?.code).toBe('VALIDATION_ERROR');
    });

    it('should handle engine errors gracefully', async () => {
      const errorEngine = {
        async suggestPatterns() {
          throw new Error('Database error');
        },
      };

      const errorTool = new SearchLearnedPatternsTool(
        errorEngine as unknown as PatternLearningEngine
      );

      const input = { service: 'test' };
      const response = await errorTool.execute(input);

      expect(response.success).toBe(false);
      expect(response.error?.code).toBe('SEARCH_ERROR');
      expect(response.error?.message).toContain('Database error');
    });

    it('should allow limit of 100', async () => {
      const input = { limit: 100 };

      const response = await tool.execute(input);

      expect(response.success).toBe(true);
    });
  });
});
