/**
 * HealthChecker - System health monitoring and reporting
 * Provides comprehensive health status for AI agents to make informed decisions
 */

import type { APIClientManager } from './client-manager.js';
import type { CacheManager } from './cache-manager.js';
import type { PatternLearningEngine } from './pattern-learning.js';

/**
 * Overall system health status
 */
export type SystemHealthStatus = 'healthy' | 'degraded' | 'down';

/**
 * Individual service health status
 */
export type ServiceHealthStatus = 'up' | 'down' | 'degraded';

/**
 * Service health information
 */
export interface ServiceHealth {
  status: ServiceHealthStatus;
  latency: number; // Response time in milliseconds
  lastCheck: string; // ISO timestamp
  error?: string; // Error message if down/degraded
}

/**
 * Cache statistics
 */
export interface CacheStats {
  enabled: boolean;
  entries: number;
  keys: string[];
  size: string; // Human-readable size (e.g., "15 entries")
}

/**
 * Pattern learning statistics
 */
export interface PatternLearningStats {
  enabled: boolean;
  totalPatterns: number;
  recentUsage: number; // Total usages across all patterns
  byService: Record<string, number>;
  byApiType: Record<string, number>;
  avgSuccessRate: number;
}

/**
 * Complete system health report
 */
export interface SystemHealthReport {
  status: SystemHealthStatus;
  timestamp: string; // ISO timestamp
  services: Record<string, ServiceHealth>;
  cacheStats: CacheStats;
  patternLearning: PatternLearningStats;
  uptime: number; // Server uptime in milliseconds
}

/**
 * Configuration for health checks
 */
export interface HealthCheckConfig {
  serviceTimeout: number; // Timeout for service health checks (ms)
  includeServiceCheck: boolean; // Whether to ping services
}

/**
 * HealthChecker class
 * Monitors and reports system health across all components
 */
export class HealthChecker {
  private clientManager?: APIClientManager;
  private cacheManager?: CacheManager;
  private learningEngine?: PatternLearningEngine;
  private config: HealthCheckConfig;
  private startTime: number;

  constructor(
    clientManager?: APIClientManager,
    cacheManager?: CacheManager,
    learningEngine?: PatternLearningEngine,
    config?: Partial<HealthCheckConfig>
  ) {
    this.clientManager = clientManager;
    this.cacheManager = cacheManager;
    this.learningEngine = learningEngine;
    this.config = {
      serviceTimeout: 5000, // 5 seconds default
      includeServiceCheck: true,
      ...config,
    };
    this.startTime = Date.now();
  }

  /**
   * Perform a complete health check
   * @returns System health report
   */
  async check(): Promise<SystemHealthReport> {
    const timestamp = new Date().toISOString();

    // Check all services
    const services = await this.checkServices();

    // Get cache statistics
    const cacheStats = await this.getCacheStats();

    // Get pattern learning statistics
    const patternLearning = await this.getPatternLearningStats();

    // Calculate overall system status
    const status = this.calculateOverallStatus(services);

    // Calculate uptime
    const uptime = Date.now() - this.startTime;

    return {
      status,
      timestamp,
      services,
      cacheStats,
      patternLearning,
      uptime,
    };
  }

  /**
   * Check health of all configured services
   * @returns Map of service ID to health status
   */
  private async checkServices(): Promise<Record<string, ServiceHealth>> {
    if (!this.clientManager || !this.config.includeServiceCheck) {
      return {};
    }

    const serviceIds = this.clientManager.listServices();
    const serviceHealthChecks = serviceIds.map((serviceId) =>
      this.checkService(serviceId)
    );

    const results = await Promise.allSettled(serviceHealthChecks);

    const services: Record<string, ServiceHealth> = {};
    for (let i = 0; i < serviceIds.length; i++) {
      const serviceId = serviceIds[i];
      const result = results[i];

      if (result.status === 'fulfilled') {
        services[serviceId] = result.value;
      } else {
        // Health check itself failed
        services[serviceId] = {
          status: 'down',
          latency: 0,
          lastCheck: new Date().toISOString(),
          error: result.reason?.message || 'Health check failed',
        };
      }
    }

    return services;
  }

  /**
   * Check health of a single service
   * @param serviceId - Service identifier
   * @returns Service health information
   */
  private async checkService(serviceId: string): Promise<ServiceHealth> {
    if (!this.clientManager) {
      throw new Error('Client manager not configured');
    }

    const startTime = Date.now();
    const lastCheck = new Date().toISOString();

    try {
      const serviceConfig = this.clientManager.getServiceConfig(serviceId);
      if (!serviceConfig) {
        return {
          status: 'down',
          latency: 0,
          lastCheck,
          error: 'Service configuration not found',
        };
      }

      if (!serviceConfig.enabled) {
        return {
          status: 'down',
          latency: 0,
          lastCheck,
          error: 'Service is disabled',
        };
      }

      // Perform health check based on service type
      if (serviceConfig.type === 'rest') {
        await this.checkRESTService(serviceId);
      } else if (serviceConfig.type === 'graphql') {
        await this.checkGraphQLService(serviceId);
      }

      const latency = Date.now() - startTime;

      // Determine status based on latency
      let status: ServiceHealthStatus = 'up';
      if (latency > this.config.serviceTimeout * 0.8) {
        status = 'degraded'; // Slow response
      }

      return {
        status,
        latency,
        lastCheck,
      };
    } catch (error) {
      const latency = Date.now() - startTime;
      return {
        status: 'down',
        latency,
        lastCheck,
        error: error instanceof Error ? error.message : 'Unknown error',
      };
    }
  }

  /**
   * Check REST service health with a lightweight request
   * @param serviceId - Service identifier
   */
  private async checkRESTService(serviceId: string): Promise<void> {
    if (!this.clientManager) {
      throw new Error('Client manager not configured');
    }

    const client = this.clientManager.getClient(serviceId);
    const serviceConfig = this.clientManager.getServiceConfig(serviceId);

    // Attempt a lightweight HEAD or GET request to the base URL
    // Many APIs support OPTIONS or HEAD for health checks
    try {
      await client.request({
        method: 'HEAD',
        path: '/',
        timeout: this.config.serviceTimeout,
      });
    } catch (error) {
      // HEAD might not be supported, try OPTIONS
      try {
        await client.request({
          method: 'OPTIONS',
          path: '/',
          timeout: this.config.serviceTimeout,
        });
      } catch (optionsError) {
        // If both fail, the service is likely down
        throw error;
      }
    }
  }

  /**
   * Check GraphQL service health with introspection query
   * @param serviceId - Service identifier
   */
  private async checkGraphQLService(serviceId: string): Promise<void> {
    if (!this.clientManager) {
      throw new Error('Client manager not configured');
    }

    const client = this.clientManager.getGraphQLClient(serviceId);

    // Use lightweight __typename query for health check
    // Note: timeout is configured in the GraphQL client, not per-query
    await client.query({
      query: '{ __typename }',
    });
  }

  /**
   * Get cache statistics
   * @returns Cache statistics
   */
  private async getCacheStats(): Promise<CacheStats> {
    if (!this.cacheManager) {
      return {
        enabled: false,
        entries: 0,
        keys: [],
        size: '0 entries',
      };
    }

    try {
      const stats = await this.cacheManager.getStats();
      return {
        enabled: true,
        entries: stats.size,
        keys: stats.keys,
        size: `${stats.size} entries`,
      };
    } catch (error) {
      return {
        enabled: false,
        entries: 0,
        keys: [],
        size: 'Error retrieving stats',
      };
    }
  }

  /**
   * Get pattern learning statistics
   * @returns Pattern learning statistics
   */
  private async getPatternLearningStats(): Promise<PatternLearningStats> {
    if (!this.learningEngine) {
      return {
        enabled: false,
        totalPatterns: 0,
        recentUsage: 0,
        byService: {},
        byApiType: {},
        avgSuccessRate: 0,
      };
    }

    try {
      const stats = await this.learningEngine.getStatistics();
      return {
        enabled: true,
        totalPatterns: stats.totalPatterns,
        recentUsage: stats.totalUsages,
        byService: stats.byService,
        byApiType: stats.byApiType,
        avgSuccessRate: stats.avgSuccessRate,
      };
    } catch (error) {
      return {
        enabled: false,
        totalPatterns: 0,
        recentUsage: 0,
        byService: {},
        byApiType: {},
        avgSuccessRate: 0,
      };
    }
  }

  /**
   * Calculate overall system status based on service health
   * @param services - Map of service health statuses
   * @returns Overall system status
   */
  private calculateOverallStatus(
    services: Record<string, ServiceHealth>
  ): SystemHealthStatus {
    const serviceCount = Object.keys(services).length;

    if (serviceCount === 0) {
      // No services configured - consider healthy
      return 'healthy';
    }

    const statuses = Object.values(services).map((s) => s.status);
    const downCount = statuses.filter((s) => s === 'down').length;
    const degradedCount = statuses.filter((s) => s === 'degraded').length;

    // If all services are down, system is down
    if (downCount === serviceCount) {
      return 'down';
    }

    // If any service is down or degraded, system is degraded
    if (downCount > 0 || degradedCount > 0) {
      return 'degraded';
    }

    // All services are up
    return 'healthy';
  }

  /**
   * Reset the uptime counter
   */
  resetUptime(): void {
    this.startTime = Date.now();
  }
}
