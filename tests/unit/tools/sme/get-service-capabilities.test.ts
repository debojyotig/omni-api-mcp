/**
 * Tests for get_service_capabilities MCP tool
 */

import { describe, it, expect, beforeAll } from '@jest/globals';
import { GetServiceCapabilitiesTool } from '../../../../src/tools/sme/get-service-capabilities.js';
import { KnowledgeBaseLoader } from '../../../../src/sme/loader.js';
import { KnowledgeBase } from '../../../../src/sme/types.js';
import * as path from 'path';

describe('GetServiceCapabilitiesTool', () => {
  let tool: GetServiceCapabilitiesTool;
  let knowledgeBase: KnowledgeBase;

  beforeAll(async () => {
    const loader = new KnowledgeBaseLoader(
      path.join(__dirname, '../../../../knowledge')
    );
    knowledgeBase = await loader.loadService('datadog');
    tool = new GetServiceCapabilitiesTool(knowledgeBase);
  });

  describe('getDefinition', () => {
    it('should return tool definition with correct name', () => {
      const definition = tool.getDefinition();

      expect(definition.name).toBe('get_service_capabilities');
      expect(definition.description).toBeTruthy();
      expect(definition.inputSchema).toBeDefined();
    });

    it('should have required input parameters', () => {
      const definition = tool.getDefinition();

      expect(definition.inputSchema.required).toContain('service');
    });

    it('should have optional category filter', () => {
      const definition = tool.getDefinition();

      expect(definition.inputSchema.properties).toHaveProperty('category');
    });
  });

  describe('execute - Service Overview', () => {
    it('should return service metadata', async () => {
      const result = await tool.execute({
        service: 'datadog',
      });

      expect(result.success).toBe(true);
      expect(result.service).toBeDefined();
      expect(result.service!.id).toBe('datadog');
      expect(result.service!.name).toBe('DataDog');
      expect(result.service!.description).toBeTruthy();
    });

    it('should list available endpoints', async () => {
      const result = await tool.execute({
        service: 'datadog',
      });

      expect(result.success).toBe(true);
      expect(result.endpoints).toBeDefined();
      expect(Array.isArray(result.endpoints)).toBe(true);
      expect(result.endpoints!.length).toBeGreaterThan(0);
    });

    it('should list query languages', async () => {
      const result = await tool.execute({
        service: 'datadog',
      });

      expect(result.success).toBe(true);
      expect(result.queryLanguages).toBeDefined();
      expect(Array.isArray(result.queryLanguages)).toBe(true);
      expect(result.queryLanguages!.length).toBeGreaterThan(0);
    });

    it('should list filter patterns', async () => {
      const result = await tool.execute({
        service: 'datadog',
      });

      expect(result.success).toBe(true);
      expect(result.filterPatterns).toBeDefined();
      expect(Array.isArray(result.filterPatterns)).toBe(true);
      expect(result.filterPatterns!.length).toBeGreaterThan(0);
    });

    it('should list use case examples', async () => {
      const result = await tool.execute({
        service: 'datadog',
      });

      expect(result.success).toBe(true);
      expect(result.useCases).toBeDefined();
      expect(Array.isArray(result.useCases)).toBe(true);
      expect(result.useCases!.length).toBeGreaterThan(0);
    });
  });

  describe('execute - Filtering by Category', () => {
    it('should filter endpoints by category', async () => {
      const result = await tool.execute({
        service: 'datadog',
        category: 'metrics',
      });

      expect(result.success).toBe(true);
      expect(result.endpoints!.length).toBeGreaterThan(0);
      // All returned endpoints should be in metrics category
      result.endpoints!.forEach(endpoint => {
        expect(endpoint.category).toBe('metrics');
      });
    });

    it('should filter use cases by category', async () => {
      const result = await tool.execute({
        service: 'datadog',
        category: 'error_monitoring',
      });

      expect(result.success).toBe(true);
      if (result.useCases!.length > 0) {
        result.useCases!.forEach(useCase => {
          expect(useCase.category.toLowerCase()).toContain('error');
        });
      }
    });

    it('should return empty arrays when category has no matches', async () => {
      const result = await tool.execute({
        service: 'datadog',
        category: 'nonexistent-category',
      });

      expect(result.success).toBe(true);
      // May have empty arrays for filtered results
      expect(Array.isArray(result.endpoints)).toBe(true);
    });
  });

  describe('execute - Endpoint Details', () => {
    it('should include endpoint metadata', async () => {
      const result = await tool.execute({
        service: 'datadog',
      });

      expect(result.success).toBe(true);
      const endpoint = result.endpoints![0];

      expect(endpoint).toHaveProperty('id');
      expect(endpoint).toHaveProperty('method');
      expect(endpoint).toHaveProperty('path');
      expect(endpoint).toHaveProperty('category');
      expect(endpoint).toHaveProperty('description');
    });

    it('should group endpoints by category', async () => {
      const result = await tool.execute({
        service: 'datadog',
      });

      expect(result.success).toBe(true);
      expect(result.endpointsByCategory).toBeDefined();
      expect(typeof result.endpointsByCategory).toBe('object');

      // Should have at least metrics and apm categories
      expect(Object.keys(result.endpointsByCategory!).length).toBeGreaterThan(0);
    });
  });

  describe('execute - Query Language Details', () => {
    it('should include query language names', async () => {
      const result = await tool.execute({
        service: 'datadog',
      });

      expect(result.success).toBe(true);
      result.queryLanguages!.forEach(ql => {
        expect(ql).toHaveProperty('name');
        expect(ql).toHaveProperty('description');
      });
    });

    it('should list available aggregation functions', async () => {
      const result = await tool.execute({
        service: 'datadog',
      });

      expect(result.success).toBe(true);
      const metricsQL = result.queryLanguages!.find(ql => ql.name.toLowerCase().includes('metrics'));

      if (metricsQL && metricsQL.aggregation_functions) {
        expect(metricsQL.aggregation_functions.length).toBeGreaterThan(0);
      }
    });
  });

  describe('execute - Filter Pattern Details', () => {
    it('should include filter pattern metadata', async () => {
      const result = await tool.execute({
        service: 'datadog',
      });

      expect(result.success).toBe(true);
      const pattern = result.filterPatterns![0];

      expect(pattern).toHaveProperty('id');
      expect(pattern).toHaveProperty('category');
      expect(pattern).toHaveProperty('description');
      expect(pattern).toHaveProperty('syntax');
    });

    it('should group filter patterns by category', async () => {
      const result = await tool.execute({
        service: 'datadog',
      });

      expect(result.success).toBe(true);
      expect(result.filterPatternsByCategory).toBeDefined();
      expect(typeof result.filterPatternsByCategory).toBe('object');
    });
  });

  describe('execute - Response Structure', () => {
    it('should include all required fields', async () => {
      const result = await tool.execute({
        service: 'datadog',
      });

      expect(result).toHaveProperty('success');
      expect(result).toHaveProperty('service');
      expect(result).toHaveProperty('endpoints');
      expect(result).toHaveProperty('queryLanguages');
      expect(result).toHaveProperty('filterPatterns');
      expect(result).toHaveProperty('useCases');
      expect(result).toHaveProperty('endpointsByCategory');
      expect(result).toHaveProperty('filterPatternsByCategory');
    });

    it('should include statistics', async () => {
      const result = await tool.execute({
        service: 'datadog',
      });

      expect(result.success).toBe(true);
      expect(result.statistics).toBeDefined();
      expect(result.statistics).toHaveProperty('totalEndpoints');
      expect(result.statistics).toHaveProperty('totalFilterPatterns');
      expect(result.statistics).toHaveProperty('totalUseCases');
      expect(result.statistics).toHaveProperty('categories');
    });
  });

  describe('execute - Error Handling', () => {
    it('should handle unknown service gracefully', async () => {
      const result = await tool.execute({
        service: 'unknown-service',
      });

      expect(result.success).toBe(false);
      expect(result.error).toBeTruthy();
    });

    it('should handle missing service parameter', async () => {
      try {
        await tool.execute({} as any);
      } catch (error) {
        // Zod validation should throw
        expect(error).toBeDefined();
      }
    });
  });

  describe('execute - Practical Use Cases', () => {
    it('should help discover available metrics endpoints', async () => {
      const result = await tool.execute({
        service: 'datadog',
        category: 'metrics',
      });

      expect(result.success).toBe(true);
      expect(result.endpoints!.length).toBeGreaterThan(0);
      expect(result.endpoints!.every(e => e.category === 'metrics')).toBe(true);
    });

    it('should help understand query syntax options', async () => {
      const result = await tool.execute({
        service: 'datadog',
      });

      expect(result.success).toBe(true);
      expect(result.queryLanguages!.length).toBeGreaterThan(0);

      // Should provide examples
      result.queryLanguages!.forEach(ql => {
        expect(ql.description).toBeTruthy();
      });
    });

    it('should provide comprehensive service overview', async () => {
      const result = await tool.execute({
        service: 'datadog',
      });

      expect(result.success).toBe(true);

      // Should have meaningful counts
      expect(result.statistics!.totalEndpoints).toBeGreaterThan(0);
      expect(result.statistics!.totalFilterPatterns).toBeGreaterThan(0);
      expect(result.statistics!.totalUseCases).toBeGreaterThan(0);
      expect(result.statistics!.categories.length).toBeGreaterThan(0);
    });
  });
});
