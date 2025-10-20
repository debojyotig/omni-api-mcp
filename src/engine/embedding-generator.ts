/**
 * EmbeddingGenerator - Generate text embeddings using @xenova/transformers
 * Uses Xenova/all-MiniLM-L6-v2 model (384-dimensional embeddings)
 * Runs locally, no API calls, privacy-first
 */

import { pipeline, type FeatureExtractionPipeline, env } from '@xenova/transformers';
import path from 'path';

// Configure cache directory for model storage
// Models will be stored in ./cache/models/ instead of node_modules
// This ensures models persist across npm installs and work in production
const CACHE_DIR = path.resolve(process.cwd(), 'cache', 'models');
env.cacheDir = CACHE_DIR;

/**
 * Configuration for embedding generation
 */
export interface EmbeddingConfig {
  model: string;              // Model name (default: 'Xenova/all-MiniLM-L6-v2')
  pooling?: 'mean' | 'cls';   // Pooling strategy (default: 'mean')
  normalize?: boolean;        // Normalize embeddings (default: true)
}

/**
 * Default configuration
 */
const DEFAULT_CONFIG: EmbeddingConfig = {
  model: 'Xenova/all-MiniLM-L6-v2',
  pooling: 'mean',
  normalize: true,
};

/**
 * EmbeddingGenerator class
 * Generates embeddings using Hugging Face transformers models
 */
export class EmbeddingGenerator {
  private pipeline: FeatureExtractionPipeline | null = null;
  private config: EmbeddingConfig;
  private initializationPromise: Promise<void> | null = null;

  /**
   * Create a new EmbeddingGenerator
   * @param config - Configuration options
   */
  constructor(config: Partial<EmbeddingConfig> = {}) {
    this.config = { ...DEFAULT_CONFIG, ...config };
  }

  /**
   * Initialize the model (lazy loading)
   * Called automatically on first use
   */
  private async initialize(): Promise<void> {
    if (this.pipeline) {
      return; // Already initialized
    }

    if (this.initializationPromise) {
      return this.initializationPromise; // Initialization in progress
    }

    this.initializationPromise = (async () => {
      try {
        // Load the feature extraction pipeline
        this.pipeline = await pipeline('feature-extraction', this.config.model, {
          // Use CPU by default (can be configured for GPU)
          
        });
      } catch (error) {
        this.initializationPromise = null;
        throw new Error(`Failed to initialize embedding model: ${error}`);
      }
    })();

    return this.initializationPromise;
  }

  /**
   * Generate embedding for a single text
   * @param text - Input text
   * @returns Embedding as Float32Array
   */
  async generate(text: string): Promise<Float32Array> {
    await this.initialize();

    if (!this.pipeline) {
      throw new Error('Embedding pipeline not initialized');
    }

    try {
      // Generate embedding
      const output = await this.pipeline(text, {
        pooling: this.config.pooling,
        normalize: this.config.normalize,
      });

      // Extract the embedding data
      // Output is a Tensor, we need to convert to Float32Array
      const embedding = output.data as Float32Array;

      return embedding;
    } catch (error) {
      throw new Error(`Failed to generate embedding: ${error}`);
    }
  }

  /**
   * Generate embeddings for multiple texts (batch)
   * @param texts - Array of input texts
   * @returns Array of embeddings
   */
  async generateBatch(texts: string[]): Promise<Float32Array[]> {
    await this.initialize();

    if (!this.pipeline) {
      throw new Error('Embedding pipeline not initialized');
    }

    try {
      // Generate embeddings for all texts
      const embeddings: Float32Array[] = [];

      for (const text of texts) {
        const embedding = await this.generate(text);
        embeddings.push(embedding);
      }

      return embeddings;
    } catch (error) {
      throw new Error(`Failed to generate batch embeddings: ${error}`);
    }
  }

  /**
   * Calculate cosine similarity between two embeddings
   * @param a - First embedding
   * @param b - Second embedding
   * @returns Similarity score (0-1, higher is more similar)
   */
  static cosineSimilarity(a: Float32Array, b: Float32Array): number {
    if (a.length !== b.length) {
      throw new Error('Embeddings must have the same dimensions');
    }

    let dotProduct = 0;
    let normA = 0;
    let normB = 0;

    for (let i = 0; i < a.length; i++) {
      dotProduct += a[i] * b[i];
      normA += a[i] * a[i];
      normB += b[i] * b[i];
    }

    normA = Math.sqrt(normA);
    normB = Math.sqrt(normB);

    if (normA === 0 || normB === 0) {
      return 0;
    }

    return dotProduct / (normA * normB);
  }

  /**
   * Calculate cosine similarities between a query embedding and multiple embeddings
   * @param query - Query embedding
   * @param embeddings - Array of embeddings to compare against
   * @returns Array of similarity scores
   */
  static cosineSimilarities(
    query: Float32Array,
    embeddings: Float32Array[]
  ): number[] {
    return embeddings.map(emb => this.cosineSimilarity(query, emb));
  }

  /**
   * Serialize embedding to Buffer for storage
   * @param embedding - Embedding to serialize
   * @returns Buffer
   */
  static serializeEmbedding(embedding: Float32Array): Buffer {
    return Buffer.from(embedding.buffer);
  }

  /**
   * Deserialize embedding from Buffer
   * @param buffer - Buffer to deserialize
   * @returns Float32Array embedding
   */
  static deserializeEmbedding(buffer: Buffer): Float32Array {
    return new Float32Array(buffer.buffer, buffer.byteOffset, buffer.length / 4);
  }

  /**
   * Get embedding dimension
   * @returns Dimension of embeddings (384 for all-MiniLM-L6-v2)
   */
  getDimension(): number {
    // all-MiniLM-L6-v2 produces 384-dimensional embeddings
    return 384;
  }

  /**
   * Get model information
   * @returns Model configuration
   */
  getModelInfo(): {
    name: string;
    dimension: number;
    pooling: string;
    normalize: boolean;
  } {
    return {
      name: this.config.model,
      dimension: this.getDimension(),
      pooling: this.config.pooling ?? 'mean',
      normalize: this.config.normalize ?? true,
    };
  }

  /**
   * Dispose of the pipeline to free resources
   */
  async dispose(): Promise<void> {
    if (this.pipeline) {
      // @ts-ignore - dispose method exists but not in types
      await this.pipeline.dispose?.();
      this.pipeline = null;
      this.initializationPromise = null;
    }
  }
}
