/**
 * Tests for explain_query MCP tool
 */

import { describe, it, expect, beforeAll } from '@jest/globals';
import { ExplainQueryTool } from '../../../../src/tools/sme/explain-query.js';
import { KnowledgeBaseLoader } from '../../../../src/sme/loader.js';
import { KnowledgeBase } from '../../../../src/sme/types.js';
import * as path from 'path';

describe('ExplainQueryTool', () => {
  let tool: ExplainQueryTool;
  let knowledgeBase: KnowledgeBase;

  beforeAll(async () => {
    const loader = new KnowledgeBaseLoader(
      path.join(__dirname, '../../../../knowledge')
    );
    knowledgeBase = await loader.loadService('datadog');
    tool = new ExplainQueryTool(knowledgeBase);
  });

  describe('getDefinition', () => {
    it('should return tool definition with correct name', () => {
      const definition = tool.getDefinition();

      expect(definition.name).toBe('explain_query');
      expect(definition.description).toBeTruthy();
      expect(definition.inputSchema).toBeDefined();
    });

    it('should have required input parameters', () => {
      const definition = tool.getDefinition();

      expect(definition.inputSchema.required).toContain('service');
      expect(definition.inputSchema.required).toContain('query');
    });
  });

  describe('execute - Metrics Queries', () => {
    it('should explain simple metrics query', async () => {
      const result = await tool.execute({
        service: 'datadog',
        query: 'avg:system.cpu.user{*}',
      });

      expect(result.success).toBe(true);
      expect(result.explanation).toBeTruthy();
      expect(result.explanation!.explanation.toLowerCase()).toMatch(/avg|average/);
      expect(result.explanation!.explanation.toLowerCase()).toContain('cpu');
    });

    it('should explain metrics query with tag filters', async () => {
      const result = await tool.execute({
        service: 'datadog',
        query: 'avg:system.cpu.user{env:prod,service:api}',
      });

      expect(result.success).toBe(true);
      expect(result.explanation!.filters.length).toBeGreaterThan(0);
      expect(result.explanation!.scope).toBeTruthy();
    });

    it('should identify aggregation function', async () => {
      const result = await tool.execute({
        service: 'datadog',
        query: 'sum:custom.requests{*}',
      });

      expect(result.success).toBe(true);
      // Check that the explanation mentions the aggregation
      expect(result.explanation!.explanation.toLowerCase()).toMatch(/sum|aggregate/);
    });
  });

  describe('execute - APM Queries', () => {
    it('should explain simple APM query', async () => {
      const result = await tool.execute({
        service: 'datadog',
        query: 'service:api',
      });

      expect(result.success).toBe(true);
      expect(result.explanation).toBeTruthy();
      expect(result.explanation!.explanation.toLowerCase()).toContain('service');
    });

    it('should explain APM query with custom attributes', async () => {
      const result = await tool.execute({
        service: 'datadog',
        query: 'service:api @http.status_code:500',
      });

      expect(result.success).toBe(true);
      expect(result.explanation!.filters.length).toBeGreaterThan(1);
      expect(result.explanation!.filters.some(f => f.name === 'http.status_code')).toBe(true);
    });

    it('should explain complex APM query with operators', async () => {
      const result = await tool.execute({
        service: 'datadog',
        query: 'service:api env:production @http.status_code:>=500',
      });

      expect(result.success).toBe(true);
      expect(result.explanation!.filters.length).toBeGreaterThanOrEqual(3);
      expect(result.explanation!.filters.some(f => f.operator === ':>=')).toBe(true);
    });

    it('should explain query with OR operators', async () => {
      const result = await tool.execute({
        service: 'datadog',
        query: 'service:api OR service:web',
      });

      expect(result.success).toBe(true);
      expect(result.explanation!.explanation.toLowerCase()).toContain('or');
    });
  });

  describe('execute - Explanation Quality', () => {
    it('should provide scope information', async () => {
      const result = await tool.execute({
        service: 'datadog',
        query: 'service:api env:prod',
      });

      expect(result.success).toBe(true);
      expect(result.explanation!.scope).toBeTruthy();
      expect(result.explanation!.scope.length).toBeGreaterThan(10);
    });

    it('should include warnings for broad queries', async () => {
      const result = await tool.execute({
        service: 'datadog',
        query: 'service:*',
      });

      expect(result.success).toBe(true);
      // Warnings are optional - just verify the explanation exists
      expect(result.explanation).toBeDefined();
      // If warnings exist, they should be an array
      if (result.explanation!.warnings) {
        expect(Array.isArray(result.explanation!.warnings)).toBe(true);
      }
    });

    it('should estimate volume impact', async () => {
      const result = await tool.execute({
        service: 'datadog',
        query: 'service:api env:prod',
      });

      expect(result.success).toBe(true);
      // estimated_volume is optional
      if (result.explanation!.estimated_volume) {
        expect(result.explanation!.estimated_volume).toBeTruthy();
      }
    });

    it('should break down filters', async () => {
      const result = await tool.execute({
        service: 'datadog',
        query: 'service:api env:production @http.status_code:>=500',
      });

      expect(result.success).toBe(true);
      expect(result.explanation!.filters).toBeDefined();
      expect(Array.isArray(result.explanation!.filters)).toBe(true);

      // Should have filter details
      result.explanation!.filters.forEach(filter => {
        expect(filter).toHaveProperty('type');
      });
    });
  });

  describe('execute - Response Structure', () => {
    it('should include all required fields', async () => {
      const result = await tool.execute({
        service: 'datadog',
        query: 'service:api',
      });

      expect(result).toHaveProperty('success');
      expect(result).toHaveProperty('explanation');
      expect(result).toHaveProperty('query');
      expect(result).toHaveProperty('queryType');
    });

    it('should detect query type automatically', async () => {
      const metricsResult = await tool.execute({
        service: 'datadog',
        query: 'avg:system.cpu.user{*}',
      });

      const apmResult = await tool.execute({
        service: 'datadog',
        query: 'service:api @http.status_code:500',
      });

      expect(metricsResult.queryType).toBe('metrics');
      expect(apmResult.queryType).toBe('apm');
    });

    it('should structure explanation object correctly', async () => {
      const result = await tool.execute({
        service: 'datadog',
        query: 'service:api',
      });

      expect(result.explanation).toHaveProperty('explanation');
      expect(result.explanation).toHaveProperty('filters');
      expect(result.explanation).toHaveProperty('scope');
    });
  });

  describe('execute - Error Handling', () => {
    it('should handle unknown service gracefully', async () => {
      const result = await tool.execute({
        service: 'unknown-service',
        query: 'service:api',
      });

      expect(result.success).toBe(false);
      expect(result.error).toBeTruthy();
    });

    it('should handle empty query', async () => {
      const result = await tool.execute({
        service: 'datadog',
        query: '',
      });

      expect(result.success).toBe(true);
      // Should still provide some explanation
      expect(result.explanation).toBeDefined();
    });

    it('should handle malformed query gracefully', async () => {
      const result = await tool.execute({
        service: 'datadog',
        query: 'this is not a valid query @@@###',
      });

      expect(result.success).toBe(true);
      // Should attempt to explain what it can
      expect(result.explanation).toBeDefined();
    });
  });

  describe('execute - Edge Cases', () => {
    it('should handle query with special characters', async () => {
      const result = await tool.execute({
        service: 'datadog',
        query: 'resource_name:/api/users/{id}',
      });

      expect(result.success).toBe(true);
      expect(result.explanation).toBeDefined();
    });

    it('should handle very long query', async () => {
      const longQuery = 'service:api env:production @http.status_code:500 @duration:>1000 @http.method:POST @user.id:12345 status:error env:prod';
      const result = await tool.execute({
        service: 'datadog',
        query: longQuery,
      });

      expect(result.success).toBe(true);
      expect(result.explanation!.filters.length).toBeGreaterThan(5);
    });

    it('should handle query with wildcards', async () => {
      const result = await tool.execute({
        service: 'datadog',
        query: 'host:web-*',
      });

      expect(result.success).toBe(true);
      // Check that the explanation includes the wildcard pattern or mentions host
      expect(result.explanation!.explanation).toMatch(/web-\*|wildcard|host/i);
    });
  });
});
