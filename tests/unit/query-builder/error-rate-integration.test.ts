/**
 * Unit tests for error_rate entity handling in query builder
 *
 * Tests the integration of error_rate templates with the query building flow
 */

import { matchDataDogTemplate, type DataDogQueryParams } from '../../../src/query-builder/templates/datadog-templates.js';
import type { ParsedIntent } from '../../../src/types/query-builder.js';

describe('Error Rate Query Building', () => {
  describe('matchDataDogTemplate with error_rate entity', () => {
    it('should match error_rate entity and return aggregateSpanErrorRate template', () => {
      const intent: ParsedIntent = {
        action: 'search',
        entity: 'error_rate',
        filters: [
          { field: 'service', operator: 'eq', value: 'mcu-claims-aggregate-api' },
          { field: 'env', operator: 'eq', value: 'navigation-prod-3' },
          { field: 'operation_name', operator: 'matches', value: 'graphql*' }
        ],
        timeRange: {
          start: '2025-10-29T00:00:00Z',
          end: '2025-10-30T00:00:00Z',
          relative: 'last 1 day'
        },
        limit: 10
      };

      const result = matchDataDogTemplate(intent);

      expect(result).not.toBeNull();
      expect(result?.category).toBe('apm');
      expect(result?.template).toBeDefined();
    });

    it('should generate correct query for error_rate with operation pattern', () => {
      const intent: ParsedIntent = {
        action: 'search',
        entity: 'error_rate',
        filters: [
          { field: 'service', operator: 'eq', value: 'mcu-claims-aggregate-api' },
          { field: 'env', operator: 'eq', value: 'navigation-prod-3' },
          { field: 'operation_name', operator: 'matches', value: 'graphql*' }
        ],
        timeRange: {
          start: '2025-10-29T00:00:00Z',
          end: '2025-10-30T00:00:00Z',
          relative: 'last 1 day'
        },
        limit: 10
      };

      const templateMatch = matchDataDogTemplate(intent);
      expect(templateMatch).not.toBeNull();

      const params: DataDogQueryParams = {
        service: 'mcu-claims-aggregate-api',
        env: 'navigation-prod-3',
        operationPattern: 'graphql*',
        timeRange: {
          start: '2025-10-29T00:00:00Z',
          end: '2025-10-30T00:00:00Z'
        },
        limit: 10
      };

      const query = templateMatch!.template(params);

      expect(query.method).toBe('POST');
      expect(query.path).toBe('/api/v2/spans/analytics/aggregate');

      const body = query.body as any;
      expect(body.data.type).toBe('aggregate_request');
      expect(body.data.attributes.filter.query).toContain('service:mcu-claims-aggregate-api');
      expect(body.data.attributes.filter.query).toContain('env:navigation-prod-3');
      expect(body.data.attributes.filter.query).toContain('operation_name:graphql*');

      // Check grouping
      expect(body.data.attributes.group_by).toHaveLength(2);
      expect(body.data.attributes.group_by[0]).toEqual({
        facet: 'resource_name',
        limit: 20,
        total: false
      });
      expect(body.data.attributes.group_by[1]).toEqual({
        facet: 'status',
        limit: 10,
        total: false
      });

      // Check compute (aggregation)
      expect(body.data.attributes.compute).toHaveLength(1);
      expect(body.data.attributes.compute[0].aggregation).toBe('count');
      expect(body.data.attributes.compute[0].type).toBe('total');
    });

    it('should handle error_rate without operation pattern', () => {
      const intent: ParsedIntent = {
        action: 'search',
        entity: 'error_rate',
        filters: [
          { field: 'service', operator: 'eq', value: 'my-service' }
        ],
        timeRange: {
          start: '2025-10-29T00:00:00Z',
          end: '2025-10-30T00:00:00Z',
          relative: 'last 1 day'
        },
        limit: 10
      };

      const templateMatch = matchDataDogTemplate(intent);
      expect(templateMatch).not.toBeNull();

      const params: DataDogQueryParams = {
        service: 'my-service',
        timeRange: {
          start: '2025-10-29T00:00:00Z',
          end: '2025-10-30T00:00:00Z'
        },
        limit: 10
      };

      const query = templateMatch!.template(params);

      expect(query.method).toBe('POST');
      expect(query.path).toBe('/api/v2/spans/analytics/aggregate');

      const body = query.body as any;
      expect(body.data.attributes.filter.query).toContain('service:my-service');
      // Should not contain operation_name since it wasn't provided
      expect(body.data.attributes.filter.query).not.toContain('operation_name:');
    });

    it('should handle different operation patterns', () => {
      const testCases = [
        { pattern: 'graphql*', description: 'GraphQL operations' },
        { pattern: 'http.request', description: 'HTTP requests' },
        { pattern: 'servlet.request', description: 'Servlet requests' },
        { pattern: 'custom.*', description: 'Custom pattern' }
      ];

      testCases.forEach(({ pattern, description }) => {
        const intent: ParsedIntent = {
          action: 'search',
          entity: 'error_rate',
          filters: [
            { field: 'service', operator: 'eq', value: 'test-service' },
            { field: 'operation_name', operator: 'matches', value: pattern }
          ],
          timeRange: {
            start: '2025-10-29T00:00:00Z',
            end: '2025-10-30T00:00:00Z',
            relative: 'last 1 day'
          },
          limit: 10
        };

        const templateMatch = matchDataDogTemplate(intent);
        expect(templateMatch).not.toBeNull();

        const params: DataDogQueryParams = {
          service: 'test-service',
          operationPattern: pattern,
          timeRange: {
            start: '2025-10-29T00:00:00Z',
            end: '2025-10-30T00:00:00Z'
          },
          limit: 10
        };

        const query = templateMatch!.template(params);
        const body = query.body as any;

        expect(body.data.attributes.filter.query).toContain(`operation_name:${pattern}`);
      });
    });

    it('should prioritize error_rate over error entity', () => {
      const errorRateIntent: ParsedIntent = {
        action: 'search',
        entity: 'error_rate',
        filters: [],
        timeRange: {
          start: '2025-10-29T00:00:00Z',
          end: '2025-10-30T00:00:00Z',
          relative: 'last 1 day'
        },
        limit: 10
      };

      const errorIntent: ParsedIntent = {
        action: 'search',
        entity: 'error',
        filters: [],
        timeRange: {
          start: '2025-10-29T00:00:00Z',
          end: '2025-10-30T00:00:00Z',
          relative: 'last 1 day'
        },
        limit: 10
      };

      const errorRateMatch = matchDataDogTemplate(errorRateIntent);
      const errorMatch = matchDataDogTemplate(errorIntent);

      // error_rate should use APM aggregation
      expect(errorRateMatch?.category).toBe('apm');

      // error should use RUM search
      expect(errorMatch?.category).toBe('rum');

      // They should be different templates
      expect(errorRateMatch?.template).not.toBe(errorMatch?.template);
    });
  });

  describe('Query structure validation', () => {
    it('should generate query with correct time range format', () => {
      const intent: ParsedIntent = {
        action: 'search',
        entity: 'error_rate',
        filters: [
          { field: 'service', operator: 'eq', value: 'test-service' }
        ],
        timeRange: {
          start: '2025-10-29T12:00:00Z',
          end: '2025-10-30T12:00:00Z',
          relative: 'last 1 day'
        },
        limit: 10
      };

      const templateMatch = matchDataDogTemplate(intent);
      const params: DataDogQueryParams = {
        service: 'test-service',
        timeRange: {
          start: '2025-10-29T12:00:00Z',
          end: '2025-10-30T12:00:00Z'
        },
        limit: 10
      };

      const query = templateMatch!.template(params);
      const body = query.body as any;

      // Check time range is converted to relative format
      expect(body.data.attributes.filter.from).toMatch(/now-\d+[mhd]/);
      expect(body.data.attributes.filter.to).toBe('now');
    });

    it('should use POST method for aggregation queries', () => {
      const intent: ParsedIntent = {
        action: 'search',
        entity: 'error_rate',
        filters: [],
        timeRange: {
          start: '2025-10-29T00:00:00Z',
          end: '2025-10-30T00:00:00Z',
          relative: 'last 1 day'
        },
        limit: 10
      };

      const templateMatch = matchDataDogTemplate(intent);
      const params: DataDogQueryParams = {
        timeRange: {
          start: '2025-10-29T00:00:00Z',
          end: '2025-10-30T00:00:00Z'
        },
        limit: 10
      };

      const query = templateMatch!.template(params);

      expect(query.method).toBe('POST');
      expect(query.queryParams).toEqual({});
      expect(query.body).toBeDefined();
    });
  });
});
