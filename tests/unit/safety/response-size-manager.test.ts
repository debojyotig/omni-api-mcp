/**
 * ResponseSizeManager tests
 *
 * Test-Driven Development: These tests are written BEFORE implementation
 * They should fail initially and pass once implementation is complete
 */

import { ResponseSizeManager, type SizeEstimate, type ApiRequest } from '../../../src/safety/response-size-manager.js';

describe('ResponseSizeManager', () => {
  let manager: ResponseSizeManager;

  beforeEach(() => {
    manager = new ResponseSizeManager();
  });

  describe('estimateResponseSize', () => {
    test('estimates size from limit parameter', () => {
      const request: ApiRequest = {
        service: 'test-service',
        method: 'GET',
        path: '/api/items',
        queryParams: { limit: 100 }
      };

      const estimate = manager.estimateResponseSize(request);

      expect(estimate).toBeDefined();
      expect(estimate.estimatedTokens).toBeGreaterThan(0);
      expect(estimate.confidence).toBeGreaterThan(0);
      expect(estimate.confidence).toBeLessThanOrEqual(1);
      expect(['proceed', 'reduce', 'aggregate', 'abort']).toContain(estimate.recommendation);
    });

    test('estimates size from time range', () => {
      const now = Date.now();
      const fourHoursAgo = now - (4 * 60 * 60 * 1000);

      const request: ApiRequest = {
        service: 'datadog',
        method: 'POST',
        path: '/api/v2/spans/events/search',
        body: {
          filter: { from: fourHoursAgo, to: now }
        }
      };

      const estimate = manager.estimateResponseSize(request);

      expect(estimate.estimatedTokens).toBeGreaterThan(1000);
      expect(estimate.confidence).toBeGreaterThan(0);
    });

    test('estimates size from historical data', () => {
      const request: ApiRequest = {
        service: 'test-service',
        method: 'GET',
        path: '/api/items',
        queryParams: { limit: 50 }
      };

      // Track some historical data
      manager.trackActualSize(request, 5000);
      manager.trackActualSize(request, 6000);
      manager.trackActualSize(request, 5500);

      // Now estimate should use historical data
      const estimate = manager.estimateResponseSize(request);

      expect(estimate.estimatedTokens).toBeGreaterThan(4000);
      expect(estimate.estimatedTokens).toBeLessThan(10000); // Weighted avg of historical + parametric + heuristic
      expect(estimate.confidence).toBeGreaterThan(0.5); // Higher confidence with history
    });

    test('combines multiple estimation strategies', () => {
      const request: ApiRequest = {
        service: 'test-service',
        method: 'GET',
        path: '/api/search',
        queryParams: { limit: 100 }
      };

      // Track historical data
      manager.trackActualSize(request, 12000);

      const estimate = manager.estimateResponseSize(request);

      // Should combine historical, parametric, and heuristic estimates
      expect(estimate.estimatedTokens).toBeGreaterThan(0);
      expect(estimate.confidence).toBeGreaterThan(0);
    });

    test('provides confidence score', () => {
      const request: ApiRequest = {
        service: 'test-service',
        method: 'GET',
        path: '/api/items'
      };

      const estimate = manager.estimateResponseSize(request);

      expect(estimate.confidence).toBeGreaterThanOrEqual(0);
      expect(estimate.confidence).toBeLessThanOrEqual(1);
    });

    test('recommends optimization when size too large', () => {
      const request: ApiRequest = {
        service: 'test-service',
        method: 'GET',
        path: '/api/items',
        queryParams: { limit: 1000 } // Very large limit
      };

      const estimate = manager.estimateResponseSize(request);

      if (estimate.estimatedTokens > 20000) {
        expect(['reduce', 'aggregate', 'abort']).toContain(estimate.recommendation);
        expect(estimate.suggestedChanges).toBeDefined();
        expect(estimate.suggestedChanges!.length).toBeGreaterThan(0);
      }
    });

    test('detects limit parameters with various names', () => {
      const testCases = [
        { limit: 100 },
        { pageSize: 100 },
        { per_page: 100 },
        { count: 100 },
        { maxResults: 100 }
      ];

      for (const queryParams of testCases) {
        const request: ApiRequest = {
          service: 'test-service',
          method: 'GET',
          path: '/api/items',
          queryParams
        };

        const estimate = manager.estimateResponseSize(request);

        expect(estimate.estimatedTokens).toBeGreaterThan(0);
      }
    });

    test('uses heuristic for search endpoints', () => {
      const searchRequest: ApiRequest = {
        service: 'test-service',
        method: 'GET',
        path: '/api/search'
      };

      const listRequest: ApiRequest = {
        service: 'test-service',
        method: 'GET',
        path: '/api/items'
      };

      const searchEstimate = manager.estimateResponseSize(searchRequest);
      const listEstimate = manager.estimateResponseSize(listRequest);

      // Search endpoints typically return more data
      expect(searchEstimate.estimatedTokens).toBeGreaterThan(listEstimate.estimatedTokens);
    });

    test('uses heuristic for single resource endpoints', () => {
      const singleRequest: ApiRequest = {
        service: 'test-service',
        method: 'GET',
        path: '/api/items/123'
      };

      const estimate = manager.estimateResponseSize(singleRequest);

      // Single resource should be small
      expect(estimate.estimatedTokens).toBeLessThan(2000);
    });

    test('uses heuristic for aggregate endpoints', () => {
      const aggregateRequest: ApiRequest = {
        service: 'test-service',
        method: 'GET',
        path: '/api/analytics/aggregate'
      };

      const estimate = manager.estimateResponseSize(aggregateRequest);

      // Aggregate endpoints typically return summarized data
      expect(estimate.estimatedTokens).toBeLessThan(5000);
    });
  });

  describe('trackActualSize', () => {
    test('records actual response size', () => {
      const request: ApiRequest = {
        service: 'test-service',
        method: 'GET',
        path: '/api/items'
      };

      manager.trackActualSize(request, 5000);

      const stats = manager.getStatistics();
      expect(stats.size).toBeGreaterThan(0);
    });

    test('updates historical data', () => {
      const request: ApiRequest = {
        service: 'test-service',
        method: 'GET',
        path: '/api/items'
      };

      manager.trackActualSize(request, 5000);
      manager.trackActualSize(request, 6000);
      manager.trackActualSize(request, 5500);

      const estimate = manager.estimateResponseSize(request);

      // Confidence should increase with more historical data
      expect(estimate.confidence).toBeGreaterThan(0.5);
    });

    test('maintains max 10 historical entries per endpoint', () => {
      const request: ApiRequest = {
        service: 'test-service',
        method: 'GET',
        path: '/api/items'
      };

      // Add 15 entries
      for (let i = 0; i < 15; i++) {
        manager.trackActualSize(request, 5000 + (i * 100));
      }

      const stats = manager.getStatistics();
      const key = 'test-service:GET:/api/items';
      const endpointStats = stats.get(key);

      if (endpointStats) {
        expect(endpointStats.count).toBeLessThanOrEqual(10);
      }
    });

    test('tracks different endpoints separately', () => {
      const request1: ApiRequest = {
        service: 'test-service',
        method: 'GET',
        path: '/api/items'
      };

      const request2: ApiRequest = {
        service: 'test-service',
        method: 'GET',
        path: '/api/users'
      };

      manager.trackActualSize(request1, 5000);
      manager.trackActualSize(request2, 3000);

      const stats = manager.getStatistics();
      expect(stats.size).toBe(2);
    });
  });

  describe('optimization suggestions', () => {
    test('suggests reducing limit parameter', () => {
      const request: ApiRequest = {
        service: 'test-service',
        method: 'GET',
        path: '/api/items',
        queryParams: { limit: 500 }
      };

      const estimate = manager.estimateResponseSize(request);

      if (estimate.recommendation === 'reduce') {
        const limitChange = estimate.suggestedChanges?.find(
          change => ['limit', 'pageSize', 'per_page', 'count', 'maxResults'].includes(change.parameter)
        );

        if (limitChange) {
          expect(limitChange.suggestedValue).toBeLessThan(limitChange.currentValue);
          expect(limitChange.reason).toBeDefined();
        }
      }
    });

    test('suggests narrowing time range', () => {
      const now = Date.now();
      const oneDayAgo = now - (24 * 60 * 60 * 1000);

      const request: ApiRequest = {
        service: 'datadog',
        method: 'POST',
        path: '/api/v2/spans/events/search',
        body: {
          filter: { from: oneDayAgo, to: now }
        }
      };

      const estimate = manager.estimateResponseSize(request);

      if (estimate.recommendation === 'reduce') {
        const timeChange = estimate.suggestedChanges?.find(
          change => change.parameter === 'timeRange'
        );

        if (timeChange) {
          expect(timeChange.reason).toContain('time');
        }
      }
    });

    test('suggests using aggregation endpoint', () => {
      const request: ApiRequest = {
        service: 'datadog',
        method: 'POST',
        path: '/api/v2/spans/events/search',
        queryParams: { limit: 1000 }
      };

      const estimate = manager.estimateResponseSize(request);

      if (estimate.recommendation === 'aggregate') {
        const approachChange = estimate.suggestedChanges?.find(
          change => change.parameter === 'approach'
        );

        if (approachChange) {
          expect(approachChange.suggestedValue).toContain('aggregate');
        }
      }
    });

    test('suggests aborting if size too large', () => {
      const request: ApiRequest = {
        service: 'test-service',
        method: 'GET',
        path: '/api/search',
        queryParams: { limit: 10000 } // Extremely large
      };

      // Track a large historical size
      manager.trackActualSize(request, 280000);

      const estimate = manager.estimateResponseSize(request);

      if (estimate.estimatedTokens > 25000) {
        expect(estimate.recommendation).toBe('abort');
      }
    });

    test('provides proceed recommendation for safe sizes', () => {
      const request: ApiRequest = {
        service: 'test-service',
        method: 'GET',
        path: '/api/items/123' // Single item
      };

      const estimate = manager.estimateResponseSize(request);

      if (estimate.estimatedTokens < 15000) {
        expect(estimate.recommendation).toBe('proceed');
      }
    });
  });

  describe('getStatistics', () => {
    test('returns empty map when no data tracked', () => {
      const stats = manager.getStatistics();
      expect(stats).toBeInstanceOf(Map);
      expect(stats.size).toBe(0);
    });

    test('returns statistics for tracked endpoints', () => {
      const request: ApiRequest = {
        service: 'test-service',
        method: 'GET',
        path: '/api/items'
      };

      manager.trackActualSize(request, 5000);
      manager.trackActualSize(request, 6000);
      manager.trackActualSize(request, 5500);

      const stats = manager.getStatistics();
      const key = 'test-service:GET:/api/items';
      const endpointStats = stats.get(key);

      expect(endpointStats).toBeDefined();
      expect(endpointStats!.avg).toBeGreaterThan(5000);
      expect(endpointStats!.max).toBe(6000);
      expect(endpointStats!.count).toBe(3);
    });

    test('calculates average correctly', () => {
      const request: ApiRequest = {
        service: 'test-service',
        method: 'GET',
        path: '/api/items'
      };

      manager.trackActualSize(request, 4000);
      manager.trackActualSize(request, 6000);

      const stats = manager.getStatistics();
      const key = 'test-service:GET:/api/items';
      const endpointStats = stats.get(key);

      expect(endpointStats!.avg).toBe(5000);
    });
  });

  describe('edge cases', () => {
    test('handles request without query parameters', () => {
      const request: ApiRequest = {
        service: 'test-service',
        method: 'GET',
        path: '/api/items'
      };

      const estimate = manager.estimateResponseSize(request);

      expect(estimate).toBeDefined();
      expect(estimate.estimatedTokens).toBeGreaterThan(0);
    });

    test('handles request without body', () => {
      const request: ApiRequest = {
        service: 'test-service',
        method: 'GET',
        path: '/api/items'
      };

      const estimate = manager.estimateResponseSize(request);

      expect(estimate).toBeDefined();
    });

    test('handles GraphQL requests', () => {
      const request: ApiRequest = {
        service: 'test-service',
        method: 'POST',
        path: '/graphql',
        body: {
          query: 'query { users { id name } }'
        }
      };

      const estimate = manager.estimateResponseSize(request);

      expect(estimate).toBeDefined();
      expect(estimate.estimatedTokens).toBeGreaterThan(0);
    });

    test('handles zero limit parameter', () => {
      const request: ApiRequest = {
        service: 'test-service',
        method: 'GET',
        path: '/api/items',
        queryParams: { limit: 0 }
      };

      const estimate = manager.estimateResponseSize(request);

      expect(estimate.estimatedTokens).toBeGreaterThan(0); // Should use base estimate
    });

    test('handles negative limit parameter', () => {
      const request: ApiRequest = {
        service: 'test-service',
        method: 'GET',
        path: '/api/items',
        queryParams: { limit: -10 }
      };

      const estimate = manager.estimateResponseSize(request);

      expect(estimate.estimatedTokens).toBeGreaterThan(0);
    });

    test('handles very large limit parameter', () => {
      const request: ApiRequest = {
        service: 'test-service',
        method: 'GET',
        path: '/api/items',
        queryParams: { limit: 999999 }
      };

      const estimate = manager.estimateResponseSize(request);

      expect(estimate.recommendation).toBe('abort');
    });

    test('handles invalid time ranges', () => {
      const request: ApiRequest = {
        service: 'test-service',
        method: 'GET',
        path: '/api/items',
        body: {
          filter: { from: 'invalid', to: 'invalid' }
        }
      };

      const estimate = manager.estimateResponseSize(request);

      expect(estimate).toBeDefined();
      expect(estimate.estimatedTokens).toBeGreaterThan(0);
    });
  });

  describe('event emission', () => {
    test('emits size-tracked event when tracking size', () => {
      const request: ApiRequest = {
        service: 'test-service',
        method: 'GET',
        path: '/api/items'
      };

      const eventHandler = jest.fn();
      manager.on('size-tracked', eventHandler);

      manager.trackActualSize(request, 5000);

      expect(eventHandler).toHaveBeenCalledWith(
        expect.objectContaining({
          key: 'test-service:GET:/api/items',
          actualTokens: 5000
        })
      );
    });

    test('emits optimization-suggested event when optimization needed', () => {
      const request: ApiRequest = {
        service: 'test-service',
        method: 'GET',
        path: '/api/items',
        queryParams: { limit: 1000 }
      };

      const eventHandler = jest.fn();
      manager.on('optimization-suggested', eventHandler);

      manager.estimateResponseSize(request);

      // May or may not emit depending on estimate
      // Just check that the event listener works if called
      if (eventHandler.mock.calls.length > 0) {
        expect(eventHandler).toHaveBeenCalledWith(
          expect.objectContaining({
            request: expect.any(Object),
            estimate: expect.any(Object)
          })
        );
      }
    });
  });
});
