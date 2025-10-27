/**
 * Tests for validate_query MCP tool
 */

import { describe, it, expect, beforeAll } from '@jest/globals';
import { ValidateQueryTool } from '../../../../src/tools/sme/validate-query.js';
import { KnowledgeBaseLoader } from '../../../../src/sme/loader.js';
import { KnowledgeBase } from '../../../../src/sme/types.js';
import * as path from 'path';

describe('ValidateQueryTool', () => {
  let tool: ValidateQueryTool;
  let knowledgeBase: KnowledgeBase;

  beforeAll(async () => {
    const loader = new KnowledgeBaseLoader(
      path.join(__dirname, '../../../../knowledge')
    );
    knowledgeBase = await loader.loadService('datadog');
    tool = new ValidateQueryTool(knowledgeBase);
  });

  describe('getDefinition', () => {
    it('should return tool definition with correct name', () => {
      const definition = tool.getDefinition();

      expect(definition.name).toBe('validate_query');
      expect(definition.description).toBeTruthy();
      expect(definition.inputSchema).toBeDefined();
    });

    it('should have required input parameters', () => {
      const definition = tool.getDefinition();

      expect(definition.inputSchema.required).toContain('service');
      expect(definition.inputSchema.required).toContain('query');
      expect(definition.inputSchema.required).toContain('queryType');
    });
  });

  describe('execute - Valid Queries', () => {
    it('should validate a valid metrics query', async () => {
      const result = await tool.execute({
        service: 'datadog',
        query: 'avg:system.cpu.user{*}',
        queryType: 'metrics',
      });

      expect(result.success).toBe(true);
      expect(result.valid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    it('should validate a valid APM query', async () => {
      const result = await tool.execute({
        service: 'datadog',
        query: 'service:api @http.status_code:500',
        queryType: 'apm',
      });

      expect(result.success).toBe(true);
      expect(result.valid).toBe(true);
    });
  });

  describe('execute - Invalid Queries with Corrections', () => {
    it('should detect and correct missing @ prefix', async () => {
      const result = await tool.execute({
        service: 'datadog',
        query: 'service:api http.status_code:500',
        queryType: 'apm',
      });

      expect(result.success).toBe(true);
      expect(result.valid).toBe(false);
      expect(result.errors.length).toBeGreaterThan(0);
      expect(result.correctedQuery).toBe('service:api @http.status_code:500');
    });

    it('should detect invalid aggregation function', async () => {
      const result = await tool.execute({
        service: 'datadog',
        query: 'invalid_agg:system.cpu.user{*}',
        queryType: 'metrics',
      });

      expect(result.success).toBe(true);
      expect(result.valid).toBe(false);
      expect(result.errors[0].suggestion).toBeTruthy();
    });

    it('should provide multiple corrections for multiple errors', async () => {
      const result = await tool.execute({
        service: 'datadog',
        query: 'service=api http.status_code=>500',
        queryType: 'apm',
      });

      expect(result.valid).toBe(false);
      expect(result.errors.length).toBeGreaterThan(1);
      expect(result.correctedQuery).toBe('service:api @http.status_code:>=500');
    });
  });

  describe('execute - Error Handling', () => {
    it('should handle unknown service gracefully', async () => {
      const result = await tool.execute({
        service: 'unknown-service',
        query: 'service:api',
        queryType: 'apm',
      });

      expect(result.success).toBe(false);
      expect(result.error).toBeTruthy();
    });

    it('should handle empty query', async () => {
      const result = await tool.execute({
        service: 'datadog',
        query: '',
        queryType: 'apm',
      });

      expect(result.success).toBe(true);
      expect(result.valid).toBe(false);
    });
  });

  describe('execute - Response Format', () => {
    it('should include all required fields in response', async () => {
      const result = await tool.execute({
        service: 'datadog',
        query: 'service:api',
        queryType: 'apm',
      });

      expect(result).toHaveProperty('success');
      expect(result).toHaveProperty('valid');
      expect(result).toHaveProperty('errors');
      expect(result).toHaveProperty('warnings');
    });

    it('should categorize errors by severity', async () => {
      const result = await tool.execute({
        service: 'datadog',
        query: 'service=api',
        queryType: 'apm',
      });

      if (result.errors.length > 0) {
        expect(result.errors[0]).toHaveProperty('severity');
      }
    });
  });
});
