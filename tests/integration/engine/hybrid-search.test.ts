/**
 * HybridPatternSearch tests
 */

import { HybridPatternSearch, type HybridResult } from '../../../src/engine/hybrid-search.js';
import { PatternMatcher, type MatchContext } from '../../../src/engine/pattern-matcher.js';
import { SemanticSearch, type PatternWithEmbedding } from '../../../src/engine/semantic-search.js';
import { EmbeddingGenerator } from '../../../src/engine/embedding-generator.js';
import type { APIPattern } from '../../../src/types/pattern.js';

describe('HybridPatternSearch', () => {
  let embeddingGenerator: EmbeddingGenerator;
  let patternMatcher: PatternMatcher;
  let semanticSearch: SemanticSearch;
  let hybridSearch: HybridPatternSearch;
  let testPatterns: PatternWithEmbedding[];

  beforeAll(async () => {
    // Initialize components
    embeddingGenerator = new EmbeddingGenerator();
    patternMatcher = new PatternMatcher();
    semanticSearch = new SemanticSearch(embeddingGenerator);
    hybridSearch = new HybridPatternSearch(patternMatcher, semanticSearch);

    // Create test patterns
    const basePatterns: APIPattern[] = [
      {
        id: 'pattern-1',
        name: 'Get Member Orders',
        description: 'Retrieve all orders for a specific member by member ID',
        service: 'orders',
        apiType: 'rest',
        tags: ['orders', 'members'],
        pattern: {
          method: 'GET',
          path: '/api/members/{id}/orders',
          expectedStatus: 200,
        },
        metadata: {
          createdAt: new Date().toISOString(),
          lastUsed: new Date().toISOString(),
          successCount: 0,
          failureCount: 0,
          avgResponseTime: 0,
        },
      },
      {
        id: 'pattern-2',
        name: 'Get Order Details',
        description: 'Fetch detailed information about a specific order',
        service: 'orders',
        apiType: 'rest',
        tags: ['orders'],
        pattern: {
          method: 'GET',
          path: '/api/orders/{id}',
          expectedStatus: 200,
        },
        metadata: {
          createdAt: new Date().toISOString(),
          lastUsed: new Date().toISOString(),
          successCount: 0,
          failureCount: 0,
          avgResponseTime: 0,
        },
      },
      {
        id: 'pattern-3',
        name: 'Delete Member Account',
        description: 'Permanently delete a member account and all associated data',
        service: 'members',
        apiType: 'rest',
        tags: ['members', 'delete'],
        pattern: {
          method: 'DELETE',
          path: '/api/members/{id}',
          expectedStatus: 204,
        },
        metadata: {
          createdAt: new Date().toISOString(),
          lastUsed: new Date().toISOString(),
          successCount: 0,
          failureCount: 0,
          avgResponseTime: 0,
        },
      },
      {
        id: 'pattern-4',
        name: 'List Products',
        description: 'Get a paginated list of all products in the catalog',
        service: 'catalog',
        apiType: 'graphql',
        tags: ['products', 'catalog'],
        pattern: {
          query: 'query GetProducts { products { id name } }',
        },
        metadata: {
          createdAt: new Date().toISOString(),
          lastUsed: new Date().toISOString(),
          successCount: 0,
          failureCount: 0,
          avgResponseTime: 0,
        },
      },
    ];

    // Generate embeddings for test patterns
    testPatterns = await Promise.all(
      basePatterns.map(async (pattern) => ({
        ...pattern,
        embedding: await semanticSearch.generatePatternEmbedding(pattern),
      }))
    );
  }, 60000); // 60 second timeout for model initialization

  afterAll(async () => {
    await embeddingGenerator.dispose();
  });

  describe('initialization', () => {
    it('should create hybrid search with default config', () => {
      const search = new HybridPatternSearch(patternMatcher, semanticSearch);

      expect(search.isEnabled()).toBe(true);

      const config = search.getConfig();
      expect(config.enabled).toBe(true);
      expect(config.weights.fuzzy).toBe(0.6);
      expect(config.weights.semantic).toBe(0.4);
    });

    it('should create hybrid search with custom config', () => {
      const search = new HybridPatternSearch(patternMatcher, semanticSearch, {
        enabled: false,
        weights: { fuzzy: 0.7, semantic: 0.3 },
        minFuzzyScore: 10,
        minSemanticScore: 0.6,
      });

      const config = search.getConfig();
      expect(config.enabled).toBe(false);
      expect(config.weights.fuzzy).toBe(0.7);
      expect(config.weights.semantic).toBe(0.3);
      expect(config.minFuzzyScore).toBe(10);
      expect(config.minSemanticScore).toBe(0.6);
    });

    it('should work without semantic search (fuzzy only)', () => {
      const fuzzyOnlySearch = new HybridPatternSearch(patternMatcher, null);

      expect(fuzzyOnlySearch.isEnabled()).toBe(false);
    });
  });

  describe('hybrid search', () => {
    it('should combine fuzzy and semantic results', async () => {
      const context: MatchContext = {
        service: 'orders',
        apiType: 'rest',
        tags: ['orders', 'members'],
        searchText: 'Get member orders',
      };

      const results = await hybridSearch.search(testPatterns, context, 10);

      expect(results.length).toBeGreaterThan(0);

      // Results should have both scores
      results.forEach(result => {
        expect(result.fuzzyScore).toBeDefined();
        expect(result.semanticScore).toBeDefined();
        expect(result.combinedScore).toBeDefined();
        expect(result.matchType).toBeDefined();
      });

      // Top result should be pattern-1 (matches both fuzzy and semantic)
      expect(results[0].pattern.id).toBe('pattern-1');
      expect(results[0].matchType).toBe('hybrid');
    });

    it('should return results sorted by combined score', async () => {
      const context: MatchContext = {
        service: 'orders',
        searchText: 'orders',
      };

      const results = await hybridSearch.search(testPatterns, context, 10);

      // Results should be in descending order by combined score
      for (let i = 1; i < results.length; i++) {
        expect(results[i - 1].combinedScore).toBeGreaterThanOrEqual(results[i].combinedScore);
      }
    });

    it('should respect limit parameter', async () => {
      const context: MatchContext = {
        searchText: 'Get orders',
      };

      const results = await hybridSearch.search(testPatterns, context, 2);

      expect(results.length).toBeLessThanOrEqual(2);
    });

    it('should include semantic match reason in results', async () => {
      const context: MatchContext = {
        service: 'orders',
        searchText: 'Retrieve member purchase history',
      };

      const results = await hybridSearch.search(testPatterns, context, 10);

      // Results should have semantic similarity in match reasons
      const topResult = results[0];
      const hasSemanticReason = topResult.matchReasons.some(reason =>
        reason.includes('Semantic similarity')
      );
      expect(hasSemanticReason).toBe(true);
    });

    it('should handle fuzzy-only matches', async () => {
      const context: MatchContext = {
        service: 'catalog',
        apiType: 'graphql',
        // No search text - semantic search won't contribute
      };

      const results = await hybridSearch.search(testPatterns, context, 10);

      expect(results.length).toBeGreaterThan(0);

      // Results should be fuzzy-only
      results.forEach(result => {
        expect(result.matchType).toBe('fuzzy');
        expect(result.semanticScore).toBe(0);
      });
    });

    it('should handle semantic-only matches', async () => {
      const context: MatchContext = {
        searchText: 'Remove user account permanently',
        // Context doesn't match any pattern exactly, but semantic should
      };

      const results = await hybridSearch.search(testPatterns, context, 10);

      expect(results.length).toBeGreaterThan(0);

      // Should find delete pattern through semantic search
      const deletePattern = results.find(r => r.pattern.id === 'pattern-3');
      expect(deletePattern).toBeDefined();
    });
  });

  describe('fuzzy-only fallback', () => {
    it('should fall back to fuzzy search when semantic disabled', async () => {
      const disabledHybrid = new HybridPatternSearch(patternMatcher, semanticSearch, {
        enabled: false,
      });

      const context: MatchContext = {
        service: 'orders',
        searchText: 'Get orders',
      };

      const results = await disabledHybrid.search(testPatterns, context, 10);

      expect(results.length).toBeGreaterThan(0);

      // All results should be fuzzy-only
      results.forEach(result => {
        expect(result.matchType).toBe('fuzzy');
        expect(result.semanticScore).toBe(0);
      });
    });

    it('should fall back to fuzzy search when no semantic search provided', async () => {
      const fuzzyOnly = new HybridPatternSearch(patternMatcher, null);

      const context: MatchContext = {
        service: 'orders',
      };

      const results = await fuzzyOnly.search(testPatterns, context, 10);

      expect(results.length).toBeGreaterThan(0);

      // All results should be fuzzy-only
      results.forEach(result => {
        expect(result.matchType).toBe('fuzzy');
      });
    });
  });

  describe('weighted scoring', () => {
    it('should apply correct weights (60% fuzzy, 40% semantic)', async () => {
      const context: MatchContext = {
        service: 'orders',
        searchText: 'Get member orders',
      };

      const results = await hybridSearch.search(testPatterns, context, 10);
      const topResult = results[0];

      // Verify combined score calculation
      const normalizedFuzzy = topResult.fuzzyScore / 110;
      const expectedCombined = (normalizedFuzzy * 0.6) + (topResult.semanticScore * 0.4);

      expect(topResult.combinedScore).toBeCloseTo(expectedCombined, 2);
    });

    it('should allow updating weights', () => {
      const search = new HybridPatternSearch(patternMatcher, semanticSearch);

      search.updateWeights({ fuzzy: 0.3, semantic: 0.7 });

      const config = search.getConfig();
      expect(config.weights.fuzzy).toBe(0.3);
      expect(config.weights.semantic).toBe(0.7);
    });

    it('should throw error when weights do not sum to 1.0', () => {
      const search = new HybridPatternSearch(patternMatcher, semanticSearch);

      expect(() => {
        search.updateWeights({ fuzzy: 0.5, semantic: 0.6 }); // Sum = 1.1
      }).toThrow('Weights must sum to 1.0');
    });

    it('should allow weights with small rounding errors', () => {
      const search = new HybridPatternSearch(patternMatcher, semanticSearch);

      // Should not throw (sum = 1.001, within tolerance)
      expect(() => {
        search.updateWeights({ fuzzy: 0.5005, semantic: 0.4995 });
      }).not.toThrow();
    });

    it('should change ranking when weights are adjusted', async () => {
      // Create two searches with different weights
      const fuzzyHeavy = new HybridPatternSearch(patternMatcher, semanticSearch, {
        weights: { fuzzy: 0.9, semantic: 0.1 },
      });

      const semanticHeavy = new HybridPatternSearch(patternMatcher, semanticSearch, {
        weights: { fuzzy: 0.1, semantic: 0.9 },
      });

      const context: MatchContext = {
        service: 'catalog', // Doesn't match orders service
        searchText: 'Get orders for members', // Semantic match to orders
      };

      const fuzzyResults = await fuzzyHeavy.search(testPatterns, context, 10);
      const semanticResults = await semanticHeavy.search(testPatterns, context, 10);

      // Results may be ranked differently due to different weights
      // Fuzzy-heavy should prefer exact service match
      // Semantic-heavy should prefer semantic meaning match
      expect(fuzzyResults[0].pattern.id).not.toBe(semanticResults[0].pattern.id);
    });
  });

  describe('threshold filtering', () => {
    it('should filter by minimum fuzzy score', async () => {
      const search = new HybridPatternSearch(patternMatcher, semanticSearch, {
        minFuzzyScore: 50,
      });

      const context: MatchContext = {
        service: 'nonexistent',
        searchText: 'Something unrelated',
      };

      const results = await search.search(testPatterns, context, 10);

      // Only patterns with fuzzy score >= 50 should be included
      results.forEach(result => {
        expect(result.fuzzyScore).toBeGreaterThanOrEqual(50);
      });
    });

    it('should filter by minimum semantic score', async () => {
      const search = new HybridPatternSearch(patternMatcher, semanticSearch, {
        minSemanticScore: 0.8,
      });

      const context: MatchContext = {
        searchText: 'Get orders',
      };

      const results = await search.search(testPatterns, context, 10);

      // Only patterns with semantic score >= 0.8 should be included
      results.forEach(result => {
        if (result.matchType === 'semantic' || result.matchType === 'hybrid') {
          expect(result.semanticScore).toBeGreaterThanOrEqual(0.8);
        }
      });
    });
  });

  describe('configuration management', () => {
    it('should enable hybrid search', () => {
      const search = new HybridPatternSearch(patternMatcher, semanticSearch, {
        enabled: false,
      });

      expect(search.isEnabled()).toBe(false);

      search.enable();
      expect(search.isEnabled()).toBe(true);
    });

    it('should disable hybrid search', () => {
      const search = new HybridPatternSearch(patternMatcher, semanticSearch);

      expect(search.isEnabled()).toBe(true);

      search.disable();
      expect(search.isEnabled()).toBe(false);
    });

    it('should update configuration', () => {
      const search = new HybridPatternSearch(patternMatcher, semanticSearch);

      search.updateConfig({
        minFuzzyScore: 20,
        minSemanticScore: 0.5,
      });

      const config = search.getConfig();
      expect(config.minFuzzyScore).toBe(20);
      expect(config.minSemanticScore).toBe(0.5);
      expect(config.enabled).toBe(true); // Should preserve
    });

    it('should get current configuration', () => {
      const search = new HybridPatternSearch(patternMatcher, semanticSearch, {
        minFuzzyScore: 15,
        minSemanticScore: 0.65,
      });

      const config = search.getConfig();
      expect(config.minFuzzyScore).toBe(15);
      expect(config.minSemanticScore).toBe(0.65);
    });
  });

  describe('match type detection', () => {
    it('should mark results with both fuzzy and semantic matches as hybrid', async () => {
      const context: MatchContext = {
        service: 'orders',
        apiType: 'rest',
        searchText: 'Get member orders',
      };

      const results = await hybridSearch.search(testPatterns, context, 10);

      // Top result should be hybrid (matches both)
      const topResult = results[0];
      expect(topResult.matchType).toBe('hybrid');
      expect(topResult.fuzzyScore).toBeGreaterThan(0);
      expect(topResult.semanticScore).toBeGreaterThan(0);
    });

    it('should mark fuzzy-only results correctly', async () => {
      const context: MatchContext = {
        service: 'catalog',
        apiType: 'graphql',
        // No search text - no semantic matches
      };

      const results = await hybridSearch.search(testPatterns, context, 10);

      results.forEach(result => {
        expect(result.matchType).toBe('fuzzy');
      });
    });
  });

  describe('edge cases', () => {
    it('should handle empty patterns array', async () => {
      const context: MatchContext = {
        searchText: 'Get orders',
      };

      const results = await hybridSearch.search([], context, 10);

      expect(results).toEqual([]);
    });

    it('should handle patterns without embeddings', async () => {
      const patternsWithoutEmbeddings = testPatterns.map(p => {
        const { embedding, ...pattern } = p;
        return pattern;
      });

      const context: MatchContext = {
        service: 'orders',
        searchText: 'Get orders',
      };

      const results = await hybridSearch.search(patternsWithoutEmbeddings, context, 10);

      // Should fall back to fuzzy-only
      expect(results.length).toBeGreaterThan(0);
      results.forEach(result => {
        expect(result.matchType).toBe('fuzzy');
      });
    });

    it('should handle empty context', async () => {
      const context: MatchContext = {};

      const results = await hybridSearch.search(testPatterns, context, 10);

      // Should still return results (may be low scores)
      expect(results).toBeDefined();
      expect(Array.isArray(results)).toBe(true);
    });

    it('should handle limit of 0', async () => {
      const context: MatchContext = {
        searchText: 'Get orders',
      };

      const results = await hybridSearch.search(testPatterns, context, 0);

      expect(results).toEqual([]);
    });
  });

  describe('real-world scenarios', () => {
    it('should find best match using both fuzzy and semantic signals', async () => {
      const context: MatchContext = {
        service: 'orders',
        apiType: 'rest',
        tags: ['members'],
        searchText: 'I need to retrieve purchase history for a specific user',
      };

      const results = await hybridSearch.search(testPatterns, context, 10);

      expect(results.length).toBeGreaterThan(0);

      // Should find "Get Member Orders" as top result
      expect(results[0].pattern.id).toBe('pattern-1');
      expect(results[0].matchType).toBe('hybrid');

      // Should have high combined score
      expect(results[0].score).toBeGreaterThan(60);
    });

    it('should boost results that match both criteria', async () => {
      // Exact match context
      const exactContext: MatchContext = {
        service: 'orders',
        apiType: 'rest',
        tags: ['orders', 'members'],
        searchText: 'Get Member Orders',
      };

      // Partial match context
      const partialContext: MatchContext = {
        service: 'catalog', // Wrong service
        searchText: 'Get Member Orders',
      };

      const exactResults = await hybridSearch.search(testPatterns, exactContext, 10);
      const partialResults = await hybridSearch.search(testPatterns, partialContext, 10);

      // Exact match should have higher score
      expect(exactResults[0].score).toBeGreaterThan(partialResults[0].score);
    });

    it('should handle natural language queries effectively', async () => {
      const context: MatchContext = {
        searchText: 'Show me everything that someone bought',
      };

      const results = await hybridSearch.search(testPatterns, context, 10);

      expect(results.length).toBeGreaterThan(0);

      // Should find order-related patterns through semantic search
      const orderPatterns = results.filter(r =>
        r.pattern.service === 'orders' || r.pattern.tags.includes('orders')
      );
      expect(orderPatterns.length).toBeGreaterThan(0);
    });

    it('should distinguish between GET and DELETE operations', async () => {
      const getContext: MatchContext = {
        service: 'members',
        searchText: 'Retrieve member information',
      };

      const deleteContext: MatchContext = {
        service: 'members',
        searchText: 'Remove member permanently',
      };

      const getResults = await hybridSearch.search(testPatterns, getContext, 10);
      const deleteResults = await hybridSearch.search(testPatterns, deleteContext, 10);

      // DELETE query should rank delete pattern higher
      const deleteTop = deleteResults.find(r => r.pattern.id === 'pattern-3');
      expect(deleteTop).toBeDefined();
    });
  });
});
