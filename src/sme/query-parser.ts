/**
 * QueryParser
 *
 * Parses DataDog metrics and APM queries into structured components
 */

import {
  ParsedMetricsQuery,
  ParsedApmQuery,
  ParsedAttribute,
  TagFilter,
  Token,
} from './types.js';

export class QueryParser {
  /**
   * Parse a metrics query
   * Format: "aggregation:metric_name{tag_filters}"
   * Example: "avg:system.cpu.user{env:prod,service:api}"
   */
  parseMetricsQuery(query: string): ParsedMetricsQuery {
    const result: ParsedMetricsQuery = {
      aggregation: null,
      metric: null,
      tagFilters: [],
      rawQuery: query,
    };

    if (!query || query.trim() === '') {
      return result;
    }

    // Extract aggregation and metric
    const mainPart = query.split('{')[0]; // Everything before tag filters
    const tagPart = query.match(/\{([^}]+)\}/)?.[1]; // Content inside {}

    if (mainPart.includes(':')) {
      const [agg, ...metricParts] = mainPart.split(':');
      result.aggregation = agg.trim();
      result.metric = metricParts.join(':').trim();
    } else {
      // No aggregation, just metric
      result.metric = mainPart.trim();
    }

    // Parse tag filters
    if (tagPart) {
      result.tagFilters = this.parseTagFilters(tagPart);
    }

    return result;
  }

  /**
   * Parse tag filters from metrics query
   * Examples: "env:prod,service:api" or "env:prod OR env:staging"
   */
  private parseTagFilters(tagString: string): TagFilter[] {
    const filters: TagFilter[] = [];

    // Handle wildcard
    if (tagString.trim() === '*') {
      return [{ key: '*', value: '*' }];
    }

    // Split by commas (AND) and OR
    let parts: string[] = [];
    let currentOperator: 'AND' | 'OR' | 'NOT' | undefined;

    // Check for OR operator
    if (tagString.includes(' OR ')) {
      parts = tagString.split(' OR ');
      currentOperator = 'OR';
    } else if (tagString.includes(' NOT ')) {
      // Handle NOT
      const notParts = tagString.split(' NOT ');
      parts = notParts;
      currentOperator = 'NOT';
    } else {
      // Split by comma (implicit AND)
      parts = tagString.split(',');
    }

    parts.forEach((part) => {
      const trimmed = part.trim();
      if (trimmed.includes(':')) {
        const [key, ...valueParts] = trimmed.split(':');
        const filter: TagFilter = {
          key: key.trim(),
          value: valueParts.join(':').trim(),
        };

        // Add operator to all filters when using OR/NOT (marks them as part of the group)
        if (currentOperator) {
          filter.operator = currentOperator;
        }

        filters.push(filter);
      }
    });

    return filters;
  }

  /**
   * Parse an APM/trace query
   * Format: "attribute:value [@custom.attribute:value]"
   * Example: "service:api env:production @http.status_code:>=500"
   */
  parseApmQuery(query: string): ParsedApmQuery {
    const result: ParsedApmQuery = {
      attributes: [],
      booleanOperators: [],
      rawQuery: query,
    };

    if (!query || query.trim() === '') {
      return result;
    }

    // Remove parentheses for now (handle grouping later)
    const cleanedQuery = query.replace(/[()]/g, '');

    // Track boolean operators
    if (cleanedQuery.includes(' OR ')) {
      result.booleanOperators.push('OR');
    }
    if (cleanedQuery.includes(' AND ')) {
      result.booleanOperators.push('AND');
    }
    if (cleanedQuery.includes(' NOT ')) {
      result.booleanOperators.push('NOT');
    }

    // Split by boolean operators to get individual conditions
    const conditions = this.splitByBooleanOperators(cleanedQuery);

    conditions.forEach((condition) => {
      const parsed = this.parseAttribute(condition.trim());
      if (parsed) {
        result.attributes.push(parsed);
      }
    });

    return result;
  }

  /**
   * Split query by boolean operators while preserving the conditions
   */
  private splitByBooleanOperators(query: string): string[] {
    const conditions: string[] = [];

    // Handle explicit OR, AND, NOT operators
    if (query.includes(' OR ') || query.includes(' AND ') || query.includes(' NOT ')) {
      let current: string[] = [];
      const tokens = query.split(/\s+/);

      for (let i = 0; i < tokens.length; i++) {
        const token = tokens[i];

        if (token === 'OR' || token === 'AND' || token === 'NOT') {
          // Add all collected tokens as separate conditions
          current.forEach(t => {
            if (t.includes(':')) {
              conditions.push(t);
            }
          });
          current = [];
          // Skip the operator word
          continue;
        }

        if (token.includes(':')) {
          current.push(token);
        }
      }

      // Add remaining tokens
      current.forEach(t => {
        if (t.includes(':')) {
          conditions.push(t);
        }
      });
    } else {
      // Implicit AND: split by spaces, but keep attribute:value pairs together
      const tokens = query.split(/\s+/);

      for (const token of tokens) {
        if (token.includes(':')) {
          conditions.push(token);
        }
      }
    }

    return conditions.length > 0 ? conditions : [query];
  }

  /**
   * Parse a single attribute:value pair
   * Examples: "service:api", "@http.status_code:>=500"
   */
  private parseAttribute(attrString: string): ParsedAttribute | null {
    if (!attrString || !attrString.includes(':')) {
      return null;
    }

    // Check if custom attribute (starts with @)
    const isCustom = attrString.startsWith('@');
    const cleanedAttr = isCustom ? attrString.substring(1) : attrString;

    // Extract operator (support :, :>, :<, :>=, :<=, :!=)
    let operator: ParsedAttribute['operator'] = ':';
    let attrName = '';
    let value = '';

    const operatorRegex = /(:>=|:<=|:!=|:>|:<)/;
    const match = cleanedAttr.match(operatorRegex);

    if (match) {
      operator = match[0] as ParsedAttribute['operator'];
      const parts = cleanedAttr.split(operator);
      attrName = parts[0].trim();
      value = parts.slice(1).join(operator).trim();
    } else {
      // Use basic : operator
      const firstColon = cleanedAttr.indexOf(':');
      if (firstColon > 0) {
        attrName = cleanedAttr.substring(0, firstColon).trim();
        value = cleanedAttr.substring(firstColon + 1).trim();
        operator = ':';
      }
    }

    return {
      name: attrName,
      operator,
      value,
      isCustom,
    };
  }

  /**
   * Tokenize a query (basic implementation)
   */
  tokenize(query: string): Token[] {
    const tokens: Token[] = [];
    let position = 0;

    // Simple tokenization for metrics query
    if (query.includes(':') && !query.startsWith('@')) {
      const parts = query.split(':');
      if (parts.length >= 2) {
        tokens.push({
          type: 'aggregation',
          value: parts[0],
          position: 0,
        });
        position = parts[0].length + 1;

        const metricPart = parts[1].split('{')[0];
        tokens.push({
          type: 'metric',
          value: metricPart,
          position,
        });
      }
    }

    return tokens;
  }

  /**
   * Detect query type based on syntax
   */
  detectQueryType(query: string): 'metrics' | 'apm' | 'logs' {
    // Check for metrics query patterns
    const metricsPatterns = [
      /^(avg|sum|max|min|count|p\d+):/,
      /\{[^}]*\}/,  // Tag filters in curly braces
    ];

    for (const pattern of metricsPatterns) {
      if (pattern.test(query)) {
        return 'metrics';
      }
    }

    // Check for APM patterns
    const apmPatterns = [
      /@[a-zA-Z]/,  // Custom attributes with @
      /^(service|env|resource_name|operation_name|status):/,
    ];

    for (const pattern of apmPatterns) {
      if (pattern.test(query)) {
        return 'apm';
      }
    }

    // Default to APM for ambiguous queries
    return 'apm';
  }
}
