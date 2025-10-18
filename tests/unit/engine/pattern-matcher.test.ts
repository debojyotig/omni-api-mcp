/**
 * PatternMatcher tests
 */

import { PatternMatcher, type MatchContext, type ScoredPattern } from '../../../src/engine/pattern-matcher.js';
import type { APIPattern } from '../../../src/types/pattern.js';

describe('PatternMatcher', () => {
  let matcher: PatternMatcher;

  beforeEach(() => {
    matcher = new PatternMatcher();
  });

  // Helper to create test patterns
  const createPattern = (overrides: Partial<APIPattern> = {}): APIPattern => ({
    id: 'test-pattern',
    name: 'Test Pattern',
    description: 'A test pattern for testing',
    service: 'test-service',
    apiType: 'rest',
    pattern: {
      method: 'GET',
      path: '/api/test',
      expectedStatus: 200,
    },
    tags: ['test'],
    metadata: {
      createdAt: '2025-10-01T00:00:00Z',
      lastUsed: '2025-10-15T00:00:00Z',
      successCount: 5,
      failureCount: 1,
      avgResponseTime: 100,
    },
    ...overrides,
  });

  describe('findSimilar', () => {
    it('should find patterns matching service', () => {
      const patterns: APIPattern[] = [
        createPattern({ id: '1', service: 'orders', name: 'Get Orders' }),
        createPattern({ id: '2', service: 'catalog', name: 'Get Products' }),
        createPattern({ id: '3', service: 'orders', name: 'Create Order' }),
      ];

      const context: MatchContext = {
        service: 'orders',
      };

      const results = matcher.findSimilar(patterns, context);

      expect(results.length).toBe(2);
      expect(results[0].pattern.id).toBe('1');
      expect(results[1].pattern.id).toBe('3');
      expect(results[0].matchReasons).toContain('Service match: orders');
    });

    it('should find patterns matching API type', () => {
      const patterns: APIPattern[] = [
        createPattern({ id: '1', apiType: 'rest', name: 'REST API' }),
        createPattern({ id: '2', apiType: 'graphql', name: 'GraphQL API' }),
        createPattern({ id: '3', apiType: 'rest', name: 'Another REST API' }),
      ];

      const context: MatchContext = {
        apiType: 'rest',
      };

      const results = matcher.findSimilar(patterns, context);

      expect(results.length).toBe(2);
      expect(results.every((r) => r.pattern.apiType === 'rest')).toBe(true);
    });

    it('should find patterns matching tags', () => {
      const patterns: APIPattern[] = [
        createPattern({ id: '1', tags: ['orders', 'members'], name: 'Order API' }),
        createPattern({ id: '2', tags: ['products', 'catalog'], name: 'Product API' }),
        createPattern({ id: '3', tags: ['orders', 'fulfillment'], name: 'Fulfillment API' }),
      ];

      const context: MatchContext = {
        tags: ['orders'],
      };

      const results = matcher.findSimilar(patterns, context);

      expect(results.length).toBe(2);
      expect(results[0].pattern.id).toBe('1');
      expect(results[1].pattern.id).toBe('3');
    });

    it('should find patterns with partial tag matches', () => {
      const patterns: APIPattern[] = [
        createPattern({ id: '1', tags: ['member-orders'], name: 'Member Orders' }),
        createPattern({ id: '2', tags: ['product'], name: 'Products' }),
      ];

      const context: MatchContext = {
        tags: ['order'],
      };

      const results = matcher.findSimilar(patterns, context);

      expect(results.length).toBe(1);
      expect(results[0].pattern.id).toBe('1');
    });

    it('should find patterns by search text in name', () => {
      const patterns: APIPattern[] = [
        createPattern({ id: '1', name: 'Get Member Orders', description: 'Fetches orders' }),
        createPattern({ id: '2', name: 'Update Member Profile', description: 'Updates profile' }),
        createPattern({ id: '3', name: 'Create Order', description: 'Creates new order' }),
      ];

      const context: MatchContext = {
        searchText: 'order',
      };

      const results = matcher.findSimilar(patterns, context);

      expect(results.length).toBe(2);
      expect(results.some((r) => r.pattern.id === '1')).toBe(true);
      expect(results.some((r) => r.pattern.id === '3')).toBe(true);
    });

    it('should find patterns by search text in description', () => {
      const patterns: APIPattern[] = [
        createPattern({
          id: '1',
          name: 'API Call',
          description: 'Retrieves member information',
        }),
        createPattern({
          id: '2',
          name: 'Another API',
          description: 'Updates product catalog',
        }),
      ];

      const context: MatchContext = {
        searchText: 'member',
      };

      const results = matcher.findSimilar(patterns, context);

      expect(results.length).toBe(1);
      expect(results[0].pattern.id).toBe('1');
    });

    it('should handle exact name match', () => {
      const patterns: APIPattern[] = [
        createPattern({ id: '1', name: 'Get Orders' }),
        createPattern({ id: '2', name: 'Get Order Details' }),
      ];

      const context: MatchContext = {
        searchText: 'get orders',
      };

      const results = matcher.findSimilar(patterns, context);

      expect(results.length).toBe(2);
      expect(results[0].pattern.id).toBe('1'); // Exact match should score higher
    });

    it('should combine multiple matching criteria', () => {
      const patterns: APIPattern[] = [
        createPattern({
          id: '1',
          service: 'orders',
          apiType: 'rest',
          tags: ['members'],
          name: 'Get Member Orders',
        }),
        createPattern({
          id: '2',
          service: 'orders',
          apiType: 'graphql',
          tags: ['products'],
          name: 'Get Products',
        }),
        createPattern({
          id: '3',
          service: 'catalog',
          apiType: 'rest',
          tags: ['members'],
          name: 'Get Member Details',
        }),
      ];

      const context: MatchContext = {
        service: 'orders',
        apiType: 'rest',
        tags: ['members'],
      };

      const results = matcher.findSimilar(patterns, context);

      expect(results.length).toBe(3);
      expect(results[0].pattern.id).toBe('1'); // All criteria match
      expect(results[0].score).toBeGreaterThan(results[1].score);
    });

    it('should respect limit parameter', () => {
      const patterns: APIPattern[] = [
        createPattern({ id: '1', service: 'orders' }),
        createPattern({ id: '2', service: 'orders' }),
        createPattern({ id: '3', service: 'orders' }),
        createPattern({ id: '4', service: 'orders' }),
        createPattern({ id: '5', service: 'orders' }),
      ];

      const context: MatchContext = {
        service: 'orders',
      };

      const results = matcher.findSimilar(patterns, context, 3);

      expect(results.length).toBe(3);
    });

    it('should filter out patterns with zero score', () => {
      const patterns: APIPattern[] = [
        createPattern({ id: '1', service: 'orders' }),
        createPattern({ id: '2', service: 'catalog' }),
        createPattern({ id: '3', service: 'members' }),
      ];

      const context: MatchContext = {
        service: 'orders',
      };

      const results = matcher.findSimilar(patterns, context);

      expect(results.length).toBe(1);
      expect(results[0].pattern.id).toBe('1');
    });

    it('should include success rate in scoring', () => {
      const patterns: APIPattern[] = [
        createPattern({
          id: '1',
          service: 'orders',
          metadata: {
            createdAt: '2025-01-01',
            lastUsed: '2025-01-01',
            successCount: 10,
            failureCount: 0,
            avgResponseTime: 100,
          },
        }),
        createPattern({
          id: '2',
          service: 'orders',
          metadata: {
            createdAt: '2025-01-01',
            lastUsed: '2025-01-01',
            successCount: 5,
            failureCount: 5,
            avgResponseTime: 100,
          },
        }),
      ];

      const context: MatchContext = {
        service: 'orders',
      };

      const results = matcher.findSimilar(patterns, context);

      expect(results[0].pattern.id).toBe('1'); // 100% success rate
      expect(results[0].score).toBeGreaterThan(results[1].score);
    });

    it('should return empty array when no patterns match', () => {
      const patterns: APIPattern[] = [
        createPattern({ id: '1', service: 'orders' }),
        createPattern({ id: '2', service: 'catalog' }),
      ];

      const context: MatchContext = {
        service: 'members',
      };

      const results = matcher.findSimilar(patterns, context);

      expect(results).toEqual([]);
    });

    it('should handle empty pattern array', () => {
      const context: MatchContext = {
        service: 'orders',
      };

      const results = matcher.findSimilar([], context);

      expect(results).toEqual([]);
    });
  });

  describe('calculateQualityScore', () => {
    it('should give high score to patterns with high success rate', () => {
      const pattern = createPattern({
        metadata: {
          createdAt: '2025-01-01',
          lastUsed: new Date().toISOString(), // Recent
          successCount: 100,
          failureCount: 0,
          avgResponseTime: 100,
        },
      });

      const score = matcher.calculateQualityScore(pattern);

      expect(score).toBeGreaterThan(60); // Success rate contributes 60 points max
    });

    it('should give bonus for high usage frequency', () => {
      const highUsage = createPattern({
        metadata: {
          createdAt: '2025-01-01',
          lastUsed: new Date().toISOString(),
          successCount: 1000,
          failureCount: 0,
          avgResponseTime: 100,
        },
      });

      const lowUsage = createPattern({
        metadata: {
          createdAt: '2025-01-01',
          lastUsed: new Date().toISOString(),
          successCount: 5,
          failureCount: 0,
          avgResponseTime: 100,
        },
      });

      const highScore = matcher.calculateQualityScore(highUsage);
      const lowScore = matcher.calculateQualityScore(lowUsage);

      expect(highScore).toBeGreaterThan(lowScore);
    });

    it('should give bonus for recent usage', () => {
      const recent = createPattern({
        metadata: {
          createdAt: '2025-01-01',
          lastUsed: new Date().toISOString(), // Today
          successCount: 10,
          failureCount: 0,
          avgResponseTime: 100,
        },
      });

      const old = createPattern({
        metadata: {
          createdAt: '2024-01-01',
          lastUsed: '2024-01-01T00:00:00Z', // Long ago
          successCount: 10,
          failureCount: 0,
          avgResponseTime: 100,
        },
      });

      const recentScore = matcher.calculateQualityScore(recent);
      const oldScore = matcher.calculateQualityScore(old);

      expect(recentScore).toBeGreaterThan(oldScore);
    });

    it('should handle patterns with no usage', () => {
      const pattern = createPattern({
        metadata: {
          createdAt: '2025-01-01',
          lastUsed: '2025-01-01',
          successCount: 0,
          failureCount: 0,
          avgResponseTime: 0,
        },
      });

      const score = matcher.calculateQualityScore(pattern);

      expect(score).toBeGreaterThanOrEqual(0);
      expect(score).toBeLessThan(100);
    });
  });

  describe('rankByQuality', () => {
    it('should rank patterns by quality score', () => {
      const patterns: APIPattern[] = [
        createPattern({
          id: '1',
          metadata: {
            createdAt: '2025-01-01',
            lastUsed: new Date().toISOString(),
            successCount: 5,
            failureCount: 5,
            avgResponseTime: 100,
          },
        }),
        createPattern({
          id: '2',
          metadata: {
            createdAt: '2025-01-01',
            lastUsed: new Date().toISOString(),
            successCount: 100,
            failureCount: 0,
            avgResponseTime: 100,
          },
        }),
        createPattern({
          id: '3',
          metadata: {
            createdAt: '2025-01-01',
            lastUsed: new Date().toISOString(),
            successCount: 0,
            failureCount: 10,
            avgResponseTime: 100,
          },
        }),
      ];

      const ranked = matcher.rankByQuality(patterns);

      expect(ranked[0].id).toBe('2'); // Highest success rate
      expect(ranked[2].id).toBe('3'); // Lowest success rate
    });

    it('should respect limit parameter', () => {
      const patterns: APIPattern[] = [
        createPattern({ id: '1' }),
        createPattern({ id: '2' }),
        createPattern({ id: '3' }),
        createPattern({ id: '4' }),
        createPattern({ id: '5' }),
      ];

      const ranked = matcher.rankByQuality(patterns, 3);

      expect(ranked.length).toBe(3);
    });

    it('should handle empty array', () => {
      const ranked = matcher.rankByQuality([]);

      expect(ranked).toEqual([]);
    });
  });

  describe('filterByQuery', () => {
    it('should filter by service', () => {
      const patterns: APIPattern[] = [
        createPattern({ id: '1', service: 'orders' }),
        createPattern({ id: '2', service: 'catalog' }),
        createPattern({ id: '3', service: 'orders' }),
      ];

      const filtered = matcher.filterByQuery(patterns, { service: 'orders' });

      expect(filtered.length).toBe(2);
      expect(filtered.every((p) => p.service === 'orders')).toBe(true);
    });

    it('should filter by API type', () => {
      const patterns: APIPattern[] = [
        createPattern({ id: '1', apiType: 'rest' }),
        createPattern({ id: '2', apiType: 'graphql' }),
        createPattern({ id: '3', apiType: 'rest' }),
      ];

      const filtered = matcher.filterByQuery(patterns, { apiType: 'graphql' });

      expect(filtered.length).toBe(1);
      expect(filtered[0].id).toBe('2');
    });

    it('should filter by name (partial match)', () => {
      const patterns: APIPattern[] = [
        createPattern({ id: '1', name: 'Get Member Orders' }),
        createPattern({ id: '2', name: 'Update Member Profile' }),
        createPattern({ id: '3', name: 'Create Order' }),
      ];

      const filtered = matcher.filterByQuery(patterns, { name: 'order' });

      expect(filtered.length).toBe(2);
      expect(filtered.some((p) => p.id === '1')).toBe(true);
      expect(filtered.some((p) => p.id === '3')).toBe(true);
    });

    it('should filter by tags', () => {
      const patterns: APIPattern[] = [
        createPattern({ id: '1', tags: ['orders', 'members'] }),
        createPattern({ id: '2', tags: ['products', 'catalog'] }),
        createPattern({ id: '3', tags: ['orders', 'fulfillment'] }),
      ];

      const filtered = matcher.filterByQuery(patterns, { tags: ['orders'] });

      expect(filtered.length).toBe(2);
      expect(filtered.some((p) => p.id === '1')).toBe(true);
      expect(filtered.some((p) => p.id === '3')).toBe(true);
    });

    it('should combine multiple filters', () => {
      const patterns: APIPattern[] = [
        createPattern({
          id: '1',
          service: 'orders',
          apiType: 'rest',
          name: 'Get Orders',
        }),
        createPattern({
          id: '2',
          service: 'orders',
          apiType: 'graphql',
          name: 'Get Orders',
        }),
        createPattern({
          id: '3',
          service: 'catalog',
          apiType: 'rest',
          name: 'Get Products',
        }),
      ];

      const filtered = matcher.filterByQuery(patterns, {
        service: 'orders',
        apiType: 'rest',
      });

      expect(filtered.length).toBe(1);
      expect(filtered[0].id).toBe('1');
    });

    it('should return all patterns when no filters', () => {
      const patterns: APIPattern[] = [
        createPattern({ id: '1' }),
        createPattern({ id: '2' }),
        createPattern({ id: '3' }),
      ];

      const filtered = matcher.filterByQuery(patterns, {});

      expect(filtered.length).toBe(3);
    });

    it('should handle empty pattern array', () => {
      const filtered = matcher.filterByQuery([], { service: 'orders' });

      expect(filtered).toEqual([]);
    });
  });
});
