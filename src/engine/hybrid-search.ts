/**
 * HybridPatternSearch - Combines Fuse.js fuzzy matching with semantic search
 * Provides best-of-both-worlds pattern matching
 */

import type { APIPattern } from '../types/pattern.js';
import { PatternMatcher, type MatchContext, type ScoredPattern } from './pattern-matcher.js';
import { SemanticSearch, type PatternWithEmbedding, type SemanticResult } from './semantic-search.js';

/**
 * Hybrid search configuration
 */
export interface HybridSearchConfig {
  enabled: boolean;               // Enable/disable hybrid search
  weights: {
    fuzzy: number;                // Weight for fuzzy matching (0-1)
    semantic: number;             // Weight for semantic matching (0-1)
  };
  minFuzzyScore?: number;         // Minimum fuzzy score to include (0-100)
  minSemanticScore?: number;      // Minimum semantic score to include (0-1)
}

/**
 * Hybrid search result with both scores
 */
export interface HybridResult extends ScoredPattern {
  fuzzyScore: number;             // Original fuzzy score (0-100)
  semanticScore: number;          // Semantic similarity (0-1)
  combinedScore: number;          // Weighted combination
  matchType: 'fuzzy' | 'semantic' | 'hybrid';
}

/**
 * Default configuration
 */
const DEFAULT_CONFIG: HybridSearchConfig = {
  enabled: true,
  weights: {
    fuzzy: 0.6,                   // 60% fuzzy matching
    semantic: 0.4,                // 40% semantic matching
  },
  minFuzzyScore: 0,               // Include all fuzzy matches
  minSemanticScore: 0.5,          // Only semantic matches >50% similar
};

/**
 * HybridPatternSearch class
 * Combines fuzzy (Fuse.js) and semantic (embeddings) search
 */
export class HybridPatternSearch {
  private patternMatcher: PatternMatcher;
  private semanticSearch: SemanticSearch | null;
  private config: HybridSearchConfig;

  /**
   * Create a new HybridPatternSearch instance
   * @param patternMatcher - Fuzzy pattern matcher (Fuse.js-based)
   * @param semanticSearch - Semantic search engine (optional)
   * @param config - Configuration options
   */
  constructor(
    patternMatcher: PatternMatcher,
    semanticSearch: SemanticSearch | null = null,
    config: Partial<HybridSearchConfig> = {}
  ) {
    this.patternMatcher = patternMatcher;
    this.semanticSearch = semanticSearch;
    this.config = { ...DEFAULT_CONFIG, ...config };
  }

  /**
   * Search patterns using hybrid fuzzy + semantic matching
   * @param patterns - Patterns to search (may include embeddings)
   * @param context - Match context for fuzzy search
   * @param limit - Maximum number of results
   * @returns Sorted array of hybrid results
   */
  async search(
    patterns: PatternWithEmbedding[],
    context: MatchContext,
    limit: number = 10
  ): Promise<HybridResult[]> {
    // If hybrid search disabled or no semantic search, fall back to fuzzy only
    if (!this.config.enabled || !this.semanticSearch || !this.semanticSearch.isEnabled()) {
      return this.fuzzySearchOnly(patterns, context, limit);
    }

    // 1. Perform fuzzy search
    const fuzzyResults = this.patternMatcher.findSimilar(patterns, context, patterns.length);

    // 2. Perform semantic search (if query text provided)
    let semanticResults: SemanticResult[] = [];
    if (context.searchText) {
      semanticResults = await this.semanticSearch.search(context.searchText, patterns);
    }

    // 3. Combine and score results
    const combined = this.combineResults(fuzzyResults, semanticResults);

    // 4. Sort by combined score and limit
    combined.sort((a, b) => b.combinedScore - a.combinedScore);

    return combined.slice(0, limit);
  }

  /**
   * Fuzzy search only (fallback when semantic search disabled)
   * @param patterns - Patterns to search
   * @param context - Match context
   * @param limit - Maximum results
   * @returns Fuzzy results as hybrid results
   */
  private fuzzySearchOnly(
    patterns: APIPattern[],
    context: MatchContext,
    limit: number
  ): HybridResult[] {
    const fuzzyResults = this.patternMatcher.findSimilar(patterns, context, limit);

    return fuzzyResults.map(result => ({
      ...result,
      fuzzyScore: result.score,
      semanticScore: 0,
      combinedScore: result.score,
      matchType: 'fuzzy' as const,
    }));
  }

  /**
   * Combine fuzzy and semantic results with weighted scoring
   * @param fuzzyResults - Fuzzy match results
   * @param semanticResults - Semantic match results
   * @returns Combined hybrid results
   */
  private combineResults(
    fuzzyResults: ScoredPattern[],
    semanticResults: SemanticResult[]
  ): HybridResult[] {
    // Create maps for quick lookup
    const fuzzyMap = new Map<string, ScoredPattern>();
    const semanticMap = new Map<string, SemanticResult>();

    for (const result of fuzzyResults) {
      fuzzyMap.set(result.pattern.id, result);
    }

    for (const result of semanticResults) {
      semanticMap.set(result.pattern.id, result);
    }

    // Get all unique pattern IDs
    const allPatternIds = new Set([
      ...fuzzyMap.keys(),
      ...semanticMap.keys(),
    ]);

    const combined: HybridResult[] = [];

    for (const patternId of allPatternIds) {
      const fuzzyResult = fuzzyMap.get(patternId);
      const semanticResult = semanticMap.get(patternId);

      // Normalize scores
      const fuzzyScore = fuzzyResult?.score ?? 0;        // 0-110 scale
      const semanticScore = semanticResult?.similarity ?? 0;  // 0-1 scale

      // Normalize fuzzy score to 0-1
      const normalizedFuzzy = fuzzyScore / 110;

      // Apply minimum thresholds
      if (fuzzyScore < (this.config.minFuzzyScore ?? 0)) continue;
      if (semanticScore < (this.config.minSemanticScore ?? 0)) continue;

      // Calculate weighted combined score
      const combinedScore =
        (normalizedFuzzy * this.config.weights.fuzzy) +
        (semanticScore * this.config.weights.semantic);

      // Determine match type
      let matchType: 'fuzzy' | 'semantic' | 'hybrid';
      if (fuzzyResult && semanticResult) {
        matchType = 'hybrid';
      } else if (fuzzyResult) {
        matchType = 'fuzzy';
      } else {
        matchType = 'semantic';
      }

      // Get pattern and match reasons
      const pattern = (fuzzyResult?.pattern || semanticResult?.pattern)!;
      const matchReasons = fuzzyResult?.matchReasons ?? [];

      // Add semantic match reason if applicable
      if (semanticResult) {
        matchReasons.push(`Semantic similarity: ${(semanticScore * 100).toFixed(0)}%`);
      }

      combined.push({
        pattern,
        score: Math.round(combinedScore * 100), // Convert back to 0-100 scale
        matchReasons,
        fuzzyScore,
        semanticScore,
        combinedScore,
        matchType,
      });
    }

    return combined;
  }

  /**
   * Enable hybrid search
   */
  enable(): void {
    this.config.enabled = true;
  }

  /**
   * Disable hybrid search (falls back to fuzzy only)
   */
  disable(): void {
    this.config.enabled = false;
  }

  /**
   * Check if hybrid search is enabled
   * @returns True if enabled
   */
  isEnabled(): boolean {
    return this.config.enabled && this.semanticSearch !== null;
  }

  /**
   * Update hybrid search weights
   * @param weights - New weights (must sum to 1.0)
   */
  updateWeights(weights: { fuzzy: number; semantic: number }): void {
    const sum = weights.fuzzy + weights.semantic;
    if (Math.abs(sum - 1.0) > 0.01) {
      throw new Error('Weights must sum to 1.0');
    }
    this.config.weights = weights;
  }

  /**
   * Get current configuration
   * @returns Current configuration
   */
  getConfig(): HybridSearchConfig {
    return { ...this.config };
  }

  /**
   * Update configuration
   * @param config - New configuration
   */
  updateConfig(config: Partial<HybridSearchConfig>): void {
    this.config = { ...this.config, ...config };
  }
}
