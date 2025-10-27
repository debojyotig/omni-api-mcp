/**
 * Error Code Taxonomy for Omni-API MCP Server
 *
 * Comprehensive catalog of all error codes with metadata to enable AI-friendly error handling
 */

import type { ErrorCodeMetadata } from '../types/error.js';

/**
 * Error code registry
 */
export const ERROR_CODES: Record<string, ErrorCodeMetadata> = {
  // ===== Configuration Errors =====
  SERVICE_NOT_FOUND: {
    code: 'SERVICE_NOT_FOUND',
    category: 'configuration',
    severity: 'error',
    messageTemplate: 'Service "{service}" not found in registry',
    defaultSuggestions: [
      'Check the service name spelling',
      'Call get_service_stats to list all available services',
      'Verify the service is configured in services.json',
    ],
    retryable: false,
    alternativeTools: ['get_service_stats'],
    commonCauses: [
      'Typo in service name',
      'Service not configured',
      'Service disabled in config',
    ],
  },

  SERVICE_DISABLED: {
    code: 'SERVICE_DISABLED',
    category: 'configuration',
    severity: 'warning',
    messageTemplate: 'Service "{service}" is disabled',
    defaultSuggestions: [
      'Enable the service in configuration',
      'Use an alternative service',
      'Contact administrator to enable service',
    ],
    retryable: false,
    commonCauses: [
      'Service explicitly disabled in config',
      'Service under maintenance',
    ],
  },

  INVALID_SERVICE_CONFIG: {
    code: 'INVALID_SERVICE_CONFIG',
    category: 'configuration',
    severity: 'critical',
    messageTemplate: 'Service "{service}" has invalid configuration',
    defaultSuggestions: [
      'Check service configuration in services.json',
      'Validate against configuration schema',
      'Review error details for specific validation failures',
    ],
    retryable: false,
    commonCauses: [
      'Missing required config fields',
      'Invalid URL format',
      'Invalid auth configuration',
    ],
  },

  // ===== Authentication Errors =====
  AUTH_FAILED: {
    code: 'AUTH_FAILED',
    category: 'authentication',
    severity: 'error',
    messageTemplate: 'Authentication failed for service "{service}"',
    defaultSuggestions: [
      'Verify credentials in .env file',
      'Check if API token has expired',
      'Confirm correct authentication type is configured',
    ],
    retryable: false,
    commonCauses: [
      'Invalid or expired credentials',
      'Wrong auth type configured',
      'Missing environment variable',
    ],
  },

  AUTH_TOKEN_EXPIRED: {
    code: 'AUTH_TOKEN_EXPIRED',
    category: 'authentication',
    severity: 'warning',
    messageTemplate: 'Authentication token expired for service "{service}"',
    defaultSuggestions: [
      'Token will be refreshed automatically if OAuth2',
      'Update token in environment variables',
      'Check token expiration settings',
    ],
    retryable: true,
    retryAfter: 1000, // Retry after 1 second (allows refresh)
    commonCauses: [
      'Token naturally expired',
      'System clock skew',
    ],
  },

  AUTH_INSUFFICIENT_PERMISSIONS: {
    code: 'AUTH_INSUFFICIENT_PERMISSIONS',
    category: 'authentication',
    severity: 'error',
    messageTemplate: 'Insufficient permissions for "{operation}" on service "{service}"',
    defaultSuggestions: [
      'Check API token permissions/scopes',
      'Request elevated access from API administrator',
      'Use different credentials with appropriate permissions',
    ],
    retryable: false,
    commonCauses: [
      'Token has insufficient scopes',
      'Resource requires special permissions',
      'Using read-only token for write operation',
    ],
  },

  // ===== Network Errors =====
  NETWORK_ERROR: {
    code: 'NETWORK_ERROR',
    category: 'network',
    severity: 'warning',
    messageTemplate: 'Network error connecting to "{service}"',
    defaultSuggestions: [
      'Check network connectivity',
      'Verify service URL is correct',
      'Try again - this may be transient',
    ],
    retryable: true,
    retryAfter: 2000,
    commonCauses: [
      'Temporary network issue',
      'DNS resolution failure',
      'Firewall blocking connection',
    ],
  },

  TIMEOUT_ERROR: {
    code: 'TIMEOUT_ERROR',
    category: 'network',
    severity: 'warning',
    messageTemplate: 'Request to "{service}" timed out after {timeout}ms',
    defaultSuggestions: [
      'Try again - service may be slow',
      'Increase timeout in configuration',
      'Check if service is under heavy load',
    ],
    retryable: true,
    retryAfter: 5000,
    commonCauses: [
      'Service is slow or overloaded',
      'Large data transfer',
      'Network congestion',
    ],
  },

  SERVICE_UNAVAILABLE: {
    code: 'SERVICE_UNAVAILABLE',
    category: 'network',
    severity: 'error',
    messageTemplate: 'Service "{service}" is unavailable (HTTP {statusCode})',
    defaultSuggestions: [
      'Service may be down for maintenance',
      'Try again later',
      'Check service status page if available',
    ],
    retryable: true,
    retryAfter: 10000,
    commonCauses: [
      'Service maintenance',
      'Service outage',
      'Rate limit exceeded',
    ],
  },

  // ===== Validation Errors =====
  VALIDATION_ERROR: {
    code: 'VALIDATION_ERROR',
    category: 'validation',
    severity: 'error',
    messageTemplate: 'Input validation failed: {validationError}',
    defaultSuggestions: [
      'Check input parameters match required schema',
      'Review error details for specific validation failures',
      'Refer to tool documentation for parameter requirements',
    ],
    retryable: false,
    commonCauses: [
      'Missing required parameter',
      'Invalid parameter type',
      'Parameter out of valid range',
    ],
  },

  INVALID_PATH_PARAMETERS: {
    code: 'INVALID_PATH_PARAMETERS',
    category: 'validation',
    severity: 'error',
    messageTemplate: 'Path contains unsubstituted parameters: {missingParams}',
    defaultSuggestions: [
      'Provide all required path parameters',
      'Check path parameter names match template',
      'Example: path="/users/{id}" requires pathParams={"id": "123"}',
    ],
    retryable: false,
    commonCauses: [
      'Missing pathParams parameter',
      'Typo in parameter name',
      'Empty path parameter value',
    ],
  },

  INVALID_JSON: {
    code: 'INVALID_JSON',
    category: 'validation',
    severity: 'error',
    messageTemplate: 'Invalid JSON in {location}: {parseError}',
    defaultSuggestions: [
      'Check JSON syntax',
      'Ensure proper escaping of special characters',
      'Validate JSON with a linter',
    ],
    retryable: false,
    commonCauses: [
      'Syntax error in JSON',
      'Unescaped quotes',
      'Trailing commas',
    ],
  },

  WRONG_API_TYPE: {
    code: 'WRONG_API_TYPE',
    category: 'validation',
    severity: 'error',
    messageTemplate: 'Service "{service}" uses {serviceType} API, not the requested API type',
    defaultSuggestions: [
      'Use the correct tool for the service API type',
      'Check service capabilities with get_service_stats',
      'Review available services for the requested API type',
    ],
    retryable: false,
    alternativeTools: ['call_rest_api', 'call_graphql', 'get_service_stats'],
    commonCauses: [
      'Using call_graphql with REST service',
      'Using call_rest_api with GraphQL service',
      'Misunderstanding service capabilities',
    ],
  },

  // ===== API Errors =====
  API_ERROR: {
    code: 'API_ERROR',
    category: 'api',
    severity: 'error',
    messageTemplate: 'API returned error (HTTP {statusCode}): {apiMessage}',
    defaultSuggestions: [
      'Review API error details',
      'Check if request parameters are correct',
      'Consult API documentation for this endpoint',
    ],
    retryable: false,
    commonCauses: [
      'Invalid request parameters',
      'Resource not found',
      'Business logic validation failed',
    ],
  },

  RESOURCE_NOT_FOUND: {
    code: 'RESOURCE_NOT_FOUND',
    category: 'api',
    severity: 'info',
    messageTemplate: 'Resource not found: {resource}',
    defaultSuggestions: [
      'Verify the resource ID is correct',
      'Check if resource has been deleted',
      'Try searching for the resource first',
    ],
    retryable: false,
    alternativeTools: ['explore_rest_patterns', 'search_learned_patterns'],
    commonCauses: [
      'Wrong resource ID',
      'Resource deleted',
      'Wrong endpoint',
    ],
  },

  RATE_LIMIT_EXCEEDED: {
    code: 'RATE_LIMIT_EXCEEDED',
    category: 'api',
    severity: 'warning',
    messageTemplate: 'Rate limit exceeded for "{service}". Retry after {retryAfter}s',
    defaultSuggestions: [
      'Wait before retrying',
      'Reduce request frequency',
      'Check rate limit settings',
    ],
    retryable: true,
    retryAfter: 60000, // Default: 60 seconds
    commonCauses: [
      'Too many requests in short time',
      'Exceeded API quota',
    ],
  },

  RESPONSE_TOO_LARGE: {
    code: 'RESPONSE_TOO_LARGE',
    category: 'api',
    severity: 'error',
    messageTemplate: 'API response would exceed safe token limit',
    defaultSuggestions: [
      'Use more specific query filters',
      'Reduce the time range for time-series data',
      'Use pagination with smaller page sizes',
      'Use aggregate endpoints instead of detailed search',
    ],
    retryable: false,
    commonCauses: [
      'Query time range too broad',
      'No filters applied to large dataset',
      'Requesting too many results per page',
    ],
  },

  // ===== GraphQL Errors =====
  GRAPHQL_ERROR: {
    code: 'GRAPHQL_ERROR',
    category: 'api',
    severity: 'error',
    messageTemplate: 'GraphQL query failed: {graphqlError}',
    defaultSuggestions: [
      'Check GraphQL query syntax',
      'Use introspect_graphql_schema to discover available fields',
      'Review GraphQL error details',
    ],
    retryable: false,
    alternativeTools: ['introspect_graphql_schema'],
    commonCauses: [
      'Invalid GraphQL syntax',
      'Querying non-existent fields',
      'Missing required arguments',
    ],
  },

  GRAPHQL_VALIDATION_ERROR: {
    code: 'GRAPHQL_VALIDATION_ERROR',
    category: 'validation',
    severity: 'error',
    messageTemplate: 'GraphQL query validation failed: {validationError}',
    defaultSuggestions: [
      'Use introspect_graphql_schema to see available types',
      'Check field names and argument types',
      'Validate query structure',
    ],
    retryable: false,
    alternativeTools: ['introspect_graphql_schema'],
    commonCauses: [
      'Field does not exist',
      'Wrong argument types',
      'Missing required arguments',
    ],
  },

  // ===== Discovery Errors =====
  DISCOVERY_FAILED: {
    code: 'DISCOVERY_FAILED',
    category: 'discovery',
    severity: 'warning',
    messageTemplate: 'API discovery failed for "{service}": {reason}',
    defaultSuggestions: [
      'Try with different patterns',
      'Manually specify endpoint if known',
      'Check if API requires authentication for discovery',
    ],
    retryable: true,
    retryAfter: 1000,
    alternativeTools: ['call_rest_api', 'call_graphql'],
    commonCauses: [
      'No matching endpoints found',
      'API requires auth for OPTIONS',
      'Non-standard API structure',
    ],
  },

  NO_PATTERNS_FOUND: {
    code: 'NO_PATTERNS_FOUND',
    category: 'discovery',
    severity: 'info',
    messageTemplate: 'No matching patterns found for "{query}"',
    defaultSuggestions: [
      'Try broader search terms',
      'Save successful API calls as patterns for future use',
      'Try API discovery tools first',
    ],
    retryable: false,
    alternativeTools: ['explore_rest_patterns', 'introspect_graphql_schema'],
    commonCauses: [
      'No patterns saved yet',
      'Search terms too specific',
      'Pattern database empty',
    ],
  },

  // ===== Pattern Learning Errors =====
  PATTERN_SAVE_FAILED: {
    code: 'PATTERN_SAVE_FAILED',
    category: 'pattern',
    severity: 'warning',
    messageTemplate: 'Failed to save pattern: {reason}',
    defaultSuggestions: [
      'Check pattern storage configuration',
      'Ensure write permissions',
      'Try again - may be transient',
    ],
    retryable: true,
    retryAfter: 1000,
    commonCauses: [
      'Storage write error',
      'Invalid pattern format',
      'Duplicate pattern name',
    ],
  },

  PATTERN_INVALID: {
    code: 'PATTERN_INVALID',
    category: 'pattern',
    severity: 'error',
    messageTemplate: 'Invalid pattern: {reason}',
    defaultSuggestions: [
      'Check pattern structure',
      'Ensure all required fields are present',
      'Review pattern documentation',
    ],
    retryable: false,
    commonCauses: [
      'Missing required fields',
      'Invalid pattern type',
      'Malformed pattern data',
    ],
  },

  // ===== Cache Errors =====
  CACHE_ERROR: {
    code: 'CACHE_ERROR',
    category: 'cache',
    severity: 'warning',
    messageTemplate: 'Cache operation failed: {reason}',
    defaultSuggestions: [
      'Operation will continue without cache',
      'Check cache configuration',
      'May experience slower performance',
    ],
    retryable: true,
    retryAfter: 1000,
    commonCauses: [
      'Cache backend unavailable',
      'Cache corruption',
      'Out of memory',
    ],
  },

  // ===== Internal Errors =====
  INTERNAL_ERROR: {
    code: 'INTERNAL_ERROR',
    category: 'internal',
    severity: 'critical',
    messageTemplate: 'Internal server error: {errorMessage}',
    defaultSuggestions: [
      'Try the operation again',
      'If persists, contact support',
      'Check server logs for details',
    ],
    retryable: true,
    retryAfter: 2000,
    commonCauses: [
      'Unexpected exception',
      'Code bug',
      'System resource exhaustion',
    ],
  },

  EXECUTION_ERROR: {
    code: 'EXECUTION_ERROR',
    category: 'internal',
    severity: 'error',
    messageTemplate: 'Tool execution failed: {errorMessage}',
    defaultSuggestions: [
      'Check input parameters',
      'Try the operation again',
      'Review error details',
    ],
    retryable: true,
    retryAfter: 1000,
    commonCauses: [
      'Invalid state',
      'Dependency failure',
      'Resource unavailable',
    ],
  },
};

/**
 * Get error code metadata
 */
export function getErrorCodeMetadata(code: string): ErrorCodeMetadata {
  return (
    ERROR_CODES[code] || {
      code,
      category: 'internal',
      severity: 'error',
      messageTemplate: 'Unknown error occurred',
      defaultSuggestions: ['Try the operation again', 'Contact support if issue persists'],
      retryable: false,
    }
  );
}

/**
 * Get all error codes for a category
 */
export function getErrorCodesByCategory(category: string): ErrorCodeMetadata[] {
  return Object.values(ERROR_CODES).filter((meta) => meta.category === category);
}

/**
 * Check if error code is retryable
 */
export function isRetryable(code: string): boolean {
  return getErrorCodeMetadata(code).retryable;
}

/**
 * Get retry delay for error code
 */
export function getRetryDelay(code: string): number | undefined {
  return getErrorCodeMetadata(code).retryAfter;
}
