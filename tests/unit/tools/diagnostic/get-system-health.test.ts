import { GetSystemHealthTool } from '../../../../src/tools/diagnostic/get-system-health';
import type { HealthChecker, SystemHealthReport } from '../../../../src/engine/health-checker';

describe('GetSystemHealthTool', () => {
  describe('getDefinition()', () => {
    it('should return tool definition with correct structure', () => {
      const definition = GetSystemHealthTool.getDefinition();

      expect(definition.name).toBe('get_system_health');
      expect(definition.description).toBeDefined();
      expect(definition.description.length).toBeGreaterThan(100);
      expect(definition.inputSchema).toBeDefined();
      expect(definition.inputSchema.type).toBe('object');
      expect(definition.inputSchema.properties).toBeDefined();
    });

    it('should include WHEN TO USE section in description', () => {
      const definition = GetSystemHealthTool.getDefinition();
      expect(definition.description).toContain('WHEN TO USE:');
    });

    it('should include WHAT IT RETURNS section in description', () => {
      const definition = GetSystemHealthTool.getDefinition();
      expect(definition.description).toContain('WHAT IT RETURNS:');
    });

    it('should include HOW TO INTERPRET RESULTS section in description', () => {
      const definition = GetSystemHealthTool.getDefinition();
      expect(definition.description).toContain('HOW TO INTERPRET RESULTS:');
    });

    it('should include EXAMPLE USAGE section in description', () => {
      const definition = GetSystemHealthTool.getDefinition();
      expect(definition.description).toContain('EXAMPLE USAGE:');
    });

    it('should include LIMITATIONS section in description', () => {
      const definition = GetSystemHealthTool.getDefinition();
      expect(definition.description).toContain('LIMITATIONS:');
    });

    it('should have includeServiceCheck parameter', () => {
      const definition = GetSystemHealthTool.getDefinition();
      expect(definition.inputSchema.properties.includeServiceCheck).toBeDefined();
      expect(definition.inputSchema.properties.includeServiceCheck.type).toBe('boolean');
    });

    it('should have timeout parameter', () => {
      const definition = GetSystemHealthTool.getDefinition();
      expect(definition.inputSchema.properties.timeout).toBeDefined();
      expect(definition.inputSchema.properties.timeout.type).toBe('number');
    });
  });

  describe('execute()', () => {
    it('should execute health check with default parameters', async () => {
      const mockHealthReport: SystemHealthReport = {
        status: 'healthy',
        timestamp: new Date().toISOString(),
        services: {},
        cacheStats: {
          enabled: false,
          entries: 0,
          keys: [],
          size: '0 entries',
        },
        patternLearning: {
          enabled: false,
          totalPatterns: 0,
          recentUsage: 0,
          byService: {},
          byApiType: {},
          avgSuccessRate: 0,
        },
        uptime: 1000,
      };

      const mockHealthChecker = {
        check: jest.fn().mockResolvedValue(mockHealthReport),
        config: {
          serviceTimeout: 5000,
          includeServiceCheck: true,
        },
      } as unknown as HealthChecker;

      const tool = new GetSystemHealthTool(mockHealthChecker);
      const result = await tool.execute({});

      expect(result.success).toBe(true);
      expect(result.health).toEqual(mockHealthReport);
      expect(mockHealthChecker.check).toHaveBeenCalled();
    });

    it('should execute health check with includeServiceCheck=false', async () => {
      const mockHealthReport: SystemHealthReport = {
        status: 'healthy',
        timestamp: new Date().toISOString(),
        services: {},
        cacheStats: {
          enabled: false,
          entries: 0,
          keys: [],
          size: '0 entries',
        },
        patternLearning: {
          enabled: false,
          totalPatterns: 0,
          recentUsage: 0,
          byService: {},
          byApiType: {},
          avgSuccessRate: 0,
        },
        uptime: 1000,
      };

      const mockHealthChecker = {
        check: jest.fn().mockResolvedValue(mockHealthReport),
        config: {
          serviceTimeout: 5000,
          includeServiceCheck: true,
        },
      } as unknown as HealthChecker;

      const tool = new GetSystemHealthTool(mockHealthChecker);
      const result = await tool.execute({ includeServiceCheck: false });

      expect(result.success).toBe(true);
      expect(result.health).toEqual(mockHealthReport);
    });

    it('should execute health check with custom timeout', async () => {
      const mockHealthReport: SystemHealthReport = {
        status: 'healthy',
        timestamp: new Date().toISOString(),
        services: {},
        cacheStats: {
          enabled: false,
          entries: 0,
          keys: [],
          size: '0 entries',
        },
        patternLearning: {
          enabled: false,
          totalPatterns: 0,
          recentUsage: 0,
          byService: {},
          byApiType: {},
          avgSuccessRate: 0,
        },
        uptime: 1000,
      };

      const mockHealthChecker = {
        check: jest.fn().mockResolvedValue(mockHealthReport),
        config: {
          serviceTimeout: 5000,
          includeServiceCheck: true,
        },
      } as unknown as HealthChecker;

      const tool = new GetSystemHealthTool(mockHealthChecker);
      const result = await tool.execute({ timeout: 10000 });

      expect(result.success).toBe(true);
      expect(result.health).toEqual(mockHealthReport);
    });

    it('should return complete health report with all components', async () => {
      const mockHealthReport: SystemHealthReport = {
        status: 'healthy',
        timestamp: new Date().toISOString(),
        services: {
          'service1': {
            status: 'up',
            latency: 50,
            lastCheck: new Date().toISOString(),
          },
          'service2': {
            status: 'up',
            latency: 75,
            lastCheck: new Date().toISOString(),
          },
        },
        cacheStats: {
          enabled: true,
          entries: 42,
          keys: ['key1', 'key2', 'key3'],
          size: '42 entries',
        },
        patternLearning: {
          enabled: true,
          totalPatterns: 100,
          recentUsage: 500,
          byService: { service1: 50, service2: 50 },
          byApiType: { rest: 70, graphql: 30 },
          avgSuccessRate: 0.95,
        },
        uptime: 5000,
      };

      const mockHealthChecker = {
        check: jest.fn().mockResolvedValue(mockHealthReport),
        config: {
          serviceTimeout: 5000,
          includeServiceCheck: true,
        },
      } as unknown as HealthChecker;

      const tool = new GetSystemHealthTool(mockHealthChecker);
      const result = await tool.execute({});

      expect(result.success).toBe(true);
      expect(result.health?.status).toBe('healthy');
      expect(result.health?.services).toHaveProperty('service1');
      expect(result.health?.services).toHaveProperty('service2');
      expect(result.health?.cacheStats.enabled).toBe(true);
      expect(result.health?.cacheStats.entries).toBe(42);
      expect(result.health?.patternLearning.enabled).toBe(true);
      expect(result.health?.patternLearning.totalPatterns).toBe(100);
    });

    it('should return degraded status when some services are down', async () => {
      const mockHealthReport: SystemHealthReport = {
        status: 'degraded',
        timestamp: new Date().toISOString(),
        services: {
          'service1': {
            status: 'up',
            latency: 50,
            lastCheck: new Date().toISOString(),
          },
          'service2': {
            status: 'down',
            latency: 0,
            lastCheck: new Date().toISOString(),
            error: 'Connection refused',
          },
        },
        cacheStats: {
          enabled: true,
          entries: 10,
          keys: [],
          size: '10 entries',
        },
        patternLearning: {
          enabled: true,
          totalPatterns: 50,
          recentUsage: 200,
          byService: {},
          byApiType: {},
          avgSuccessRate: 0.85,
        },
        uptime: 3000,
      };

      const mockHealthChecker = {
        check: jest.fn().mockResolvedValue(mockHealthReport),
        config: {
          serviceTimeout: 5000,
          includeServiceCheck: true,
        },
      } as unknown as HealthChecker;

      const tool = new GetSystemHealthTool(mockHealthChecker);
      const result = await tool.execute({});

      expect(result.success).toBe(true);
      expect(result.health?.status).toBe('degraded');
      expect(result.health?.services['service2'].status).toBe('down');
      expect(result.health?.services['service2'].error).toBe('Connection refused');
    });

    it('should return down status when all services are down', async () => {
      const mockHealthReport: SystemHealthReport = {
        status: 'down',
        timestamp: new Date().toISOString(),
        services: {
          'service1': {
            status: 'down',
            latency: 0,
            lastCheck: new Date().toISOString(),
            error: 'Timeout',
          },
          'service2': {
            status: 'down',
            latency: 0,
            lastCheck: new Date().toISOString(),
            error: 'Connection refused',
          },
        },
        cacheStats: {
          enabled: false,
          entries: 0,
          keys: [],
          size: '0 entries',
        },
        patternLearning: {
          enabled: false,
          totalPatterns: 0,
          recentUsage: 0,
          byService: {},
          byApiType: {},
          avgSuccessRate: 0,
        },
        uptime: 2000,
      };

      const mockHealthChecker = {
        check: jest.fn().mockResolvedValue(mockHealthReport),
        config: {
          serviceTimeout: 5000,
          includeServiceCheck: true,
        },
      } as unknown as HealthChecker;

      const tool = new GetSystemHealthTool(mockHealthChecker);
      const result = await tool.execute({});

      expect(result.success).toBe(true);
      expect(result.health?.status).toBe('down');
      expect(result.health?.services['service1'].status).toBe('down');
      expect(result.health?.services['service2'].status).toBe('down');
    });

    it('should handle invalid input with validation error', async () => {
      const mockHealthChecker = {
        check: jest.fn(),
        config: {
          serviceTimeout: 5000,
          includeServiceCheck: true,
        },
      } as unknown as HealthChecker;

      const tool = new GetSystemHealthTool(mockHealthChecker);
      const result = await tool.execute({ timeout: -1000 }); // Invalid negative timeout

      expect(result.success).toBe(false);
      expect(result.error).toBeDefined();
      expect(result.error?.code).toBe('VALIDATION_ERROR');
      expect(result.error?.message).toBe('Invalid input parameters');
      expect(mockHealthChecker.check).not.toHaveBeenCalled();
    });

    it('should handle health check error gracefully', async () => {
      const mockHealthChecker = {
        check: jest.fn().mockRejectedValue(new Error('Health check failed')),
        config: {
          serviceTimeout: 5000,
          includeServiceCheck: true,
        },
      } as unknown as HealthChecker;

      const tool = new GetSystemHealthTool(mockHealthChecker);
      const result = await tool.execute({});

      expect(result.success).toBe(false);
      expect(result.error).toBeDefined();
      expect(result.error?.code).toBe('HEALTH_CHECK_ERROR');
      expect(result.error?.message).toBe('Health check failed');
    });

    it('should restore original configuration after execution', async () => {
      const mockHealthReport: SystemHealthReport = {
        status: 'healthy',
        timestamp: new Date().toISOString(),
        services: {},
        cacheStats: {
          enabled: false,
          entries: 0,
          keys: [],
          size: '0 entries',
        },
        patternLearning: {
          enabled: false,
          totalPatterns: 0,
          recentUsage: 0,
          byService: {},
          byApiType: {},
          avgSuccessRate: 0,
        },
        uptime: 1000,
      };

      const originalConfig = {
        serviceTimeout: 5000,
        includeServiceCheck: true,
      };

      const mockHealthChecker = {
        check: jest.fn().mockResolvedValue(mockHealthReport),
        config: { ...originalConfig },
      } as unknown as HealthChecker;

      const tool = new GetSystemHealthTool(mockHealthChecker);
      await tool.execute({ timeout: 10000, includeServiceCheck: false });

      // Configuration should be restored
      expect(mockHealthChecker['config'].serviceTimeout).toBe(5000);
      expect(mockHealthChecker['config'].includeServiceCheck).toBe(true);
    });

    it('should accept valid boolean for includeServiceCheck', async () => {
      const mockHealthReport: SystemHealthReport = {
        status: 'healthy',
        timestamp: new Date().toISOString(),
        services: {},
        cacheStats: {
          enabled: false,
          entries: 0,
          keys: [],
          size: '0 entries',
        },
        patternLearning: {
          enabled: false,
          totalPatterns: 0,
          recentUsage: 0,
          byService: {},
          byApiType: {},
          avgSuccessRate: 0,
        },
        uptime: 1000,
      };

      const mockHealthChecker = {
        check: jest.fn().mockResolvedValue(mockHealthReport),
        config: {
          serviceTimeout: 5000,
          includeServiceCheck: true,
        },
      } as unknown as HealthChecker;

      const tool = new GetSystemHealthTool(mockHealthChecker);

      // Test with true
      const result1 = await tool.execute({ includeServiceCheck: true });
      expect(result1.success).toBe(true);

      // Test with false
      const result2 = await tool.execute({ includeServiceCheck: false });
      expect(result2.success).toBe(true);
    });

    it('should accept valid positive number for timeout', async () => {
      const mockHealthReport: SystemHealthReport = {
        status: 'healthy',
        timestamp: new Date().toISOString(),
        services: {},
        cacheStats: {
          enabled: false,
          entries: 0,
          keys: [],
          size: '0 entries',
        },
        patternLearning: {
          enabled: false,
          totalPatterns: 0,
          recentUsage: 0,
          byService: {},
          byApiType: {},
          avgSuccessRate: 0,
        },
        uptime: 1000,
      };

      const mockHealthChecker = {
        check: jest.fn().mockResolvedValue(mockHealthReport),
        config: {
          serviceTimeout: 5000,
          includeServiceCheck: true,
        },
      } as unknown as HealthChecker;

      const tool = new GetSystemHealthTool(mockHealthChecker);
      const result = await tool.execute({ timeout: 3000 });

      expect(result.success).toBe(true);
    });
  });
});
