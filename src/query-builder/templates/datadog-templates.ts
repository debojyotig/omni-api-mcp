/**
 * DataDog Query Templates
 *
 * Pre-defined query templates for common DataDog API patterns.
 * These templates generate valid DataDog API queries from parsed intents.
 */

import type { RestQuery, ParsedIntent } from '../../types/query-builder.js';

/**
 * Parameters for DataDog queries
 */
export interface DataDogQueryParams {
  service?: string;
  env?: string;
  timeRange: {
    start: string;
    end: string;
  };
  limit?: number;
  [key: string]: any;
}

/**
 * DataDog query template library
 */
export const DataDogTemplates = {
  /**
   * Error Monitoring Templates
   */
  errorMonitoring: {
    /**
     * Search for HTTP 500 errors
     */
    http500Errors: (params: DataDogQueryParams): RestQuery => ({
      method: 'GET',
      path: '/api/v1/events',
      queryParams: {
        start: Math.floor(new Date(params.timeRange.start).getTime() / 1000),
        end: Math.floor(new Date(params.timeRange.end).getTime() / 1000),
        priority: 'normal',
        sources: 'nagios,chef',
        tags: [
          params.service ? `service:${params.service}` : undefined,
          params.env ? `env:${params.env}` : undefined,
          'status:error',
          'http.status_code:>=500'
        ].filter(Boolean).join(',')
      }
    }),

    /**
     * Search for HTTP 4xx errors
     */
    http4xxErrors: (params: DataDogQueryParams): RestQuery => ({
      method: 'GET',
      path: '/api/v1/events',
      queryParams: {
        start: Math.floor(new Date(params.timeRange.start).getTime() / 1000),
        end: Math.floor(new Date(params.timeRange.end).getTime() / 1000),
        priority: 'normal',
        tags: [
          params.service ? `service:${params.service}` : undefined,
          params.env ? `env:${params.env}` : undefined,
          'status:error',
          'http.status_code:>=400',
          'http.status_code:<500'
        ].filter(Boolean).join(',')
      }
    }),

    /**
     * Search for all errors (generic)
     */
    allErrors: (params: DataDogQueryParams): RestQuery => ({
      method: 'GET',
      path: '/api/v1/events',
      queryParams: {
        start: Math.floor(new Date(params.timeRange.start).getTime() / 1000),
        end: Math.floor(new Date(params.timeRange.end).getTime() / 1000),
        priority: 'normal',
        tags: [
          params.service ? `service:${params.service}` : undefined,
          params.env ? `env:${params.env}` : undefined,
          'status:error'
        ].filter(Boolean).join(',')
      }
    })
  },

  /**
   * Performance Monitoring Templates
   */
  performance: {
    /**
     * Find slow requests (duration > threshold)
     */
    slowRequests: (params: DataDogQueryParams, thresholdMs = 1000): RestQuery => ({
      method: 'GET',
      path: '/api/v1/query',
      queryParams: {
        from: Math.floor(new Date(params.timeRange.start).getTime() / 1000),
        to: Math.floor(new Date(params.timeRange.end).getTime() / 1000),
        query: `avg:trace.servlet.request.duration{${[
          params.service ? `service:${params.service}` : '*',
          params.env ? `env:${params.env}` : undefined
        ].filter(Boolean).join(',')}}by{resource_name}.rollup(avg, 60) > ${thresholdMs}`
      }
    }),

    /**
     * Average latency for a service
     */
    averageLatency: (params: DataDogQueryParams): RestQuery => ({
      method: 'GET',
      path: '/api/v1/query',
      queryParams: {
        from: Math.floor(new Date(params.timeRange.start).getTime() / 1000),
        to: Math.floor(new Date(params.timeRange.end).getTime() / 1000),
        query: `avg:trace.servlet.request.duration{${[
          params.service ? `service:${params.service}` : '*',
          params.env ? `env:${params.env}` : undefined
        ].filter(Boolean).join(',')}}`
      }
    }),

    /**
     * P95 latency for a service
     */
    p95Latency: (params: DataDogQueryParams): RestQuery => ({
      method: 'GET',
      path: '/api/v1/query',
      queryParams: {
        from: Math.floor(new Date(params.timeRange.start).getTime() / 1000),
        to: Math.floor(new Date(params.timeRange.end).getTime() / 1000),
        query: `p95:trace.servlet.request.duration{${[
          params.service ? `service:${params.service}` : '*',
          params.env ? `env:${params.env}` : undefined
        ].filter(Boolean).join(',')}}`
      }
    })
  },

  /**
   * Log Query Templates
   */
  logs: {
    /**
     * Search error logs
     */
    errorLogs: (params: DataDogQueryParams): RestQuery => ({
      method: 'POST',
      path: '/api/v2/logs/events/search',
      queryParams: {},
      body: {
        filter: {
          query: [
            params.service ? `service:${params.service}` : undefined,
            params.env ? `env:${params.env}` : undefined,
            'status:error'
          ].filter(Boolean).join(' '),
          from: params.timeRange.start,
          to: params.timeRange.end
        },
        sort: 'timestamp',
        page: {
          limit: params.limit || 100
        }
      }
    }),

    /**
     * Search logs by keyword
     */
    searchLogs: (params: DataDogQueryParams, keyword: string): RestQuery => ({
      method: 'POST',
      path: '/api/v2/logs/events/search',
      queryParams: {},
      body: {
        filter: {
          query: [
            params.service ? `service:${params.service}` : undefined,
            params.env ? `env:${params.env}` : undefined,
            keyword
          ].filter(Boolean).join(' '),
          from: params.timeRange.start,
          to: params.timeRange.end
        },
        sort: 'timestamp',
        page: {
          limit: params.limit || 100
        }
      }
    })
  },

  /**
   * Metrics Templates
   */
  metrics: {
    /**
     * Query time-series metric
     */
    queryMetric: (params: DataDogQueryParams, metricName: string): RestQuery => ({
      method: 'GET',
      path: '/api/v1/query',
      queryParams: {
        from: Math.floor(new Date(params.timeRange.start).getTime() / 1000),
        to: Math.floor(new Date(params.timeRange.end).getTime() / 1000),
        query: `avg:${metricName}{${[
          params.service ? `service:${params.service}` : '*',
          params.env ? `env:${params.env}` : undefined
        ].filter(Boolean).join(',')}}`
      }
    }),

    /**
     * List active metrics
     */
    listMetrics: (params: DataDogQueryParams): RestQuery => ({
      method: 'GET',
      path: '/api/v1/metrics',
      queryParams: {
        from: Math.floor(new Date(params.timeRange.start).getTime() / 1000)
      }
    })
  },

  /**
   * Trace Templates
   */
  traces: {
    /**
     * Search traces
     */
    searchTraces: (params: DataDogQueryParams): RestQuery => ({
      method: 'GET',
      path: '/api/v1/traces',
      queryParams: {
        start: Math.floor(new Date(params.timeRange.start).getTime() / 1000),
        end: Math.floor(new Date(params.timeRange.end).getTime() / 1000),
        service: params.service,
        env: params.env,
        limit: params.limit || 100
      }
    })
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
  // Match HTTP 500 errors
  if (
    intent.entity === 'error' &&
    intent.filters.some(f => f.field === 'http.status_code' && f.value >= 500)
  ) {
    return {
      template: DataDogTemplates.errorMonitoring.http500Errors,
      category: 'error-monitoring'
    };
  }

  // Match HTTP 4xx errors
  if (
    intent.entity === 'error' &&
    intent.filters.some(f => f.field === 'http.status_code' && f.value >= 400 && f.value < 500)
  ) {
    return {
      template: DataDogTemplates.errorMonitoring.http4xxErrors,
      category: 'error-monitoring'
    };
  }

  // Match generic errors
  if (intent.entity === 'error' && intent.action === 'search') {
    return {
      template: DataDogTemplates.errorMonitoring.allErrors,
      category: 'error-monitoring'
    };
  }

  // Match error logs
  if (intent.entity === 'log' && intent.filters.some(f => f.field === 'status' || f.value === 'error')) {
    return {
      template: DataDogTemplates.logs.errorLogs,
      category: 'logs'
    };
  }

  // Match traces
  if (intent.entity === 'trace') {
    return {
      template: DataDogTemplates.traces.searchTraces,
      category: 'traces'
    };
  }

  // No template match
  return null;
}
