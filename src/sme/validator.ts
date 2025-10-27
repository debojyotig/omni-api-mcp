/**
 * QueryValidator
 *
 * Validates queries against knowledge base rules and provides auto-corrections
 */

import { QueryParser } from './query-parser.js';
import {
  KnowledgeBase,
  ValidationResult,
  ValidationError,
  QueryLanguage,
} from './types.js';

export interface ValidationOptions {
  strict?: boolean;
}

export class QueryValidator {
  private parser: QueryParser;
  private knowledgeBase: KnowledgeBase;

  constructor(knowledgeBase: KnowledgeBase) {
    this.parser = new QueryParser();
    this.knowledgeBase = knowledgeBase;
  }

  /**
   * Validate a metrics query
   */
  validateMetricsQuery(
    query: string,
    options?: ValidationOptions
  ): ValidationResult {
    const result: ValidationResult = {
      valid: true,
      errors: [],
      warnings: [],
      queryType: 'metrics',
    };

    if (!query || query.trim() === '') {
      result.valid = false;
      result.errors.push({
        field: 'query',
        error: 'Query cannot be empty',
        suggestion: 'Provide a valid metrics query like "avg:system.cpu.user{*}"',
        severity: 'critical',
      });
      return result;
    }

    // Parse the query
    const parsed = this.parser.parseMetricsQuery(query);

    // Get metrics query language from knowledge base
    const metricsQL = this.knowledgeBase.queryLanguages['metrics'];
    if (!metricsQL) {
      // Can't validate without query language spec
      return result;
    }

    let correctedQuery = query;

    // Validate aggregation function
    if (parsed.aggregation) {
      if (!this.isValidAggregation(parsed.aggregation)) {
        result.valid = false;
        const suggestions = this.suggestAggregation(parsed.aggregation);
        result.errors.push({
          field: 'aggregation',
          error: `Invalid aggregation function: ${parsed.aggregation}`,
          suggestion: suggestions.length > 0
            ? `Did you mean: ${suggestions.join(', ')}?`
            : 'Use valid aggregation functions like: avg, sum, max, min, count',
          severity: 'critical',
        });
      }
    }

    // Validate tag syntax
    const tagValidation = this.validateTagSyntax(query);
    if (!tagValidation.valid) {
      result.valid = false;
      result.errors.push(...tagValidation.errors);
      if (tagValidation.correctedQuery) {
        correctedQuery = tagValidation.correctedQuery;
      }
    }

    // Check for common syntax errors
    if (!query.includes(':') || query.indexOf(':') === 0) {
      result.valid = false;
      result.errors.push({
        field: 'syntax',
        error: 'Missing colon separator between aggregation and metric',
        suggestion: 'Format should be "aggregation:metric{tags}"',
        severity: 'critical',
      });
    }

    if (result.errors.length === 0 && correctedQuery !== query) {
      result.correctedQuery = correctedQuery;
    } else if (result.errors.length > 0) {
      result.correctedQuery = correctedQuery !== query ? correctedQuery : undefined;
    }

    return result;
  }

  /**
   * Validate an APM/trace query
   */
  validateApmQuery(
    query: string,
    options?: ValidationOptions
  ): ValidationResult {
    const result: ValidationResult = {
      valid: true,
      errors: [],
      warnings: [],
      queryType: 'apm',
    };

    if (!query || query.trim() === '') {
      result.valid = false;
      result.errors.push({
        field: 'query',
        error: 'Query cannot be empty',
        suggestion: 'Provide a valid APM query like "service:api @http.status_code:500"',
        severity: 'critical',
      });
      return result;
    }

    let correctedQuery = query;

    // Parse the query
    const parsed = this.parser.parseApmQuery(query);

    // Check for common errors - order matters!
    // First fix operators so we can then check for missing @ prefix

    // 1. Invalid operators (= instead of :)
    const operatorErrors = this.checkInvalidOperators(correctedQuery);
    if (operatorErrors.length > 0) {
      result.valid = false;
      result.errors.push(...operatorErrors);
      correctedQuery = this.fixInvalidOperators(correctedQuery);
    }

    // 2. Invalid comparison operators (=> instead of :>=)
    const comparisonErrors = this.checkInvalidComparisonOperators(correctedQuery);
    if (comparisonErrors.length > 0) {
      result.valid = false;
      result.errors.push(...comparisonErrors);
      correctedQuery = this.fixComparisonOperators(correctedQuery);
    }

    // 3. Now check for missing @ prefix (after operators are fixed)
    const missingAtErrors = this.checkMissingAtPrefix(correctedQuery);
    if (missingAtErrors.length > 0) {
      result.valid = false;
      result.errors.push(...missingAtErrors);
      correctedQuery = this.addMissingAtPrefix(correctedQuery);
    }

    // 4. Using @ prefix on reserved attributes
    const reservedWithAt = this.checkReservedWithAt(correctedQuery);
    if (reservedWithAt.length > 0) {
      result.valid = false; // This is an error, not just a warning
      result.warnings.push(...reservedWithAt);
      correctedQuery = this.removeAtFromReserved(correctedQuery);
    }

    // 5. Explicit AND operator (should be implicit)
    if (correctedQuery.includes(' AND ') && !correctedQuery.includes('(')) {
      result.valid = false;
      result.warnings.push({
        field: 'boolean_operator',
        error: 'Explicit AND operator is unnecessary',
        suggestion: 'Use space-separated attributes for implicit AND: "service:api env:prod"',
        severity: 'info',
      });
      correctedQuery = correctedQuery.replace(/ AND /g, ' ');
    }

    // Validate attributes against knowledge base
    const apmQL = this.knowledgeBase.queryLanguages['apm_traces'];
    if (apmQL && parsed.attributes) {
      parsed.attributes.forEach((attr) => {
        // Check if reserved attribute
        const isReserved = this.isReservedAttribute(attr.name);

        if (!isReserved && !attr.isCustom) {
          // Should have @ prefix
          result.valid = false;
        }
      });
    }

    if (result.errors.length === 0 && result.warnings.length === 0 && correctedQuery !== query) {
      result.correctedQuery = correctedQuery;
    } else if (result.errors.length > 0 || result.warnings.length > 0) {
      result.correctedQuery = correctedQuery !== query ? correctedQuery : undefined;
    }

    return result;
  }

  /**
   * Check if aggregation function is valid
   */
  isValidAggregation(agg: string): boolean {
    const metricsQL = this.knowledgeBase.queryLanguages['metrics'];
    if (!metricsQL || !metricsQL.aggregation_functions) {
      return true; // Can't validate without spec
    }

    const validAggs = metricsQL.aggregation_functions.map((f) => f.name);
    return validAggs.includes(agg);
  }

  /**
   * Check if attribute is a reserved attribute
   */
  isReservedAttribute(attrName: string): boolean {
    const apmQL = this.knowledgeBase.queryLanguages['apm_traces'];
    if (!apmQL || !apmQL.reserved_attributes) {
      return false;
    }

    return apmQL.reserved_attributes.some((attr) => attr.name === attrName);
  }

  /**
   * Suggest aggregation functions based on input
   */
  suggestAggregation(input: string): string[] {
    const metricsQL = this.knowledgeBase.queryLanguages['metrics'];
    if (!metricsQL || !metricsQL.aggregation_functions) {
      return [];
    }

    const validAggs = metricsQL.aggregation_functions.map((f) => f.name);
    const inputLower = input.toLowerCase();

    // Simple fuzzy matching with multiple strategies
    const suggestions = validAggs.filter((agg) => {
      const aggLower = agg.toLowerCase();
      return (
        aggLower.includes(inputLower) ||
        inputLower.includes(aggLower) ||
        this.levenshteinDistance(aggLower, inputLower) <= 3 ||
        // Check if input starts with agg (e.g., "average" starts with "ave")
        inputLower.startsWith(aggLower.substring(0, 2))
      );
    });

    return suggestions.slice(0, 3);
  }

  /**
   * Validate tag syntax
   */
  private validateTagSyntax(query: string): {
    valid: boolean;
    errors: ValidationError[];
    correctedQuery?: string;
  } {
    const result = {
      valid: true,
      errors: [] as ValidationError[],
      correctedQuery: query,
    };

    // Check for semicolon instead of comma
    if (query.includes(';')) {
      result.valid = false;
      result.errors.push({
        field: 'tag_syntax',
        error: 'Invalid tag separator: semicolon (;) used instead of comma (,)',
        suggestion: 'Use comma to separate tags: {env:prod,service:api}',
        severity: 'critical',
      });
      result.correctedQuery = query.replace(/;/g, ',');
    }

    return result;
  }

  /**
   * Check for missing @ prefix on custom attributes
   */
  private checkMissingAtPrefix(query: string): ValidationError[] {
    const errors: ValidationError[] = [];
    const knownCustomAttrs = [
      'http.status_code',
      'http.method',
      'http.url',
      'duration',
      'peer.db.system',
      'peer.db.name',
    ];

    knownCustomAttrs.forEach((attr) => {
      const regex = new RegExp(`(?<!@)\\b${attr.replace(/\./g, '\\.')}:`, 'g');
      if (regex.test(query)) {
        errors.push({
          field: 'attribute',
          error: `Missing @ prefix for custom attribute: ${attr}`,
          suggestion: `Custom attributes must be prefixed with @: @${attr}`,
          correctedValue: `@${attr}`,
          severity: 'critical',
        });
      }
    });

    return errors;
  }

  /**
   * Add missing @ prefix to custom attributes
   */
  private addMissingAtPrefix(query: string): string {
    let corrected = query;
    const knownCustomAttrs = [
      'http.status_code',
      'http.method',
      'http.url',
      'duration',
      'peer.db.system',
      'peer.db.name',
    ];

    knownCustomAttrs.forEach((attr) => {
      const regex = new RegExp(`(?<!@)\\b${attr.replace(/\./g, '\\.')}:`, 'g');
      corrected = corrected.replace(regex, `@${attr}:`);
    });

    return corrected;
  }

  /**
   * Check for @ prefix on reserved attributes
   */
  private checkReservedWithAt(query: string): ValidationError[] {
    const warnings: ValidationError[] = [];
    const reservedAttrs = ['service', 'env', 'resource_name', 'operation_name', 'status'];

    reservedAttrs.forEach((attr) => {
      if (query.includes(`@${attr}:`)) {
        warnings.push({
          field: 'attribute',
          error: `Reserved attribute should not have @ prefix: ${attr}`,
          suggestion: `Remove @ prefix: use "${attr}:" instead of "@${attr}:"`,
          correctedValue: attr,
          severity: 'warning',
        });
      }
    });

    return warnings;
  }

  /**
   * Remove @ prefix from reserved attributes
   */
  private removeAtFromReserved(query: string): string {
    let corrected = query;
    const reservedAttrs = ['service', 'env', 'resource_name', 'operation_name', 'status'];

    reservedAttrs.forEach((attr) => {
      corrected = corrected.replace(new RegExp(`@${attr}:`, 'g'), `${attr}:`);
    });

    return corrected;
  }

  /**
   * Check for invalid operators (= instead of :)
   */
  private checkInvalidOperators(query: string): ValidationError[] {
    const errors: ValidationError[] = [];

    // Find all standalone = operators (not part of >=, <=, !=, =>)
    const regex = /([^><!])=(?![=><])/g;
    let match;

    while ((match = regex.exec(query)) !== null) {
      errors.push({
        field: 'operator',
        error: 'Invalid operator: = should be :',
        suggestion: 'Use colon (:) for equality: service:api',
        severity: 'critical',
        position: match.index + 1, // +1 because we match one char before
      });
    }

    return errors;
  }

  /**
   * Fix invalid operators
   */
  private fixInvalidOperators(query: string): string {
    // Replace = with : but not in >=, <=, !=, =>
    return query.replace(/([^><!])=(?![=><])/g, '$1:');
  }

  /**
   * Check for invalid comparison operators
   */
  private checkInvalidComparisonOperators(query: string): ValidationError[] {
    const errors: ValidationError[] = [];
    const invalidPatterns = ['=>', '=<', '=!'];

    invalidPatterns.forEach((pattern) => {
      if (query.includes(pattern)) {
        const correct = pattern.replace('=', ':');
        const position = query.indexOf(pattern);
        errors.push({
          field: 'comparison_operator',
          error: `Invalid comparison operator: ${pattern}`,
          suggestion: `Use ${correct} instead`,
          correctedValue: correct,
          severity: 'critical',
          position,
        });
      }
    });

    return errors;
  }

  /**
   * Fix comparison operators
   */
  private fixComparisonOperators(query: string): string {
    // Fix in order: longer patterns first to avoid partial replacements
    return query
      .replace(/=>/g, ':>=')
      .replace(/=</g, ':<=')
      .replace(/=!/g, ':!=')
      .replace(/:>(?!=)/g, ':>='); // Fix :> that isn't already part of :>=
  }

  /**
   * Levenshtein distance for fuzzy matching
   */
  private levenshteinDistance(a: string, b: string): number {
    const matrix: number[][] = [];

    for (let i = 0; i <= b.length; i++) {
      matrix[i] = [i];
    }

    for (let j = 0; j <= a.length; j++) {
      matrix[0][j] = j;
    }

    for (let i = 1; i <= b.length; i++) {
      for (let j = 1; j <= a.length; j++) {
        if (b.charAt(i - 1) === a.charAt(j - 1)) {
          matrix[i][j] = matrix[i - 1][j - 1];
        } else {
          matrix[i][j] = Math.min(
            matrix[i - 1][j - 1] + 1,
            matrix[i][j - 1] + 1,
            matrix[i - 1][j] + 1
          );
        }
      }
    }

    return matrix[b.length][a.length];
  }
}
