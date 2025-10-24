/**
 * Response Size Manager
 *
 * Predicts API response sizes before making calls to prevent crashes from oversized responses.
 * Uses historical data, parametric analysis, and heuristics to estimate token counts.
 *
 * @module safety/response-size-manager
 */

import { EventEmitter } from 'events';

/**
 * API request structure for size estimation
 */
export interface ApiRequest {
  service: string;
  method: string;
  path: string;
  queryParams?: Record<string, any>;
  body?: any;
  pathParams?: Record<string, any>;
}

/**
 * Suggestion for optimizing API requests
 */
export interface OptimizationSuggestion {
  parameter: string;
  currentValue: any;
  suggestedValue: any;
  reason: string;
}

/**
 * Size estimation result
 */
export interface SizeEstimate {
  estimatedTokens: number;
  confidence: number; // 0.0 to 1.0
  recommendation: 'proceed' | 'reduce' | 'aggregate' | 'abort';
  suggestedChanges?: OptimizationSuggestion[];
}

/**
 * Statistics for an endpoint
 */
export interface EndpointStats {
  avg: number;
  max: number;
  count: number;
}

/**
 * Historical size data for an endpoint
 */
interface HistoricalData {
  sizes: number[];
  lastUpdated: number;
}

/**
 * ResponseSizeManager
 *
 * Intelligent response size prediction and optimization system.
 *
 * Features:
 * - Historical learning from past API calls
 * - Parametric analysis (limit, time range)
 * - Heuristic rules by endpoint type
 * - Automatic optimization suggestions
 * - Event emission for tracking
 *
 * Example:
 * ```typescript
 * const manager = new ResponseSizeManager();
 *
 * const estimate = manager.estimateResponseSize({
 *   service: 'datadog',
 *   method: 'POST',
 *   path: '/api/v2/spans/events/search',
 *   body: { page: { limit: 100 } }
 * });
 *
 * if (estimate.recommendation === 'abort') {
 *   console.log('Response too large:', estimate.estimatedTokens);
 * }
 * ```
 */
export class ResponseSizeManager extends EventEmitter {
  private readonly TOKEN_LIMIT = 25000;
  private readonly CHARS_PER_TOKEN = 4;

  // Estimation weights
  private readonly HISTORICAL_WEIGHT = 0.5;
  private readonly PARAMETRIC_WEIGHT = 0.3;
  private readonly HEURISTIC_WEIGHT = 0.2;

  // Historical data storage (in-memory)
  private history: Map<string, HistoricalData>;

  // Max historical entries per endpoint
  private readonly MAX_HISTORY_SIZE = 10;

  // Common limit parameter names
  private readonly LIMIT_PARAMS = ['limit', 'pageSize', 'per_page', 'count', 'maxResults'];

  constructor() {
    super();
    this.history = new Map();
  }

  /**
   * Estimate response size for an API request
   *
   * Combines three estimation strategies:
   * 1. Historical: Average from past calls (50% weight)
   * 2. Parametric: Analysis of limit/time parameters (30% weight)
   * 3. Heuristic: Endpoint-based rules (20% weight)
   *
   * @param request - API request to estimate
   * @returns Size estimate with recommendation
   */
  estimateResponseSize(request: ApiRequest): SizeEstimate {
    const historicalEstimate = this.getHistoricalEstimate(request);
    const parametricEstimate = this.getParametricEstimate(request);
    const heuristicEstimate = this.getHeuristicEstimate(request);

    // Calculate weighted average
    const estimates: Array<{ value: number; weight: number }> = [];

    if (historicalEstimate > 0) {
      estimates.push({ value: historicalEstimate, weight: this.HISTORICAL_WEIGHT });
    }

    if (parametricEstimate > 0) {
      estimates.push({ value: parametricEstimate, weight: this.PARAMETRIC_WEIGHT });
    }

    if (heuristicEstimate > 0) {
      estimates.push({ value: heuristicEstimate, weight: this.HEURISTIC_WEIGHT });
    }

    // Normalize weights if not all strategies available
    const totalWeight = estimates.reduce((sum, e) => sum + e.weight, 0);
    const normalizedEstimates = estimates.map(e => ({
      value: e.value,
      weight: e.weight / totalWeight
    }));

    const estimatedTokens = normalizedEstimates.reduce(
      (sum, e) => sum + (e.value * e.weight),
      0
    );

    const confidence = this.calculateConfidence(
      historicalEstimate,
      parametricEstimate,
      heuristicEstimate,
      request
    );

    const recommendation = this.getRecommendation(estimatedTokens);
    const suggestedChanges = this.generateOptimizations(request, estimatedTokens);

    const estimate: SizeEstimate = {
      estimatedTokens: Math.round(estimatedTokens),
      confidence,
      recommendation,
      suggestedChanges: suggestedChanges.length > 0 ? suggestedChanges : undefined
    };

    // Emit event if optimization suggested
    if (recommendation !== 'proceed') {
      this.emit('optimization-suggested', { request, estimate });
    }

    return estimate;
  }

  /**
   * Track actual response size for learning
   *
   * @param request - API request that was made
   * @param actualTokens - Actual token count in response
   */
  trackActualSize(request: ApiRequest, actualTokens: number): void {
    const key = this.getEndpointKey(request);

    let data = this.history.get(key);

    if (!data) {
      data = { sizes: [], lastUpdated: Date.now() };
      this.history.set(key, data);
    }

    data.sizes.push(actualTokens);
    data.lastUpdated = Date.now();

    // Limit history size (keep most recent)
    if (data.sizes.length > this.MAX_HISTORY_SIZE) {
      data.sizes = data.sizes.slice(-this.MAX_HISTORY_SIZE);
    }

    this.emit('size-tracked', { key, actualTokens });
  }

  /**
   * Get statistics for all tracked endpoints
   *
   * @returns Map of endpoint key to statistics
   */
  getStatistics(): Map<string, EndpointStats> {
    const stats = new Map<string, EndpointStats>();

    for (const [key, data] of this.history.entries()) {
      if (data.sizes.length > 0) {
        const avg = data.sizes.reduce((sum, s) => sum + s, 0) / data.sizes.length;
        const max = Math.max(...data.sizes);

        stats.set(key, {
          avg: Math.round(avg),
          max,
          count: data.sizes.length
        });
      }
    }

    return stats;
  }

  /**
   * Get historical estimate based on past calls
   */
  private getHistoricalEstimate(request: ApiRequest): number {
    const key = this.getEndpointKey(request);
    const data = this.history.get(key);

    if (!data || data.sizes.length === 0) {
      return 0;
    }

    // Return average of historical sizes
    return data.sizes.reduce((sum, s) => sum + s, 0) / data.sizes.length;
  }

  /**
   * Get parametric estimate based on request parameters
   */
  private getParametricEstimate(request: ApiRequest): number {
    let estimate = 100; // Base estimate

    // Check for limit parameters
    const limit = this.extractLimitParameter(request);
    if (limit > 0) {
      estimate += limit * 200; // 200 tokens per item estimate
    }

    // Check for time range
    const timeRangeHours = this.extractTimeRangeHours(request);
    if (timeRangeHours > 0) {
      estimate += timeRangeHours * 1000; // 1000 tokens per hour estimate
    }

    // Check for field count (if selecting specific fields)
    const fieldCount = this.extractFieldCount(request);
    if (fieldCount > 0) {
      estimate += (fieldCount / 5) * 100; // Adjust for field count
    }

    return estimate;
  }

  /**
   * Get heuristic estimate based on endpoint patterns
   */
  private getHeuristicEstimate(request: ApiRequest): number {
    const path = request.path.toLowerCase();

    // Search or events endpoints - typically large
    if (path.includes('search') || path.includes('events')) {
      return 15000;
    }

    // Aggregate or analytics endpoints - typically small
    if (path.includes('aggregate') || path.includes('analytics')) {
      return 2000;
    }

    // List endpoints - medium size
    if (path.includes('list') || path.match(/\/[a-z]+s$/)) {
      return 8000;
    }

    // Single resource (has ID in path) - small
    if (path.match(/\/[a-z]+\/[\w-]+$/)) {
      return 500;
    }

    // Default estimate
    return 5000;
  }

  /**
   * Calculate confidence score based on available data
   */
  private calculateConfidence(
    historicalEstimate: number,
    parametricEstimate: number,
    heuristicEstimate: number,
    request: ApiRequest
  ): number {
    let confidence = 0;

    // Higher confidence with historical data
    const key = this.getEndpointKey(request);
    const data = this.history.get(key);
    if (data && data.sizes.length > 0) {
      confidence += 0.3 + (Math.min(data.sizes.length, 10) / 10) * 0.3; // 0.3 to 0.6
    }

    // Confidence from parametric analysis
    if (parametricEstimate > 0) {
      confidence += 0.2;
    }

    // Base confidence from heuristic
    if (heuristicEstimate > 0) {
      confidence += 0.2;
    }

    return Math.min(confidence, 1.0);
  }

  /**
   * Get recommendation based on estimated size
   */
  private getRecommendation(estimatedTokens: number): 'proceed' | 'reduce' | 'aggregate' | 'abort' {
    if (estimatedTokens > this.TOKEN_LIMIT) {
      return 'abort';
    }

    if (estimatedTokens > this.TOKEN_LIMIT * 0.8) {
      return 'reduce';
    }

    if (estimatedTokens > this.TOKEN_LIMIT * 0.6) {
      return 'aggregate';
    }

    return 'proceed';
  }

  /**
   * Generate optimization suggestions
   */
  private generateOptimizations(request: ApiRequest, estimatedTokens: number): OptimizationSuggestion[] {
    const suggestions: OptimizationSuggestion[] = [];

    // Suggest reducing limit
    const limit = this.extractLimitParameter(request);
    if (limit > 20) {
      suggestions.push({
        parameter: this.findLimitParameterName(request) || 'limit',
        currentValue: limit,
        suggestedValue: Math.min(20, Math.floor(limit / 2)),
        reason: 'Reduce page size to decrease response size'
      });
    }

    // Suggest narrowing time range
    const timeRangeHours = this.extractTimeRangeHours(request);
    if (timeRangeHours > 4) {
      suggestions.push({
        parameter: 'timeRange',
        currentValue: `${timeRangeHours} hours`,
        suggestedValue: '1 hour',
        reason: 'Narrow time window to reduce data volume'
      });
    }

    // Suggest using aggregation endpoint if search endpoint
    if (request.path.toLowerCase().includes('search') && estimatedTokens > 15000) {
      const aggregatePath = request.path.replace(/search/i, 'aggregate');
      suggestions.push({
        parameter: 'approach',
        currentValue: 'search endpoint',
        suggestedValue: `use ${aggregatePath} instead`,
        reason: 'Response would exceed safe limit; use aggregation for summarized data'
      });
    }

    return suggestions;
  }

  /**
   * Extract limit parameter value from request
   */
  private extractLimitParameter(request: ApiRequest): number {
    // Check query params
    if (request.queryParams) {
      for (const paramName of this.LIMIT_PARAMS) {
        const value = request.queryParams[paramName];
        if (typeof value === 'number' && value > 0) {
          return value;
        }
      }
    }

    // Check body (for POST requests)
    if (request.body) {
      // Check common locations in body
      if (request.body.page?.limit) {
        return request.body.page.limit;
      }

      if (request.body.options?.limit) {
        return request.body.options.limit;
      }

      for (const paramName of this.LIMIT_PARAMS) {
        const value = request.body[paramName];
        if (typeof value === 'number' && value > 0) {
          return value;
        }
      }
    }

    return 0;
  }

  /**
   * Find which limit parameter name is being used
   */
  private findLimitParameterName(request: ApiRequest): string | null {
    if (request.queryParams) {
      for (const paramName of this.LIMIT_PARAMS) {
        if (request.queryParams[paramName] !== undefined) {
          return paramName;
        }
      }
    }

    if (request.body) {
      if (request.body.page?.limit !== undefined) {
        return 'page.limit';
      }

      for (const paramName of this.LIMIT_PARAMS) {
        if (request.body[paramName] !== undefined) {
          return paramName;
        }
      }
    }

    return null;
  }

  /**
   * Extract time range in hours from request
   */
  private extractTimeRangeHours(request: ApiRequest): number {
    let from: number | undefined;
    let to: number | undefined;

    // Check body for time range
    if (request.body?.filter) {
      from = request.body.filter.from;
      to = request.body.filter.to;
    }

    // Check query params
    if (request.queryParams) {
      from = from || request.queryParams.from || request.queryParams.start;
      to = to || request.queryParams.to || request.queryParams.end;
    }

    // Validate timestamps
    if (typeof from !== 'number' || typeof to !== 'number') {
      return 0;
    }

    const rangeMs = Math.abs(to - from);
    const rangeHours = rangeMs / (1000 * 60 * 60);

    return rangeHours;
  }

  /**
   * Extract field count from request
   */
  private extractFieldCount(request: ApiRequest): number {
    // Check for field selection in query
    if (request.queryParams?.fields) {
      const fields = request.queryParams.fields;
      if (Array.isArray(fields)) {
        return fields.length;
      }
      if (typeof fields === 'string') {
        return fields.split(',').length;
      }
    }

    // Check body for field selection
    if (request.body?.fields) {
      if (Array.isArray(request.body.fields)) {
        return request.body.fields.length;
      }
    }

    return 0;
  }

  /**
   * Generate unique key for endpoint
   */
  private getEndpointKey(request: ApiRequest): string {
    // Normalize path (remove IDs)
    const normalizedPath = request.path.replace(/\/[\w-]{20,}/g, '/:id');
    return `${request.service}:${request.method}:${normalizedPath}`;
  }
}
