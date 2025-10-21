/**
 * get_service_stats tool tests
 */

import { GetServiceStatsTool } from '../../../../src/tools/learning/service-stats.js';
import type { PatternLearningEngine } from '../../../../src/engine/pattern-learning.js';
import type { APIPattern } from '../../../../src/types/pattern.js';
import type { ScoredPattern } from '../../../../src/engine/pattern-matcher.js';
import type { APIClientManager } from '../../../../src/engine/client-manager.js';
import type { ServiceConfig } from '../../../../src/types/config.js';

// Mock APIClientManager
class MockAPIClientManager {
  private services: Record<string, ServiceConfig> = {
    orders: {
      name: 'orders',
      type: 'rest' as const,
      enabled: true,
      baseUrl: 'https://api.orders.com',
      auth: { type: 'bearer' },
      description: 'Orders API',
    },
    catalog: {
      name: 'catalog',
      type: 'graphql' as const,
      enabled: true,
      baseUrl: 'https://api.catalog.com/graphql',
      auth: { type: 'apiKey' },
      description: 'Catalog GraphQL API',
    },
    disabled: {
      name: 'disabled',
      type: 'rest' as const,
      enabled: false,
      baseUrl: 'https://api.disabled.com',
      auth: { type: 'bearer', token: 'disabled-token' },
      description: 'Disabled service',
    },
  };

  listServices(): string[] {
    return Object.keys(this.services).filter((id) => this.services[id].enabled);
  }

  listAllServices(): string[] {
    return Object.keys(this.services);
  }

  getServiceConfig(serviceId: string): ServiceConfig | undefined {
    return this.services[serviceId];
  }
}

// Mock PatternLearningEngine
class MockPatternLearningEngine {
  private patterns: Map<string, APIPattern> = new Map();

  setPatterns(patterns: APIPattern[]): void {
    this.patterns.clear();
    patterns.forEach((p) => this.patterns.set(p.id, p));
  }

  async getStatistics() {
    const patterns = Array.from(this.patterns.values());

    const byService: Record<string, number> = {};
    const byApiType: Record<string, number> = {};
    let totalUsages = 0;
    let totalSuccesses = 0;

    patterns.forEach((p) => {
      byService[p.service] = (byService[p.service] || 0) + 1;
      byApiType[p.apiType] = (byApiType[p.apiType] || 0) + 1;
      const usages = p.metadata.successCount + p.metadata.failureCount;
      totalUsages += usages;
      totalSuccesses += p.metadata.successCount;
    });

    return {
      totalPatterns: patterns.length,
      byService,
      byApiType,
      totalUsages,
      avgSuccessRate: totalUsages > 0 ? totalSuccesses / totalUsages : 0,
    };
  }

  async getPatternsByService(service: string): Promise<APIPattern[]> {
    return Array.from(this.patterns.values()).filter((p) => p.service === service);
  }

  async suggestPatterns(context: any): Promise<ScoredPattern[]> {
    let filtered = Array.from(this.patterns.values());

    if (context.service) {
      filtered = filtered.filter((p) => p.service === context.service);
    }

    const limit = context.limit || 10;
    filtered = filtered.slice(0, limit);

    return filtered.map((pattern, index) => ({
      pattern,
      score: 100 - index * 10,
      matchReasons: ['Test match'],
    }));
  }
}

describe('GetServiceStatsTool', () => {
  let tool: GetServiceStatsTool;
  let mockEngine: MockPatternLearningEngine;
  let mockClientManager: MockAPIClientManager;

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
      successCount: 10,
      failureCount: 0,
      avgResponseTime: 100,
    },
    ...overrides,
  });

  beforeEach(() => {
    mockEngine = new MockPatternLearningEngine();
    mockClientManager = new MockAPIClientManager();
    tool = new GetServiceStatsTool(
      mockEngine as unknown as PatternLearningEngine,
      mockClientManager as unknown as APIClientManager
    );
  });

  describe('getDefinition', () => {
    it('should return tool definition', () => {
      const definition = GetServiceStatsTool.getDefinition();

      expect(definition.name).toBe('get_service_stats');
      expect(definition.description).toContain('statistics');
      expect(definition.inputSchema.type).toBe('object');
      expect(definition.inputSchema.properties.service).toBeDefined();
    });
  });

  describe('execute', () => {
    beforeEach(() => {
      // Setup test patterns
      const patterns = [
        createPattern({
          id: '1',
          name: 'Pattern 1',
          service: 'orders',
          apiType: 'rest',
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
          name: 'Pattern 2',
          service: 'orders',
          apiType: 'graphql',
          metadata: {
            createdAt: '2025-01-01',
            lastUsed: '2025-01-01',
            successCount: 5,
            failureCount: 5,
            avgResponseTime: 150,
          },
        }),
        createPattern({
          id: '3',
          name: 'Pattern 3',
          service: 'catalog',
          apiType: 'rest',
          metadata: {
            createdAt: '2025-01-01',
            lastUsed: '2025-01-01',
            successCount: 20,
            failureCount: 0,
            avgResponseTime: 80,
          },
        }),
      ];
      mockEngine.setPatterns(patterns);
    });

    it('should return global statistics when no service specified', async () => {
      const input = {};

      const response = await tool.execute(input);

      expect(response.success).toBe(true);
      expect(response.service).toBeUndefined();
      expect(response.stats.totalPatterns).toBe(3);
      expect(response.stats.byService.orders).toBe(2);
      expect(response.stats.byService.catalog).toBe(1);
      expect(response.stats.byApiType.rest).toBe(2);
      expect(response.stats.byApiType.graphql).toBe(1);
      expect(response.stats.totalUsages).toBe(40); // 10+10+20
      expect(response.stats.avgSuccessRate).toBeCloseTo(0.875); // 35/40
    });

    it('should include service configuration information', async () => {
      const input = {};

      const response = await tool.execute(input);

      expect(response.success).toBe(true);
      expect(response.totalServices).toBe(2); // orders and catalog (disabled not counted)
      expect(response.services).toBeDefined();
      expect(response.services?.length).toBe(3); // all services including disabled

      // Check enabled services
      const ordersService = response.services?.find((s) => s.name === 'orders');
      expect(ordersService).toBeDefined();
      expect(ordersService?.type).toBe('rest');
      expect(ordersService?.enabled).toBe(true);
      expect(ordersService?.baseUrl).toBe('https://api.orders.com');
      expect(ordersService?.authType).toBe('bearer');
      expect(ordersService?.description).toBe('Orders API');

      const catalogService = response.services?.find((s) => s.name === 'catalog');
      expect(catalogService).toBeDefined();
      expect(catalogService?.type).toBe('graphql');
      expect(catalogService?.enabled).toBe(true);
      expect(catalogService?.baseUrl).toBe('https://api.catalog.com/graphql');
      expect(catalogService?.authType).toBe('apiKey');

      // Check disabled service
      const disabledService = response.services?.find((s) => s.name === 'disabled');
      expect(disabledService).toBeDefined();
      expect(disabledService?.enabled).toBe(false);
    });

    it('should include top patterns in global stats', async () => {
      const input = {};

      const response = await tool.execute(input);

      expect(response.success).toBe(true);
      expect(response.topPatterns).toBeDefined();
      expect(response.topPatterns?.length).toBeGreaterThan(0);
      expect(response.topPatterns?.[0]).toHaveProperty('id');
      expect(response.topPatterns?.[0]).toHaveProperty('name');
      expect(response.topPatterns?.[0]).toHaveProperty('service');
      expect(response.topPatterns?.[0]).toHaveProperty('successRate');
      expect(response.topPatterns?.[0]).toHaveProperty('usageCount');
      expect(response.topPatterns?.[0]).toHaveProperty('avgResponseTime');
    });

    it('should return service-specific statistics', async () => {
      const input = { service: 'orders' };

      const response = await tool.execute(input);

      expect(response.success).toBe(true);
      expect(response.service).toBe('orders');
      expect(response.servicePatterns).toBeDefined();
      expect(response.servicePatterns?.length).toBe(2);
      expect(response.servicePatterns?.every((p) => p.service === 'orders')).toBe(true);
    });

    it('should include top patterns for specific service', async () => {
      const input = { service: 'orders' };

      const response = await tool.execute(input);

      expect(response.success).toBe(true);
      expect(response.topPatterns).toBeDefined();
      expect(response.topPatterns?.every((p) => p.service === 'orders')).toBe(true);
    });

    it('should calculate success rates correctly', async () => {
      const input = { service: 'orders' };

      const response = await tool.execute(input);

      expect(response.success).toBe(true);
      expect(response.topPatterns).toBeDefined();

      // Pattern 1: 10 successes, 0 failures = 100% (10/10)
      const pattern1 = response.topPatterns?.find((p) => p.id === '1');
      expect(pattern1?.successRate).toBe(1.0);

      // Pattern 2: 5 successes, 5 failures = 50% (5/10)
      const pattern2 = response.topPatterns?.find((p) => p.id === '2');
      expect(pattern2?.successRate).toBe(0.5);
    });

    it('should calculate usage counts correctly', async () => {
      const input = { service: 'orders' };

      const response = await tool.execute(input);

      expect(response.success).toBe(true);

      const pattern1 = response.topPatterns?.find((p) => p.id === '1');
      expect(pattern1?.usageCount).toBe(10); // 10 successes + 0 failures

      const pattern2 = response.topPatterns?.find((p) => p.id === '2');
      expect(pattern2?.usageCount).toBe(10); // 5 successes + 5 failures
    });

    it('should include average response times', async () => {
      const input = {};

      const response = await tool.execute(input);

      expect(response.success).toBe(true);
      expect(response.topPatterns).toBeDefined();
      expect(response.topPatterns?.[0].avgResponseTime).toBeDefined();
      expect(typeof response.topPatterns?.[0].avgResponseTime).toBe('number');
    });

    it('should return empty service patterns for nonexistent service', async () => {
      const input = { service: 'nonexistent' };

      const response = await tool.execute(input);

      expect(response.success).toBe(true);
      expect(response.service).toBe('nonexistent');
      expect(response.servicePatterns).toEqual([]);
      expect(response.topPatterns).toEqual([]);
    });

    it('should handle empty pattern database', async () => {
      mockEngine.setPatterns([]);

      const input = {};

      const response = await tool.execute(input);

      expect(response.success).toBe(true);
      expect(response.stats.totalPatterns).toBe(0);
      expect(response.stats.byService).toEqual({});
      expect(response.stats.byApiType).toEqual({});
      expect(response.stats.totalUsages).toBe(0);
      expect(response.stats.avgSuccessRate).toBe(0);
      expect(response.topPatterns).toEqual([]);
    });

    it('should handle engine errors gracefully', async () => {
      const errorEngine = {
        async getStatistics() {
          throw new Error('Database error');
        },
      };

      const errorTool = new GetServiceStatsTool(
        errorEngine as unknown as PatternLearningEngine,
        mockClientManager as unknown as APIClientManager
      );

      const input = {};
      const response = await errorTool.execute(input);

      expect(response.success).toBe(false);
      expect(response.error?.code).toBe('STATS_ERROR');
      expect(response.error?.message).toContain('Database error');
    });

    it('should accept empty input', async () => {
      const input = {};

      const response = await tool.execute(input);

      expect(response.success).toBe(true);
    });
  });
});
