/**
 * SemanticSearch tests
 */

import { SemanticSearch, type PatternWithEmbedding } from '../../../src/engine/semantic-search.js';
import { EmbeddingGenerator } from '../../../src/engine/embedding-generator.js';
import type { APIPattern } from '../../../src/types/pattern.js';

describe('SemanticSearch', () => {
  let embeddingGenerator: EmbeddingGenerator;
  let semanticSearch: SemanticSearch;
  let testPatterns: PatternWithEmbedding[];

  beforeAll(async () => {
    embeddingGenerator = new EmbeddingGenerator();
    semanticSearch = new SemanticSearch(embeddingGenerator);

    // Create test patterns with embeddings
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
        apiType: 'rest',
        tags: ['products', 'catalog'],
        pattern: {
          method: 'GET',
          path: '/api/products',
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
    it('should create semantic search with default config', () => {
      const search = new SemanticSearch(embeddingGenerator);
      const config = search.getConfig();

      expect(config.enabled).toBe(true);
      expect(config.minSimilarity).toBe(0.7);
      expect(config.maxResults).toBe(10);
    });

    it('should create semantic search with custom config', () => {
      const search = new SemanticSearch(embeddingGenerator, {
        enabled: false,
        minSimilarity: 0.5,
        maxResults: 5,
      });

      const config = search.getConfig();
      expect(config.enabled).toBe(false);
      expect(config.minSimilarity).toBe(0.5);
      expect(config.maxResults).toBe(5);
    });

    it('should check if enabled', () => {
      expect(semanticSearch.isEnabled()).toBe(true);

      const disabled = new SemanticSearch(embeddingGenerator, { enabled: false });
      expect(disabled.isEnabled()).toBe(false);
    });
  });

  describe('semantic search', () => {
    it('should find semantically similar patterns', async () => {
      const query = 'Fetch orders for a member';
      const results = await semanticSearch.search(query, testPatterns);

      expect(results.length).toBeGreaterThan(0);

      // First result should be most similar
      expect(results[0].pattern.id).toBe('pattern-1'); // Get Member Orders
      expect(results[0].similarity).toBeGreaterThan(0.7);
      expect(results[0].matchType).toBe('semantic');
    });

    it('should return results sorted by similarity', async () => {
      const query = 'Get member orders';
      const results = await semanticSearch.search(query, testPatterns);

      // Results should be in descending order
      for (let i = 1; i < results.length; i++) {
        expect(results[i - 1].similarity).toBeGreaterThanOrEqual(results[i].similarity);
      }
    });

    it('should filter by minimum similarity threshold', async () => {
      const search = new SemanticSearch(embeddingGenerator, {
        minSimilarity: 0.9, // Very high threshold
      });

      const query = 'Get products';
      const results = await search.search(query, testPatterns);

      // All results should meet threshold
      results.forEach(result => {
        expect(result.similarity).toBeGreaterThanOrEqual(0.9);
      });
    });

    it('should respect maxResults configuration', async () => {
      const search = new SemanticSearch(embeddingGenerator, {
        minSimilarity: 0.0, // Include all
        maxResults: 2,
      });

      const query = 'Get orders';
      const results = await search.search(query, testPatterns);

      expect(results.length).toBeLessThanOrEqual(2);
    });

    it('should return empty array when disabled', async () => {
      const search = new SemanticSearch(embeddingGenerator, { enabled: false });

      const query = 'Get member orders';
      const results = await search.search(query, testPatterns);

      expect(results).toEqual([]);
    });

    it('should return empty array for patterns without embeddings', async () => {
      const patternsWithoutEmbeddings = testPatterns.map(p => {
        const { embedding, ...pattern } = p;
        return pattern;
      });

      const query = 'Get orders';
      const results = await semanticSearch.search(query, patternsWithoutEmbeddings);

      expect(results).toEqual([]);
    });

    it('should find patterns by semantic meaning, not exact words', async () => {
      // Query uses different words but same meaning
      const query = 'Retrieve purchase history for a user';
      const results = await semanticSearch.search(query, testPatterns);

      expect(results.length).toBeGreaterThan(0);
      // Should find "Get Member Orders" even though words are different
      const memberOrderPattern = results.find(r => r.pattern.id === 'pattern-1');
      expect(memberOrderPattern).toBeDefined();
      expect(memberOrderPattern!.similarity).toBeGreaterThan(0.6);
    });
  });

  describe('findMostSimilar', () => {
    it('should find single most similar pattern', async () => {
      const query = 'Get member orders';
      const result = await semanticSearch.findMostSimilar(query, testPatterns);

      expect(result).toBeDefined();
      expect(result!.pattern.id).toBe('pattern-1');
      expect(result!.similarity).toBeGreaterThan(0.7);
    });

    it('should return null when no patterns match threshold', async () => {
      const search = new SemanticSearch(embeddingGenerator, {
        minSimilarity: 0.99, // Impossibly high threshold
      });

      const query = 'Get orders';
      const result = await search.findMostSimilar(query, testPatterns);

      expect(result).toBeNull();
    });

    it('should return null for empty pattern list', async () => {
      const query = 'Get orders';
      const result = await semanticSearch.findMostSimilar(query, []);

      expect(result).toBeNull();
    });
  });

  describe('calculateSimilarity', () => {
    it('should calculate similarity between two texts', async () => {
      const text1 = 'Get member orders';
      const text2 = 'Fetch user orders';

      const similarity = await semanticSearch.calculateSimilarity(text1, text2);

      expect(similarity).toBeGreaterThan(0.7); // Should be similar
      expect(similarity).toBeLessThanOrEqual(1.0);
    });

    it('should return high similarity for identical texts', async () => {
      const text = 'Get orders';

      const similarity = await semanticSearch.calculateSimilarity(text, text);

      expect(similarity).toBeCloseTo(1.0, 5);
    });

    it('should return low similarity for unrelated texts', async () => {
      const text1 = 'Get member orders';
      const text2 = 'Delete user account';

      const similarity = await semanticSearch.calculateSimilarity(text1, text2);

      expect(similarity).toBeLessThan(0.8); // Should be different
    });
  });

  describe('generatePatternEmbedding', () => {
    it('should generate embedding from pattern name and description', async () => {
      const pattern: APIPattern = {
        id: 'test-pattern',
        name: 'Test Pattern',
        description: 'This is a test pattern for embedding generation',
        service: 'test',
        apiType: 'rest',
        tags: ['test'],
        pattern: { method: 'GET', path: '/test', expectedStatus: 200 },
        metadata: {
          createdAt: new Date().toISOString(),
          lastUsed: new Date().toISOString(),
          successCount: 0,
          failureCount: 0,
          avgResponseTime: 0,
        },
      };

      const embedding = await semanticSearch.generatePatternEmbedding(pattern);

      expect(embedding).toBeInstanceOf(Float32Array);
      expect(embedding.length).toBe(384);
    });

    it('should combine name and description for richer context', async () => {
      const pattern1: APIPattern = {
        id: 'p1',
        name: 'Get Orders',
        description: 'Fetch all orders',
        service: 'orders',
        apiType: 'rest',
        tags: [],
        pattern: { method: 'GET', path: '/orders', expectedStatus: 200 },
        metadata: {
          createdAt: new Date().toISOString(),
          lastUsed: new Date().toISOString(),
          successCount: 0,
          failureCount: 0,
          avgResponseTime: 0,
        },
      };

      const pattern2: APIPattern = {
        id: 'p2',
        name: 'Get Orders',
        description: 'Delete all orders', // Different description
        service: 'orders',
        apiType: 'rest',
        tags: [],
        pattern: { method: 'GET', path: '/orders', expectedStatus: 200 },
        metadata: {
          createdAt: new Date().toISOString(),
          lastUsed: new Date().toISOString(),
          successCount: 0,
          failureCount: 0,
          avgResponseTime: 0,
        },
      };

      const emb1 = await semanticSearch.generatePatternEmbedding(pattern1);
      const emb2 = await semanticSearch.generatePatternEmbedding(pattern2);

      // Should be different due to different descriptions
      const similarity = EmbeddingGenerator.cosineSimilarity(emb1, emb2);
      expect(similarity).toBeLessThan(0.99);
    });
  });

  describe('configuration management', () => {
    it('should enable semantic search', () => {
      const search = new SemanticSearch(embeddingGenerator, { enabled: false });
      expect(search.isEnabled()).toBe(false);

      search.enable();
      expect(search.isEnabled()).toBe(true);
    });

    it('should disable semantic search', () => {
      const search = new SemanticSearch(embeddingGenerator, { enabled: true });
      expect(search.isEnabled()).toBe(true);

      search.disable();
      expect(search.isEnabled()).toBe(false);
    });

    it('should update configuration', () => {
      const search = new SemanticSearch(embeddingGenerator);

      search.updateConfig({
        minSimilarity: 0.8,
        maxResults: 20,
      });

      const config = search.getConfig();
      expect(config.minSimilarity).toBe(0.8);
      expect(config.maxResults).toBe(20);
      expect(config.enabled).toBe(true); // Should preserve other values
    });

    it('should get current configuration', () => {
      const search = new SemanticSearch(embeddingGenerator, {
        minSimilarity: 0.6,
        maxResults: 15,
      });

      const config = search.getConfig();
      expect(config.minSimilarity).toBe(0.6);
      expect(config.maxResults).toBe(15);
    });
  });

  describe('edge cases', () => {
    it('should handle empty query', async () => {
      const results = await semanticSearch.search('', testPatterns);

      // Should still return results (embedding of empty string)
      expect(results).toBeDefined();
      expect(Array.isArray(results)).toBe(true);
    });

    it('should handle patterns with only embedding, missing other fields', async () => {
      const minimalPatterns: PatternWithEmbedding[] = [
        {
          ...testPatterns[0],
          embedding: testPatterns[0].embedding,
        },
      ];

      const query = 'Get orders';
      const results = await semanticSearch.search(query, minimalPatterns);

      expect(results).toBeDefined();
      expect(Array.isArray(results)).toBe(true);
    });

    it('should handle very long query text', async () => {
      const longQuery = 'Get member orders '.repeat(100);
      const results = await semanticSearch.search(longQuery, testPatterns);

      expect(results).toBeDefined();
      expect(Array.isArray(results)).toBe(true);
    });

    it('should handle special characters in query', async () => {
      const query = 'Get orders @#$%^&*()';
      const results = await semanticSearch.search(query, testPatterns);

      expect(results).toBeDefined();
      expect(Array.isArray(results)).toBe(true);
    });
  });

  describe('real-world scenarios', () => {
    it('should find API patterns by natural language query', async () => {
      const naturalQuery = 'I want to see what someone has purchased';
      const results = await semanticSearch.search(naturalQuery, testPatterns);

      expect(results.length).toBeGreaterThan(0);

      // Should find order-related patterns
      const orderPatterns = results.filter(r =>
        r.pattern.tags.includes('orders')
      );
      expect(orderPatterns.length).toBeGreaterThan(0);
    });

    it('should distinguish between similar but different operations', async () => {
      const getQuery = 'Retrieve member information';
      const deleteQuery = 'Remove member account';

      const getResults = await semanticSearch.search(getQuery, testPatterns);
      const deleteResults = await semanticSearch.search(deleteQuery, testPatterns);

      // Get query should rank GET operations higher
      const getTopPattern = getResults[0];
      if (getTopPattern.pattern.apiType === 'rest') {
        expect((getTopPattern.pattern.pattern as any).method).not.toBe('DELETE');
      }

      // Delete query should rank DELETE operations higher
      const deleteTopPattern = deleteResults[0];
      if (deleteResults.length > 0) {
        expect(deleteTopPattern.pattern.id).toBe('pattern-3');
      }
    });

    it('should work with partial information', async () => {
      const vagueQuery = 'orders';
      const results = await semanticSearch.search(vagueQuery, testPatterns);

      expect(results.length).toBeGreaterThan(0);

      // Should find order-related patterns
      const hasOrderPatterns = results.some(r =>
        r.pattern.service === 'orders' || r.pattern.tags.includes('orders')
      );
      expect(hasOrderPatterns).toBe(true);
    });
  });
});
