/**
 * PatternMatcher - Pattern similarity and matching logic
 * Provides fuzzy matching, similarity scoring, and pattern ranking
 */

import type { APIPattern, PatternQuery } from '../types/pattern.js';

/**
 * Context for pattern matching
 */
export interface MatchContext {
  service?: string;
  apiType?: 'rest' | 'graphql';
  tags?: string[];
  searchText?: string;
}

/**
 * Scored pattern with similarity score
 */
export interface ScoredPattern {
  pattern: APIPattern;
  score: number;
  matchReasons: string[];
}

/**
 * PatternMatcher class
 * Finds and ranks patterns based on similarity and relevance
 */
export class PatternMatcher {
  /**
   * Find patterns similar to the given context
   * @param patterns - Patterns to search through
   * @param context - Matching context
   * @param limit - Maximum number of results (default: 10)
   * @returns Scored and ranked patterns
   */
  findSimilar(
    patterns: APIPattern[],
    context: MatchContext,
    limit: number = 10
  ): ScoredPattern[] {
    const scored = patterns.map((pattern) => this.scorePattern(pattern, context));

    // Filter out patterns with score 0
    const relevant = scored.filter((sp) => sp.score > 0);

    // Sort by score descending
    relevant.sort((a, b) => b.score - a.score);

    // Return top N
    return relevant.slice(0, limit);
  }

  /**
   * Score a single pattern against the context
   * @param pattern - Pattern to score
   * @param context - Matching context
   * @returns Scored pattern with match reasons
   */
  private scorePattern(pattern: APIPattern, context: MatchContext): ScoredPattern {
    let score = 0;
    const matchReasons: string[] = [];
    let hasExplicitMatch = false; // Track if any explicit criteria matched

    // Exact service match: 40 points
    if (context.service) {
      if (pattern.service === context.service) {
        score += 40;
        matchReasons.push(`Service match: ${pattern.service}`);
        hasExplicitMatch = true;
      }
    }

    // Exact API type match: 20 points
    if (context.apiType) {
      if (pattern.apiType === context.apiType) {
        score += 20;
        matchReasons.push(`API type match: ${pattern.apiType}`);
        hasExplicitMatch = true;
      }
    }

    // Tag matching: 5 points per matching tag (max 30 points)
    if (context.tags && context.tags.length > 0 && pattern.tags.length > 0) {
      const matchingTags = context.tags.filter((tag) =>
        pattern.tags.some((pTag) => this.tagsMatch(tag, pTag))
      );
      if (matchingTags.length > 0) {
        const tagScore = Math.min(matchingTags.length * 5, 30);
        score += tagScore;
        matchReasons.push(`Tag matches: ${matchingTags.join(', ')}`);
        hasExplicitMatch = true;
      }
    }

    // Text search: fuzzy match on name and description (max 30 points)
    if (context.searchText) {
      const textScore = this.calculateTextSimilarity(
        context.searchText.toLowerCase(),
        pattern
      );
      if (textScore > 0) {
        score += textScore;
        matchReasons.push(`Text similarity: ${textScore.toFixed(0)}%`);
        hasExplicitMatch = true;
      }
    }

    // Only add success rate bonus if pattern matched at least one criterion
    // Or if no criteria were provided (general quality ranking)
    const hasAnyCriteria = context.service || context.apiType || context.tags?.length || context.searchText;

    if (!hasAnyCriteria || hasExplicitMatch) {
      // Success rate bonus: 0-10 points based on success rate
      const successRate = this.calculateSuccessRate(pattern);
      const successBonus = Math.floor(successRate * 10);
      score += successBonus;
      if (successBonus > 0) {
        matchReasons.push(`Success rate: ${(successRate * 100).toFixed(0)}%`);
      }
    }

    return { pattern, score, matchReasons };
  }

  /**
   * Check if two tags match (exact or partial)
   * @param tag1 - First tag
   * @param tag2 - Second tag
   * @returns True if tags match
   */
  private tagsMatch(tag1: string, tag2: string): boolean {
    const t1 = tag1.toLowerCase();
    const t2 = tag2.toLowerCase();

    // Exact match
    if (t1 === t2) {
      return true;
    }

    // Partial match (one contains the other)
    if (t1.includes(t2) || t2.includes(t1)) {
      return true;
    }

    return false;
  }

  /**
   * Calculate text similarity between search text and pattern
   * @param searchText - Search query (lowercase)
   * @param pattern - Pattern to match against
   * @returns Similarity score (0-30)
   */
  private calculateTextSimilarity(searchText: string, pattern: APIPattern): number {
    const name = pattern.name.toLowerCase();
    const description = pattern.description.toLowerCase();

    let score = 0;

    // Exact name match: 30 points
    if (name === searchText) {
      return 30;
    }

    // Name contains search text: 20 points
    if (name.includes(searchText)) {
      score += 20;
    }

    // Description contains search text: 10 points
    if (description.includes(searchText)) {
      score += 10;
    }

    // Fuzzy word matching
    const searchWords = searchText.split(/\s+/);
    const nameWords = name.split(/\s+/);
    const descWords = description.split(/\s+/);

    // Word match in name: 2 points per word
    const nameWordMatches = searchWords.filter((word) =>
      nameWords.some((nw) => nw.includes(word) || word.includes(nw))
    );
    score += Math.min(nameWordMatches.length * 2, 10);

    // Word match in description: 1 point per word
    const descWordMatches = searchWords.filter((word) =>
      descWords.some((dw) => dw.includes(word) || word.includes(dw))
    );
    score += Math.min(descWordMatches.length, 5);

    return Math.min(score, 30);
  }

  /**
   * Calculate success rate for a pattern
   * @param pattern - Pattern to calculate success rate for
   * @returns Success rate (0.0 to 1.0)
   */
  private calculateSuccessRate(pattern: APIPattern): number {
    const total = pattern.metadata.successCount + pattern.metadata.failureCount;
    if (total === 0) {
      return 0.5; // Neutral score if never used
    }
    return pattern.metadata.successCount / total;
  }

  /**
   * Calculate overall quality score for a pattern
   * Used for ranking when there's no specific context
   * @param pattern - Pattern to score
   * @returns Quality score (0-100)
   */
  calculateQualityScore(pattern: APIPattern): number {
    const successRate = this.calculateSuccessRate(pattern);
    const usageCount = pattern.metadata.successCount + pattern.metadata.failureCount;

    // Success rate: 0-60 points
    const successScore = successRate * 60;

    // Usage frequency: 0-30 points (logarithmic scale)
    const usageScore = Math.min(Math.log10(usageCount + 1) * 10, 30);

    // Recency: 0-10 points (used in last 7 days gets full points)
    const lastUsed = new Date(pattern.metadata.lastUsed);
    const daysSinceUse = (Date.now() - lastUsed.getTime()) / (1000 * 60 * 60 * 24);
    const recencyScore = daysSinceUse < 7 ? 10 : Math.max(0, 10 - daysSinceUse / 30);

    return Math.floor(successScore + usageScore + recencyScore);
  }

  /**
   * Rank patterns by quality score
   * @param patterns - Patterns to rank
   * @param limit - Maximum number of results
   * @returns Patterns sorted by quality score
   */
  rankByQuality(patterns: APIPattern[], limit?: number): APIPattern[] {
    const scored = patterns.map((pattern) => ({
      pattern,
      score: this.calculateQualityScore(pattern),
    }));

    scored.sort((a, b) => b.score - a.score);

    const ranked = scored.map((s) => s.pattern);

    return limit ? ranked.slice(0, limit) : ranked;
  }

  /**
   * Filter patterns by query
   * @param patterns - Patterns to filter
   * @param query - Query filters
   * @returns Filtered patterns
   */
  filterByQuery(patterns: APIPattern[], query: PatternQuery): APIPattern[] {
    return patterns.filter((pattern) => {
      // Service filter
      if (query.service && pattern.service !== query.service) {
        return false;
      }

      // API type filter
      if (query.apiType && pattern.apiType !== query.apiType) {
        return false;
      }

      // Name filter (partial match, case-insensitive)
      if (query.name) {
        const searchName = query.name.toLowerCase();
        const patternName = pattern.name.toLowerCase();
        if (!patternName.includes(searchName)) {
          return false;
        }
      }

      // Tag filter (any tag matches)
      if (query.tags && query.tags.length > 0) {
        const hasMatchingTag = query.tags.some((queryTag) =>
          pattern.tags.some((patternTag) => this.tagsMatch(queryTag, patternTag))
        );
        if (!hasMatchingTag) {
          return false;
        }
      }

      return true;
    });
  }
}
