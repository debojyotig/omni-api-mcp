/**
 * IntentMatcher
 *
 * Matches user intent to filter patterns and use cases
 */

import {
  KnowledgeBase,
  FilterMatch,
  UseCaseMatch,
  FilterPattern,
  UseCase,
  IntentAnalysis,
} from './types.js';

export class IntentMatcher {
  private knowledgeBase: KnowledgeBase;
  private stopWords: Set<string>;

  constructor(knowledgeBase: KnowledgeBase) {
    this.knowledgeBase = knowledgeBase;
    this.stopWords = new Set([
      'the', 'a', 'an', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for',
      'of', 'with', 'by', 'from', 'as', 'is', 'was', 'are', 'were', 'been',
      'be', 'have', 'has', 'had', 'do', 'does', 'did', 'will', 'would', 'should',
      'could', 'may', 'might', 'must', 'can', 'find', 'get', 'show', 'see',
    ]);
  }

  /**
   * Match intent to filter patterns
   * Returns ranked list of matching filter patterns
   */
  matchFilterPatterns(intent: string): FilterMatch[] {
    const keywords = this.extractKeywords(intent);
    if (keywords.length === 0) {
      return [];
    }

    const matches: FilterMatch[] = [];

    // Iterate through all filter patterns
    for (const [name, pattern] of Object.entries(this.knowledgeBase.filterPatterns)) {
      const score = this.calculateFilterScore(keywords, name, pattern);

      if (score > 0) {
        matches.push({
          name,
          pattern,
          score,
          reason: this.getMatchReason(keywords, name, pattern),
        });
      }
    }

    // Sort by score (highest first)
    matches.sort((a, b) => b.score - a.score);

    return matches;
  }

  /**
   * Match intent to use cases
   * Returns ranked list of matching use cases
   */
  matchUseCases(intent: string): UseCaseMatch[] {
    const keywords = this.extractKeywords(intent);
    if (keywords.length === 0) {
      return [];
    }

    const matches: UseCaseMatch[] = [];

    // Iterate through all use cases
    for (const useCase of this.knowledgeBase.useCases) {
      const { score, matchedKeywords } = this.calculateUseCaseScore(keywords, useCase);

      if (score > 0) {
        matches.push({
          useCase,
          score,
          matchedKeywords,
        });
      }
    }

    // Sort by score (highest first)
    matches.sort((a, b) => b.score - a.score);

    return matches;
  }

  /**
   * Extract meaningful keywords from intent
   */
  extractKeywords(intent: string): string[] {
    if (!intent || intent.trim() === '') {
      return [];
    }

    // Convert to lowercase and split into words
    const words = intent
      .toLowerCase()
      .replace(/[^\w\s-]/g, ' ') // Replace punctuation with spaces
      .split(/\s+/)
      .filter((word) => word.length > 0);

    // Filter out stop words
    const keywords = words.filter((word) => !this.stopWords.has(word));

    // Remove duplicates
    return [...new Set(keywords)];
  }

  /**
   * Calculate relevance score for a filter pattern
   */
  private calculateFilterScore(
    keywords: string[],
    filterName: string,
    pattern: FilterPattern
  ): number {
    let score = 0;

    const searchableText = [
      filterName,
      pattern.category,
      pattern.description,
      pattern.syntax,
      ...pattern.examples.map((e) => e.description),
    ].join(' ').toLowerCase();

    // Check each keyword
    for (const keyword of keywords) {
      // Exact match in filter name (highest weight)
      if (filterName.toLowerCase().includes(keyword)) {
        score += 10;
      }

      // Match in category (high weight)
      if (pattern.category.toLowerCase().includes(keyword)) {
        score += 8;
      }

      // Match in description (medium weight)
      if (pattern.description.toLowerCase().includes(keyword)) {
        score += 5;
      }

      // Match in examples (lower weight)
      if (pattern.examples.some((e) => e.description.toLowerCase().includes(keyword))) {
        score += 3;
      }

      // Fuzzy match (lowest weight)
      if (searchableText.includes(keyword)) {
        score += 1;
      }
    }

    // Bonus for multiple keyword matches
    const matchedKeywordCount = keywords.filter((k) =>
      searchableText.includes(k)
    ).length;

    if (matchedKeywordCount > 1) {
      score += matchedKeywordCount * 2;
    }

    return score;
  }

  /**
   * Calculate relevance score for a use case
   */
  private calculateUseCaseScore(
    keywords: string[],
    useCase: UseCase
  ): { score: number; matchedKeywords: string[] } {
    let score = 0;
    const matchedKeywords: string[] = [];

    const searchableText = [
      useCase.name,
      useCase.category,
      useCase.description,
      useCase.scenario || '',
    ].join(' ').toLowerCase();

    // Check each keyword
    for (const keyword of keywords) {
      if (searchableText.includes(keyword)) {
        matchedKeywords.push(keyword);

        // Exact match in name (highest weight)
        if (useCase.name.toLowerCase().includes(keyword)) {
          score += 15;
        }

        // Match in category (high weight)
        if (useCase.category.toLowerCase().includes(keyword)) {
          score += 10;
        }

        // Match in description (medium weight)
        if (useCase.description.toLowerCase().includes(keyword)) {
          score += 5;
        }

        // Match in scenario
        if (useCase.scenario && useCase.scenario.toLowerCase().includes(keyword)) {
          score += 3;
        }
      }
    }

    // Bonus for multiple matches
    if (matchedKeywords.length > 1) {
      score += matchedKeywords.length * 3;
    }

    // Bonus for category match
    const categoryKeywords = ['error', 'performance', 'monitoring', 'deployment'];
    if (categoryKeywords.some((c) => keywords.includes(c) &&
      useCase.category.toLowerCase().includes(c))) {
      score += 5;
    }

    return { score, matchedKeywords };
  }

  /**
   * Get human-readable reason for match
   */
  private getMatchReason(
    keywords: string[],
    filterName: string,
    pattern: FilterPattern
  ): string {
    const matchedIn: string[] = [];

    if (keywords.some((k) => filterName.toLowerCase().includes(k))) {
      matchedIn.push('filter name');
    }

    if (keywords.some((k) => pattern.category.toLowerCase().includes(k))) {
      matchedIn.push('category');
    }

    if (keywords.some((k) => pattern.description.toLowerCase().includes(k))) {
      matchedIn.push('description');
    }

    if (matchedIn.length > 0) {
      return `Matched in: ${matchedIn.join(', ')}`;
    }

    return 'General match';
  }

  /**
   * Analyze intent to extract keywords, entities, and determine query type
   */
  analyzeIntent(intent: string): IntentAnalysis {
    const keywords = this.extractKeywords(intent);

    // Extract entities (service names, environments, etc.)
    const entities: Array<{ type: string; value: string }> = [];

    // Common service indicators
    const servicePattern = /service[:\s]+([a-zA-Z0-9\-_]+)/gi;
    let match;
    while ((match = servicePattern.exec(intent)) !== null) {
      entities.push({ type: 'service', value: match[1] });
    }

    // Environment indicators
    const environments = ['production', 'staging', 'development', 'prod', 'stg', 'dev'];
    for (const env of environments) {
      if (intent.toLowerCase().includes(env)) {
        entities.push({ type: 'environment', value: env });
      }
    }

    // Determine query type based on keywords
    let queryType: 'metrics' | 'apm' | 'logs' = 'apm'; // default

    const metricsKeywords = ['average', 'avg', 'sum', 'max', 'min', 'count', 'cpu', 'memory', 'disk', 'metric'];
    const apmKeywords = ['trace', 'span', 'request', 'latency', 'duration', 'error', 'status', 'code'];
    const logsKeywords = ['log', 'logs', 'message'];

    const metricsScore = keywords.filter(k => metricsKeywords.includes(k)).length;
    const apmScore = keywords.filter(k => apmKeywords.includes(k)).length;
    const logsScore = keywords.filter(k => logsKeywords.includes(k)).length;

    if (metricsScore > apmScore && metricsScore > logsScore) {
      queryType = 'metrics';
    } else if (logsScore > apmScore && logsScore > metricsScore) {
      queryType = 'logs';
    }

    // Determine category if possible
    let category: string | undefined;
    if (keywords.some(k => ['error', 'errors', 'exception', 'failure'].includes(k))) {
      category = 'error_monitoring';
    } else if (keywords.some(k => ['slow', 'latency', 'performance', 'duration'].includes(k))) {
      category = 'performance';
    } else if (keywords.some(k => ['deploy', 'deployment', 'release'].includes(k))) {
      category = 'deployment';
    }

    return {
      keywords,
      category,
      entities,
      queryType,
    };
  }
}
