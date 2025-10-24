/**
 * Tests for QueryParser
 *
 * Following TDD: write tests first, then implement
 */

import { describe, it, expect } from '@jest/globals';
import { QueryParser } from '../../../src/sme/query-parser.js';
import { ParsedMetricsQuery, ParsedApmQuery } from '../../../src/sme/types.js';

describe('QueryParser', () => {
  let parser: QueryParser;

  beforeEach(() => {
    parser = new QueryParser();
  });

  // ==========================================================================
  // Metrics Query Parsing
  // ==========================================================================

  describe('parseMetricsQuery', () => {
    it('should parse basic metrics query with aggregation', () => {
      const query = 'avg:system.cpu.user{*}';
      const parsed = parser.parseMetricsQuery(query);

      expect(parsed.aggregation).toBe('avg');
      expect(parsed.metric).toBe('system.cpu.user');
      expect(parsed.tagFilters).toEqual([{ key: '*', value: '*' }]);
    });

    it('should parse metrics query with single tag filter', () => {
      const query = 'avg:system.cpu.user{env:prod}';
      const parsed = parser.parseMetricsQuery(query);

      expect(parsed.aggregation).toBe('avg');
      expect(parsed.metric).toBe('system.cpu.user');
      expect(parsed.tagFilters).toHaveLength(1);
      expect(parsed.tagFilters[0]).toEqual({ key: 'env', value: 'prod' });
    });

    it('should parse metrics query with multiple tag filters (AND)', () => {
      const query = 'avg:system.cpu.user{env:prod,service:api}';
      const parsed = parser.parseMetricsQuery(query);

      expect(parsed.tagFilters).toHaveLength(2);
      expect(parsed.tagFilters[0]).toEqual({ key: 'env', value: 'prod' });
      expect(parsed.tagFilters[1]).toEqual({ key: 'service', value: 'api' });
    });

    it('should parse different aggregation functions', () => {
      const queries = [
        'sum:custom.requests{*}',
        'max:system.memory.used{*}',
        'min:system.disk.free{*}',
        'count:custom.events{*}',
        'p95:trace.request.duration{*}',
      ];

      queries.forEach((query) => {
        const parsed = parser.parseMetricsQuery(query);
        const expectedAgg = query.split(':')[0];
        expect(parsed.aggregation).toBe(expectedAgg);
      });
    });

    it('should parse query with wildcard in tag value', () => {
      const query = 'avg:system.cpu.user{host:web-*}';
      const parsed = parser.parseMetricsQuery(query);

      expect(parsed.tagFilters[0]).toEqual({ key: 'host', value: 'web-*' });
    });

    it('should parse query with OR operator', () => {
      const query = 'avg:system.cpu.user{env:prod OR env:staging}';
      const parsed = parser.parseMetricsQuery(query);

      expect(parsed.tagFilters).toHaveLength(2);
      expect(parsed.tagFilters[0].operator).toBe('OR');
    });

    it('should parse query with NOT operator', () => {
      const query = 'avg:system.cpu.user{host:* NOT host:excluded}';
      const parsed = parser.parseMetricsQuery(query);

      expect(parsed.tagFilters.some((f) => f.operator === 'NOT')).toBe(true);
    });

    it('should handle query without tag filters', () => {
      const query = 'avg:system.cpu.user';
      const parsed = parser.parseMetricsQuery(query);

      expect(parsed.aggregation).toBe('avg');
      expect(parsed.metric).toBe('system.cpu.user');
      expect(parsed.tagFilters).toEqual([]);
    });

    it('should preserve raw query', () => {
      const query = 'avg:system.cpu.user{env:prod}';
      const parsed = parser.parseMetricsQuery(query);

      expect(parsed.rawQuery).toBe(query);
    });
  });

  // ==========================================================================
  // APM Query Parsing
  // ==========================================================================

  describe('parseApmQuery', () => {
    it('should parse simple APM query with reserved attribute', () => {
      const query = 'service:api';
      const parsed = parser.parseApmQuery(query);

      expect(parsed.attributes).toHaveLength(1);
      expect(parsed.attributes[0].name).toBe('service');
      expect(parsed.attributes[0].operator).toBe(':');
      expect(parsed.attributes[0].value).toBe('api');
      expect(parsed.attributes[0].isCustom).toBe(false);
    });

    it('should parse APM query with custom attribute (@prefix)', () => {
      const query = '@http.status_code:500';
      const parsed = parser.parseApmQuery(query);

      expect(parsed.attributes).toHaveLength(1);
      expect(parsed.attributes[0].name).toBe('http.status_code');
      expect(parsed.attributes[0].isCustom).toBe(true);
    });

    it('should parse APM query with multiple attributes (implicit AND)', () => {
      const query = 'service:api env:production @http.status_code:500';
      const parsed = parser.parseApmQuery(query);

      expect(parsed.attributes).toHaveLength(3);
      expect(parsed.attributes[0].name).toBe('service');
      expect(parsed.attributes[1].name).toBe('env');
      expect(parsed.attributes[2].name).toBe('http.status_code');
      expect(parsed.attributes[2].isCustom).toBe(true);
    });

    it('should parse comparison operators correctly', () => {
      const testCases = [
        { query: '@http.status_code:>=500', operator: ':>=' as const },
        { query: '@duration:>1000', operator: ':>' as const },
        { query: '@duration:<100', operator: ':<' as const },
        { query: '@http.status_code:<=299', operator: ':<=' as const },
        { query: '@http.method:!=GET', operator: ':!=' as const },
      ];

      testCases.forEach(({ query, operator }) => {
        const parsed = parser.parseApmQuery(query);
        expect(parsed.attributes[0].operator).toBe(operator);
      });
    });

    it('should parse explicit OR operator', () => {
      const query = 'service:api OR service:web';
      const parsed = parser.parseApmQuery(query);

      expect(parsed.attributes).toHaveLength(2);
      expect(parsed.booleanOperators).toContain('OR');
    });

    it('should parse explicit NOT operator', () => {
      const query = 'service:api NOT @http.status_code:200';
      const parsed = parser.parseApmQuery(query);

      expect(parsed.booleanOperators).toContain('NOT');
    });

    it('should parse complex query with mixed operators', () => {
      const query =
        'service:api env:production @http.status_code:>=500 NOT @http.method:GET';
      const parsed = parser.parseApmQuery(query);

      expect(parsed.attributes.length).toBeGreaterThan(2);
      expect(parsed.attributes.some((attr) => attr.isCustom)).toBe(true);
    });

    it('should handle parentheses in query', () => {
      const query = '(service:api OR service:web) env:production';
      const parsed = parser.parseApmQuery(query);

      expect(parsed.attributes.length).toBeGreaterThanOrEqual(2);
    });

    it('should preserve raw query', () => {
      const query = 'service:api @http.status_code:500';
      const parsed = parser.parseApmQuery(query);

      expect(parsed.rawQuery).toBe(query);
    });
  });

  // ==========================================================================
  // Edge Cases
  // ==========================================================================

  describe('Edge Cases', () => {
    it('should handle empty query string', () => {
      const parsed = parser.parseMetricsQuery('');

      expect(parsed.aggregation).toBeNull();
      expect(parsed.metric).toBeNull();
      expect(parsed.tagFilters).toEqual([]);
    });

    it('should handle malformed metrics query gracefully', () => {
      const query = 'invalid query format';
      const parsed = parser.parseMetricsQuery(query);

      expect(parsed.rawQuery).toBe(query);
      // Should not throw, just return partial parse
    });

    it('should handle query with extra whitespace', () => {
      const query = '  service:api   env:prod  ';
      const parsed = parser.parseApmQuery(query.trim());

      expect(parsed.attributes.length).toBeGreaterThan(0);
    });

    it('should handle special characters in values', () => {
      const query = 'resource_name:/api/users/{id}';
      const parsed = parser.parseApmQuery(query);

      expect(parsed.attributes[0].value).toContain('/api/users/');
    });

    it('should handle numeric values', () => {
      const query = '@http.status_code:500';
      const parsed = parser.parseApmQuery(query);

      expect(parsed.attributes[0].value).toBe('500');
    });
  });

  // ==========================================================================
  // Tokenization (if exposed)
  // ==========================================================================

  describe('tokenize', () => {
    it('should tokenize simple metrics query', () => {
      const tokens = parser.tokenize('avg:system.cpu.user');

      expect(tokens.length).toBeGreaterThan(0);
      expect(tokens.some((t) => t.type === 'aggregation')).toBe(true);
      expect(tokens.some((t) => t.type === 'metric')).toBe(true);
    });

    it('should track token positions', () => {
      const tokens = parser.tokenize('avg:system.cpu.user');

      tokens.forEach((token) => {
        expect(token.position).toBeGreaterThanOrEqual(0);
      });
    });
  });

  // ==========================================================================
  // Query Type Detection
  // ==========================================================================

  describe('detectQueryType', () => {
    it('should detect metrics query', () => {
      const query = 'avg:system.cpu.user{env:prod}';
      const type = parser.detectQueryType(query);

      expect(type).toBe('metrics');
    });

    it('should detect APM query', () => {
      const query = 'service:api @http.status_code:500';
      const type = parser.detectQueryType(query);

      expect(type).toBe('apm');
    });

    it('should handle ambiguous queries', () => {
      const query = 'service:api';
      const type = parser.detectQueryType(query);

      // Could be either, but should make a reasonable choice
      expect(['metrics', 'apm']).toContain(type);
    });
  });
});
