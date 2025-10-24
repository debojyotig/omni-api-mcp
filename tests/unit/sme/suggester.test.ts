/**
 * Tests for QuerySuggester and IntentMatcher
 *
 * Following TDD: write tests first, then implement
 */

import { describe, it, expect, beforeAll } from '@jest/globals';
import { QuerySuggester } from '../../../src/sme/suggester.js';
import { IntentMatcher } from '../../../src/sme/intent-matcher.js';
import { KnowledgeBaseLoader } from '../../../src/sme/loader.js';
import { KnowledgeBase } from '../../../src/sme/types.js';
import * as path from 'path';

describe('IntentMatcher', () => {
  let matcher: IntentMatcher;
  let knowledgeBase: KnowledgeBase;

  beforeAll(async () => {
    const loader = new KnowledgeBaseLoader(
      path.join(__dirname, '../../../knowledge')
    );
    knowledgeBase = await loader.loadService('datadog');
    matcher = new IntentMatcher(knowledgeBase);
  });

  // ==========================================================================
  // Filter Pattern Matching
  // ==========================================================================

  describe('matchFilterPatterns', () => {
    it('should match "error" intent to error-related filter patterns', () => {
      const matches = matcher.matchFilterPatterns('find errors');

      expect(matches.length).toBeGreaterThan(0);
      expect(matches.some((m) => m.name.includes('error'))).toBe(true);
    });

    it('should match "slow" intent to performance filter patterns', () => {
      const matches = matcher.matchFilterPatterns('slow queries');

      expect(matches.length).toBeGreaterThan(0);
      expect(matches.some((m) => m.name.includes('latency') || m.name.includes('duration'))).toBe(true);
    });

    it('should match "database" intent to database filter patterns', () => {
      const matches = matcher.matchFilterPatterns('database queries');

      expect(matches.length).toBeGreaterThan(0);
      expect(matches.some((m) => m.name.includes('database'))).toBe(true);
    });

    it('should rank matches by relevance', () => {
      const matches = matcher.matchFilterPatterns('HTTP status code errors');

      expect(matches[0].score).toBeGreaterThan(matches[matches.length - 1].score);
    });

    it('should handle multi-word intents', () => {
      const matches = matcher.matchFilterPatterns('find slow database queries in production');

      expect(matches.length).toBeGreaterThan(0);
    });

    it('should return empty array for unmatched intent', () => {
      const matches = matcher.matchFilterPatterns('xyz123nonexistent');

      expect(matches).toEqual([]);
    });
  });

  // ==========================================================================
  // Use Case Matching
  // ==========================================================================

  describe('matchUseCases', () => {
    it('should match intent to relevant use cases', () => {
      const matches = matcher.matchUseCases('monitor API errors');

      expect(matches.length).toBeGreaterThan(0);
      expect(matches.some((m) => m.useCase.category.includes('error'))).toBe(true);
    });

    it('should rank use cases by relevance', () => {
      const matches = matcher.matchUseCases('track slow database queries');

      expect(matches.length).toBeGreaterThan(0);
      expect(matches[0].score).toBeGreaterThanOrEqual(matches[matches.length - 1].score);
    });

    it('should match category-specific intents', () => {
      const matches = matcher.matchUseCases('performance monitoring');

      expect(matches.some((m) => m.useCase.category === 'performance')).toBe(true);
    });

    it('should include matched keywords', () => {
      const matches = matcher.matchUseCases('monitor errors');

      expect(matches[0].matchedKeywords.length).toBeGreaterThan(0);
    });
  });

  // ==========================================================================
  // Keyword Extraction
  // ==========================================================================

  describe('extractKeywords', () => {
    it('should extract meaningful keywords from intent', () => {
      const keywords = matcher.extractKeywords('find slow database queries in production');

      expect(keywords).toContain('slow');
      expect(keywords).toContain('database');
      expect(keywords).toContain('production');
    });

    it('should filter out stop words', () => {
      const keywords = matcher.extractKeywords('find the slow queries');

      expect(keywords).not.toContain('the');
      expect(keywords).not.toContain('find');
    });

    it('should handle empty intent', () => {
      const keywords = matcher.extractKeywords('');

      expect(keywords).toEqual([]);
    });
  });
});

describe('QuerySuggester', () => {
  let suggester: QuerySuggester;
  let knowledgeBase: KnowledgeBase;

  beforeAll(async () => {
    const loader = new KnowledgeBaseLoader(
      path.join(__dirname, '../../../knowledge')
    );
    knowledgeBase = await loader.loadService('datadog');
    suggester = new QuerySuggester(knowledgeBase);
  });

  // ==========================================================================
  // Query Suggestion Generation
  // ==========================================================================

  describe('suggestQueries', () => {
    it('should generate query suggestions from natural language intent', () => {
      const suggestions = suggester.suggestQueries('find errors in production');

      expect(suggestions.length).toBeGreaterThan(0);
      expect(suggestions[0].query).toBeTruthy();
      expect(suggestions[0].explanation).toBeTruthy();
    });

    it('should rank suggestions by confidence', () => {
      const suggestions = suggester.suggestQueries('slow database queries');

      expect(suggestions.length).toBeGreaterThan(1);
      expect(suggestions[0].confidence).toBeGreaterThanOrEqual(suggestions[1].confidence);
    });

    it('should include filter patterns used', () => {
      const suggestions = suggester.suggestQueries('HTTP 500 errors');

      expect(suggestions[0].filters_used.length).toBeGreaterThan(0);
    });

    it('should suggest appropriate endpoint', () => {
      const suggestions = suggester.suggestQueries('find slow traces');

      expect(suggestions[0].endpoint).toBeTruthy();
      expect(suggestions[0].endpoint).toContain('span');
    });

    it('should limit suggestions based on maxSuggestions option', () => {
      const suggestions = suggester.suggestQueries('errors', {
        maxSuggestions: 3,
      });

      expect(suggestions.length).toBeLessThanOrEqual(3);
    });

    it('should filter by category when provided', () => {
      const suggestions = suggester.suggestQueries('find issues', {
        category: 'performance',
      });

      expect(suggestions.every((s) => s.filters_used.some((f) =>
        f.pattern.category === 'performance'
      ))).toBe(true);
    });

    it('should filter by minimum confidence', () => {
      const suggestions = suggester.suggestQueries('errors', {
        minConfidence: 0.7,
      });

      expect(suggestions.every((s) => s.confidence >= 0.7)).toBe(true);
    });

    it('should include example request when requested', () => {
      const suggestions = suggester.suggestQueries('errors', {
        includeExamples: true,
      });

      expect(suggestions[0].example_request).toBeDefined();
    });

    it('should handle complex multi-condition intents', () => {
      const suggestions = suggester.suggestQueries(
        'find slow database queries with errors in production'
      );

      expect(suggestions.length).toBeGreaterThan(0);
      // Should contain at least one relevant term
      expect(
        suggestions[0].query.includes('production') ||
        suggestions[0].query.includes('database') ||
        suggestions[0].query.includes('duration')
      ).toBe(true);
    });

    it('should handle intent with specific service names', () => {
      const suggestions = suggester.suggestQueries('errors in api service');

      expect(suggestions[0].query).toContain('service:api');
    });
  });

  // ==========================================================================
  // Query Explanation
  // ==========================================================================

  describe('explainQuery', () => {
    it('should explain a simple APM query', () => {
      const explanation = suggester.explainQuery('service:api');

      expect(explanation.explanation).toBeTruthy();
      expect(explanation.filters.length).toBeGreaterThan(0);
      expect(explanation.scope).toBeTruthy();
    });

    it('should explain complex query with multiple conditions', () => {
      const explanation = suggester.explainQuery(
        'service:api env:production @http.status_code:>=500'
      );

      expect(explanation.filters.length).toBe(3);
      expect(explanation.explanation).toContain('service');
      expect(explanation.explanation).toContain('production');
    });

    it('should identify filter types correctly', () => {
      const explanation = suggester.explainQuery('service:api @http.status_code:500');

      const serviceFilter = explanation.filters.find((f) => f.type === 'service');
      const customFilter = explanation.filters.find((f) => f.type === 'custom_attribute');

      expect(serviceFilter).toBeDefined();
      expect(customFilter).toBeDefined();
    });

    it('should explain metrics query', () => {
      const explanation = suggester.explainQuery('avg:system.cpu.user{env:prod}');

      expect(explanation.explanation).toContain('average');
      expect(explanation.explanation).toContain('cpu');
    });

    it('should provide estimated volume when possible', () => {
      const explanation = suggester.explainQuery('service:api @http.status_code:>=500');

      expect(explanation.estimated_volume).toBeDefined();
    });

    it('should include warnings for potentially expensive queries', () => {
      const explanation = suggester.explainQuery('*');

      expect(explanation.warnings).toBeDefined();
      expect(explanation.warnings!.length).toBeGreaterThan(0);
    });
  });

  // ==========================================================================
  // Edge Cases
  // ==========================================================================

  describe('Edge Cases', () => {
    it('should handle empty intent gracefully', () => {
      const suggestions = suggester.suggestQueries('');

      expect(suggestions).toEqual([]);
    });

    it('should handle very vague intent', () => {
      const suggestions = suggester.suggestQueries('find stuff');

      expect(suggestions).toBeDefined();
    });

    it('should handle technical jargon', () => {
      const suggestions = suggester.suggestQueries('p95 latency above 1s');

      expect(suggestions.length).toBeGreaterThan(0);
      expect(suggestions[0].query).toMatch(/duration|latency/);
    });

    it('should handle abbreviations', () => {
      const suggestions = suggester.suggestQueries('db queries');

      expect(suggestions.some((s) => s.query.includes('db'))).toBe(true);
    });
  });

  // ==========================================================================
  // Suggestion Quality
  // ==========================================================================

  describe('Suggestion Quality', () => {
    it('should assign high confidence to exact use case matches', () => {
      const suggestions = suggester.suggestQueries('monitor API error rates');

      expect(suggestions[0].confidence).toBeGreaterThan(0.8);
    });

    it('should assign lower confidence to partial matches', () => {
      const suggestions = suggester.suggestQueries('some vague request');

      if (suggestions.length > 0) {
        expect(suggestions[0].confidence).toBeLessThan(0.7);
      }
    });

    it('should include rank in suggestions', () => {
      const suggestions = suggester.suggestQueries('errors');

      suggestions.forEach((s, index) => {
        expect(s.rank).toBe(index + 1);
      });
    });

    it('should provide clear explanations', () => {
      const suggestions = suggester.suggestQueries('slow queries');

      // Explanation should be non-empty and meaningful
      expect(suggestions[0].explanation.length).toBeGreaterThan(10);
      expect(suggestions[0].explanation).toBeTruthy();
    });
  });
});
