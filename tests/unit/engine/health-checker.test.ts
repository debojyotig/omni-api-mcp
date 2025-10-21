import { HealthChecker, SystemHealthStatus, ServiceHealthStatus } from '../../../src/engine/health-checker';
import type { APIClientManager } from '../../../src/engine/client-manager';
import type { CacheManager } from '../../../src/engine/cache-manager';
import type { PatternLearningEngine } from '../../../src/engine/pattern-learning';
import type { RESTClient } from '../../../src/engine/rest-client';
import type { GraphQLClient } from '../../../src/engine/graphql-client';
import type { ServiceConfig } from '../../../src/types/config';

describe('HealthChecker', () => {
  describe('constructor', () => {
    it('should create instance with default configuration', () => {
      const healthChecker = new HealthChecker();
      expect(healthChecker).toBeInstanceOf(HealthChecker);
    });

    it('should create instance with custom configuration', () => {
      const healthChecker = new HealthChecker(undefined, undefined, undefined, {
        serviceTimeout: 10000,
        includeServiceCheck: false,
      });
      expect(healthChecker).toBeInstanceOf(HealthChecker);
    });

    it('should create instance with all components', () => {
      const mockClientManager = {} as APIClientManager;
      const mockCacheManager = {} as CacheManager;
      const mockLearningEngine = {} as PatternLearningEngine;

      const healthChecker = new HealthChecker(
        mockClientManager,
        mockCacheManager,
        mockLearningEngine
      );
      expect(healthChecker).toBeInstanceOf(HealthChecker);
    });
  });

  describe('check()', () => {
    it('should return healthy status with no components configured', async () => {
      const healthChecker = new HealthChecker();
      const report = await healthChecker.check();

      expect(report.status).toBe('healthy');
      expect(report.timestamp).toBeDefined();
      expect(report.services).toEqual({});
      expect(report.cacheStats.enabled).toBe(false);
      expect(report.patternLearning.enabled).toBe(false);
      expect(report.uptime).toBeGreaterThan(0);
    });

    it('should return cache stats when cache manager provided', async () => {
      const mockCacheManager = {
        getStats: jest.fn().mockResolvedValue({
          size: 42,
          keys: ['key1', 'key2', 'key3'],
        }),
      } as unknown as CacheManager;

      const healthChecker = new HealthChecker(undefined, mockCacheManager);
      const report = await healthChecker.check();

      expect(report.cacheStats.enabled).toBe(true);
      expect(report.cacheStats.entries).toBe(42);
      expect(report.cacheStats.keys).toHaveLength(3);
      expect(report.cacheStats.size).toBe('42 entries');
      expect(mockCacheManager.getStats).toHaveBeenCalled();
    });

    it('should handle cache stats error gracefully', async () => {
      const mockCacheManager = {
        getStats: jest.fn().mockRejectedValue(new Error('Cache error')),
      } as unknown as CacheManager;

      const healthChecker = new HealthChecker(undefined, mockCacheManager);
      const report = await healthChecker.check();

      expect(report.cacheStats.enabled).toBe(false);
      expect(report.cacheStats.entries).toBe(0);
      expect(report.cacheStats.size).toBe('Error retrieving stats');
    });

    it('should return pattern learning stats when learning engine provided', async () => {
      const mockLearningEngine = {
        getStatistics: jest.fn().mockResolvedValue({
          totalPatterns: 100,
          byService: { service1: 50, service2: 50 },
          byApiType: { rest: 70, graphql: 30 },
          totalUsages: 500,
          avgSuccessRate: 0.95,
        }),
      } as unknown as PatternLearningEngine;

      const healthChecker = new HealthChecker(undefined, undefined, mockLearningEngine);
      const report = await healthChecker.check();

      expect(report.patternLearning.enabled).toBe(true);
      expect(report.patternLearning.totalPatterns).toBe(100);
      expect(report.patternLearning.recentUsage).toBe(500);
      expect(report.patternLearning.avgSuccessRate).toBe(0.95);
      expect(report.patternLearning.byService).toEqual({ service1: 50, service2: 50 });
      expect(report.patternLearning.byApiType).toEqual({ rest: 70, graphql: 30 });
      expect(mockLearningEngine.getStatistics).toHaveBeenCalled();
    });

    it('should handle pattern learning stats error gracefully', async () => {
      const mockLearningEngine = {
        getStatistics: jest.fn().mockRejectedValue(new Error('Learning engine error')),
      } as unknown as PatternLearningEngine;

      const healthChecker = new HealthChecker(undefined, undefined, mockLearningEngine);
      const report = await healthChecker.check();

      expect(report.patternLearning.enabled).toBe(false);
      expect(report.patternLearning.totalPatterns).toBe(0);
    });

    it('should skip service checks when includeServiceCheck is false', async () => {
      const mockClientManager = {
        listServices: jest.fn().mockReturnValue(['service1', 'service2']),
      } as unknown as APIClientManager;

      const healthChecker = new HealthChecker(mockClientManager, undefined, undefined, {
        includeServiceCheck: false,
        serviceTimeout: 5000,
      });

      const report = await healthChecker.check();

      expect(report.services).toEqual({});
      expect(mockClientManager.listServices).not.toHaveBeenCalled();
    });

    it('should check services when client manager provided', async () => {
      const mockRESTClient = {
        request: jest.fn().mockResolvedValue({ status: 200, data: {} }),
      } as unknown as RESTClient;

      const mockServiceConfig: ServiceConfig = {
        name: 'Test Service',
        type: 'rest',
        enabled: true,
        baseUrl: 'https://api.example.com',
        auth: { type: 'custom', customProvider: 'none' },
      };

      const mockClientManager = {
        listServices: jest.fn().mockReturnValue(['test-service']),
        getServiceConfig: jest.fn().mockReturnValue(mockServiceConfig),
        getClient: jest.fn().mockReturnValue(mockRESTClient),
      } as unknown as APIClientManager;

      const healthChecker = new HealthChecker(mockClientManager);
      const report = await healthChecker.check();

      expect(report.services['test-service']).toBeDefined();
      expect(report.services['test-service'].status).toBe('up');
      expect(report.services['test-service'].latency).toBeGreaterThanOrEqual(0);
      expect(mockClientManager.listServices).toHaveBeenCalled();
      expect(mockClientManager.getClient).toHaveBeenCalledWith('test-service');
    });

    it('should mark service as degraded when response is slow', async () => {
      const mockRESTClient = {
        request: jest.fn().mockImplementation(() => {
          return new Promise((resolve) => {
            setTimeout(() => resolve({ status: 200, data: {} }), 4500); // 4.5 seconds
          });
        }),
      } as unknown as RESTClient;

      const mockServiceConfig: ServiceConfig = {
        name: 'Slow Service',
        type: 'rest',
        enabled: true,
        baseUrl: 'https://api.slow.com',
        auth: { type: 'custom', customProvider: 'none' },
      };

      const mockClientManager = {
        listServices: jest.fn().mockReturnValue(['slow-service']),
        getServiceConfig: jest.fn().mockReturnValue(mockServiceConfig),
        getClient: jest.fn().mockReturnValue(mockRESTClient),
      } as unknown as APIClientManager;

      const healthChecker = new HealthChecker(mockClientManager, undefined, undefined, {
        serviceTimeout: 5000,
        includeServiceCheck: true,
      });

      const report = await healthChecker.check();

      expect(report.services['slow-service']).toBeDefined();
      expect(report.services['slow-service'].status).toBe('degraded');
      expect(report.services['slow-service'].latency).toBeGreaterThanOrEqual(4000);
    }, 10000); // Increase test timeout

    it('should mark service as down when request fails', async () => {
      const mockRESTClient = {
        request: jest.fn().mockRejectedValue(new Error('Connection refused')),
      } as unknown as RESTClient;

      const mockServiceConfig: ServiceConfig = {
        name: 'Down Service',
        type: 'rest',
        enabled: true,
        baseUrl: 'https://api.down.com',
        auth: { type: 'custom', customProvider: 'none' },
      };

      const mockClientManager = {
        listServices: jest.fn().mockReturnValue(['down-service']),
        getServiceConfig: jest.fn().mockReturnValue(mockServiceConfig),
        getClient: jest.fn().mockReturnValue(mockRESTClient),
      } as unknown as APIClientManager;

      const healthChecker = new HealthChecker(mockClientManager);
      const report = await healthChecker.check();

      expect(report.services['down-service']).toBeDefined();
      expect(report.services['down-service'].status).toBe('down');
      expect(report.services['down-service'].error).toBe('Connection refused');
    });

    it('should check GraphQL services with introspection query', async () => {
      const mockGraphQLClient = {
        query: jest.fn().mockResolvedValue({ __typename: 'Query' }),
      } as unknown as GraphQLClient;

      const mockServiceConfig: ServiceConfig = {
        name: 'GraphQL Service',
        type: 'graphql',
        enabled: true,
        baseUrl: 'https://graphql.example.com',
        auth: { type: 'custom', customProvider: 'none' },
      };

      const mockClientManager = {
        listServices: jest.fn().mockReturnValue(['graphql-service']),
        getServiceConfig: jest.fn().mockReturnValue(mockServiceConfig),
        getGraphQLClient: jest.fn().mockReturnValue(mockGraphQLClient),
      } as unknown as APIClientManager;

      const healthChecker = new HealthChecker(mockClientManager);
      const report = await healthChecker.check();

      expect(report.services['graphql-service']).toBeDefined();
      expect(report.services['graphql-service'].status).toBe('up');
      expect(mockGraphQLClient.query).toHaveBeenCalledWith(
        { query: '{ __typename }' }
      );
    });

    it('should mark disabled service as down', async () => {
      const mockServiceConfig: ServiceConfig = {
        name: 'Disabled Service',
        type: 'rest',
        enabled: false,
        baseUrl: 'https://api.disabled.com',
        auth: { type: 'custom', customProvider: 'none' },
      };

      const mockClientManager = {
        listServices: jest.fn().mockReturnValue(['disabled-service']),
        getServiceConfig: jest.fn().mockReturnValue(mockServiceConfig),
      } as unknown as APIClientManager;

      const healthChecker = new HealthChecker(mockClientManager);
      const report = await healthChecker.check();

      expect(report.services['disabled-service']).toBeDefined();
      expect(report.services['disabled-service'].status).toBe('down');
      expect(report.services['disabled-service'].error).toBe('Service is disabled');
    });

    it('should handle service config not found', async () => {
      const mockClientManager = {
        listServices: jest.fn().mockReturnValue(['missing-service']),
        getServiceConfig: jest.fn().mockReturnValue(undefined),
      } as unknown as APIClientManager;

      const healthChecker = new HealthChecker(mockClientManager);
      const report = await healthChecker.check();

      expect(report.services['missing-service']).toBeDefined();
      expect(report.services['missing-service'].status).toBe('down');
      expect(report.services['missing-service'].error).toBe('Service configuration not found');
    });
  });

  describe('calculateOverallStatus()', () => {
    it('should return healthy when all services are up', async () => {
      const mockRESTClient = {
        request: jest.fn().mockResolvedValue({ status: 200, data: {} }),
      } as unknown as RESTClient;

      const mockServiceConfig: ServiceConfig = {
        name: 'Service',
        type: 'rest',
        enabled: true,
        baseUrl: 'https://api.example.com',
        auth: { type: 'custom', customProvider: 'none' },
      };

      const mockClientManager = {
        listServices: jest.fn().mockReturnValue(['service1', 'service2']),
        getServiceConfig: jest.fn().mockReturnValue(mockServiceConfig),
        getClient: jest.fn().mockReturnValue(mockRESTClient),
      } as unknown as APIClientManager;

      const healthChecker = new HealthChecker(mockClientManager);
      const report = await healthChecker.check();

      expect(report.status).toBe('healthy');
    });

    it('should return degraded when some services are down', async () => {
      let callCount = 0;
      const mockRESTClient = {
        request: jest.fn().mockImplementation(() => {
          callCount++;
          if (callCount === 1) {
            return Promise.resolve({ status: 200, data: {} });
          } else {
            return Promise.reject(new Error('Service down'));
          }
        }),
      } as unknown as RESTClient;

      const mockServiceConfig: ServiceConfig = {
        name: 'Service',
        type: 'rest',
        enabled: true,
        baseUrl: 'https://api.example.com',
        auth: { type: 'custom', customProvider: 'none' },
      };

      const mockClientManager = {
        listServices: jest.fn().mockReturnValue(['service1', 'service2']),
        getServiceConfig: jest.fn().mockReturnValue(mockServiceConfig),
        getClient: jest.fn().mockReturnValue(mockRESTClient),
      } as unknown as APIClientManager;

      const healthChecker = new HealthChecker(mockClientManager);
      const report = await healthChecker.check();

      expect(report.status).toBe('degraded');
    });

    it('should return down when all services are down', async () => {
      const mockRESTClient = {
        request: jest.fn().mockRejectedValue(new Error('Service down')),
      } as unknown as RESTClient;

      const mockServiceConfig: ServiceConfig = {
        name: 'Service',
        type: 'rest',
        enabled: true,
        baseUrl: 'https://api.example.com',
        auth: { type: 'custom', customProvider: 'none' },
      };

      const mockClientManager = {
        listServices: jest.fn().mockReturnValue(['service1', 'service2']),
        getServiceConfig: jest.fn().mockReturnValue(mockServiceConfig),
        getClient: jest.fn().mockReturnValue(mockRESTClient),
      } as unknown as APIClientManager;

      const healthChecker = new HealthChecker(mockClientManager);
      const report = await healthChecker.check();

      expect(report.status).toBe('down');
    });

    it('should return healthy when no services configured', async () => {
      const mockClientManager = {
        listServices: jest.fn().mockReturnValue([]),
      } as unknown as APIClientManager;

      const healthChecker = new HealthChecker(mockClientManager);
      const report = await healthChecker.check();

      expect(report.status).toBe('healthy');
    });
  });

  describe('resetUptime()', () => {
    it('should reset uptime counter', async () => {
      const healthChecker = new HealthChecker();

      // Wait a bit
      await new Promise((resolve) => setTimeout(resolve, 100));

      const report1 = await healthChecker.check();
      expect(report1.uptime).toBeGreaterThan(50);

      // Reset uptime
      healthChecker.resetUptime();

      const report2 = await healthChecker.check();
      expect(report2.uptime).toBeLessThan(50);
    });
  });

  describe('REST service health check fallback', () => {
    it('should try OPTIONS when HEAD fails', async () => {
      let attemptCount = 0;
      const mockRESTClient = {
        request: jest.fn().mockImplementation((options) => {
          attemptCount++;
          if (options.method === 'HEAD') {
            return Promise.reject(new Error('HEAD not supported'));
          } else if (options.method === 'OPTIONS') {
            return Promise.resolve({ status: 200, data: {} });
          }
        }),
      } as unknown as RESTClient;

      const mockServiceConfig: ServiceConfig = {
        name: 'Service',
        type: 'rest',
        enabled: true,
        baseUrl: 'https://api.example.com',
        auth: { type: 'custom', customProvider: 'none' },
      };

      const mockClientManager = {
        listServices: jest.fn().mockReturnValue(['service1']),
        getServiceConfig: jest.fn().mockReturnValue(mockServiceConfig),
        getClient: jest.fn().mockReturnValue(mockRESTClient),
      } as unknown as APIClientManager;

      const healthChecker = new HealthChecker(mockClientManager);
      const report = await healthChecker.check();

      expect(report.services['service1'].status).toBe('up');
      expect(attemptCount).toBe(2); // HEAD + OPTIONS
    });

    it('should fail when both HEAD and OPTIONS fail', async () => {
      const mockRESTClient = {
        request: jest.fn().mockRejectedValue(new Error('Both methods failed')),
      } as unknown as RESTClient;

      const mockServiceConfig: ServiceConfig = {
        name: 'Service',
        type: 'rest',
        enabled: true,
        baseUrl: 'https://api.example.com',
        auth: { type: 'custom', customProvider: 'none' },
      };

      const mockClientManager = {
        listServices: jest.fn().mockReturnValue(['service1']),
        getServiceConfig: jest.fn().mockReturnValue(mockServiceConfig),
        getClient: jest.fn().mockReturnValue(mockRESTClient),
      } as unknown as APIClientManager;

      const healthChecker = new HealthChecker(mockClientManager);
      const report = await healthChecker.check();

      expect(report.services['service1'].status).toBe('down');
      expect(report.services['service1'].error).toBe('Both methods failed');
    });
  });
});
