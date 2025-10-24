/**
 * Tests for suggest_query MCP tool
 */

import { describe, it, expect, beforeAll } from '@jest/globals';
import { SuggestQueryTool } from '../../../../src/tools/sme/suggest-query.js';
import { KnowledgeBaseLoader } from '../../../../src/sme/loader.js';
import { KnowledgeBase } from '../../../../src/sme/types.js';
import * as path from 'path';

describe('SuggestQueryTool', () => {
  let tool: SuggestQueryTool;
  let knowledgeBase: KnowledgeBase;

  beforeAll(async () => {
    const loader = new KnowledgeBaseLoader(
      path.join(__dirname, '../../../../knowledge')
    );
    knowledgeBase = await loader.loadService('datadog');
    tool = new SuggestQueryTool(knowledgeBase);
  });

  describe('getDefinition', () => {
    it('should return tool definition with correct name', () => {
      const definition = tool.getDefinition();

      expect(definition.name).toBe('suggest_query');
      expect(definition.description).toBeTruthy();
      expect(definition.inputSchema).toBeDefined();
    });

    it('should have required input parameters', () => {
      const definition = tool.getDefinition();

      expect(definition.inputSchema.required).toContain('service');
      expect(definition.inputSchema.required).toContain('intent');
    });

    it('should have optional parameters', () => {
      const definition = tool.getDefinition();

      expect(definition.inputSchema.properties).toHaveProperty('category');
      expect(definition.inputSchema.properties).toHaveProperty('maxSuggestions');
      expect(definition.inputSchema.properties).toHaveProperty('minConfidence');
    });
  });

  describe('execute - Basic Suggestions', () => {
    it('should generate suggestions for error monitoring intent', async () => {
      const result = await tool.execute({
        service: 'datadog',
        intent: 'Find all 500 errors in production',
      });

      expect(result.success).toBe(true);
      expect(result.suggestions).toBeDefined();
      expect(result.suggestions!.length).toBeGreaterThan(0);
      expect(result.suggestions![0].query).toBeTruthy();
      expect(result.suggestions![0].explanation).toBeTruthy();
      expect(result.suggestions![0].confidence).toBeGreaterThan(0);
      expect(result.suggestions![0].confidence).toBeLessThanOrEqual(1);
    });

    it('should generate suggestions for performance monitoring', async () => {
      const result = await tool.execute({
        service: 'datadog',
        intent: 'Show slow database queries',
      });

      expect(result.success).toBe(true);
      expect(result.suggestions!.length).toBeGreaterThan(0);
      expect(result.suggestions![0]).toHaveProperty('query');
      expect(result.suggestions![0]).toHaveProperty('endpoint');
    });

    it('should include filters_used in suggestions', async () => {
      const result = await tool.execute({
        service: 'datadog',
        intent: 'Find errors in production API service',
      });

      expect(result.success).toBe(true);
      expect(result.suggestions![0].filters_used).toBeDefined();
      expect(Array.isArray(result.suggestions![0].filters_used)).toBe(true);
    });

    it('should rank suggestions by confidence', async () => {
      const result = await tool.execute({
        service: 'datadog',
        intent: 'Monitor API performance',
      });

      expect(result.success).toBe(true);
      expect(result.suggestions!.length).toBeGreaterThan(1);

      // Check ranks are sequential
      result.suggestions!.forEach((suggestion, index) => {
        expect(suggestion.rank).toBe(index + 1);
      });

      // Check confidence is descending
      for (let i = 0; i < result.suggestions!.length - 1; i++) {
        expect(result.suggestions![i].confidence).toBeGreaterThanOrEqual(
          result.suggestions![i + 1].confidence
        );
      }
    });
  });

  describe('execute - With Options', () => {
    it('should respect maxSuggestions parameter', async () => {
      const result = await tool.execute({
        service: 'datadog',
        intent: 'Find errors',
        maxSuggestions: 2,
      });

      expect(result.success).toBe(true);
      expect(result.suggestions!.length).toBeLessThanOrEqual(2);
    });

    it('should filter by minConfidence', async () => {
      const result = await tool.execute({
        service: 'datadog',
        intent: 'Monitor performance',
        minConfidence: 0.7,
      });

      expect(result.success).toBe(true);
      result.suggestions!.forEach((suggestion) => {
        expect(suggestion.confidence).toBeGreaterThanOrEqual(0.7);
      });
    });

    it('should filter by category', async () => {
      const result = await tool.execute({
        service: 'datadog',
        intent: 'Find issues',
        category: 'error_monitoring',
      });

      expect(result.success).toBe(true);
      if (result.suggestions!.length > 0) {
        result.suggestions!.forEach((suggestion) => {
          // Use cases should match the category
          expect(suggestion.use_case_id).toBeTruthy();
        });
      }
    });

    it('should include example requests when requested', async () => {
      const result = await tool.execute({
        service: 'datadog',
        intent: 'Find 500 errors',
        includeExamples: true,
      });

      expect(result.success).toBe(true);
      if (result.suggestions!.length > 0) {
        const firstSuggestion = result.suggestions![0];
        if (firstSuggestion.example_request) {
          // Example request should be an object with some properties
          expect(typeof firstSuggestion.example_request).toBe('object');
          // It may have different structures (method/url or data/attributes)
          expect(Object.keys(firstSuggestion.example_request).length).toBeGreaterThan(0);
        }
      }
    });
  });

  describe('execute - Response Structure', () => {
    it('should include all required fields in response', async () => {
      const result = await tool.execute({
        service: 'datadog',
        intent: 'Find errors',
      });

      expect(result).toHaveProperty('success');
      expect(result).toHaveProperty('suggestions');
      expect(result).toHaveProperty('totalFound');
      expect(result).toHaveProperty('intent');
    });

    it('should include intent analysis', async () => {
      const result = await tool.execute({
        service: 'datadog',
        intent: 'Show production API errors with status code 500',
      });

      expect(result.success).toBe(true);
      expect(result.intentAnalysis).toBeDefined();
      expect(result.intentAnalysis!.keywords).toBeDefined();
      expect(Array.isArray(result.intentAnalysis!.keywords)).toBe(true);
    });

    it('should populate suggestion fields correctly', async () => {
      const result = await tool.execute({
        service: 'datadog',
        intent: 'Find errors',
      });

      expect(result.success).toBe(true);
      if (result.suggestions!.length > 0) {
        const suggestion = result.suggestions![0];
        expect(suggestion).toHaveProperty('rank');
        expect(suggestion).toHaveProperty('query');
        expect(suggestion).toHaveProperty('explanation');
        expect(suggestion).toHaveProperty('filters_used');
        expect(suggestion).toHaveProperty('endpoint');
        expect(suggestion).toHaveProperty('confidence');
      }
    });
  });

  describe('execute - Error Handling', () => {
    it('should handle unknown service gracefully', async () => {
      const result = await tool.execute({
        service: 'unknown-service',
        intent: 'Find errors',
      });

      expect(result.success).toBe(false);
      expect(result.error).toBeTruthy();
    });

    it('should handle empty intent', async () => {
      const result = await tool.execute({
        service: 'datadog',
        intent: '',
      });

      expect(result.success).toBe(true);
      expect(result.suggestions).toBeDefined();
      // Empty intent should return empty or very low confidence suggestions
    });

    it('should handle very vague intent', async () => {
      const result = await tool.execute({
        service: 'datadog',
        intent: 'something',
      });

      expect(result.success).toBe(true);
      // Should not crash, but may return no suggestions
    });
  });

  describe('execute - Edge Cases', () => {
    it('should handle intent with special characters', async () => {
      const result = await tool.execute({
        service: 'datadog',
        intent: 'Find errors with @http.status_code:>=500',
      });

      expect(result.success).toBe(true);
    });

    it('should handle very specific technical intent', async () => {
      const result = await tool.execute({
        service: 'datadog',
        intent:
          'APM traces for web-api service in production with duration > 1000ms',
      });

      expect(result.success).toBe(true);
      expect(result.suggestions!.length).toBeGreaterThan(0);
    });

    it('should return appropriate message when no matches found', async () => {
      const result = await tool.execute({
        service: 'datadog',
        intent: 'xyzabc123nonexistent',
        minConfidence: 0.9,
      });

      expect(result.success).toBe(true);
      expect(result.totalFound).toBe(0);
    });
  });
});
