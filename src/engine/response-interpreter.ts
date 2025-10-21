/**
 * Response Interpreter
 *
 * Provides structured interpretation of API responses to help AI agents
 * extract meaning, identify anomalies, and determine follow-up actions.
 */

import AjvModule from 'ajv';
import type { ValidateFunction } from 'ajv';

// ajv v8 default export compatibility
const Ajv = AjvModule.default || AjvModule;

/**
 * Data quality levels
 */
export enum DataQuality {
  HIGH = 'high',
  MEDIUM = 'medium',
  LOW = 'low',
}

/**
 * Data anomaly
 */
export interface DataAnomaly {
  /** Field with anomaly */
  field: string;
  /** Expected value or type */
  expected: string;
  /** Actual value found */
  actual: any;
  /** Severity of anomaly */
  severity: 'critical' | 'warning' | 'info';
  /** Explanation */
  message: string;
}

/**
 * Suggested follow-up action
 */
export interface FollowUpAction {
  /** Action type */
  action: string;
  /** Reason for suggestion */
  reason: string;
  /** Priority */
  priority: 'high' | 'medium' | 'low';
  /** Tool to use for follow-up */
  tool?: string;
  /** Suggested parameters */
  parameters?: Record<string, any>;
}

/**
 * Response interpretation result
 */
export interface InterpretationResult {
  /** Human-readable summary */
  summary: string;
  /** Main result extracted from response */
  mainResult: any;
  /** Confidence score (0-1) */
  confidence: number;
  /** Data quality assessment */
  dataQuality: DataQuality;
  /** Detected anomalies */
  anomalies: DataAnomaly[];
  /** Suggested follow-up actions */
  suggestedFollowUp: FollowUpAction[];
  /** Extracted key fields */
  keyFields?: Record<string, any>;
  /** Response pattern identified */
  pattern?: string;
}

/**
 * Response pattern
 */
interface ResponsePattern {
  name: string;
  test: (response: any) => boolean;
  extract: (response: any) => any;
  confidence: number;
}

/**
 * ResponseInterpreter class
 *
 * Interprets API responses and provides structured guidance
 */
export class ResponseInterpreter {
  private ajv: any;
  private patterns: ResponsePattern[];

  constructor() {
    this.ajv = new (Ajv as any)({ allErrors: true, strict: false });
    this.patterns = this.initializePatterns();
  }

  /**
   * Interpret an API response
   */
  interpret(response: any, intent?: string, schema?: any): InterpretationResult {
    // Detect response pattern
    const pattern = this.detectPattern(response);

    // Extract main result
    const mainResult = pattern ? pattern.extract(response) : response;

    // Extract key fields
    const keyFields = this.extractKeyFields(response);

    // Validate against schema if provided
    const schemaValidation = schema ? this.validateSchema(response, schema) : null;

    // Detect anomalies
    const anomalies = this.detectAnomalies(response, schema, schemaValidation);

    // Calculate confidence score
    const confidence = this.calculateConfidence(response, pattern, schemaValidation, anomalies);

    // Assess data quality
    const dataQuality = this.assessDataQuality(response, confidence, anomalies);

    // Generate summary
    const summary = this.generateSummary(response, mainResult, intent, pattern);

    // Suggest follow-up actions
    const suggestedFollowUp = this.suggestFollowUpActions(
      response,
      anomalies,
      intent,
      dataQuality
    );

    return {
      summary,
      mainResult,
      confidence,
      dataQuality,
      anomalies,
      suggestedFollowUp,
      keyFields,
      pattern: pattern?.name,
    };
  }

  /**
   * Initialize common response patterns
   */
  private initializePatterns(): ResponsePattern[] {
    return [
      // Paginated list pattern
      {
        name: 'paginated_list',
        test: (r) =>
          r &&
          typeof r === 'object' &&
          (('data' in r && Array.isArray(r.data)) ||
            ('items' in r && Array.isArray(r.items)) ||
            ('results' in r && Array.isArray(r.results))),
        extract: (r) => r.data || r.items || r.results || [],
        confidence: 0.9,
      },
      // Single resource pattern
      {
        name: 'single_resource',
        test: (r) => r && typeof r === 'object' && 'id' in r && !Array.isArray(r),
        extract: (r) => r,
        confidence: 0.8,
      },
      // GraphQL data wrapper pattern
      {
        name: 'graphql_data',
        test: (r) => r && typeof r === 'object' && 'data' in r && typeof r.data === 'object',
        extract: (r) => r.data,
        confidence: 0.85,
      },
      // Success/error wrapper pattern
      {
        name: 'success_wrapper',
        test: (r) =>
          r && typeof r === 'object' && 'success' in r && ('result' in r || 'data' in r),
        extract: (r) => r.result || r.data,
        confidence: 0.8,
      },
      // Array response
      {
        name: 'array',
        test: (r) => Array.isArray(r),
        extract: (r) => r,
        confidence: 0.9,
      },
    ];
  }

  /**
   * Detect which pattern matches the response
   */
  private detectPattern(response: any): ResponsePattern | null {
    for (const pattern of this.patterns) {
      if (pattern.test(response)) {
        return pattern;
      }
    }
    return null;
  }

  /**
   * Extract key fields from response
   */
  private extractKeyFields(response: any): Record<string, any> {
    if (!response || typeof response !== 'object') {
      return {};
    }

    const keyFields: Record<string, any> = {};

    // Common important fields
    const importantFields = [
      'id',
      'name',
      'title',
      'status',
      'state',
      'type',
      'count',
      'total',
      'price',
      'amount',
      'created',
      'createdAt',
      'updated',
      'updatedAt',
      'error',
      'message',
    ];

    for (const field of importantFields) {
      if (field in response) {
        keyFields[field] = response[field];
      }
    }

    return keyFields;
  }

  /**
   * Validate response against JSON schema
   */
  private validateSchema(response: any, schema: any): { valid: boolean; errors: any[] } {
    const validate = this.ajv.compile(schema);
    const valid = validate(response);

    return {
      valid,
      errors: validate.errors || [],
    };
  }

  /**
   * Detect data anomalies
   */
  private detectAnomalies(
    response: any,
    schema?: any,
    schemaValidation?: { valid: boolean; errors: any[] } | null
  ): DataAnomaly[] {
    const anomalies: DataAnomaly[] = [];

    // Check for null/undefined critical values
    if (response === null || response === undefined) {
      anomalies.push({
        field: 'response',
        expected: 'non-null value',
        actual: response,
        severity: 'critical',
        message: 'Response is null or undefined',
      });
      return anomalies;
    }

    // Schema validation errors
    if (schemaValidation && !schemaValidation.valid) {
      for (const error of schemaValidation.errors) {
        anomalies.push({
          field: error.instancePath || 'root',
          expected: error.message || 'valid value',
          actual: error.data,
          severity: 'warning',
          message: `Schema validation failed: ${error.message}`,
        });
      }
    }

    // Check for empty results
    if (Array.isArray(response) && response.length === 0) {
      anomalies.push({
        field: 'response',
        expected: 'non-empty array',
        actual: [],
        severity: 'info',
        message: 'Response is an empty array',
      });
    }

    // Check for error indicators
    if (typeof response === 'object') {
      if ('error' in response && response.error) {
        anomalies.push({
          field: 'error',
          expected: 'no error',
          actual: response.error,
          severity: 'critical',
          message: `API returned error: ${JSON.stringify(response.error)}`,
        });
      }

      // Check for missing expected fields in paginated responses
      if ('data' in response && Array.isArray(response.data)) {
        if (!('total' in response) && !('count' in response)) {
          anomalies.push({
            field: 'total/count',
            expected: 'pagination metadata',
            actual: 'missing',
            severity: 'info',
            message: 'Paginated response missing total count',
          });
        }
      }
    }

    return anomalies;
  }

  /**
   * Calculate confidence score
   */
  private calculateConfidence(
    response: any,
    pattern: ResponsePattern | null,
    schemaValidation: { valid: boolean; errors: any[] } | null,
    anomalies: DataAnomaly[]
  ): number {
    let confidence = 0.5; // Base confidence

    // Pattern recognition increases confidence
    if (pattern) {
      confidence = Math.max(confidence, pattern.confidence);
    }

    // Schema validation
    if (schemaValidation) {
      confidence = schemaValidation.valid ? confidence + 0.1 : confidence - 0.2;
    }

    // Anomalies reduce confidence
    const criticalAnomalies = anomalies.filter((a) => a.severity === 'critical').length;
    const warningAnomalies = anomalies.filter((a) => a.severity === 'warning').length;

    confidence -= criticalAnomalies * 0.3;
    confidence -= warningAnomalies * 0.1;

    // Clamp between 0 and 1
    return Math.max(0, Math.min(1, confidence));
  }

  /**
   * Assess data quality
   */
  private assessDataQuality(
    response: any,
    confidence: number,
    anomalies: DataAnomaly[]
  ): DataQuality {
    const criticalAnomalies = anomalies.filter((a) => a.severity === 'critical').length;
    const warningAnomalies = anomalies.filter((a) => a.severity === 'warning').length;

    // Critical anomalies = low quality
    if (criticalAnomalies > 0 || confidence < 0.4) {
      return DataQuality.LOW;
    }

    // Warning anomalies = medium quality
    if (warningAnomalies > 2 || confidence < 0.7) {
      return DataQuality.MEDIUM;
    }

    // Otherwise high quality
    return DataQuality.HIGH;
  }

  /**
   * Generate human-readable summary
   */
  private generateSummary(
    response: any,
    mainResult: any,
    intent?: string,
    pattern?: ResponsePattern | null
  ): string {
    const parts: string[] = [];

    // Start with intent if provided
    if (intent) {
      parts.push(`Intent: ${intent}.`);
    }

    // Describe the response
    if (Array.isArray(mainResult)) {
      parts.push(`Received array with ${mainResult.length} item(s).`);
    } else if (mainResult && typeof mainResult === 'object') {
      const keys = Object.keys(mainResult);
      parts.push(`Received object with ${keys.length} field(s).`);
    } else if (mainResult !== null && mainResult !== undefined) {
      parts.push(`Received ${typeof mainResult} value: ${JSON.stringify(mainResult)}.`);
    } else {
      parts.push('Received null or empty response.');
    }

    // Mention pattern if detected
    if (pattern) {
      parts.push(`Identified as ${pattern.name.replace(/_/g, ' ')} pattern.`);
    }

    return parts.join(' ');
  }

  /**
   * Suggest follow-up actions
   */
  private suggestFollowUpActions(
    response: any,
    anomalies: DataAnomaly[],
    intent?: string,
    dataQuality?: DataQuality
  ): FollowUpAction[] {
    const actions: FollowUpAction[] = [];

    // Critical anomalies suggest error handling
    const criticalAnomalies = anomalies.filter((a) => a.severity === 'critical');
    if (criticalAnomalies.length > 0) {
      actions.push({
        action: 'investigate_error',
        reason: `Found ${criticalAnomalies.length} critical anomaly/anomalies`,
        priority: 'high',
        tool: 'get_system_health',
        parameters: {},
      });
    }

    // Empty results suggest broadening search
    if (Array.isArray(response) && response.length === 0) {
      actions.push({
        action: 'broaden_search',
        reason: 'No results found, consider expanding search criteria',
        priority: 'medium',
      });
    }

    // Paginated responses suggest fetching more
    if (
      response &&
      typeof response === 'object' &&
      'data' in response &&
      Array.isArray(response.data)
    ) {
      if (response.data.length > 0) {
        actions.push({
          action: 'fetch_next_page',
          reason: 'Paginated response may have more data',
          priority: 'low',
          tool: 'call_rest_api',
        });
      }
    }

    // Low data quality suggests verification
    if (dataQuality === DataQuality.LOW) {
      actions.push({
        action: 'verify_data',
        reason: 'Low data quality detected, recommend verification',
        priority: 'high',
      });
    }

    // If response contains IDs, suggest fetching details
    if (response && typeof response === 'object') {
      const hasIds = this.hasMultipleIds(response);
      if (hasIds) {
        actions.push({
          action: 'fetch_details',
          reason: 'Response contains IDs that can be expanded',
          priority: 'medium',
        });
      }
    }

    return actions;
  }

  /**
   * Check if response contains multiple IDs
   */
  private hasMultipleIds(response: any): boolean {
    if (Array.isArray(response)) {
      return response.length > 0 && response.every((item) => item && 'id' in item);
    }

    if (response && typeof response === 'object' && 'data' in response) {
      return this.hasMultipleIds(response.data);
    }

    return false;
  }
}
