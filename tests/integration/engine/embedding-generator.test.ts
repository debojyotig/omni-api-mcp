/**
 * EmbeddingGenerator tests
 */

import { EmbeddingGenerator } from '../../../src/engine/embedding-generator.js';

describe('EmbeddingGenerator', () => {
  let generator: EmbeddingGenerator;

  beforeAll(async () => {
    generator = new EmbeddingGenerator();
    // Initialize the model once for all tests to avoid repeated downloads
    await generator.generate('warmup');
  }, 60000); // 60 second timeout for model download

  afterAll(async () => {
    await generator.dispose();
  });

  describe('initialization', () => {
    it('should lazy-load the model on first use', async () => {
      const newGenerator = new EmbeddingGenerator();
      const embedding = await newGenerator.generate('test');

      expect(embedding).toBeInstanceOf(Float32Array);
      expect(embedding.length).toBe(384); // all-MiniLM-L6-v2 dimension

      await newGenerator.dispose();
    }, 30000);

    it('should return model information', () => {
      const info = generator.getModelInfo();

      expect(info.name).toBe('Xenova/all-MiniLM-L6-v2');
      expect(info.dimension).toBe(384);
      expect(info.pooling).toBe('mean');
      expect(info.normalize).toBe(true);
    });

    it('should return correct dimension', () => {
      const dimension = generator.getDimension();
      expect(dimension).toBe(384);
    });
  });

  describe('embedding generation', () => {
    it('should generate embedding for single text', async () => {
      const text = 'Get all orders for a member';
      const embedding = await generator.generate(text);

      expect(embedding).toBeInstanceOf(Float32Array);
      expect(embedding.length).toBe(384);

      // Check that values are normalized (should be between -1 and 1)
      const values = Array.from(embedding);
      expect(Math.max(...values)).toBeLessThanOrEqual(1);
      expect(Math.min(...values)).toBeGreaterThanOrEqual(-1);
    });

    it('should generate embeddings for batch of texts', async () => {
      const texts = [
        'Get member orders',
        'Fetch user data',
        'List all products',
      ];

      const embeddings = await generator.generateBatch(texts);

      expect(embeddings).toHaveLength(3);
      embeddings.forEach(embedding => {
        expect(embedding).toBeInstanceOf(Float32Array);
        expect(embedding.length).toBe(384);
      });
    });

    it('should generate consistent embeddings for same text', async () => {
      const text = 'Test consistency';

      const embedding1 = await generator.generate(text);
      const embedding2 = await generator.generate(text);

      // Embeddings should be identical for same input
      const similarity = EmbeddingGenerator.cosineSimilarity(embedding1, embedding2);
      expect(similarity).toBeCloseTo(1.0, 5);
    });

    it('should generate different embeddings for different texts', async () => {
      const text1 = 'Get member orders';
      const text2 = 'Delete user account';

      const embedding1 = await generator.generate(text1);
      const embedding2 = await generator.generate(text2);

      // Embeddings should be different for different inputs
      const similarity = EmbeddingGenerator.cosineSimilarity(embedding1, embedding2);
      expect(similarity).toBeLessThan(0.9);
    });

    it('should handle empty string', async () => {
      const embedding = await generator.generate('');

      expect(embedding).toBeInstanceOf(Float32Array);
      expect(embedding.length).toBe(384);
    });

    it('should handle very long text', async () => {
      const longText = 'This is a very long text. '.repeat(100);
      const embedding = await generator.generate(longText);

      expect(embedding).toBeInstanceOf(Float32Array);
      expect(embedding.length).toBe(384);
    });
  });

  describe('cosine similarity', () => {
    it('should calculate similarity between identical embeddings as 1.0', async () => {
      const embedding = await generator.generate('test');
      const similarity = EmbeddingGenerator.cosineSimilarity(embedding, embedding);

      expect(similarity).toBeCloseTo(1.0, 5);
    });

    it('should calculate similarity for semantically similar texts', async () => {
      const text1 = 'Get all orders';
      const text2 = 'Fetch all orders';

      const [emb1, emb2] = await generator.generateBatch([text1, text2]);
      const similarity = EmbeddingGenerator.cosineSimilarity(emb1, emb2);

      // Semantically similar texts should have high similarity
      expect(similarity).toBeGreaterThan(0.8);
    });

    it('should calculate similarity for semantically different texts', async () => {
      const text1 = 'Get orders';
      const text2 = 'Delete account';

      const [emb1, emb2] = await generator.generateBatch([text1, text2]);
      const similarity = EmbeddingGenerator.cosineSimilarity(emb1, emb2);

      // Semantically different texts should have lower similarity
      expect(similarity).toBeLessThan(0.7);
    });

    it('should throw error for embeddings with different dimensions', async () => {
      const emb1 = new Float32Array(384);
      const emb2 = new Float32Array(256);

      expect(() => {
        EmbeddingGenerator.cosineSimilarity(emb1, emb2);
      }).toThrow('Embeddings must have the same dimensions');
    });

    it('should handle zero vectors', () => {
      const emb1 = new Float32Array(384).fill(0);
      const emb2 = new Float32Array(384).fill(1);

      const similarity = EmbeddingGenerator.cosineSimilarity(emb1, emb2);
      expect(similarity).toBe(0);
    });

    it('should calculate similarities for multiple embeddings', async () => {
      const query = 'Get member orders';
      const texts = [
        'Fetch user orders',
        'Delete member',
        'List all orders',
      ];

      const queryEmbedding = await generator.generate(query);
      const embeddings = await generator.generateBatch(texts);

      const similarities = EmbeddingGenerator.cosineSimilarities(queryEmbedding, embeddings);

      expect(similarities).toHaveLength(3);
      similarities.forEach(score => {
        expect(score).toBeGreaterThanOrEqual(0);
        expect(score).toBeLessThanOrEqual(1);
      });

      // First text is most similar to query
      expect(similarities[0]).toBeGreaterThan(similarities[1]);
    });
  });

  describe('serialization', () => {
    it('should serialize and deserialize embedding', async () => {
      const text = 'Test serialization';
      const original = await generator.generate(text);

      // Serialize
      const buffer = EmbeddingGenerator.serializeEmbedding(original);
      expect(buffer).toBeInstanceOf(Buffer);
      expect(buffer.length).toBe(384 * 4); // 4 bytes per float32

      // Deserialize
      const deserialized = EmbeddingGenerator.deserializeEmbedding(buffer);
      expect(deserialized).toBeInstanceOf(Float32Array);
      expect(deserialized.length).toBe(384);

      // Should be identical
      const similarity = EmbeddingGenerator.cosineSimilarity(original, deserialized);
      expect(similarity).toBeCloseTo(1.0, 5);
    });

    it('should handle round-trip serialization', async () => {
      const embeddings = await generator.generateBatch([
        'First text',
        'Second text',
        'Third text',
      ]);

      // Serialize all
      const buffers = embeddings.map(emb => EmbeddingGenerator.serializeEmbedding(emb));

      // Deserialize all
      const deserialized = buffers.map(buf => EmbeddingGenerator.deserializeEmbedding(buf));

      // Verify all match
      for (let i = 0; i < embeddings.length; i++) {
        const similarity = EmbeddingGenerator.cosineSimilarity(embeddings[i], deserialized[i]);
        expect(similarity).toBeCloseTo(1.0, 5);
      }
    });
  });

  describe('custom configuration', () => {
    it('should accept custom model configuration', async () => {
      const customGenerator = new EmbeddingGenerator({
        model: 'Xenova/all-MiniLM-L6-v2',
        pooling: 'mean',
        normalize: true,
      });

      const info = customGenerator.getModelInfo();
      expect(info.pooling).toBe('mean');
      expect(info.normalize).toBe(true);

      await customGenerator.dispose();
    });
  });

  describe('resource cleanup', () => {
    it('should dispose pipeline and free resources', async () => {
      const tempGenerator = new EmbeddingGenerator();
      await tempGenerator.generate('test');

      // Should not throw
      await tempGenerator.dispose();

      // Should be able to dispose multiple times
      await tempGenerator.dispose();
    });
  });

  describe('semantic relationships', () => {
    it('should recognize API-related semantic relationships', async () => {
      const queries = [
        'Get orders for a member',
        'Fetch member orders',
        'Retrieve user purchase history',
      ];

      const embeddings = await generator.generateBatch(queries);

      // All should be similar to each other (same semantic domain)
      const sim01 = EmbeddingGenerator.cosineSimilarity(embeddings[0], embeddings[1]);
      const sim02 = EmbeddingGenerator.cosineSimilarity(embeddings[0], embeddings[2]);
      const sim12 = EmbeddingGenerator.cosineSimilarity(embeddings[1], embeddings[2]);

      expect(sim01).toBeGreaterThan(0.7);
      expect(sim02).toBeGreaterThan(0.6);
      expect(sim12).toBeGreaterThan(0.6);
    });

    it('should distinguish between different API operations', async () => {
      const getQuery = 'Get member orders';
      const deleteQuery = 'Delete member account';
      const createQuery = 'Create new product';

      const [getEmb, deleteEmb, createEmb] = await generator.generateBatch([
        getQuery,
        deleteQuery,
        createQuery,
      ]);

      // Different operations should be less similar
      const simGetDelete = EmbeddingGenerator.cosineSimilarity(getEmb, deleteEmb);
      const simGetCreate = EmbeddingGenerator.cosineSimilarity(getEmb, createEmb);

      expect(simGetDelete).toBeLessThan(0.8);
      expect(simGetCreate).toBeLessThan(0.8);
    });
  });
});
