/**
 * QuerySuggester
 *
 * Generates query suggestions from natural language intent and explains queries
 */

import { IntentMatcher } from './intent-matcher.js';
import { QueryParser } from './query-parser.js';
import {
  KnowledgeBase,
  QuerySuggestion,
  SuggestionOptions,
  QueryExplanation,
  FilterMatch,
  UseCaseMatch,
  IntentAnalysis,
} from './types.js';

export class QuerySuggester {
  private knowledgeBase: KnowledgeBase;
  private intentMatcher: IntentMatcher;
  private queryParser: QueryParser;

  constructor(knowledgeBase: KnowledgeBase) {
    this.knowledgeBase = knowledgeBase;
    this.intentMatcher = new IntentMatcher(knowledgeBase);
    this.queryParser = new QueryParser();
  }

  /**
   * Generate query suggestions from natural language intent
   */
  suggestQueries(intent: string, options?: SuggestionOptions): QuerySuggestion[] {
    if (!intent || intent.trim() === '') {
      return [];
    }

    const maxSuggestions = options?.maxSuggestions || 5;
    const minConfidence = options?.minConfidence || 0.3;
    const category = options?.category;

    // Match intent to filter patterns and use cases
    const filterMatches = this.intentMatcher.matchFilterPatterns(intent);
    const useCaseMatches = this.intentMatcher.matchUseCases(intent);

    const suggestions: QuerySuggestion[] = [];

    // Generate suggestions from use cases
    for (const match of useCaseMatches) {
      const suggestion = this.createSuggestionFromUseCase(match, filterMatches, options);
      if (suggestion && suggestion.confidence >= minConfidence) {
        if (!category || this.matchesCategory(suggestion, category)) {
          suggestions.push(suggestion);
        }
      }
    }

    // Generate suggestions from filter patterns (if no strong use case match)
    if (suggestions.length < maxSuggestions) {
      const filterSuggestions = this.createSuggestionsFromFilters(
        intent,
        filterMatches,
        options
      );

      for (const suggestion of filterSuggestions) {
        if (suggestion.confidence >= minConfidence) {
          if (!category || this.matchesCategory(suggestion, category)) {
            suggestions.push(suggestion);
          }
        }
      }
    }

    // Remove duplicates based on query
    const uniqueSuggestions = this.deduplicateSuggestions(suggestions);

    // Sort by confidence and rank
    uniqueSuggestions.sort((a, b) => b.confidence - a.confidence);

    // Assign ranks
    uniqueSuggestions.forEach((s, index) => {
      s.rank = index + 1;
    });

    return uniqueSuggestions.slice(0, maxSuggestions);
  }

  /**
   * Explain what a query does in plain English
   */
  explainQuery(query: string): QueryExplanation {
    const queryType = this.queryParser.detectQueryType(query);
    const explanation: QueryExplanation = {
      explanation: '',
      filters: [],
      scope: '',
      warnings: [],
    };

    if (queryType === 'metrics') {
      return this.explainMetricsQuery(query);
    } else {
      return this.explainApmQuery(query);
    }
  }

  /**
   * Create suggestion from use case match
   */
  private createSuggestionFromUseCase(
    match: UseCaseMatch,
    filterMatches: FilterMatch[],
    options?: SuggestionOptions
  ): QuerySuggestion | null {
    const useCase = match.useCase;

    // Build query from use case
    let query = '';
    if (useCase.query && useCase.query.filter) {
      query = useCase.query.filter;
    } else if (useCase.complete_request?.body?.data?.attributes?.filter?.query) {
      query = useCase.complete_request.body.data.attributes.filter.query;
    }

    if (!query) {
      return null;
    }

    // Calculate confidence based on match score
    const confidence = Math.min(match.score / 50, 1.0); // Normalize to 0-1

    // Determine endpoint
    const endpoint = useCase.endpoints && useCase.endpoints.length > 0
      ? useCase.endpoints[0]
      : 'search_spans';

    // Create suggestion
    const suggestion: QuerySuggestion = {
      rank: 0, // Will be assigned later
      query,
      explanation: useCase.description,
      filters_used: filterMatches.slice(0, 3), // Top 3 relevant filters
      endpoint,
      confidence,
      use_case_id: useCase.id,
    };

    // Add example request if requested
    if (options?.includeExamples && useCase.complete_request) {
      suggestion.example_request = useCase.complete_request.body;
    }

    return suggestion;
  }

  /**
   * Create suggestions from filter patterns
   */
  private createSuggestionsFromFilters(
    intent: string,
    filterMatches: FilterMatch[],
    options?: SuggestionOptions
  ): QuerySuggestion[] {
    const suggestions: QuerySuggestion[] = [];
    const keywords = this.intentMatcher.extractKeywords(intent);

    // Group filters by category
    const topFilters = filterMatches.slice(0, 5);

    if (topFilters.length === 0) {
      return suggestions;
    }

    // Build query from top filters
    const queryParts: string[] = [];
    const usedFilters: FilterMatch[] = [];

    for (const filter of topFilters) {
      // Extract a sample query from the filter's examples
      if (filter.pattern.examples && filter.pattern.examples.length > 0) {
        const example = filter.pattern.examples[0];
        queryParts.push(example.query);
        usedFilters.push(filter);

        // Stop after combining a few filters
        if (queryParts.length >= 3) {
          break;
        }
      }
    }

    // Combine query parts
    const query = queryParts.join(' ');

    // Enhance query with detected entities
    const enhancedQuery = this.enhanceQueryWithEntities(query, keywords);

    // Calculate confidence
    const confidence = Math.min(topFilters[0].score / 40, 0.9);

    // Determine endpoint based on filter category
    const endpoint = this.determineEndpoint(usedFilters);

    // Create explanation
    const explanation = this.createExplanation(usedFilters);

    const suggestion: QuerySuggestion = {
      rank: 0,
      query: enhancedQuery,
      explanation,
      filters_used: usedFilters,
      endpoint,
      confidence,
    };

    // Add example request if requested
    if (options?.includeExamples) {
      suggestion.example_request = this.createExampleRequest(enhancedQuery, endpoint);
    }

    suggestions.push(suggestion);

    return suggestions;
  }

  /**
   * Enhance query with entities from intent
   */
  private enhanceQueryWithEntities(query: string, keywords: string[]): string {
    let enhanced = query;

    // Look for service names
    if (keywords.includes('api')) {
      if (!enhanced.includes('service:')) {
        enhanced = `service:api ${enhanced}`.trim();
      }
    }

    // Look for environment
    const environments = ['production', 'prod', 'staging', 'dev'];
    for (const env of environments) {
      if (keywords.includes(env)) {
        if (!enhanced.includes('env:')) {
          const envValue = env === 'prod' ? 'production' : env;
          enhanced = `${enhanced} env:${envValue}`.trim();
          break;
        }
      }
    }

    // Also check for "errors" keyword and add error filter
    if (keywords.includes('errors') || keywords.includes('error')) {
      if (!enhanced.includes('status:') && !enhanced.includes('@http.status_code:')) {
        enhanced = `${enhanced} @http.status_code:>=500`.trim();
      }
    }

    return enhanced;
  }

  /**
   * Determine appropriate endpoint based on filters
   */
  private determineEndpoint(filters: FilterMatch[]): string {
    // Check filter categories
    for (const filter of filters) {
      if (filter.pattern.category === 'performance' ||
          filter.pattern.category === 'http' ||
          filter.pattern.category === 'database') {
        return 'search_spans';
      }
    }

    return 'search_spans'; // Default
  }

  /**
   * Create explanation from filters
   */
  private createExplanation(filters: FilterMatch[]): string {
    if (filters.length === 0) {
      return 'Query based on your request';
    }

    // Use filter names and descriptions
    const parts: string[] = [];

    for (const filter of filters.slice(0, 2)) {
      // Extract key terms from the filter name
      const name = filter.name.replace(/by_/g, '').replace(/_/g, ' ');
      parts.push(name);
    }

    if (parts.length > 0) {
      return `Filter for ${parts.join(' and ')}`;
    }

    return 'Query based on your request';
  }

  /**
   * Create example request body
   */
  private createExampleRequest(query: string, endpoint: string): any {
    return {
      data: {
        type: 'search_request',
        attributes: {
          filter: {
            from: 'now-1h',
            to: 'now',
            query,
          },
          page: {
            limit: 100,
          },
          sort: '-timestamp',
        },
      },
    };
  }

  /**
   * Explain metrics query
   */
  private explainMetricsQuery(query: string): QueryExplanation {
    const parsed = this.queryParser.parseMetricsQuery(query);

    const explanation: QueryExplanation = {
      explanation: '',
      filters: [],
      scope: '',
    };

    // Build explanation
    const parts: string[] = [];

    if (parsed.aggregation) {
      const aggName = this.getAggregationName(parsed.aggregation);
      parts.push(`Calculate ${aggName}`);
    }

    if (parsed.metric) {
      parts.push(`of metric "${parsed.metric}"`);
    }

    if (parsed.tagFilters && parsed.tagFilters.length > 0) {
      const tagDesc = parsed.tagFilters
        .map((t) => `${t.key}=${t.value}`)
        .join(', ');
      parts.push(`filtered by {${tagDesc}}`);

      parsed.tagFilters.forEach((tag) => {
        explanation.filters.push({
          type: 'tag',
          name: tag.key,
          value: tag.value,
        });
      });
    }

    explanation.explanation = parts.join(' ');
    explanation.scope = `Returns time series data for the specified metric`;

    return explanation;
  }

  /**
   * Explain APM query
   */
  private explainApmQuery(query: string): QueryExplanation {
    const parsed = this.queryParser.parseApmQuery(query);

    const explanation: QueryExplanation = {
      explanation: '',
      filters: [],
      scope: '',
      warnings: [],
    };

    if (parsed.attributes.length === 0) {
      explanation.explanation = 'No filters specified';
      explanation.scope = 'Returns all traces';
      explanation.warnings = ['Query without filters may return too much data'];
      return explanation;
    }

    // Build explanation
    const parts: string[] = [];

    parsed.attributes.forEach((attr, index) => {
      const type = attr.isCustom ? 'custom_attribute' : this.getAttributeType(attr.name);

      explanation.filters.push({
        type,
        name: attr.name,
        operator: attr.operator,
        value: attr.value,
      });

      const operatorText = this.getOperatorText(attr.operator);
      parts.push(`${attr.name} ${operatorText} ${attr.value}`);
    });

    explanation.explanation = `Filter for ${parts.join(' AND ')}`;
    explanation.scope = `Returns APM traces matching the specified criteria`;

    // Estimate volume
    if (parsed.attributes.length === 1) {
      explanation.estimated_volume = 'Medium to High';
    } else if (parsed.attributes.length >= 3) {
      explanation.estimated_volume = 'Low to Medium';
    } else {
      explanation.estimated_volume = 'Medium';
    }

    // Check for wildcard
    if (query.includes('*') && query.trim() === '*') {
      explanation.warnings = ['Wildcard query will return all data - use with caution'];
    }

    return explanation;
  }

  /**
   * Get human-readable aggregation name
   */
  private getAggregationName(agg: string): string {
    const names: Record<string, string> = {
      avg: 'average',
      sum: 'sum',
      max: 'maximum',
      min: 'minimum',
      count: 'count',
      p50: '50th percentile',
      p75: '75th percentile',
      p90: '90th percentile',
      p95: '95th percentile',
      p99: '99th percentile',
    };

    return names[agg] || agg;
  }

  /**
   * Get attribute type
   */
  private getAttributeType(name: string): string {
    const reserved = ['service', 'env', 'resource_name', 'operation_name', 'status'];
    return reserved.includes(name) ? name : 'attribute';
  }

  /**
   * Get human-readable operator text
   */
  private getOperatorText(operator: string): string {
    const operators: Record<string, string> = {
      ':': 'equals',
      ':>': 'greater than',
      ':<': 'less than',
      ':>=': 'greater than or equal to',
      ':<=': 'less than or equal to',
      ':!=': 'not equal to',
    };

    return operators[operator] || operator;
  }

  /**
   * Check if suggestion matches category
   */
  private matchesCategory(suggestion: QuerySuggestion, category: string): boolean {
    return suggestion.filters_used.some((f) =>
      f.pattern.category.toLowerCase() === category.toLowerCase()
    );
  }

  /**
   * Remove duplicate suggestions
   */
  private deduplicateSuggestions(suggestions: QuerySuggestion[]): QuerySuggestion[] {
    const seen = new Set<string>();
    const unique: QuerySuggestion[] = [];

    for (const suggestion of suggestions) {
      if (!seen.has(suggestion.query)) {
        seen.add(suggestion.query);
        unique.push(suggestion);
      }
    }

    return unique;
  }

  /**
   * Analyze intent to extract keywords, entities, and determine query type
   */
  analyzeIntent(intent: string): IntentAnalysis {
    return this.intentMatcher.analyzeIntent(intent);
  }
}
