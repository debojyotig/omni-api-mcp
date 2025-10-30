/**
 * DataDog Query Templates
 *
 * Pre-defined query templates for DataDog API patterns.
 * Based on datadog-api-client-python repository structure.
 *
 * Focus: RUM, APM/Traces, Monitors, Metrics (Infrastructure), Service Dependencies
 * All read-only operations.
 */

import type { RestQuery, ParsedIntent } from '../../types/query-builder.js';

/**
 * Valid aggregation functions for DataDog (APM and RUM)
 * Based on official DataDog API client SDK
 */
export type DataDogAggregationFunction =
  | 'count'       // Count of events
  | 'cardinality' // Unique count
  | 'pc75'        // 75th percentile
  | 'pc90'        // 90th percentile
  | 'pc95'        // 95th percentile
  | 'pc98'        // 98th percentile
  | 'pc99'        // 99th percentile
  | 'sum'         // Sum of values
  | 'min'         // Minimum value
  | 'max'         // Maximum value
  | 'avg'         // Average value
  | 'median';     // Median value (50th percentile)

/**
 * Parameters for DataDog queries
 */
export interface DataDogQueryParams {
  service?: string;
  serviceName?: string;
  env?: string;
  timeRange: {
    start: string;  // ISO 8601 format
    end: string;    // ISO 8601 format
  };
  limit?: number;
  metric?: string;  // For metrics queries (e.g., "system.cpu.user", "kubernetes.cpu.usage")
  [key: string]: any;
}

/**
 * Convert ISO date to relative time format (e.g., "now-15m")
 */
function toRelativeTime(isoDate: string): string {
  const now = new Date();
  const target = new Date(isoDate);
  const diffMs = now.getTime() - target.getTime();

  // Convert to minutes/hours/days
  const diffMinutes = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMs / 3600000);
  const diffDays = Math.floor(diffMs / 86400000);

  if (diffMinutes < 60) {
    return `now-${diffMinutes}m`;
  } else if (diffHours < 24) {
    return `now-${diffHours}h`;
  } else {
    return `now-${diffDays}d`;
  }
}

/**
 * DataDog query template library
 */
export const DataDogTemplates = {
  /**
   * RUM (Real User Monitoring) Templates
   * API: v2/rum
   */
  rum: {
    /**
     * Search RUM events (errors, sessions, views, actions)
     * POST /api/v2/rum/events/search
     */
    searchEvents: (
      params: DataDogQueryParams,
      eventType = 'error',
      sortDescending = true  // Default to newest first
    ): RestQuery => {
      const queryParts: string[] = [`@type:${eventType}`];

      if (params.service) {
        queryParts.push(`service:${params.service}`);
      }
      if (params.env) {
        queryParts.push(`env:${params.env}`);
      }

      return {
        method: 'POST',
        path: '/api/v2/rum/events/search',
        queryParams: {},
        body: {
          filter: {
            from: toRelativeTime(params.timeRange.start),
            to: 'now',
            query: queryParts.join(' ')
          },
          options: {
            time_offset: 0,  // Time offset in seconds
            timezone: 'GMT'
          },
          page: {
            limit: params.limit || 25
          },
          sort: sortDescending ? '-timestamp' : 'timestamp'
        }
      };
    },

    /**
     * Search RUM errors
     * POST /api/v2/rum/events/search
     */
    searchErrors: (params: DataDogQueryParams, sortDescending = true): RestQuery => {
      const queryParts: string[] = ['@type:error'];

      if (params.service) {
        queryParts.push(`service:${params.service}`);
      }
      if (params.env) {
        queryParts.push(`env:${params.env}`);
      }

      return {
        method: 'POST',
        path: '/api/v2/rum/events/search',
        queryParams: {},
        body: {
          filter: {
            from: toRelativeTime(params.timeRange.start),
            to: 'now',
            query: queryParts.join(' ')
          },
          options: {
            time_offset: 0,  // Time offset in seconds
            timezone: 'GMT'
          },
          page: {
            limit: params.limit || 100
          },
          sort: sortDescending ? '-timestamp' : 'timestamp'
        }
      };
    },

    /**
     * Aggregate RUM events
     * POST /api/v2/rum/analytics/aggregate
     */
    aggregateEvents: (
      params: DataDogQueryParams,
      metric = '@view.time_spent',
      options?: {
        aggregation?: DataDogAggregationFunction;  // Aggregation function (default: pc90)
        groupBy?: string;  // Facet to group by (e.g., 'service', '@view.name')
        groupByLimit?: number;  // Max groups to return
      }
    ): RestQuery => {
      const queryParts: string[] = ['@type:view'];

      if (params.service) {
        queryParts.push(`service:${params.service}`);
      }
      if (params.env) {
        queryParts.push(`env:${params.env}`);
      }

      const body: any = {
        compute: [
          {
            aggregation: options?.aggregation || 'pc90',  // Default: 90th percentile
            metric: metric,
            type: 'total'
          }
        ],
        filter: {
          from: toRelativeTime(params.timeRange.start),
          to: 'now',
          query: queryParts.join(' ')
        },
        options: {
          time_offset: 0,  // Time offset in seconds
          timezone: 'GMT'
        },
        page: {
          limit: params.limit || 25
        }
      };

      // Add group_by if specified
      if (options?.groupBy) {
        body.group_by = [
          {
            facet: options.groupBy,
            limit: options.groupByLimit || 10,
            total: false
          }
        ];
      }

      return {
        method: 'POST',
        path: '/api/v2/rum/analytics/aggregate',
        queryParams: {},
        body
      };
    }
  },

  /**
   * APM (Application Performance Monitoring) Templates
   * API: v2/spans
   */
  apm: {
    /**
     * Search APM traces/spans
     * POST /api/v2/spans/events/search
     */
    searchSpans: (
      params: DataDogQueryParams,
      query = '*',
      sortDescending = true  // Default to newest first
    ): RestQuery => {
      const queryParts: string[] = [query];

      if (params.service) {
        queryParts.push(`service:${params.service}`);
      }
      if (params.env) {
        queryParts.push(`env:${params.env}`);
      }

      return {
        method: 'POST',
        path: '/api/v2/spans/events/search',
        queryParams: {},
        body: {
          data: {
            attributes: {
              filter: {
                from: toRelativeTime(params.timeRange.start),
                query: queryParts.join(' '),
                to: 'now'
              },
              options: {
                timezone: 'GMT'
              },
              page: {
                limit: params.limit || 25
              },
              sort: sortDescending ? '-timestamp' : 'timestamp'
            },
            type: 'search_request'
          }
        }
      };
    },

    /**
     * Aggregate APM spans (for metrics like error rate, latency)
     * POST /api/v2/spans/analytics/aggregate
     */
    aggregateSpans: (
      params: DataDogQueryParams,
      aggregation: DataDogAggregationFunction = 'count'
    ): RestQuery => {
      const queryParts: string[] = ['*'];

      if (params.service) {
        queryParts.push(`service:${params.service}`);
      }
      if (params.env) {
        queryParts.push(`env:${params.env}`);
      }

      return {
        method: 'POST',
        path: '/api/v2/spans/analytics/aggregate',
        queryParams: {},
        body: {
          data: {
            attributes: {
              compute: [
                {
                  aggregation: aggregation,
                  interval: '5m',
                  type: 'timeseries'
                }
              ],
              filter: {
                from: toRelativeTime(params.timeRange.start),
                query: queryParts.join(' '),
                to: 'now'
              }
            },
            type: 'aggregate_request'
          }
        }
      };
    },

    /**
     * Get APM service definitions (list all services)
     * GET /api/v2/services/definitions
     */
    listServices: (params: DataDogQueryParams): RestQuery => {
      return {
        method: 'GET',
        path: '/api/v2/services/definitions',
        queryParams: {
          'page[size]': params.limit || 100,
          'page[number]': 0,
          schema_version: 'v2.1'
        }
      };
    }
  },

  /**
   * Monitors Templates
   * API: v1/monitor
   */
  monitors: {
    /**
     * Search monitors
     * GET /api/v1/monitor/search
     */
    searchMonitors: (params: DataDogQueryParams, status?: string): RestQuery => {
      const queryParts: string[] = [];

      if (status) {
        queryParts.push(`status:${status}`);
      }
      if (params.service) {
        queryParts.push(`service:${params.service}`);
      }
      if (params.env) {
        queryParts.push(`env:${params.env}`);
      }

      return {
        method: 'GET',
        path: '/api/v1/monitor/search',
        queryParams: {
          query: queryParts.length > 0 ? queryParts.join(' ') : undefined,
          page: 0,
          per_page: params.limit || 30,
          sort: 'status,asc'
        }
      };
    },

    /**
     * Search monitors by status (alert, warn, no data, ok)
     * GET /api/v1/monitor/search
     */
    searchByStatus: (params: DataDogQueryParams, status: 'alert' | 'warn' | 'no data' | 'ok'): RestQuery => {
      return DataDogTemplates.monitors.searchMonitors(params, status);
    }
  },

  /**
   * Metrics Templates (Infrastructure: Kubernetes, Database, Cache, etc.)
   * API: v2/query/timeseries
   */
  metrics: {
    /**
     * Query infrastructure metrics timeseries
     * POST /api/v2/query/timeseries
     *
     * Common metrics:
     * - Kubernetes: kubernetes.cpu.usage, kubernetes.memory.usage, kubernetes.pods.running
     * - Database: mysql.performance.queries, postgresql.connections
     * - Cache: redis.net.instantaneous_ops_per_sec, memcached.hits
     */
    /**
     * Search for available metrics (metric discovery)
     * GET /api/v1/search?q={query}
     *
     * Use this when the user wants to:
     * - Discover what metrics are available for a service
     * - Find metrics without specifying which ones
     * - Explore metric names before querying
     */
    searchMetrics: (params: DataDogQueryParams): RestQuery => {
      // Build search query
      const searchTerms: string[] = [];

      if (params.service) {
        searchTerms.push(`service:${params.service}`);
      }
      if (params.env) {
        searchTerms.push(`env:${params.env}`);
      }

      // If no search terms, search for common metrics
      const query = searchTerms.length > 0
        ? searchTerms.join(' ')
        : 'metrics:*';

      return {
        method: 'GET',
        path: '/api/v1/search',
        queryParams: {
          q: query
        }
      };
    },

    /**
     * Query specific metric timeseries data
     * POST /api/v2/query/timeseries
     *
     * Use this when the user wants to:
     * - Query a SPECIFIC metric by name (e.g., "system.cpu.user", "trace.servlet.request.hits")
     * - Get metric values over time
     * - Analyze metric trends
     */
    queryTimeseries: (params: DataDogQueryParams, metricQuery?: string): RestQuery => {
      // Default to CPU usage if no metric specified
      const query = metricQuery || (params.metric ? `avg:${params.metric}{*}` : 'avg:system.cpu.user{*}');

      // Add service/env filters to query
      let finalQuery = query;
      if (params.service || params.env) {
        const tags: string[] = [];
        if (params.service) tags.push(`service:${params.service}`);
        if (params.env) tags.push(`env:${params.env}`);
        // Replace {*} with specific tags
        finalQuery = query.replace('{*}', `{${tags.join(',')}}`);
      }

      return {
        method: 'POST',
        path: '/api/v2/query/timeseries',
        queryParams: {},
        body: {
          data: {
            attributes: {
              formulas: [
                {
                  formula: 'query1',
                  limit: {
                    count: params.limit || 10,
                    order: 'desc'
                  }
                }
              ],
              from: new Date(params.timeRange.start).getTime(),
              queries: [
                {
                  data_source: 'metrics',
                  query: finalQuery,
                  name: 'query1'
                }
              ],
              to: new Date(params.timeRange.end).getTime(),
              interval: 5000  // 5 second intervals
            },
            type: 'timeseries_request'
          }
        }
      };
    },

    /**
     * Query Kubernetes metrics
     * POST /api/v2/query/timeseries
     */
    queryKubernetes: (params: DataDogQueryParams, metric = 'kubernetes.cpu.usage'): RestQuery => {
      return DataDogTemplates.metrics.queryTimeseries(params, `avg:${metric}{*} by {kube_cluster_name}`);
    },

    /**
     * Query Database metrics
     * POST /api/v2/query/timeseries
     */
    queryDatabase: (params: DataDogQueryParams, metric = 'mysql.performance.queries'): RestQuery => {
      return DataDogTemplates.metrics.queryTimeseries(params, `avg:${metric}{*} by {host}`);
    },

    /**
     * Query Cache metrics (Redis, Memcached)
     * POST /api/v2/query/timeseries
     */
    queryCache: (params: DataDogQueryParams, metric = 'redis.net.instantaneous_ops_per_sec'): RestQuery => {
      return DataDogTemplates.metrics.queryTimeseries(params, `avg:${metric}{*} by {host}`);
    }
  },

  /**
   * Service Dependency Templates
   * API: v2/catalog
   */
  dependencies: {
    /**
     * List service dependencies (upstream/downstream)
     * GET /api/v2/catalog/relation
     */
    listRelations: (params: DataDogQueryParams): RestQuery => {
      return {
        method: 'GET',
        path: '/api/v2/catalog/relation',
        queryParams: {
          'page[offset]': 0,
          'page[limit]': params.limit || 100
        }
      };
    },

    /**
     * List catalog entities (services with metadata)
     * GET /api/v2/catalog/entity
     */
    listEntities: (params: DataDogQueryParams): RestQuery => {
      const queryParams: Record<string, any> = {
        'page[offset]': 0,
        'page[limit]': params.limit || 100
      };

      // Filter by service name if provided
      if (params.serviceName) {
        queryParams['filter[name]'] = params.serviceName;
      }

      // Filter by kind (service, application, etc.)
      if (params.kind) {
        queryParams['filter[kind]'] = params.kind;
      }

      return {
        method: 'GET',
        path: '/api/v2/catalog/entity',
        queryParams
      };
    }
  }
};

/**
 * Template matcher for DataDog
 * Returns the appropriate template based on parsed intent
 */
export function matchDataDogTemplate(intent: ParsedIntent): {
  template: (params: DataDogQueryParams) => RestQuery;
  category: string;
} | null {
  // Match RUM errors
  if (intent.entity === 'error' && intent.action === 'search') {
    return {
      template: DataDogTemplates.rum.searchErrors,
      category: 'rum'
    };
  }

  // Match RUM events (mobile app data, user sessions, etc.)
  if (intent.entity === 'event') {
    if (intent.action === 'aggregate' || intent.action === 'count') {
      return {
        template: DataDogTemplates.rum.aggregateEvents,
        category: 'rum'
      };
    }
    // Default to searching RUM events
    return {
      template: DataDogTemplates.rum.searchEvents,
      category: 'rum'
    };
  }

  // Match APM spans/traces
  if (intent.entity === 'span' || intent.entity === 'trace') {
    if (intent.action === 'aggregate' || intent.action === 'count') {
      return {
        template: DataDogTemplates.apm.aggregateSpans,
        category: 'apm'
      };
    }
    return {
      template: DataDogTemplates.apm.searchSpans,
      category: 'apm'
    };
  }

  // Match APM service definitions
  if (intent.entity === 'service' && intent.action === 'list') {
    return {
      template: DataDogTemplates.apm.listServices,
      category: 'apm'
    };
  }

  // Match monitor search
  if (intent.entity === 'monitor') {
    return {
      template: DataDogTemplates.monitors.searchMonitors,
      category: 'monitors'
    };
  }

  // Match metrics queries
  if (intent.entity === 'metric') {
    // If action is 'search', 'list', or 'filter', user wants to DISCOVER metrics
    if (intent.action === 'search' || intent.action === 'list' || intent.action === 'filter') {
      return {
        template: DataDogTemplates.metrics.searchMetrics,
        category: 'metrics'
      };
    }
    // Otherwise, user wants to QUERY metric values
    return {
      template: DataDogTemplates.metrics.queryTimeseries,
      category: 'metrics'
    };
  }

  // Match infrastructure-specific queries
  if (intent.entity === 'kubernetes' || intent.entity === 'pod' || intent.entity === 'node') {
    return {
      template: DataDogTemplates.metrics.queryKubernetes,
      category: 'metrics'
    };
  }

  if (intent.entity === 'database' || intent.entity === 'mysql' || intent.entity === 'postgresql') {
    return {
      template: DataDogTemplates.metrics.queryDatabase,
      category: 'metrics'
    };
  }

  if (intent.entity === 'cache' || intent.entity === 'redis' || intent.entity === 'memcached') {
    return {
      template: DataDogTemplates.metrics.queryCache,
      category: 'metrics'
    };
  }

  // Match service dependencies
  if (intent.entity === 'dependency' || intent.entity === 'relation') {
    return {
      template: DataDogTemplates.dependencies.listRelations,
      category: 'dependencies'
    };
  }

  // No template match
  return null;
}
