/**
 * summarize_multi_api_results MCP Tool
 *
 * Correlates data across multiple API responses, identifies inconsistencies,
 * and generates a unified summary.
 */

import { z } from 'zod';
import { ResponseInterpreter } from '../../engine/response-interpreter.js';

/**
 * API result to summarize
 */
const ApiResultSchema = z.object({
  source: z.string().describe('Source API or service name'),
  response: z.unknown().describe('The API response data'),
  timestamp: z.string().optional().describe('When the response was received'),
  intent: z.string().optional().describe('Purpose of this API call'),
}).strict();

/**
 * Input schema
 */
export const SummarizeMultiApiResultsInputSchema = z.object({
  results: z.array(ApiResultSchema).min(1).describe('Array of API responses to correlate'),
  correlationKey: z
    .string()
    .optional()
    .describe('Field name to use for correlation (e.g., "id", "orderId")'),
  intent: z
    .string()
    .optional()
    .describe('Overall intent of the multi-API operation'),
});

export type SummarizeMultiApiResultsInput = z.infer<typeof SummarizeMultiApiResultsInputSchema>;

/**
 * Data inconsistency
 */
export interface DataInconsistency {
  /** Fields that are inconsistent */
  fields: string[];
  /** Values from different sources */
  values: Record<string, any>;
  /** Severity */
  severity: 'critical' | 'warning' | 'info';
  /** Description */
  message: string;
}

/**
 * Correlation result
 */
export interface CorrelationResult {
  /** Correlation key used */
  key: string;
  /** Number of sources with this key */
  matchCount: number;
  /** Combined data for this key */
  combinedData: Record<string, any>;
  /** Sources that contributed */
  sources: string[];
}

/**
 * Multi-API summary
 */
export interface MultiApiSummary {
  /** Overall summary */
  summary: string;
  /** Number of API sources */
  sourceCount: number;
  /** List of sources */
  sources: string[];
  /** Combined data from all sources */
  combinedData: any;
  /** Detected inconsistencies */
  inconsistencies: DataInconsistency[];
  /** Correlation results (if correlation key provided) */
  correlations?: CorrelationResult[];
  /** Overall data quality */
  dataQuality: 'high' | 'medium' | 'low';
  /** Confidence in the summary */
  confidence: number;
  /** Missing data indicators */
  missingData?: string[];
}

/**
 * Output schema
 */
export interface SummarizeMultiApiResultsResponse {
  success: boolean;
  summary?: MultiApiSummary;
  error?: string;
}

/**
 * SummarizeMultiApiResultsTool class
 */
export class SummarizeMultiApiResultsTool {
  private interpreter: ResponseInterpreter;

  constructor() {
    this.interpreter = new ResponseInterpreter();
  }

  /**
   * Get tool definition
   */
  getDefinition() {
    return {
      name: 'summarize_multi_api_results',
      description: `
Correlates data from multiple API responses, detects inconsistencies, and generates unified summary.

**WHEN TO USE:**
- After calling multiple related APIs (e.g., orders + inventory + shipping)
- To compare data across different services
- When validating data consistency between systems
- To merge results from different API calls
- When investigating discrepancies across services

**WHAT IT RETURNS:**
- success (boolean): Whether summarization succeeded
- summary (object): Unified analysis with:
  - summary: Human-readable description of findings
  - sourceCount: Number of API sources included
  - sources: List of source names
  - combinedData: Merged data from all sources
  - inconsistencies: Data mismatches between sources
  - correlations: Grouped data by correlation key (if provided)
  - dataQuality: Overall quality assessment
  - confidence: Reliability of the summary (0-1)
  - missingData: Fields that were expected but not found

**HOW TO INTERPRET RESULTS:**
- inconsistencies with severity "critical": Major data conflicts requiring attention
- inconsistencies with severity "warning": Minor discrepancies to investigate
- confidence > 0.8: High confidence in data correlation
- confidence < 0.5: Significant issues found, verify data manually
- Check correlations array to see how data was grouped
- Review missingData to identify gaps in API responses

**EXAMPLES:**

Example 1: Correlate order data from multiple services
\`\`\`json
{
  "results": [
    {
      "source": "orders_service",
      "response": {"orderId": "123", "status": "shipped", "total": 100}
    },
    {
      "source": "shipping_service",
      "response": {"orderId": "123", "status": "delivered", "trackingId": "TRACK123"}
    }
  ],
  "correlationKey": "orderId",
  "intent": "verify order fulfillment"
}
\`\`\`

Returns:
- summary: "Correlated data from 2 sources (orders_service, shipping_service) using orderId"
- combinedData: {"orderId": "123", "status": "delivered", "total": 100, "trackingId": "TRACK123"}
- inconsistencies: [{"fields": ["status"], "values": {"orders_service": "shipped", "shipping_service": "delivered"}, "severity": "warning"}]
- correlations: [{"key": "123", "matchCount": 2, "sources": ["orders_service", "shipping_service"]}]

Example 2: Detect missing data
\`\`\`json
{
  "results": [
    {
      "source": "products",
      "response": {"id": "P1", "name": "Product A"}
    },
    {
      "source": "inventory",
      "response": {"id": "P1"}
    }
  ],
  "correlationKey": "id"
}
\`\`\`

Returns:
- missingData: ["inventory.stock", "inventory.warehouse"]
- dataQuality: "medium"

Example 3: No correlation key (simple merge)
\`\`\`json
{
  "results": [
    {"source": "api1", "response": {"users": 100}},
    {"source": "api2", "response": {"orders": 50}}
  ]
}
\`\`\`

Returns:
- combinedData: {"users": 100, "orders": 50}
- inconsistencies: []

**LIMITATIONS:**
- Correlation requires consistent key naming across sources
- Cannot detect semantic inconsistencies (e.g., different units)
- Limited to structural comparison, not business logic validation
- Maximum 100 results recommended for performance
- Does not handle circular references in data
- Timestamps not automatically normalized
`.trim(),
      inputSchema: {
        type: 'object',
        properties: {
          results: {
            type: 'array',
            description: 'Array of API responses to correlate and summarize',
            items: {
              type: 'object',
              properties: {
                source: {
                  type: 'string',
                  description: 'Source API or service name',
                },
                response: {
                  description: 'The API response data',
                },
                timestamp: {
                  type: 'string',
                  description: 'Optional: When the response was received',
                },
                intent: {
                  type: 'string',
                  description: 'Optional: Purpose of this API call',
                },
              },
              required: ['source', 'response'],
            },
            minItems: 1,
          },
          correlationKey: {
            type: 'string',
            description: 'Optional: Field name to use for correlation (e.g., "id", "orderId")',
          },
          intent: {
            type: 'string',
            description: 'Optional: Overall intent of the multi-API operation',
          },
        },
        required: ['results'],
      },
    };
  }

  /**
   * Execute the tool
   */
  async execute(input: unknown): Promise<SummarizeMultiApiResultsResponse> {
    try {
      // Validate input
      const validated = SummarizeMultiApiResultsInputSchema.parse(input);

      // Extract sources
      const sources = validated.results.map((r) => r.source);

      // Correlate data
      let combinedData: any = {};
      let correlations: CorrelationResult[] | undefined;

      if (validated.correlationKey) {
        // Correlate by key
        const result = this.correlateByKey(validated.results, validated.correlationKey);
        correlations = result.correlations;
        combinedData = result.combinedData;
      } else {
        // Simple merge
        combinedData = this.mergeResults(validated.results);
      }

      // Detect inconsistencies
      const inconsistencies = this.detectInconsistencies(validated.results, validated.correlationKey);

      // Assess data quality
      const { dataQuality, confidence } = this.assessQuality(inconsistencies, validated.results);

      // Detect missing data
      const missingData = this.detectMissingData(validated.results);

      // Generate summary
      const summaryText = this.generateSummary(
        sources,
        validated.correlationKey,
        inconsistencies,
        validated.intent
      );

      const summary: MultiApiSummary = {
        summary: summaryText,
        sourceCount: sources.length,
        sources,
        combinedData,
        inconsistencies,
        correlations,
        dataQuality,
        confidence,
        missingData: missingData.length > 0 ? missingData : undefined,
      };

      return {
        success: true,
        summary,
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : String(error),
      };
    }
  }

  /**
   * Correlate results by key
   */
  private correlateByKey(
    results: Array<{ source: string; response?: any }>,
    key: string
  ): { correlations: CorrelationResult[]; combinedData: any } {
    const correlationMap = new Map<string, CorrelationResult>();

    for (const result of results) {
      const keyValue = this.extractKeyValue(result.response, key);

      if (keyValue !== null && keyValue !== undefined) {
        const keyStr = String(keyValue);

        if (!correlationMap.has(keyStr)) {
          correlationMap.set(keyStr, {
            key: keyStr,
            matchCount: 0,
            combinedData: {},
            sources: [],
          });
        }

        const correlation = correlationMap.get(keyStr)!;
        correlation.matchCount++;
        correlation.sources.push(result.source);

        // Merge data
        Object.assign(correlation.combinedData, result.response);
      }
    }

    const correlations = Array.from(correlationMap.values());

    // Combined data is the merge of all correlations
    const combinedData: any = {};
    for (const corr of correlations) {
      Object.assign(combinedData, corr.combinedData);
    }

    return { correlations, combinedData };
  }

  /**
   * Extract key value from response
   */
  private extractKeyValue(response: any, key: string): any {
    if (!response || typeof response !== 'object') {
      return null;
    }

    // Direct property access
    if (key in response) {
      return response[key];
    }

    // Nested property access (e.g., "data.id")
    if (key.includes('.')) {
      const parts = key.split('.');
      let value = response;
      for (const part of parts) {
        if (value && typeof value === 'object' && part in value) {
          value = value[part];
        } else {
          return null;
        }
      }
      return value;
    }

    return null;
  }

  /**
   * Merge results without correlation
   */
  private mergeResults(results: Array<{ source: string; response?: any }>): any {
    const merged: any = {};

    for (const result of results) {
      if (result.response && typeof result.response === 'object') {
        Object.assign(merged, result.response);
      }
    }

    return merged;
  }

  /**
   * Detect inconsistencies
   */
  private detectInconsistencies(
    results: Array<{ source: string; response?: any }>,
    correlationKey?: string
  ): DataInconsistency[] {
    const inconsistencies: DataInconsistency[] = [];

    if (results.length < 2) {
      return inconsistencies;
    }

    // Find common fields
    const fieldSets = results.map((r) => this.extractFields(r.response));
    const commonFields = this.findCommonFields(fieldSets);

    // Check for value inconsistencies
    for (const field of commonFields) {
      const values: Record<string, any> = {};

      for (const result of results) {
        const value = this.getFieldValue(result.response, field);
        if (value !== undefined && value !== null) {
          values[result.source] = value;
        }
      }

      // Compare values
      const uniqueValues = new Set(Object.values(values).map((v) => JSON.stringify(v)));

      if (uniqueValues.size > 1) {
        // Inconsistency found
        const severity = this.assessInconsistencySeverity(field, correlationKey);

        inconsistencies.push({
          fields: [field],
          values,
          severity,
          message: `Field "${field}" has different values across sources`,
        });
      }
    }

    return inconsistencies;
  }

  /**
   * Extract fields from response
   */
  private extractFields(response: any): Set<string> {
    const fields = new Set<string>();

    if (response && typeof response === 'object' && !Array.isArray(response)) {
      for (const key of Object.keys(response)) {
        fields.add(key);
      }
    }

    return fields;
  }

  /**
   * Find common fields across all field sets
   */
  private findCommonFields(fieldSets: Set<string>[]): string[] {
    if (fieldSets.length === 0) return [];

    const common = new Set(fieldSets[0]);

    for (let i = 1; i < fieldSets.length; i++) {
      for (const field of common) {
        if (!fieldSets[i].has(field)) {
          common.delete(field);
        }
      }
    }

    return Array.from(common);
  }

  /**
   * Get field value from response
   */
  private getFieldValue(response: any, field: string): any {
    if (response && typeof response === 'object' && field in response) {
      return response[field];
    }
    return undefined;
  }

  /**
   * Assess inconsistency severity
   */
  private assessInconsistencySeverity(
    field: string,
    correlationKey?: string
  ): 'critical' | 'warning' | 'info' {
    // Correlation key mismatch is critical
    if (correlationKey && field === correlationKey) {
      return 'critical';
    }

    // Status/state fields are critical
    if (['status', 'state', 'active', 'enabled'].includes(field.toLowerCase())) {
      return 'critical';
    }

    // Amounts/counts are warnings
    if (['amount', 'total', 'count', 'quantity', 'price'].includes(field.toLowerCase())) {
      return 'warning';
    }

    // Everything else is info
    return 'info';
  }

  /**
   * Detect missing data
   */
  private detectMissingData(results: Array<{ source: string; response?: any }>): string[] {
    const missing: string[] = [];

    // Check for null/undefined responses
    for (const result of results) {
      if (result.response === null || result.response === undefined) {
        missing.push(`${result.source}.response`);
      } else if (typeof result.response === 'object' && Object.keys(result.response).length === 0) {
        missing.push(`${result.source}.data`);
      }
    }

    return missing;
  }

  /**
   * Assess overall quality
   */
  private assessQuality(
    inconsistencies: DataInconsistency[],
    results: Array<{ source: string; response?: any }>
  ): { dataQuality: 'high' | 'medium' | 'low'; confidence: number } {
    const criticalCount = inconsistencies.filter((i) => i.severity === 'critical').length;
    const warningCount = inconsistencies.filter((i) => i.severity === 'warning').length;

    let confidence = 0.9;
    let dataQuality: 'high' | 'medium' | 'low' = 'high';

    if (criticalCount > 0) {
      dataQuality = 'low';
      confidence = 0.3;
    } else if (warningCount > 2) {
      dataQuality = 'medium';
      confidence = 0.6;
    } else if (warningCount > 0) {
      dataQuality = 'medium';
      confidence = 0.75;
    }

    // Reduce confidence if sources < 2
    if (results.length < 2) {
      confidence *= 0.7;
    }

    return { dataQuality, confidence };
  }

  /**
   * Generate summary text
   */
  private generateSummary(
    sources: string[],
    correlationKey?: string,
    inconsistencies?: DataInconsistency[],
    intent?: string
  ): string {
    const parts: string[] = [];

    if (intent) {
      parts.push(`Intent: ${intent}.`);
    }

    if (correlationKey) {
      parts.push(
        `Correlated data from ${sources.length} source(s) (${sources.join(', ')}) using ${correlationKey}.`
      );
    } else {
      parts.push(`Merged data from ${sources.length} source(s) (${sources.join(', ')}).`);
    }

    if (inconsistencies && inconsistencies.length > 0) {
      const critical = inconsistencies.filter((i) => i.severity === 'critical').length;
      const warnings = inconsistencies.filter((i) => i.severity === 'warning').length;

      if (critical > 0) {
        parts.push(`Found ${critical} critical inconsistency/inconsistencies.`);
      }
      if (warnings > 0) {
        parts.push(`Found ${warnings} warning-level inconsistency/inconsistencies.`);
      }
    } else {
      parts.push('No inconsistencies detected.');
    }

    return parts.join(' ');
  }
}
