/**
 * IntentParser - Natural Language Intent Parser
 *
 * Parses natural language investigation intents into structured query components.
 * Supports both LLM-based extraction (robust, handles any phrasing) and
 * regex-based extraction (fast fallback, no API calls).
 */

import type { ParsedIntent, IntentFilter, TimeRange, Aggregation, Sort } from '../types/query-builder.js';
import type { LLMIntentExtractor } from './llm-extractor.js';

export class IntentParser {
  private llmExtractor?: LLMIntentExtractor;

  constructor(llmExtractor?: LLMIntentExtractor) {
    this.llmExtractor = llmExtractor;
  }

  /**
   * Parse natural language intent into structured components
   *
   * Uses LLM extraction if available (robust), falls back to regex (fast).
   */
  async parse(intent: string, context?: any): Promise<ParsedIntent> {
    // Try LLM extraction first if available
    if (this.llmExtractor) {
      try {
        const llmResult = await this.llmExtractor.extract(intent);
        // Merge context if provided
        if (context?.timeRange) {
          // If context.timeRange is already a TimeRange object, use it
          // If it's a string, parse it first
          if (typeof context.timeRange === 'string') {
            llmResult.timeRange = this.parseTimeRangeString(context.timeRange);
          } else {
            llmResult.timeRange = context.timeRange;
          }
        }
        return llmResult;
      } catch (error) {
        // Fall back to regex on LLM failure
        console.warn('LLM extraction failed, falling back to regex:', error);
      }
    }

    // Regex-based extraction (fallback)
    return this.parseWithRegex(intent, context);
  }

  /**
   * Parse time range string like "4-5 hours ago" or "last 24 hours" into TimeRange object
   */
  private parseTimeRangeString(timeRangeStr: string): TimeRange {
    const now = new Date();
    let ms = 0;

    // Parse various formats
    const hoursMatch = timeRangeStr.match(/(\d+)(?:-\d+)?\s*(?:hours?|hrs?)\s*ago/i);
    const daysMatch = timeRangeStr.match(/(\d+)(?:-\d+)?\s*days?\s*ago/i);
    const lastHoursMatch = timeRangeStr.match(/last\s+(\d+)\s*(?:hours?|hrs?)/i);
    const lastDaysMatch = timeRangeStr.match(/last\s+(\d+)\s*days?/i);

    if (hoursMatch) {
      ms = parseInt(hoursMatch[1], 10) * 3600000;
    } else if (daysMatch) {
      ms = parseInt(daysMatch[1], 10) * 86400000;
    } else if (lastHoursMatch) {
      ms = parseInt(lastHoursMatch[1], 10) * 3600000;
    } else if (lastDaysMatch) {
      ms = parseInt(lastDaysMatch[1], 10) * 86400000;
    } else {
      // Default to 24 hours
      ms = 86400000;
    }

    const start = new Date(now.getTime() - ms);

    return {
      start: start.toISOString(),
      end: now.toISOString(),
      relative: timeRangeStr
    };
  }

  /**
   * Parse with regex patterns (fallback method)
   */
  private parseWithRegex(intent: string, context?: any): ParsedIntent {
    const intentLower = intent.toLowerCase();

    // Extract key components
    const action = this.extractAction(intentLower);
    const entity = this.extractEntity(intentLower);
    const filters = this.extractFilters(intent);
    const timeRange = this.extractTimeRange(intentLower, context);
    const aggregation = this.extractAggregation(intentLower);
    const sort = this.extractSort(intentLower);
    const limit = this.extractLimit(intentLower);

    return {
      action,
      entity,
      filters,
      timeRange,
      aggregation,
      sort,
      limit
    };
  }

  /**
   * Extract action type from intent
   */
  private extractAction(intentLower: string): ParsedIntent['action'] {
    // Check explicit action keywords FIRST (before aggregate/sum which might appear in service names)
    if (/\b(find|search|get|show|check|investigate|look|see)\b/.test(intentLower)) {
      return 'search';
    }

    if (/\b(list|all)\b/.test(intentLower)) {
      return 'list';
    }

    if (/\b(count|how many)\b/.test(intentLower)) {
      return 'count';
    }

    if (/\b(filter|where|with)\b/.test(intentLower)) {
      return 'filter';
    }

    // Check aggregate keywords LAST (since they might appear in service/entity names)
    if (/\b(aggregate|sum|average|avg|total)\b/.test(intentLower)) {
      return 'aggregate';
    }

    // Default action
    return 'search';
  }

  /**
   * Extract entity type from intent
   */
  private extractEntity(intentLower: string): string {
    // Common entities by service type
    const entities = [
      // DataDog/Monitoring - APM (Application Performance Monitoring)
      { pattern: /\bapm\b/, entity: 'trace' },  // "Start with APM" → trace
      { pattern: /\btraces?\b/, entity: 'trace' },
      { pattern: /\bspans?\b/, entity: 'span' },

      // DataDog/Monitoring - RUM (Real User Monitoring)
      { pattern: /\brum\b/i, entity: 'event' },  // "RUM data" → events
      { pattern: /\bmobile.*(?:screens?|views?|sessions?)\b/i, entity: 'event' },  // Mobile app data → RUM events
      { pattern: /\buser.*(?:sessions?|interactions?)\b/i, entity: 'event' },  // User sessions → RUM events
      { pattern: /\berror\s+rate\b/i, entity: 'error_rate' },  // "error rate" is about rates, not errors
      { pattern: /\berrors?\b/, entity: 'error' },
      { pattern: /\bevents?\b/, entity: 'event' },
      // "issues" in monitoring context → treat as traces when service/env/datadog mentioned
      { pattern: /\bissues?.*\b(?:service|environment|env|datadog)\b/i, entity: 'trace' },
      // "what happened" in monitoring context → traces
      { pattern: /\bwhat\s+happened\b/i, entity: 'trace' },

      // DataDog/Monitoring - Monitors
      { pattern: /\bmonitors?\b/, entity: 'monitor' },
      { pattern: /\balerts?\b/, entity: 'monitor' },

      // DataDog/Monitoring - Metrics/Infrastructure - Kubernetes
      { pattern: /\bkubernetes\b/, entity: 'kubernetes' },
      { pattern: /\bk8s\b/, entity: 'kubernetes' },
      { pattern: /\bpods?\b/, entity: 'pod' },
      { pattern: /\bnodes?\b/, entity: 'node' },
      { pattern: /\bcontainers?\b/, entity: 'kubernetes' },

      // DataDog/Monitoring - Metrics/Infrastructure - Database
      { pattern: /\bdatabases?\b/, entity: 'database' },
      { pattern: /\bmysql\b/, entity: 'mysql' },
      { pattern: /\bpostgres(?:ql)?\b/, entity: 'postgresql' },

      // DataDog/Monitoring - Metrics/Infrastructure - Cache
      { pattern: /\bcaches?\b/, entity: 'cache' },
      { pattern: /\bredis\b/, entity: 'redis' },
      { pattern: /\bmemcached?\b/, entity: 'memcached' },

      // DataDog/Monitoring - General
      { pattern: /\bmetrics?\b/, entity: 'metric' },
      { pattern: /\blogs?\b/, entity: 'log' },
      // Only match "service" as entity when it's the main subject (list/show/all services)
      // NOT when describing a service name (e.g., "for api-name service")
      { pattern: /\b(?:list|show|all|available)\s+services?\b/i, entity: 'service' },

      // DataDog/Monitoring - Dependencies
      { pattern: /\bdependenc(?:y|ies)\b/, entity: 'dependency' },
      { pattern: /\brelations?\b/, entity: 'relation' },
      { pattern: /\bupstream\b/, entity: 'dependency' },
      { pattern: /\bdownstream\b/, entity: 'dependency' },

      // GitHub
      { pattern: /\bcommits?\b/, entity: 'commit' },
      { pattern: /\bissues?\b/, entity: 'issue' },
      { pattern: /\b(?:pr|pull requests?)\b/, entity: 'pull request' },
      { pattern: /\brepo(?:sitorie)?s?\b/, entity: 'repository' },
      { pattern: /\bbranch(?:es)?\b/, entity: 'branch' },

      // Stripe/Payment
      { pattern: /\bcharges?\b/, entity: 'charge' },
      { pattern: /\bcustomers?\b/, entity: 'customer' },
      { pattern: /\binvoices?\b/, entity: 'invoice' },
      { pattern: /\bsubscriptions?\b/, entity: 'subscription' },
      { pattern: /\bpayments?\b/, entity: 'payment' }
    ];

    // Find first matching entity
    for (const { pattern, entity } of entities) {
      if (pattern.test(intentLower)) {
        return entity;
      }
    }

    // Default entity
    return 'event';
  }

  /**
   * Extract filters from intent
   */
  private extractFilters(intent: string): IntentFilter[] {
    const intentLower = intent.toLowerCase();
    const filters: IntentFilter[] = [];

    // Extract HTTP status codes (e.g., "500 errors", "404 errors")
    const statusMatch = intentLower.match(/\b([45]\d{2})\s+errors?\b/);
    if (statusMatch) {
      filters.push({
        field: 'http.status_code',
        operator: 'eq',
        value: parseInt(statusMatch[1], 10)
      });
    }

    // Extract service name (flexible patterns)
    // Pattern 1: "service:name" - only match with colon separator to avoid false matches
    const serviceMatch1 = intent.match(/\bservice:([a-zA-Z0-9_]+(?:-[a-zA-Z0-9_]+)*)/i);
    // Pattern 2: "for service-name service|api" - match service name followed by "service" or "api" keyword
    const serviceMatch2 = intent.match(/\bfor\s+([a-zA-Z0-9_]+(?:-[a-zA-Z0-9_]+)*)\s+(?:service|api)\b/i);
    // Pattern 3: "in|for|with NAME service|api" - match full hyphenated names
    const serviceMatch3 = intent.match(/\b(?:in|for|with)\s+([a-zA-Z0-9_]+(?:-[a-zA-Z0-9_]+)*)\s+(?:api|service)\b/i);
    // Pattern 4: "our service NAME in" or "service NAME in" - natural language pattern
    const serviceMatch4 = intent.match(/\b(?:our\s+)?service\s+([a-zA-Z0-9_]+(?:-[a-zA-Z0-9_]+)*)\s+in\b/i);
    // Pattern 5: "for NAME in" - natural language without explicit "service" keyword (e.g., "for api-name in env")
    const serviceMatch5 = intent.match(/\bfor\s+([a-zA-Z0-9_]+(?:-[a-zA-Z0-9_]+)+)\s+in\b/i);
    // Pattern 6: "using NAME service" - common pattern for RUM queries
    const serviceMatch6 = intent.match(/\busing\s+([a-zA-Z0-9_]+(?:-[a-zA-Z0-9_]+)+)\s+(?:service|api)\b/i);

    const serviceMatch = serviceMatch1 || serviceMatch2 || serviceMatch3 || serviceMatch4 || serviceMatch5 || serviceMatch6;
    if (serviceMatch) {
      filters.push({
        field: 'service',
        operator: 'eq',
        value: serviceMatch[1]
      });
    }

    // Extract environment (flexible patterns)
    // Pattern 1: "env:name" or "environment:name" - but NOT "environment from" (time context)
    const envMatch1 = intent.match(/\b(?:env|environment):([a-zA-Z0-9_-]+)/i);
    // Pattern 2: "in k8s-prod environment" - match before "environment" keyword
    const envMatch2 = intent.match(/\bin\s+([a-zA-Z0-9_-]+)\s+environment\b/i);
    // Pattern 3: "in production", "on staging" - common environment names
    const envMatch3 = intentLower.match(/\b(?:in|on)\s+(production|prod|staging|stage|development|dev|test)\b/);
    // Pattern 4: "in k8s-prod from" or "in custom-env" - match custom environment names before " from" or end-of-string
    const envMatch4 = intent.match(/\bin\s+([a-zA-Z0-9_-]+(?:-[a-zA-Z0-9_-]+)+)(?:\s+from|$)/i);

    const envMatch = envMatch1 || envMatch2 || envMatch3 || envMatch4;
    if (envMatch) {
      const env = envMatch[1].toLowerCase();
      // Normalize common environment names
      const normalizedEnv = env === 'prod' ? 'production' :
                            env === 'stage' ? 'staging' :
                            env === 'dev' ? 'development' :
                            env;
      filters.push({
        field: 'env',
        operator: 'eq',
        value: normalizedEnv
      });
    }

    // Extract operation patterns (for APM queries)
    // Pattern 1: "graphql operation" or "graphql operations"
    const graphqlOpMatch = intentLower.match(/\bgraphql\s+operations?\b/);
    if (graphqlOpMatch) {
      filters.push({
        field: 'operation_name',
        operator: 'matches',
        value: 'graphql*'  // Wildcard pattern for DataDog
      });
    }

    // Pattern 2: "http request" or "http requests"
    const httpOpMatch = intentLower.match(/\bhttp\s+requests?\b/);
    if (httpOpMatch) {
      filters.push({
        field: 'operation_name',
        operator: 'matches',
        value: 'http.request'
      });
    }

    // Pattern 3: "servlet request" or "servlet requests"
    const servletOpMatch = intentLower.match(/\bservlet\s+requests?\b/);
    if (servletOpMatch) {
      filters.push({
        field: 'operation_name',
        operator: 'matches',
        value: 'servlet.request'
      });
    }

    // Pattern 4: Generic "operation:pattern" format
    const operationMatch = intent.match(/\boperation:([a-zA-Z0-9_.*]+)/i);
    if (operationMatch) {
      filters.push({
        field: 'operation_name',
        operator: 'matches',
        value: operationMatch[1]
      });
    }

    return filters;
  }

  /**
   * Extract time range from intent
   */
  private extractTimeRange(intentLower: string, context?: any): TimeRange | undefined {
    // If context provides time range, use it
    if (context?.timeRange) {
      // Handle both string and TimeRange object formats
      if (typeof context.timeRange === 'string') {
        return this.parseTimeRangeString(context.timeRange);
      }
      return context.timeRange;
    }

    // Check for "today" or "this morning" patterns first
    if (/\b(?:this\s+morning|today\s+morning)\b/i.test(intentLower)) {
      // "this morning" → from midnight to now (assume morning = last 6-12 hours from midnight)
      const now = new Date();
      const midnight = new Date(now);
      midnight.setHours(0, 0, 0, 0);

      return {
        start: midnight.toISOString(),
        end: now.toISOString(),
        relative: 'this morning'
      };
    }

    if (/\b(?:today|this\s+day)\b/i.test(intentLower) && !/\byesterday\b/i.test(intentLower)) {
      // "today" → from midnight to now
      const now = new Date();
      const midnight = new Date(now);
      midnight.setHours(0, 0, 0, 0);

      return {
        start: midnight.toISOString(),
        end: now.toISOString(),
        relative: 'today'
      };
    }

    // Relative time range patterns
    const relativePatterns = [
      { pattern: /\b(?:last|past)\s+(\d+)\s+hours?\b/, unit: 'hours' },
      { pattern: /\b(?:last|past)\s+(\d+)\s+days?\b/, unit: 'days' },
      { pattern: /\b(?:last|past)\s+(\d+)\s+weeks?\b/, unit: 'weeks' },
      { pattern: /\b(?:last|past)\s+week\b/, value: 7, unit: 'days' },
      { pattern: /\b(?:last|past)\s+month\b/, value: 30, unit: 'days' }
    ];

    for (const { pattern, unit, value } of relativePatterns) {
      const match = intentLower.match(pattern);
      if (match) {
        const amount = value || parseInt(match[1], 10);
        const { start, end } = this.calculateRelativeTime(amount, unit);

        return {
          start,
          end,
          relative: `last ${amount} ${unit}`
        };
      }
    }

    // Default: last 24 hours
    const { start, end } = this.calculateRelativeTime(24, 'hours');
    return {
      start,
      end,
      relative: 'last 24 hours'
    };
  }

  /**
   * Calculate relative time range
   */
  private calculateRelativeTime(value: number, unit: string): { start: string; end: string } {
    const now = new Date();
    const millisPerUnit: Record<string, number> = {
      hours: 3600000,
      days: 86400000,
      weeks: 604800000
    };

    const ms = value * (millisPerUnit[unit] || 86400000);
    const start = new Date(now.getTime() - ms);

    return {
      start: start.toISOString(),
      end: now.toISOString()
    };
  }

  /**
   * Extract aggregation from intent
   */
  private extractAggregation(intentLower: string): Aggregation | undefined {
    if (/\bcount\b/.test(intentLower)) {
      return { function: 'count' };
    }

    if (/\b(?:average|avg)\b/.test(intentLower)) {
      return { function: 'avg' };
    }

    if (/\b(?:sum|total)\b/.test(intentLower)) {
      return { function: 'sum' };
    }

    if (/\bmax(?:imum)?\b/.test(intentLower)) {
      return { function: 'max' };
    }

    if (/\bmin(?:imum)?\b/.test(intentLower)) {
      return { function: 'min' };
    }

    return undefined;
  }

  /**
   * Extract sort specification from intent
   * Note: Not implemented in MVP
   */
  private extractSort(intentLower: string): Sort | undefined {
    // Placeholder for future implementation
    return undefined;
  }

  /**
   * Extract result limit from intent
   */
  private extractLimit(intentLower: string): number | undefined {
    const limitPatterns = [
      /\b(?:top|first)\s+(\d+)\b/,
      /\blimit\s+(\d+)\b/,
      /\bshow\s+(\d+)\b/
    ];

    for (const pattern of limitPatterns) {
      const match = intentLower.match(pattern);
      if (match) {
        return parseInt(match[1], 10);
      }
    }

    return undefined;
  }
}
