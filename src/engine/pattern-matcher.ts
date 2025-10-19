/**
 * PatternMatcher - Pattern similarity and matching logic using Fuse.js
 * Provides fuzzy matching, similarity scoring, and pattern ranking
 *
 * Refactored to use Fuse.js (65k+ GitHub stars) instead of custom fuzzy matching
 * Benefits: Battle-tested, better performance, reduced maintenance
 */

import Fuse from 'fuse.js';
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
 * PatternMatcher class using Fuse.js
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
    if (patterns.length === 0) {
      return [];
    }

    // Custom scoring approach: filter first, then score
    const scored: ScoredPattern[] = [];

    for (const pattern of patterns) {
      const result = this.scorePattern(pattern, context);
      if (result.score > 0) {
        scored.push(result);
      }
    }

    // Sort by score descending
    scored.sort((a, b) => b.score - a.score);

    // Return top N
    return scored.slice(0, limit);
  }

  /**
   * Score a single pattern against the context
   * Uses weighted scoring system aligned with Fuse.js weights
   * @param pattern - Pattern to score
   * @param context - Matching context
   * @returns Scored pattern with match reasons
   */
  private scorePattern(pattern: APIPattern, context: MatchContext): ScoredPattern {
    let score = 0;
    const matchReasons: string[] = [];
    let hasExplicitMatch = false;

    // Exact service match: 40 points (40% weight in Fuse.js)
    if (context.service) {
      if (pattern.service === context.service) {
        score += 40;
        matchReasons.push(`Service match: ${pattern.service}`);
        hasExplicitMatch = true;
      }
    }

    // Exact API type match: 20 points (20% weight in Fuse.js)
    if (context.apiType) {
      if (pattern.apiType === context.apiType) {
        score += 20;
        matchReasons.push(`API type match: ${pattern.apiType}`);
        hasExplicitMatch = true;
      }
    }

    // Tag matching using Fuse.js: max 15 points (15% weight in Fuse.js)
    if (context.tags && context.tags.length > 0 && pattern.tags.length > 0) {
      const tagScore = this.calculateTagScore(pattern.tags, context.tags);
      if (tagScore > 0) {
        score += tagScore;
        const matchingTags = this.getMatchingTags(pattern.tags, context.tags);
        matchReasons.push(`Tag matches: ${matchingTags.join(', ')}`);
        hasExplicitMatch = true;
      }
    }

    // Text search using Fuse.js: max 25 points (25% weight: name 15% + description 10%)
    if (context.searchText) {
      const textScore = this.calculateTextScore(pattern, context.searchText);
      if (textScore > 0) {
        score += textScore;
        matchReasons.push(`Text similarity: ${textScore.toFixed(0)}%`);
        hasExplicitMatch = true;
      }
    }

    // Success rate bonus: 0-10 points (only if pattern matched criteria)
    const hasAnyCriteria = context.service || context.apiType || context.tags?.length || context.searchText;

    if (!hasAnyCriteria || hasExplicitMatch) {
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
   * Calculate tag match score using Fuse.js fuzzy matching
   * @param patternTags - Tags from the pattern
   * @param searchTags - Tags from the search context
   * @returns Tag score (0-15)
   */
  private calculateTagScore(patternTags: string[], searchTags: string[]): number {
    // Configure Fuse.js for tag matching
    const fuse = new Fuse(patternTags, {
      threshold: 0.4, // 0 = perfect match, 1 = match anything
      includeScore: true,
      ignoreLocation: true,
    });

    let matchCount = 0;
    let totalScore = 0;

    for (const searchTag of searchTags) {
      const results = fuse.search(searchTag);
      if (results.length > 0 && results[0].score !== undefined) {
        matchCount++;
        // Convert Fuse.js score (0=perfect, 1=worst) to our score (higher is better)
        // A score of 0 (perfect) should give full points, 0.4 (threshold) should give minimal
        const fuseScore = results[0].score;
        const matchQuality = 1 - (fuseScore / 0.4); // 0 at threshold, 1 at perfect match
        totalScore += matchQuality;
      }
    }

    if (matchCount === 0) {
      return 0;
    }

    // Average match quality * 5 points per match, max 15 points
    const avgQuality = totalScore / matchCount;
    const score = Math.min(matchCount * 5 * avgQuality, 15);
    return Math.floor(score);
  }

  /**
   * Get matching tags for match reasons
   * @param patternTags - Tags from the pattern
   * @param searchTags - Tags from the search context
   * @returns List of matching tags
   */
  private getMatchingTags(patternTags: string[], searchTags: string[]): string[] {
    const fuse = new Fuse(patternTags, {
      threshold: 0.4,
      ignoreLocation: true,
    });

    const matches: string[] = [];
    for (const searchTag of searchTags) {
      const results = fuse.search(searchTag);
      if (results.length > 0) {
        matches.push(results[0].item);
      }
    }

    return matches;
  }

  /**
   * Calculate text similarity score using Fuse.js
   * Searches in both name and description
   * @param pattern - Pattern to match against
   * @param searchText - Search text
   * @returns Text score (0-25)
   */
  private calculateTextScore(pattern: APIPattern, searchText: string): number {
    // Configure Fuse.js for text matching
    // Weight: name 60% (15/25), description 40% (10/25)
    const fuse = new Fuse([pattern], {
      keys: [
        { name: 'name', weight: 0.6 },
        { name: 'description', weight: 0.4 },
      ],
      threshold: 0.5, // More lenient for text search
      includeScore: true,
      ignoreLocation: true,
      useExtendedSearch: false,
    });

    const results = fuse.search(searchText);

    if (results.length === 0 || results[0].score === undefined) {
      return 0;
    }

    // Convert Fuse.js score to our 0-25 scale
    // Fuse score: 0 = perfect match, 0.5 = threshold match
    const fuseScore = results[0].score;
    const matchQuality = 1 - (fuseScore / 0.5); // 0 at threshold, 1 at perfect
    const score = matchQuality * 25;

    return Math.floor(score);
  }

  /**
   * Check if two tags match (exact or partial)
   * Used by filterByQuery for compatibility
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

    // Fuzzy match using Fuse.js
    const fuse = new Fuse([t2], {
      threshold: 0.4,
      ignoreLocation: true,
    });

    const results = fuse.search(t1);
    return results.length > 0;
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
