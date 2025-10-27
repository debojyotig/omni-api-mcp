/**
 * PatternLearningEngine tests
 */

import { PatternLearningEngine, type InteractionContext, type SuggestionContext } from '../../../src/engine/pattern-learning.js';
import type { PatternStore } from '../../../src/storage/pattern-store.js';
import type { APIPattern, PatternQuery, PatternUsage } from '../../../src/types/pattern.js';

// Mock PatternStore
class MockPatternStore implements PatternStore {
  private patterns: Map<string, APIPattern> = new Map();
  private usageHistory: PatternUsage[] = [];

  async initialize(): Promise<void> {}

  async savePattern(pattern: APIPattern): Promise<void> {
    this.patterns.set(pattern.id, { ...pattern });
  }

  async getPattern(id: string): Promise<APIPattern | null> {
    return this.patterns.get(id) || null;
  }

  async searchPatterns(query: PatternQuery): Promise<APIPattern[]> {
    let results = Array.from(this.patterns.values());

    if (query.service) {
      results = results.filter((p) => p.service === query.service);
    }

    if (query.apiType) {
      results = results.filter((p) => p.apiType === query.apiType);
    }

    if (query.name) {
      const searchName = query.name.toLowerCase();
      results = results.filter((p) => p.name.toLowerCase().includes(searchName));
    }

    if (query.tags && query.tags.length > 0) {
      results = results.filter((p) =>
        query.tags!.some((qt) => p.tags.some((pt) => pt.includes(qt) || qt.includes(pt)))
      );
    }

    if (query.limit) {
      results = results.slice(0, query.limit);
    }

    return results;
  }

  async getPatternsByService(service: string): Promise<APIPattern[]> {
    return Array.from(this.patterns.values()).filter((p) => p.service === service);
  }

  async deletePattern(id: string): Promise<boolean> {
    return this.patterns.delete(id);
  }

  async recordUsage(usage: PatternUsage): Promise<void> {
    this.usageHistory.push(usage);

    const pattern = this.patterns.get(usage.patternId);
    if (pattern) {
      await this.updateMetadata(usage.patternId, usage.success, usage.responseTime);
    }
  }

  async updateMetadata(patternId: string, success: boolean, responseTime: number): Promise<void> {
    const pattern = this.patterns.get(patternId);
    if (!pattern) return;

    if (success) {
      pattern.metadata.successCount++;
    } else {
      pattern.metadata.failureCount++;
    }

    const totalCount = pattern.metadata.successCount + pattern.metadata.failureCount;
    const oldAvg = pattern.metadata.avgResponseTime;
    const newAvg = ((oldAvg * (totalCount - 1)) + responseTime) / totalCount;
    pattern.metadata.avgResponseTime = newAvg;
    pattern.metadata.lastUsed = new Date().toISOString();
  }

  async getAllPatterns(): Promise<APIPattern[]> {
    return Array.from(this.patterns.values());
  }

  async clear(): Promise<void> {
    this.patterns.clear();
    this.usageHistory = [];
  }

  async close(): Promise<void> {}
}

describe('PatternLearningEngine', () => {
  let engine: PatternLearningEngine;
  let store: MockPatternStore;

  beforeEach(async () => {
    store = new MockPatternStore();
    engine = new PatternLearningEngine(store);
    await engine.initialize();
  });

  afterEach(async () => {
    await engine.close();
  });

  describe('recordInteraction', () => {
    it('should save a new successful REST interaction', async () => {
      const context: InteractionContext = {
        service: 'orders',
        apiType: 'rest',
        pattern: {
          method: 'GET',
          path: '/api/orders/{id}',
          expectedStatus: 200,
          response: { id: '123', status: 'pending' },
        } as any,
        success: true,
        responseTime: 150,
      };

      const patternId = await engine.recordInteraction(context);

      expect(patternId).toBeTruthy();

      const saved = await engine.getPattern(patternId!);
      expect(saved).toBeTruthy();
      expect(saved!.service).toBe('orders');
      expect(saved!.apiType).toBe('rest');
      expect(saved!.metadata.successCount).toBe(1);
      expect(saved!.metadata.failureCount).toBe(0);
    });

    it('should save a new successful GraphQL interaction', async () => {
      const context: InteractionContext = {
        service: 'catalog',
        apiType: 'graphql',
        pattern: {
          query: 'query GetProduct($id: ID!) { product(id: $id) { name } }',
          operationName: 'GetProduct',
          response: { data: { product: { name: 'Test Product' } } },
        } as any,
        success: true,
        responseTime: 200,
      };

      const patternId = await engine.recordInteraction(context);

      expect(patternId).toBeTruthy();

      const saved = await engine.getPattern(patternId!);
      expect(saved).toBeTruthy();
      expect(saved!.service).toBe('catalog');
      expect(saved!.apiType).toBe('graphql');
    });

    it('should not save unsuccessful interactions', async () => {
      const context: InteractionContext = {
        service: 'orders',
        apiType: 'rest',
        pattern: {
          method: 'GET',
          path: '/api/orders/{id}',
          expectedStatus: 200,
        },
        success: false,
        responseTime: 150,
        error: 'Not found',
      };

      const patternId = await engine.recordInteraction(context);

      expect(patternId).toBeNull();
    });

    it('should update existing pattern on subsequent interactions', async () => {
      const context: InteractionContext = {
        service: 'orders',
        apiType: 'rest',
        pattern: {
          method: 'GET',
          path: '/api/orders/123',
          expectedStatus: 200,
          response: { id: '123', status: 'pending' },
        } as any,
        success: true,
        responseTime: 150,
      };

      // First interaction
      const id1 = await engine.recordInteraction(context);
      const pattern1 = await engine.getPattern(id1!);
      expect(pattern1!.metadata.successCount).toBe(1);

      // Second interaction with same pattern
      const id2 = await engine.recordInteraction(context);
      expect(id2).toBe(id1); // Same ID

      const pattern2 = await engine.getPattern(id2!);
      expect(pattern2!.metadata.successCount).toBe(2);
    });

    it('should use custom name and description if provided', async () => {
      const context: InteractionContext = {
        service: 'orders',
        apiType: 'rest',
        name: 'Get Order Details',
        description: 'Retrieves detailed order information',
        pattern: {
          method: 'GET',
          path: '/api/orders/{id}',
          expectedStatus: 200,
          response: { id: '123', status: 'pending' },
        } as any,
        success: true,
        responseTime: 150,
      };

      const patternId = await engine.recordInteraction(context);
      const saved = await engine.getPattern(patternId!);

      expect(saved!.name).toBe('Get Order Details');
      expect(saved!.description).toBe('Retrieves detailed order information');
    });

    it('should include tags if provided', async () => {
      const context: InteractionContext = {
        service: 'orders',
        apiType: 'rest',
        tags: ['orders', 'members'],
        pattern: {
          method: 'GET',
          path: '/api/orders/{id}',
          expectedStatus: 200,
          response: { id: '123', status: 'pending' },
        } as any,
        success: true,
        responseTime: 150,
      };

      const patternId = await engine.recordInteraction(context);
      const saved = await engine.getPattern(patternId!);

      expect(saved!.tags).toEqual(['orders', 'members']);
    });

    it('should not record when disabled', async () => {
      const disabledEngine = new PatternLearningEngine(store, { enabled: false });
      await disabledEngine.initialize();

      const context: InteractionContext = {
        service: 'orders',
        apiType: 'rest',
        pattern: {
          method: 'GET',
          path: '/api/orders/{id}',
          expectedStatus: 200,
        },
        success: true,
        responseTime: 150,
      };

      const patternId = await disabledEngine.recordInteraction(context);

      expect(patternId).toBeNull();
      await disabledEngine.close();
    });
  });

  describe('savePattern', () => {
    it('should save a pattern manually', async () => {
      const pattern: APIPattern = {
        id: 'manual-pattern',
        name: 'Manual Pattern',
        description: 'Manually saved pattern',
        service: 'orders',
        apiType: 'rest',
        pattern: {
          method: 'GET',
          path: '/api/orders',
          expectedStatus: 200,
        },
        tags: ['manual'],
        metadata: {
          createdAt: new Date().toISOString(),
          lastUsed: new Date().toISOString(),
          successCount: 0,
          failureCount: 0,
          avgResponseTime: 0,
        },
      };

      await engine.savePattern(pattern);

      const saved = await engine.getPattern('manual-pattern');
      expect(saved).toBeTruthy();
      expect(saved!.name).toBe('Manual Pattern');
    });

    it('should respect maxPatterns limit', async () => {
      const limitedEngine = new PatternLearningEngine(store, { maxPatterns: 3 });
      await limitedEngine.initialize();

      // Save 4 patterns
      for (let i = 0; i < 4; i++) {
        const pattern: APIPattern = {
          id: `pattern-${i}`,
          name: `Pattern ${i}`,
          description: `Pattern ${i}`,
          service: 'test',
          apiType: 'rest',
          pattern: {
            method: 'GET',
            path: `/api/test/${i}`,
            expectedStatus: 200,
          },
          tags: [],
          metadata: {
            createdAt: new Date().toISOString(),
            lastUsed: new Date().toISOString(),
            successCount: i, // Different success counts for quality ranking
            failureCount: 0,
            avgResponseTime: 100,
          },
        };

        await limitedEngine.savePattern(pattern);
      }

      // Should only have 3 patterns (lowest quality was removed)
      const allPatterns = await store.getAllPatterns();
      expect(allPatterns.length).toBe(3);

      await limitedEngine.close();
    });
  });

  describe('searchPatterns', () => {
    beforeEach(async () => {
      // Add test patterns
      const patterns: APIPattern[] = [
        {
          id: '1',
          name: 'Get Orders',
          description: 'Get all orders',
          service: 'orders',
          apiType: 'rest',
          pattern: { method: 'GET', path: '/api/orders', expectedStatus: 200 },
          tags: ['orders'],
          metadata: {
            createdAt: '2025-01-01',
            lastUsed: '2025-01-01',
            successCount: 5,
            failureCount: 0,
            avgResponseTime: 100,
          },
        },
        {
          id: '2',
          name: 'Get Products',
          description: 'Get all products',
          service: 'catalog',
          apiType: 'graphql',
          pattern: { query: 'query { products { id name } }' },
          tags: ['products'],
          metadata: {
            createdAt: '2025-01-01',
            lastUsed: '2025-01-01',
            successCount: 10,
            failureCount: 0,
            avgResponseTime: 150,
          },
        },
      ];

      for (const pattern of patterns) {
        await store.savePattern(pattern);
      }
    });

    it('should search by service', async () => {
      const results = await engine.searchPatterns({ service: 'orders' });

      expect(results.length).toBe(1);
      expect(results[0].id).toBe('1');
    });

    it('should search by API type', async () => {
      const results = await engine.searchPatterns({ apiType: 'graphql' });

      expect(results.length).toBe(1);
      expect(results[0].id).toBe('2');
    });

    it('should search by name', async () => {
      const results = await engine.searchPatterns({ name: 'orders' });

      expect(results.length).toBe(1);
      expect(results[0].id).toBe('1');
    });

    it('should search by tags', async () => {
      const results = await engine.searchPatterns({ tags: ['products'] });

      expect(results.length).toBe(1);
      expect(results[0].id).toBe('2');
    });
  });

  describe('suggestPatterns', () => {
    beforeEach(async () => {
      // Add test patterns with varying quality
      const patterns: APIPattern[] = [
        {
          id: '1',
          name: 'Get Member Orders',
          description: 'Get all orders for a member',
          service: 'orders',
          apiType: 'rest',
          pattern: { method: 'GET', path: '/api/members/{id}/orders', expectedStatus: 200 },
          tags: ['orders', 'members'],
          metadata: {
            createdAt: '2025-01-01',
            lastUsed: new Date().toISOString(),
            successCount: 50,
            failureCount: 0,
            avgResponseTime: 100,
          },
        },
        {
          id: '2',
          name: 'Get Orders',
          description: 'Get all orders',
          service: 'orders',
          apiType: 'rest',
          pattern: { method: 'GET', path: '/api/orders', expectedStatus: 200 },
          tags: ['orders'],
          metadata: {
            createdAt: '2025-01-01',
            lastUsed: '2024-01-01', // Old
            successCount: 5,
            failureCount: 5,
            avgResponseTime: 200,
          },
        },
        {
          id: '3',
          name: 'Get Products',
          description: 'Get all products',
          service: 'catalog',
          apiType: 'graphql',
          pattern: { query: 'query { products { id } }' },
          tags: ['products'],
          metadata: {
            createdAt: '2025-01-01',
            lastUsed: new Date().toISOString(),
            successCount: 20,
            failureCount: 0,
            avgResponseTime: 150,
          },
        },
      ];

      for (const pattern of patterns) {
        await store.savePattern(pattern);
      }
    });

    it('should suggest patterns by service', async () => {
      const context: SuggestionContext = {
        service: 'orders',
      };

      const suggestions = await engine.suggestPatterns(context);

      expect(suggestions.length).toBe(2);
      expect(suggestions[0].pattern.id).toBe('1'); // Higher quality
    });

    it('should suggest patterns by API type', async () => {
      const context: SuggestionContext = {
        apiType: 'graphql',
      };

      const suggestions = await engine.suggestPatterns(context);

      expect(suggestions.length).toBe(1);
      expect(suggestions[0].pattern.id).toBe('3');
    });

    it('should suggest patterns by tags', async () => {
      const context: SuggestionContext = {
        tags: ['members'],
      };

      const suggestions = await engine.suggestPatterns(context);

      expect(suggestions.length).toBe(1);
      expect(suggestions[0].pattern.id).toBe('1');
    });

    it('should suggest patterns by search text', async () => {
      const context: SuggestionContext = {
        searchText: 'member',
      };

      const suggestions = await engine.suggestPatterns(context);

      expect(suggestions.length).toBe(1);
      expect(suggestions[0].pattern.id).toBe('1');
    });

    it('should respect limit parameter', async () => {
      const context: SuggestionContext = {
        service: 'orders',
        limit: 1,
      };

      const suggestions = await engine.suggestPatterns(context);

      expect(suggestions.length).toBe(1);
    });

    it('should return top quality patterns when no context', async () => {
      const suggestions = await engine.suggestPatterns({});

      expect(suggestions.length).toBe(3);
      expect(suggestions[0].pattern.id).toBe('1'); // Highest quality
    });

    it('should include scores and match reasons', async () => {
      const context: SuggestionContext = {
        service: 'orders',
      };

      const suggestions = await engine.suggestPatterns(context);

      expect(suggestions[0].score).toBeGreaterThan(0);
      expect(suggestions[0].matchReasons.length).toBeGreaterThan(0);
    });
  });

  describe('getPatternsByService', () => {
    beforeEach(async () => {
      await store.savePattern({
        id: '1',
        name: 'Pattern 1',
        description: 'Test',
        service: 'orders',
        apiType: 'rest',
        pattern: { method: 'GET', path: '/test', expectedStatus: 200 },
        tags: [],
        metadata: {
          createdAt: '2025-01-01',
          lastUsed: '2025-01-01',
          successCount: 0,
          failureCount: 0,
          avgResponseTime: 0,
        },
      });

      await store.savePattern({
        id: '2',
        name: 'Pattern 2',
        description: 'Test',
        service: 'catalog',
        apiType: 'rest',
        pattern: { method: 'GET', path: '/test', expectedStatus: 200 },
        tags: [],
        metadata: {
          createdAt: '2025-01-01',
          lastUsed: '2025-01-01',
          successCount: 0,
          failureCount: 0,
          avgResponseTime: 0,
        },
      });
    });

    it('should get patterns for a service', async () => {
      const patterns = await engine.getPatternsByService('orders');

      expect(patterns.length).toBe(1);
      expect(patterns[0].id).toBe('1');
    });
  });

  describe('recordUsage', () => {
    it('should record successful usage', async () => {
      // First create a pattern
      await store.savePattern({
        id: 'test-pattern',
        name: 'Test',
        description: 'Test',
        service: 'test',
        apiType: 'rest',
        pattern: { method: 'GET', path: '/test', expectedStatus: 200 },
        tags: [],
        metadata: {
          createdAt: '2025-01-01',
          lastUsed: '2025-01-01',
          successCount: 0,
          failureCount: 0,
          avgResponseTime: 0,
        },
      });

      await engine.recordUsage('test-pattern', true, 150);

      const pattern = await engine.getPattern('test-pattern');
      expect(pattern!.metadata.successCount).toBe(1);
      expect(pattern!.metadata.avgResponseTime).toBe(150);
    });

    it('should record failed usage', async () => {
      await store.savePattern({
        id: 'test-pattern',
        name: 'Test',
        description: 'Test',
        service: 'test',
        apiType: 'rest',
        pattern: { method: 'GET', path: '/test', expectedStatus: 200 },
        tags: [],
        metadata: {
          createdAt: '2025-01-01',
          lastUsed: '2025-01-01',
          successCount: 0,
          failureCount: 0,
          avgResponseTime: 0,
        },
      });

      await engine.recordUsage('test-pattern', false, 150, 'Error occurred');

      const pattern = await engine.getPattern('test-pattern');
      expect(pattern!.metadata.failureCount).toBe(1);
    });
  });

  describe('getStatistics', () => {
    it('should return statistics', async () => {
      await store.savePattern({
        id: '1',
        name: 'Pattern 1',
        description: 'Test',
        service: 'orders',
        apiType: 'rest',
        pattern: { method: 'GET', path: '/test', expectedStatus: 200 },
        tags: [],
        metadata: {
          createdAt: '2025-01-01',
          lastUsed: '2025-01-01',
          successCount: 10,
          failureCount: 0,
          avgResponseTime: 100,
        },
      });

      await store.savePattern({
        id: '2',
        name: 'Pattern 2',
        description: 'Test',
        service: 'catalog',
        apiType: 'graphql',
        pattern: { query: 'query { }' },
        tags: [],
        metadata: {
          createdAt: '2025-01-01',
          lastUsed: '2025-01-01',
          successCount: 5,
          failureCount: 5,
          avgResponseTime: 150,
        },
      });

      const stats = await engine.getStatistics();

      expect(stats.totalPatterns).toBe(2);
      expect(stats.byService.orders).toBe(1);
      expect(stats.byService.catalog).toBe(1);
      expect(stats.byApiType.rest).toBe(1);
      expect(stats.byApiType.graphql).toBe(1);
      expect(stats.totalUsages).toBe(20);
      expect(stats.avgSuccessRate).toBe(0.75); // 15 successes / 20 total
    });
  });

  describe('clearPatterns', () => {
    it('should clear all patterns', async () => {
      await store.savePattern({
        id: '1',
        name: 'Pattern 1',
        description: 'Test',
        service: 'test',
        apiType: 'rest',
        pattern: { method: 'GET', path: '/test', expectedStatus: 200 },
        tags: [],
        metadata: {
          createdAt: '2025-01-01',
          lastUsed: '2025-01-01',
          successCount: 0,
          failureCount: 0,
          avgResponseTime: 0,
        },
      });

      await engine.clearPatterns();

      const patterns = await store.getAllPatterns();
      expect(patterns.length).toBe(0);
    });
  });
});
