/**
 * AI-Friendly Error Handler for Supply Chain API MCP Server
 *
 * Transforms simple errors into rich, actionable errors that enable AI agents to:
 * - Understand what went wrong
 * - Decide on next steps
 * - Try alternative approaches
 * - Self-recover from common issues
 */

import { ZodError } from 'zod';
import type {
  AIFriendlyError,
  ErrorContext,
  RecoverySuggestions,
  ErrorCategory,
  ErrorSeverity,
  AlternativeTool,
} from '../types/error.js';
import { getErrorCodeMetadata, ERROR_CODES } from './error-codes.js';

/**
 * Options for enhancing errors
 */
export interface EnhanceErrorOptions {
  /** Service being accessed (if applicable) */
  service?: string;
  /** Tool being executed */
  tool?: string;
  /** User's apparent intent */
  userIntent?: string;
  /** Input parameters (will be sanitized) */
  input?: Record<string, any>;
  /** Available services (for suggestions) */
  availableServices?: string[];
  /** Additional context */
  additionalContext?: Record<string, any>;
}

/**
 * Error Handler class
 */
export class ErrorHandler {
  /**
   * Enhance a simple error into an AI-friendly error
   */
  static enhance(
    code: string,
    message: string,
    options: EnhanceErrorOptions = {},
    originalError?: Error
  ): AIFriendlyError {
    const metadata = getErrorCodeMetadata(code);

    // Build error message with variable substitution
    const enhancedMessage = this.buildMessage(
      metadata.messageTemplate,
      message,
      options
    );

    // Build context
    const context = this.buildContext(options);

    // Build recovery suggestions
    const recovery = this.buildRecoverySuggestions(metadata, options);

    // Build AI-friendly error
    const error: AIFriendlyError = {
      code,
      message: enhancedMessage,
      category: metadata.category,
      severity: metadata.severity,
      context,
      recovery,
      timestamp: new Date().toISOString(),
    };

    // Add original error if provided
    if (originalError) {
      error.originalError = {
        name: originalError.name,
        message: originalError.message,
        stack: originalError.stack,
      };
    }

    return error;
  }

  /**
   * Enhance validation error (from Zod)
   */
  static enhanceValidationError(
    error: ZodError,
    options: EnhanceErrorOptions = {}
  ): AIFriendlyError {
    const issues = error.issues.map((issue) => {
      const path = issue.path.join('.');
      return `${path}: ${issue.message}`;
    });

    return this.enhance(
      'VALIDATION_ERROR',
      issues.join('; '),
      {
        ...options,
        additionalContext: {
          validationErrors: error.issues,
          failedFields: error.issues.map((i) => i.path.join('.')),
        },
      },
      error
    );
  }

  /**
   * Enhance network error
   */
  static enhanceNetworkError(
    error: Error,
    service: string,
    options: EnhanceErrorOptions = {}
  ): AIFriendlyError {
    // Determine specific error code based on error type
    let code = 'NETWORK_ERROR';

    if (error.message.includes('timeout') || error.message.includes('ETIMEDOUT')) {
      code = 'TIMEOUT_ERROR';
    } else if (error.message.includes('ENOTFOUND') || error.message.includes('ECONNREFUSED')) {
      code = 'NETWORK_ERROR';
    }

    return this.enhance(
      code,
      error.message,
      {
        ...options,
        service,
        additionalContext: {
          errorType: error.name,
        },
      },
      error
    );
  }

  /**
   * Enhance API error (from HTTP response)
   */
  static enhanceAPIError(
    statusCode: number,
    apiMessage: string,
    service: string,
    options: EnhanceErrorOptions = {}
  ): AIFriendlyError {
    // Determine specific error code based on status code
    let code = 'API_ERROR';

    if (statusCode === 401 || statusCode === 403) {
      if (statusCode === 401) {
        code = 'AUTH_FAILED';
      } else {
        code = 'AUTH_INSUFFICIENT_PERMISSIONS';
      }
    } else if (statusCode === 404) {
      code = 'RESOURCE_NOT_FOUND';
    } else if (statusCode === 429) {
      code = 'RATE_LIMIT_EXCEEDED';
    } else if (statusCode >= 500) {
      code = 'SERVICE_UNAVAILABLE';
    }

    return this.enhance(
      code,
      apiMessage,
      {
        ...options,
        service,
        additionalContext: {
          statusCode,
        },
      }
    );
  }

  /**
   * Build error message with variable substitution
   */
  private static buildMessage(
    template: string,
    fallbackMessage: string,
    options: EnhanceErrorOptions
  ): string {
    let message = template;

    // Substitute common variables
    const substitutions: Record<string, string> = {
      service: options.service || 'unknown',
      tool: options.tool || 'unknown',
      validationError: fallbackMessage,
      apiMessage: options.additionalContext?.apiMessage || fallbackMessage,
      graphqlError: fallbackMessage,
      errorMessage: fallbackMessage,
      reason: fallbackMessage,
      statusCode: options.additionalContext?.statusCode?.toString() || 'unknown',
      timeout: options.additionalContext?.timeout?.toString() || 'unknown',
      resource: options.additionalContext?.resource || 'unknown',
      retryAfter: options.additionalContext?.retryAfter?.toString() || 'unknown',
      query: options.additionalContext?.query || 'unknown',
      missingParams: options.additionalContext?.missingParams || 'unknown',
      location: options.additionalContext?.location || 'unknown',
      parseError: options.additionalContext?.parseError || 'unknown',
    };

    // Replace {var} with values
    for (const [key, value] of Object.entries(substitutions)) {
      message = message.replace(`{${key}}`, value);
    }

    return message;
  }

  /**
   * Build error context
   */
  private static buildContext(options: EnhanceErrorOptions): ErrorContext {
    const context: ErrorContext = {
      service: options.service,
      tool: options.tool,
      userIntent: options.userIntent,
    };

    // Add sanitized input (remove sensitive data)
    if (options.input) {
      context.input = this.sanitizeInput(options.input);
    }

    // Add available options
    if (options.availableServices && options.availableServices.length > 0) {
      context.availableOptions = options.availableServices;
    }

    return context;
  }

  /**
   * Build recovery suggestions
   */
  private static buildRecoverySuggestions(
    metadata: ReturnType<typeof getErrorCodeMetadata>,
    options: EnhanceErrorOptions
  ): RecoverySuggestions {
    const suggestions = [...metadata.defaultSuggestions];

    // Add context-specific suggestions
    if (metadata.code === 'SERVICE_NOT_FOUND' && options.availableServices) {
      // Find similar service names (simple fuzzy match)
      if (options.service) {
        const similar = this.findSimilarServices(
          options.service,
          options.availableServices
        );
        if (similar.length > 0) {
          suggestions.push(`Did you mean: ${similar.join(', ')}?`);
        } else {
          // No similar matches, show all available services
          suggestions.push(
            `Available services: ${options.availableServices.join(', ')}`
          );
        }
      } else {
        // No target service to match, show all available services
        suggestions.push(
          `Available services: ${options.availableServices.join(', ')}`
        );
      }
    }

    // Build alternative tools
    const alternativeTools = this.buildAlternativeTools(metadata, options);

    const recovery: RecoverySuggestions = {
      canRetry: metadata.retryable,
      suggestions,
      alternativeTools,
    };

    if (metadata.retryAfter) {
      recovery.retryAfter = metadata.retryAfter;
    }

    return recovery;
  }

  /**
   * Build alternative tool suggestions
   */
  private static buildAlternativeTools(
    metadata: ReturnType<typeof getErrorCodeMetadata>,
    options: EnhanceErrorOptions
  ): AlternativeTool[] | undefined {
    if (!metadata.alternativeTools || metadata.alternativeTools.length === 0) {
      return undefined;
    }

    const alternatives: AlternativeTool[] = [];

    for (const toolName of metadata.alternativeTools) {
      const alternative: AlternativeTool = {
        tool: toolName,
        reason: this.getAlternativeToolReason(toolName, metadata.code),
      };

      // Add example params for common tools
      if (toolName === 'get_service_stats') {
        alternative.exampleParams = {};
        alternative.confidence = 0.9;
      } else if (toolName === 'introspect_graphql_schema') {
        if (options.service) {
          alternative.exampleParams = {
            service: options.service,
          };
          alternative.confidence = 0.85;
        }
      } else if (toolName === 'explore_rest_patterns') {
        if (options.service) {
          alternative.exampleParams = {
            service: options.service,
            resource: 'resource_name',
          };
          alternative.confidence = 0.7;
        }
      }

      alternatives.push(alternative);
    }

    return alternatives.length > 0 ? alternatives : undefined;
  }

  /**
   * Get reason for alternative tool suggestion
   */
  private static getAlternativeToolReason(toolName: string, errorCode: string): string {
    const reasons: Record<string, Record<string, string>> = {
      get_service_stats: {
        SERVICE_NOT_FOUND: 'List all configured services to find the correct name',
        default: 'Check service availability and statistics',
      },
      introspect_graphql_schema: {
        GRAPHQL_ERROR: 'Discover available GraphQL types and fields',
        GRAPHQL_VALIDATION_ERROR: 'See the GraphQL schema to validate query structure',
        default: 'Explore GraphQL API structure',
      },
      explore_rest_patterns: {
        RESOURCE_NOT_FOUND: 'Discover available REST endpoints',
        DISCOVERY_FAILED: 'Try alternative discovery patterns',
        default: 'Find available API endpoints',
      },
      search_learned_patterns: {
        NO_PATTERNS_FOUND: 'Search for previously successful API calls',
        default: 'Find known working API patterns',
      },
    };

    return reasons[toolName]?.[errorCode] || reasons[toolName]?.default || 'May help resolve this issue';
  }

  /**
   * Sanitize input to remove sensitive data
   */
  private static sanitizeInput(input: Record<string, any>): Record<string, any> {
    const sanitized: Record<string, any> = {};
    const sensitiveKeys = ['password', 'token', 'apikey', 'secret', 'authorization'];

    for (const [key, value] of Object.entries(input)) {
      // Check if key contains sensitive terms (case-insensitive)
      const keyLower = key.toLowerCase();
      const isSensitive = sensitiveKeys.some((term) =>
        keyLower.includes(term)
      );

      // Always recurse into objects, even if key looks sensitive
      if (typeof value === 'object' && value !== null && !Array.isArray(value)) {
        sanitized[key] = this.sanitizeInput(value);
      } else if (isSensitive) {
        // Only redact primitive values
        sanitized[key] = '[REDACTED]';
      } else {
        sanitized[key] = value;
      }
    }

    return sanitized;
  }

  /**
   * Find similar service names (simple fuzzy match)
   */
  private static findSimilarServices(
    target: string,
    available: string[]
  ): string[] {
    const targetLower = target.toLowerCase();
    const scored: Array<{ service: string; score: number }> = [];

    for (const service of available) {
      const serviceLower = service.toLowerCase();

      // Check for substring match (highest score)
      if (serviceLower.includes(targetLower) || targetLower.includes(serviceLower)) {
        scored.push({ service, score: 1.0 });
        continue;
      }

      // Check for Levenshtein distance
      const distance = this.levenshteinDistance(targetLower, serviceLower);
      const maxLength = Math.max(targetLower.length, serviceLower.length);
      const similarity = 1 - distance / maxLength;

      if (similarity >= 0.7) {
        scored.push({ service, score: similarity });
      }
    }

    // Sort by score (descending) and return top 3
    return scored
      .sort((a, b) => b.score - a.score)
      .slice(0, 3)
      .map((item) => item.service);
  }

  /**
   * Calculate Levenshtein distance (edit distance)
   */
  private static levenshteinDistance(a: string, b: string): number {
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
            matrix[i - 1][j - 1] + 1, // substitution
            matrix[i][j - 1] + 1,     // insertion
            matrix[i - 1][j] + 1      // deletion
          );
        }
      }
    }

    return matrix[b.length][a.length];
  }

  /**
   * Create a simple error (for backward compatibility)
   */
  static createSimpleError(code: string, message: string): {
    code: string;
    message: string;
    details?: any;
  } {
    return { code, message };
  }
}
