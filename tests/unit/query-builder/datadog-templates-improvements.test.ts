/**
 * Tests for DataDog template improvements based on official SDK patterns
 */

import { DataDogTemplates, DataDogQueryParams, DataDogAggregationFunction } from '../../../src/query-builder/templates/datadog-templates.js';

describe('DataDog Template Improvements', () => {
  const baseParams: DataDogQueryParams = {
    service: 'test-service',
    env: 'production',
    timeRange: {
      start: new Date(Date.now() - 3600000).toISOString(), // 1 hour ago
      end: new Date().toISOString()
    }
  };

  describe('Sort Value Fixes', () => {
    it('should use correct sort value for APM searchSpans (ascending)', () => {
      const query = DataDogTemplates.apm.searchSpans(baseParams, '*', false);
      expect(query.body.data.attributes.sort).toBe('timestamp');
    });

    it('should use correct sort value for APM searchSpans (descending)', () => {
      const query = DataDogTemplates.apm.searchSpans(baseParams, '*', true);
      expect(query.body.data.attributes.sort).toBe('-timestamp');
    });

    it('should default to descending sort for APM searchSpans', () => {
      const query = DataDogTemplates.apm.searchSpans(baseParams);
      expect(query.body.data.attributes.sort).toBe('-timestamp');
    });

    it('should use correct sort value for RUM searchEvents (ascending)', () => {
      const query = DataDogTemplates.rum.searchEvents(baseParams, 'error', false);
      expect(query.body.sort).toBe('timestamp');
    });

    it('should use correct sort value for RUM searchEvents (descending)', () => {
      const query = DataDogTemplates.rum.searchEvents(baseParams, 'error', true);
      expect(query.body.sort).toBe('-timestamp');
    });

    it('should default to descending sort for RUM searchEvents', () => {
      const query = DataDogTemplates.rum.searchEvents(baseParams);
      expect(query.body.sort).toBe('-timestamp');
    });
  });

  describe('time_offset Support', () => {
    it('should include time_offset in RUM searchEvents', () => {
      const query = DataDogTemplates.rum.searchEvents(baseParams);
      expect(query.body.options.time_offset).toBe(0);
      expect(query.body.options.timezone).toBe('GMT');
    });

    it('should include time_offset in RUM searchErrors', () => {
      const query = DataDogTemplates.rum.searchErrors(baseParams);
      expect(query.body.options.time_offset).toBe(0);
      expect(query.body.options.timezone).toBe('GMT');
    });

    it('should include time_offset in RUM aggregateEvents', () => {
      const query = DataDogTemplates.rum.aggregateEvents(baseParams);
      expect(query.body.options.time_offset).toBe(0);
      expect(query.body.options.timezone).toBe('GMT');
    });
  });

  describe('group_by Support', () => {
    it('should not include group_by when not specified', () => {
      const query = DataDogTemplates.rum.aggregateEvents(baseParams);
      expect(query.body.group_by).toBeUndefined();
    });

    it('should include group_by when specified', () => {
      const query = DataDogTemplates.rum.aggregateEvents(baseParams, '@view.time_spent', {
        groupBy: 'service'
      });

      expect(query.body.group_by).toBeDefined();
      expect(query.body.group_by).toHaveLength(1);
      expect(query.body.group_by[0]).toEqual({
        facet: 'service',
        limit: 10,
        total: false
      });
    });

    it('should use custom group_by limit when specified', () => {
      const query = DataDogTemplates.rum.aggregateEvents(baseParams, '@view.time_spent', {
        groupBy: '@view.name',
        groupByLimit: 5
      });

      expect(query.body.group_by[0].facet).toBe('@view.name');
      expect(query.body.group_by[0].limit).toBe(5);
    });
  });

  describe('Aggregation Function Support', () => {
    it('should use default aggregation (pc90) when not specified', () => {
      const query = DataDogTemplates.rum.aggregateEvents(baseParams);
      expect(query.body.compute[0].aggregation).toBe('pc90');
    });

    it('should use specified aggregation function', () => {
      const aggregations: DataDogAggregationFunction[] = ['count', 'avg', 'pc95', 'sum'];

      aggregations.forEach(agg => {
        const query = DataDogTemplates.rum.aggregateEvents(baseParams, '@view.time_spent', {
          aggregation: agg
        });
        expect(query.body.compute[0].aggregation).toBe(agg);
      });
    });

    it('should accept all valid aggregation functions for APM', () => {
      const aggregations: DataDogAggregationFunction[] = [
        'count', 'cardinality', 'pc75', 'pc90', 'pc95', 'pc98', 'pc99',
        'sum', 'min', 'max', 'avg', 'median'
      ];

      aggregations.forEach(agg => {
        const query = DataDogTemplates.apm.aggregateSpans(baseParams, agg);
        expect(query.body.data.attributes.compute[0].aggregation).toBe(agg);
      });
    });
  });

  describe('Request Structure Validation', () => {
    it('should use flat structure for RUM search (no data wrapper)', () => {
      const query = DataDogTemplates.rum.searchEvents(baseParams);
      expect(query.body.filter).toBeDefined();
      expect(query.body.options).toBeDefined();
      expect(query.body.page).toBeDefined();
      expect(query.body.sort).toBeDefined();
      expect((query.body as any).data).toBeUndefined();
    });

    it('should use data wrapper for APM search', () => {
      const query = DataDogTemplates.apm.searchSpans(baseParams);
      expect(query.body.data).toBeDefined();
      expect(query.body.data.attributes).toBeDefined();
      expect(query.body.data.type).toBe('search_request');
    });

    it('should use flat structure for RUM aggregate (no data wrapper)', () => {
      const query = DataDogTemplates.rum.aggregateEvents(baseParams);
      expect(query.body.compute).toBeDefined();
      expect(query.body.filter).toBeDefined();
      expect((query.body as any).data).toBeUndefined();
    });

    it('should use data wrapper for APM aggregate', () => {
      const query = DataDogTemplates.apm.aggregateSpans(baseParams);
      expect(query.body.data).toBeDefined();
      expect(query.body.data.attributes).toBeDefined();
      expect(query.body.data.type).toBe('aggregate_request');
    });
  });

  describe('Backward Compatibility', () => {
    it('should maintain existing searchEvents behavior without new params', () => {
      const query = DataDogTemplates.rum.searchEvents(baseParams, 'error');
      expect(query.method).toBe('POST');
      expect(query.path).toBe('/api/v2/rum/events/search');
      expect(query.body.filter.query).toContain('@type:error');
      expect(query.body.filter.query).toContain('service:test-service');
      expect(query.body.filter.query).toContain('env:production');
    });

    it('should maintain existing aggregateEvents behavior without new params', () => {
      const query = DataDogTemplates.rum.aggregateEvents(baseParams);
      expect(query.method).toBe('POST');
      expect(query.path).toBe('/api/v2/rum/analytics/aggregate');
      expect(query.body.compute[0].type).toBe('total');
      expect(query.body.compute[0].metric).toBe('@view.time_spent');
    });

    it('should maintain existing searchSpans behavior without new params', () => {
      const query = DataDogTemplates.apm.searchSpans(baseParams);
      expect(query.method).toBe('POST');
      expect(query.path).toBe('/api/v2/spans/events/search');
      expect(query.body.data.attributes.filter.query).toContain('service:test-service');
    });
  });
});
