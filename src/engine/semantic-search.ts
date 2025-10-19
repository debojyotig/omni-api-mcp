/**
 * SemanticSearch - Semantic similarity search using embeddings
 * Provides vector-based search for API patterns
 */

import type { APIPattern } from '../types/pattern.js';
import { EmbeddingGenerator } from './embedding-generator.js';
import type { ScoredPattern } from './pattern-matcher.js';

/**
 * Semantic search configuration
 */
export interface SemanticSearchConfig {
  enabled: boolean;               // Enable/disable semantic search
  minSimilarity: number;          // Minimum similarity threshold (0-1)
  maxResults?: number;            // Maximum results to return
}

/**
 * Pattern with embedding
 */
export interface PatternWithEmbedding extends APIPattern {
  embedding?: Float32Array;
}

/**
 * Semantic search result
 */
export interface SemanticResult {
  pattern: APIPattern;
  similarity: number;             // Cosine similarity (0-1)
  matchType: 'semantic';
}

/**
 * Default configuration
 */
const DEFAULT_CONFIG: SemanticSearchConfig = {
  enabled: true,
  minSimilarity: 0.7,             // 70% similarity threshold
  maxResults: 10,
};

/**
 * SemanticSearch class
 * Vector-based similarity search for patterns
 */
export class SemanticSearch {
  private embeddingGenerator: EmbeddingGenerator;
  private config: SemanticSearchConfig;

  /**
   * Create a new SemanticSearch instance
   * @param embeddingGenerator - Embedding generator
   * @param config - Configuration options
   */
  constructor(
    embeddingGenerator: EmbeddingGenerator,
    config: Partial<SemanticSearchConfig> = {}
  ) {
    this.embeddingGenerator = embeddingGenerator;
    this.config = { ...DEFAULT_CONFIG, ...config };
  }

  /**
   * Search for semantically similar patterns
   * @param query - Search query text
   * @param patterns - Patterns to search (must have embeddings)
   * @returns Sorted array of semantic results
   */
  async search(
    query: string,
    patterns: PatternWithEmbedding[]
  ): Promise<SemanticResult[]> {
    if (!this.config.enabled) {
      return [];
    }

    // Filter patterns that have embeddings
    const patternsWithEmbeddings = patterns.filter(p => p.embedding);

    if (patternsWithEmbeddings.length === 0) {
      return [];
    }

    // Generate query embedding
    const queryEmbedding = await this.embeddingGenerator.generate(query);

    // Calculate similarities
    const results: SemanticResult[] = [];

    for (const pattern of patternsWithEmbeddings) {
      if (!pattern.embedding) continue;

      const similarity = EmbeddingGenerator.cosineSimilarity(
        queryEmbedding,
        pattern.embedding
      );

      // Filter by minimum similarity
      if (similarity >= this.config.minSimilarity) {
        results.push({
          pattern,
          similarity,
          matchType: 'semantic',
        });
      }
    }

    // Sort by similarity (descending)
    results.sort((a, b) => b.similarity - a.similarity);

    // Limit results
    const maxResults = this.config.maxResults ?? results.length;
    return results.slice(0, maxResults);
  }

  /**
   * Find most similar pattern
   * @param query - Search query text
   * @param patterns - Patterns to search
   * @returns Most similar pattern or null
   */
  async findMostSimilar(
    query: string,
    patterns: PatternWithEmbedding[]
  ): Promise<SemanticResult | null> {
    const results = await this.search(query, patterns);
    return results.length > 0 ? results[0] : null;
  }

  /**
   * Calculate semantic similarity between two texts
   * @param text1 - First text
   * @param text2 - Second text
   * @returns Similarity score (0-1)
   */
  async calculateSimilarity(text1: string, text2: string): Promise<number> {
    const [emb1, emb2] = await this.embeddingGenerator.generateBatch([text1, text2]);
    return EmbeddingGenerator.cosineSimilarity(emb1, emb2);
  }

  /**
   * Generate embedding for a pattern
   * Combines name and description for better semantic representation
   * @param pattern - Pattern to generate embedding for
   * @returns Embedding
   */
  async generatePatternEmbedding(pattern: APIPattern): Promise<Float32Array> {
    // Combine name and description for richer semantic context
    const text = `${pattern.name}. ${pattern.description}`;
    return await this.embeddingGenerator.generate(text);
  }

  /**
   * Check if semantic search is enabled
   * @returns True if enabled
   */
  isEnabled(): boolean {
    return this.config.enabled;
  }

  /**
   * Enable semantic search
   */
  enable(): void {
    this.config.enabled = true;
  }

  /**
   * Disable semantic search
   */
  disable(): void {
    this.config.enabled = false;
  }

  /**
   * Update configuration
   * @param config - New configuration
   */
  updateConfig(config: Partial<SemanticSearchConfig>): void {
    this.config = { ...this.config, ...config };
  }

  /**
   * Get current configuration
   * @returns Current configuration
   */
  getConfig(): SemanticSearchConfig {
    return { ...this.config };
  }
}
