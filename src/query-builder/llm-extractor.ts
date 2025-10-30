/**
 * LLM-based Intent Extractor
 *
 * Uses Claude Haiku to extract structured intent from natural language queries.
 * More robust than regex patterns for handling variations in phrasing.
 */

import Anthropic from '@anthropic-ai/sdk';
import type { ParsedIntent, IntentFilter, TimeRange } from '../types/query-builder.js';

export interface LLMExtractorConfig {
  apiKey: string;
  model?: string;
}

export class LLMIntentExtractor {
  private client: Anthropic;
  private model: string;

  constructor(config: LLMExtractorConfig) {
    this.client = new Anthropic({
      apiKey: config.apiKey
    });
    this.model = config.model || 'claude-3-haiku-20240307';
  }

  /**
   * Extract structured intent from natural language query using LLM
   */
  async extract(query: string): Promise<ParsedIntent> {
    const response = await this.client.messages.create({
      model: this.model,
      max_tokens: 1024,
      tools: [
        {
          name: 'extract_intent',
          description: 'Extract structured intent from a monitoring/API query',
          input_schema: {
            type: 'object',
            properties: {
              action: {
                type: 'string',
                enum: ['search', 'list', 'count', 'aggregate', 'filter'],
                description: 'The action to perform (search, list, count, aggregate, filter)'
              },
              entity: {
                type: 'string',
                description: 'The entity type (trace, error, monitor, log, metric, event, service, etc.)'
              },
              service: {
                type: 'string',
                description: 'Service name if mentioned (e.g., "mcu-claims-aggregate-api", "auth-service")'
              },
              environment: {
                type: 'string',
                description: 'Environment name if mentioned (e.g., "production", "k8s-prod", "staging")'
              },
              status_code: {
                type: 'integer',
                description: 'HTTP status code if mentioned (e.g., 500, 404)'
              },
              time_range: {
                type: 'string',
                description: 'Relative time range (e.g., "last 5 hours", "last 24 hours", "last 7 days")'
              },
              limit: {
                type: 'integer',
                description: 'Result limit if mentioned (e.g., "top 10", "first 5")'
              }
            },
            required: ['action', 'entity']
          }
        }
      ],
      messages: [
        {
          role: 'user',
          content: this.buildPrompt(query)
        }
      ]
    });

    // Extract tool call result
    const toolUse = response.content.find(block => block.type === 'tool_use') as any;
    if (!toolUse) {
      throw new Error('LLM did not return structured intent');
    }

    return this.convertToIntent(toolUse.input);
  }

  /**
   * Build extraction prompt
   */
  private buildPrompt(query: string): string {
    return `Extract structured intent from this monitoring/API query.

Query: "${query}"

Instructions:
1. Identify the ACTION: search (find, get, show, check), list, count, aggregate, filter
2. Identify the ENTITY: trace (for APM), error, monitor, log, metric, event, service, etc.
3. Extract SERVICE name if mentioned (preserve exact hyphenated names like "mcu-claims-aggregate-api")
4. Extract ENVIRONMENT if mentioned (production, k8s-prod, staging, etc.)
5. Extract HTTP status code if mentioned (500, 404, etc.)
6. Extract TIME RANGE in relative format (e.g., "last 5 hours", "last 24 hours")
7. Extract LIMIT if mentioned (top 10, first 5, etc.)

Context clues:
- "APM" or "traces" → entity: trace
- "RUM" or "errors" → entity: error
- "monitors triggered" → entity: monitor
- "check what happened" → action: search, entity: depends on context (trace for APM)
- "our service X" → extract X as service name
- "in Y environment" or "in Y from" → extract Y as environment

Use the extract_intent tool to return the structured data.`;
  }

  /**
   * Convert LLM output to ParsedIntent format
   */
  private convertToIntent(llmOutput: any): ParsedIntent {
    const filters: IntentFilter[] = [];

    // Add service filter
    if (llmOutput.service) {
      filters.push({
        field: 'service',
        operator: 'eq',
        value: llmOutput.service
      });
    }

    // Add environment filter
    if (llmOutput.environment) {
      const normalizedEnv = this.normalizeEnvironment(llmOutput.environment);
      filters.push({
        field: 'env',
        operator: 'eq',
        value: normalizedEnv
      });
    }

    // Add status code filter
    if (llmOutput.status_code) {
      filters.push({
        field: 'http.status_code',
        operator: 'eq',
        value: llmOutput.status_code
      });
    }

    // Parse time range
    let timeRange: TimeRange | undefined;
    if (llmOutput.time_range) {
      timeRange = this.parseTimeRange(llmOutput.time_range);
    }

    return {
      action: llmOutput.action,
      entity: llmOutput.entity,
      filters,
      timeRange,
      limit: llmOutput.limit,
      aggregation: llmOutput.action === 'count' || llmOutput.action === 'aggregate'
        ? { function: llmOutput.action === 'count' ? 'count' : 'avg' }
        : undefined
    };
  }

  /**
   * Normalize environment names
   */
  private normalizeEnvironment(env: string): string {
    const lower = env.toLowerCase();
    if (lower === 'prod') return 'production';
    if (lower === 'stage') return 'staging';
    if (lower === 'dev') return 'development';
    return lower;
  }

  /**
   * Parse relative time range to absolute timestamps
   */
  private parseTimeRange(timeRangeStr: string): TimeRange {
    const now = new Date();
    let ms = 0;

    // Parse common patterns
    const hoursMatch = timeRangeStr.match(/(\d+)\s*(?:hours?|hrs?)/i);
    const daysMatch = timeRangeStr.match(/(\d+)\s*days?/i);
    const weeksMatch = timeRangeStr.match(/(\d+)\s*weeks?/i);

    if (hoursMatch) {
      ms = parseInt(hoursMatch[1], 10) * 3600000;
    } else if (daysMatch) {
      ms = parseInt(daysMatch[1], 10) * 86400000;
    } else if (weeksMatch) {
      ms = parseInt(weeksMatch[1], 10) * 604800000;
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
}
