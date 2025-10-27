/**
 * Tests for QueryValidator
 *
 * Following TDD: write tests first, then implement
 */

import { describe, it, expect, beforeAll } from '@jest/globals';
import { QueryValidator } from '../../../src/sme/validator.js';
import { KnowledgeBaseLoader } from '../../../src/sme/loader.js';
import { KnowledgeBase, ValidationResult } from '../../../src/sme/types.js';
import * as path from 'path';

describe('QueryValidator', () => {
  let validator: QueryValidator;
  let knowledgeBase: KnowledgeBase;

  beforeAll(async () => {
    const loader = new KnowledgeBaseLoader(
      path.join(__dirname, '../../../knowledge')
    );
    knowledgeBase = await loader.loadService('datadog');
    validator = new QueryValidator(knowledgeBase);
  });

  // ==========================================================================
  // Valid Metrics Queries
  // ==========================================================================

  describe('validateMetricsQuery - Valid Queries', () => {
    it('should validate basic metrics query', () => {
      const result = validator.validateMetricsQuery('avg:system.cpu.user{*}');

      expect(result.valid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    it('should validate query with tag filters', () => {
      const result = validator.validateMetricsQuery(
        'avg:system.cpu.user{env:prod,service:api}'
      );

      expect(result.valid).toBe(true);
    });

    it('should validate all standard aggregation functions', () => {
      const aggregations = ['avg', 'sum', 'max', 'min', 'count', 'p95', 'p99'];

      aggregations.forEach((agg) => {
        const result = validator.validateMetricsQuery(
          `${agg}:system.cpu.user{*}`
        );
        expect(result.valid).toBe(true);
      });
    });

    it('should validate query with wildcard', () => {
      const result = validator.validateMetricsQuery(
        'avg:system.cpu.user{host:web-*}'
      );

      expect(result.valid).toBe(true);
    });

    it('should validate query with OR operator', () => {
      const result = validator.validateMetricsQuery(
        'avg:system.cpu.user{env:prod OR env:staging}'
      );

      expect(result.valid).toBe(true);
    });
  });

  // ==========================================================================
  // Invalid Metrics Queries with Corrections
  // ==========================================================================

  describe('validateMetricsQuery - Invalid Queries', () => {
    it('should detect invalid aggregation function', () => {
      const result = validator.validateMetricsQuery(
        'invalid_agg:system.cpu.user{*}'
      );

      expect(result.valid).toBe(false);
      expect(result.errors).toHaveLength(1);
      expect(result.errors[0].field).toBe('aggregation');
      expect(result.errors[0].suggestion).toBeTruthy();
    });

    it('should detect missing colon after aggregation', () => {
      const result = validator.validateMetricsQuery('avg system.cpu.user{*}');

      expect(result.valid).toBe(false);
      expect(result.errors.some((e) => e.error.includes('colon'))).toBe(true);
    });

    it('should detect invalid tag syntax (semicolon instead of comma)', () => {
      const result = validator.validateMetricsQuery(
        'avg:system.cpu.user{env:prod;service:api}'
      );

      expect(result.valid).toBe(false);
      expect(result.correctedQuery).toBe(
        'avg:system.cpu.user{env:prod,service:api}'
      );
    });

    it('should suggest corrections for typos in aggregation', () => {
      const result = validator.validateMetricsQuery('average:system.cpu.user{*}');

      expect(result.valid).toBe(false);
      expect(result.errors[0].suggestion).toContain('avg');
    });
  });

  // ==========================================================================
  // Valid APM Queries
  // ==========================================================================

  describe('validateApmQuery - Valid Queries', () => {
    it('should validate basic APM query with reserved attribute', () => {
      const result = validator.validateApmQuery('service:api');

      expect(result.valid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    it('should validate query with custom attribute (@prefix)', () => {
      const result = validator.validateApmQuery('@http.status_code:500');

      expect(result.valid).toBe(true);
    });

    it('should validate query with multiple attributes', () => {
      const result = validator.validateApmQuery(
        'service:api env:production @http.status_code:>=500'
      );

      expect(result.valid).toBe(true);
    });

    it('should validate all comparison operators', () => {
      const operators = [':', ':>', ':<', ':>=', ':<=', ':!='];

      operators.forEach((op) => {
        const result = validator.validateApmQuery(
          `@http.status_code${op}500`
        );
        expect(result.valid).toBe(true);
      });
    });

    it('should validate query with OR operator', () => {
      const result = validator.validateApmQuery('service:api OR service:web');

      expect(result.valid).toBe(true);
    });

    it('should validate query with NOT operator', () => {
      const result = validator.validateApmQuery(
        'service:api NOT @http.status_code:200'
      );

      expect(result.valid).toBe(true);
    });
  });

  // ==========================================================================
  // Invalid APM Queries with Corrections
  // ==========================================================================

  describe('validateApmQuery - Invalid Queries with Auto-Correction', () => {
    it('should detect missing @ prefix for custom attributes', () => {
      const result = validator.validateApmQuery('service:api http.status_code:500');

      expect(result.valid).toBe(false);
      expect(result.errors).toHaveLength(1);
      expect(result.errors[0].error).toContain('@');
      expect(result.correctedQuery).toBe('service:api @http.status_code:500');
    });

    it('should detect invalid operator (= instead of :)', () => {
      const result = validator.validateApmQuery('service=api');

      expect(result.valid).toBe(false);
      expect(result.correctedQuery).toBe('service:api');
    });

    it('should detect invalid comparison operator (=> instead of :>=)', () => {
      const result = validator.validateApmQuery('@duration=>1000');

      expect(result.valid).toBe(false);
      expect(result.correctedQuery).toBe('@duration:>=1000');
    });

    it('should detect wrong boolean syntax (AND instead of implicit)', () => {
      const result = validator.validateApmQuery('service:api AND env:prod');

      expect(result.valid).toBe(false);
      expect(result.warnings).toHaveLength(1);
      expect(result.warnings[0].suggestion).toContain('implicit');
      expect(result.correctedQuery).toBe('service:api env:prod');
    });

    it('should handle multiple errors and provide all corrections', () => {
      const result = validator.validateApmQuery(
        'service=api http.status_code=>500'
      );

      expect(result.valid).toBe(false);
      expect(result.errors.length).toBeGreaterThan(1);
      expect(result.correctedQuery).toBe('service:api @http.status_code:>=500');
    });

    it('should detect @ prefix on reserved attributes', () => {
      const result = validator.validateApmQuery('@service:api');

      expect(result.valid).toBe(false);
      expect(result.warnings).toHaveLength(1);
      expect(result.correctedQuery).toBe('service:api');
    });
  });

  // ==========================================================================
  // Complex Validation Scenarios
  // ==========================================================================

  describe('Complex Validation Scenarios', () => {
    it('should validate complex multi-condition query', () => {
      const result = validator.validateApmQuery(
        'service:checkout env:prod @http.status_code:>=400 @http.method:POST'
      );

      expect(result.valid).toBe(true);
    });

    it('should handle parenthesized expressions', () => {
      const result = validator.validateApmQuery(
        '(service:api AND env:prod) OR (service:web AND status:error)'
      );

      // Should handle or provide guidance
      expect(result).toBeDefined();
    });

    it('should validate range queries', () => {
      const result = validator.validateApmQuery(
        '@http.status_code:[500 TO 599]'
      );

      expect(result.valid).toBe(true);
    });
  });

  // ==========================================================================
  // Reserved vs Custom Attributes
  // ==========================================================================

  describe('Reserved vs Custom Attributes', () => {
    it('should recognize reserved attributes', () => {
      const reservedAttrs = ['service', 'env', 'resource_name', 'operation_name', 'status'];

      reservedAttrs.forEach((attr) => {
        const result = validator.validateApmQuery(`${attr}:test`);
        expect(result.valid).toBe(true);
      });
    });

    it('should require @ prefix for non-reserved attributes', () => {
      const result = validator.validateApmQuery('http.status_code:500');

      expect(result.valid).toBe(false);
      expect(result.errors[0].suggestion).toContain('@');
    });

    it('should not require @ for reserved attributes', () => {
      const result = validator.validateApmQuery('service:api');

      expect(result.valid).toBe(true);
      expect(result.warnings).toHaveLength(0);
    });
  });

  // ==========================================================================
  // Validation Context
  // ==========================================================================

  describe('Validation Options', () => {
    it('should support strict mode', () => {
      const result = validator.validateApmQuery('service:api http.status_code:500', {
        strict: true,
      });

      // In strict mode, should not auto-correct
      expect(result.valid).toBe(false);
    });

    it('should provide warnings in non-strict mode', () => {
      const result = validator.validateApmQuery('service:api AND env:prod');

      expect(result.warnings.length).toBeGreaterThan(0);
      expect(result.correctedQuery).toBeTruthy();
    });
  });

  // ==========================================================================
  // Edge Cases
  // ==========================================================================

  describe('Edge Cases', () => {
    it('should handle empty query', () => {
      const result = validator.validateApmQuery('');

      expect(result.valid).toBe(false);
      expect(result.errors).toHaveLength(1);
    });

    it('should handle whitespace-only query', () => {
      const result = validator.validateApmQuery('   ');

      expect(result.valid).toBe(false);
    });

    it('should handle special characters in values', () => {
      const result = validator.validateApmQuery('resource_name:/api/users/{id}');

      expect(result.valid).toBe(true);
    });

    it('should handle very long queries', () => {
      const longQuery = 'service:api ' + 'env:prod '.repeat(50);
      const result = validator.validateApmQuery(longQuery);

      expect(result).toBeDefined();
    });
  });

  // ==========================================================================
  // Validation Result Structure
  // ==========================================================================

  describe('Validation Result Structure', () => {
    it('should include query type in result', () => {
      const result = validator.validateApmQuery('service:api');

      expect(result.queryType).toBe('apm');
    });

    it('should categorize errors by severity', () => {
      const result = validator.validateApmQuery('service=api');

      expect(result.errors.some((e) => e.severity === 'critical')).toBeDefined();
    });

    it('should provide position information for errors', () => {
      const result = validator.validateApmQuery('service=api');

      if (result.errors.length > 0) {
        expect(result.errors[0].position).toBeDefined();
      }
    });

    it('should include field name in errors', () => {
      const result = validator.validateApmQuery('@duration=>1000');

      expect(result.errors[0].field).toBeTruthy();
    });
  });

  // ==========================================================================
  // Helper Methods
  // ==========================================================================

  describe('Helper Methods', () => {
    it('should check if aggregation function is valid', () => {
      expect(validator.isValidAggregation('avg')).toBe(true);
      expect(validator.isValidAggregation('sum')).toBe(true);
      expect(validator.isValidAggregation('invalid')).toBe(false);
    });

    it('should check if attribute is reserved', () => {
      expect(validator.isReservedAttribute('service')).toBe(true);
      expect(validator.isReservedAttribute('env')).toBe(true);
      expect(validator.isReservedAttribute('http.status_code')).toBe(false);
    });

    it('should suggest similar aggregation functions', () => {
      const suggestions = validator.suggestAggregation('average');

      expect(suggestions).toContain('avg');
    });
  });
});
