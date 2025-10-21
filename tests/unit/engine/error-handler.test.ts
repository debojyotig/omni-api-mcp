/**
 * Tests for AI-Friendly Error Handler
 */

import { describe, it, expect, beforeEach } from '@jest/globals';
import { ZodError } from 'zod';
import { ErrorHandler } from '../../../src/engine/error-handler.js';
import type { AIFriendlyError } from '../../../src/types/error.js';

describe('ErrorHandler', () => {
  describe('enhance', () => {
    it('should create basic AI-friendly error', () => {
      const error = ErrorHandler.enhance('SERVICE_NOT_FOUND', 'Service not found', {
        service: 'orders',
        tool: 'call_rest_api',
      });

      expect(error.code).toBe('SERVICE_NOT_FOUND');
      expect(error.message).toContain('orders');
      expect(error.category).toBe('configuration');
      expect(error.severity).toBe('error');
      expect(error.context.service).toBe('orders');
      expect(error.context.tool).toBe('call_rest_api');
      expect(error.recovery.canRetry).toBe(false);
      expect(error.recovery.suggestions.length).toBeGreaterThan(0);
      expect(error.timestamp).toBeDefined();
    });

    it('should include alternative tools in suggestions', () => {
      const error = ErrorHandler.enhance('SERVICE_NOT_FOUND', 'Service not found', {
        service: 'orders',
      });

      expect(error.recovery.alternativeTools).toBeDefined();
      expect(error.recovery.alternativeTools?.length).toBeGreaterThan(0);
      expect(error.recovery.alternativeTools?.[0].tool).toBe('get_service_stats');
      expect(error.recovery.alternativeTools?.[0].reason).toBeDefined();
    });

    it('should include available services in suggestions', () => {
      const error = ErrorHandler.enhance('SERVICE_NOT_FOUND', 'Service not found', {
        service: 'orders',
        availableServices: ['catalog', 'members', 'coingecko'],
      });

      const suggestions = error.recovery.suggestions.join(' ');
      expect(suggestions).toContain('catalog');
      expect(suggestions).toContain('members');
      expect(suggestions).toContain('coingecko');
    });

    it('should suggest similar service names', () => {
      const error = ErrorHandler.enhance('SERVICE_NOT_FOUND', 'Service not found', {
        service: 'order',
        availableServices: ['orders', 'catalog', 'members'],
      });

      const suggestions = error.recovery.suggestions.join(' ');
      expect(suggestions).toContain('orders');
    });

    it('should include original error when provided', () => {
      const originalError = new Error('Original error message');
      const error = ErrorHandler.enhance(
        'NETWORK_ERROR',
        'Network failed',
        {},
        originalError
      );

      expect(error.originalError).toBeDefined();
      expect(error.originalError?.name).toBe('Error');
      expect(error.originalError?.message).toBe('Original error message');
      expect(error.originalError?.stack).toBeDefined();
    });

    it('should set retry delay for retryable errors', () => {
      const error = ErrorHandler.enhance('TIMEOUT_ERROR', 'Request timed out', {
        service: 'orders',
      });

      expect(error.recovery.canRetry).toBe(true);
      expect(error.recovery.retryAfter).toBe(5000);
    });

    it('should not include retry delay for non-retryable errors', () => {
      const error = ErrorHandler.enhance('SERVICE_NOT_FOUND', 'Service not found', {
        service: 'orders',
      });

      expect(error.recovery.canRetry).toBe(false);
      expect(error.recovery.retryAfter).toBeUndefined();
    });
  });

  describe('enhanceValidationError', () => {
    it('should convert Zod validation error to AI-friendly error', () => {
      // Create a mock Zod error
      const zodError = new ZodError([
        {
          code: 'invalid_type',
          expected: 'string',
          received: 'number',
          path: ['service'],
          message: 'Expected string, received number',
        },
        {
          code: 'too_small',
          minimum: 1,
          type: 'string',
          inclusive: true,
          exact: false,
          path: ['path'],
          message: 'String must contain at least 1 character(s)',
        },
      ]);

      const error = ErrorHandler.enhanceValidationError(zodError, {
        tool: 'call_rest_api',
      });

      expect(error.code).toBe('VALIDATION_ERROR');
      expect(error.category).toBe('validation');
      expect(error.message).toContain('service');
      expect(error.message).toContain('path');
      expect(error.context.tool).toBe('call_rest_api');
      expect(error.recovery.suggestions.length).toBeGreaterThan(0);
    });

    it('should include failed field names in context', () => {
      const zodError = new ZodError([
        {
          code: 'invalid_type',
          expected: 'string',
          received: 'number',
          path: ['service'],
          message: 'Expected string, received number',
        },
      ]);

      const error = ErrorHandler.enhanceValidationError(zodError, {
        tool: 'call_rest_api',
        additionalContext: {},
      });

      // Check additional context has validation info (will be in originalError.details for Zod)
      expect(error.message).toContain('service');
    });
  });

  describe('enhanceNetworkError', () => {
    it('should enhance timeout errors', () => {
      const netError = new Error('Request timeout after 10000ms');
      const error = ErrorHandler.enhanceNetworkError(netError, 'orders', {
        tool: 'call_rest_api',
      });

      expect(error.code).toBe('TIMEOUT_ERROR');
      expect(error.category).toBe('network');
      expect(error.context.service).toBe('orders');
      expect(error.recovery.canRetry).toBe(true);
      expect(error.recovery.retryAfter).toBe(5000);
    });

    it('should enhance connection refused errors', () => {
      const netError = new Error('connect ECONNREFUSED 127.0.0.1:3000');
      const error = ErrorHandler.enhanceNetworkError(netError, 'orders', {
        tool: 'call_rest_api',
      });

      expect(error.code).toBe('NETWORK_ERROR');
      expect(error.category).toBe('network');
      expect(error.recovery.canRetry).toBe(true);
    });

    it('should enhance DNS not found errors', () => {
      const netError = new Error('getaddrinfo ENOTFOUND api.example.com');
      const error = ErrorHandler.enhanceNetworkError(netError, 'orders');

      expect(error.code).toBe('NETWORK_ERROR');
      expect(error.category).toBe('network');
    });
  });

  describe('enhanceAPIError', () => {
    it('should enhance 401 unauthorized errors', () => {
      const error = ErrorHandler.enhanceAPIError(
        401,
        'Unauthorized',
        'orders',
        { tool: 'call_rest_api' }
      );

      expect(error.code).toBe('AUTH_FAILED');
      expect(error.category).toBe('authentication');
      expect(error.severity).toBe('error');
      expect(error.context.service).toBe('orders');
    });

    it('should enhance 403 forbidden errors', () => {
      const error = ErrorHandler.enhanceAPIError(
        403,
        'Forbidden',
        'orders',
        { tool: 'call_rest_api' }
      );

      expect(error.code).toBe('AUTH_INSUFFICIENT_PERMISSIONS');
      expect(error.category).toBe('authentication');
    });

    it('should enhance 404 not found errors', () => {
      const error = ErrorHandler.enhanceAPIError(
        404,
        'Not Found',
        'orders',
        {
          tool: 'call_rest_api',
          additionalContext: { resource: '/api/orders/123' },
        }
      );

      expect(error.code).toBe('RESOURCE_NOT_FOUND');
      expect(error.category).toBe('api');
      expect(error.severity).toBe('info');
      expect(error.recovery.alternativeTools).toBeDefined();
    });

    it('should enhance 429 rate limit errors', () => {
      const error = ErrorHandler.enhanceAPIError(
        429,
        'Too Many Requests',
        'orders',
        {
          additionalContext: { retryAfter: 60 },
        }
      );

      expect(error.code).toBe('RATE_LIMIT_EXCEEDED');
      expect(error.recovery.canRetry).toBe(true);
      expect(error.recovery.retryAfter).toBe(60000);
    });

    it('should enhance 500 server errors', () => {
      const error = ErrorHandler.enhanceAPIError(
        500,
        'Internal Server Error',
        'orders'
      );

      expect(error.code).toBe('SERVICE_UNAVAILABLE');
      expect(error.category).toBe('network');
      expect(error.recovery.canRetry).toBe(true);
    });

    it('should enhance 503 service unavailable errors', () => {
      const error = ErrorHandler.enhanceAPIError(
        503,
        'Service Unavailable',
        'orders'
      );

      expect(error.code).toBe('SERVICE_UNAVAILABLE');
      expect(error.recovery.canRetry).toBe(true);
    });
  });

  describe('input sanitization', () => {
    it('should redact sensitive fields', () => {
      const error = ErrorHandler.enhance('VALIDATION_ERROR', 'Invalid input', {
        input: {
          username: 'john',
          password: 'secret123',
          apiKey: 'sk-1234567890',
          token: 'bearer-token',
        },
      });

      expect(error.context.input?.username).toBe('john');
      expect(error.context.input?.password).toBe('[REDACTED]');
      expect(error.context.input?.apiKey).toBe('[REDACTED]');
      expect(error.context.input?.token).toBe('[REDACTED]');
    });

    it('should redact sensitive fields in nested objects', () => {
      const error = ErrorHandler.enhance('VALIDATION_ERROR', 'Invalid input', {
        input: {
          user: {
            name: 'john',
            password: 'secret123',
          },
          auth: {
            token: 'bearer-token',
          },
        },
      });

      expect(error.context.input?.user?.name).toBe('john');
      expect(error.context.input?.user?.password).toBe('[REDACTED]');
      expect(error.context.input?.auth?.token).toBe('[REDACTED]');
    });

    it('should preserve non-sensitive fields', () => {
      const error = ErrorHandler.enhance('VALIDATION_ERROR', 'Invalid input', {
        input: {
          service: 'orders',
          method: 'GET',
          path: '/api/orders',
        },
      });

      expect(error.context.input?.service).toBe('orders');
      expect(error.context.input?.method).toBe('GET');
      expect(error.context.input?.path).toBe('/api/orders');
    });
  });

  describe('message template substitution', () => {
    it('should substitute service name', () => {
      const error = ErrorHandler.enhance('SERVICE_NOT_FOUND', 'Not found', {
        service: 'orders',
      });

      expect(error.message).toContain('orders');
      expect(error.message).toMatch(/Service "orders" not found/);
    });

    it('should substitute multiple variables', () => {
      const error = ErrorHandler.enhance('API_ERROR', 'Bad request', {
        service: 'orders',
        additionalContext: {
          statusCode: 400,
          apiMessage: 'Invalid order ID',
        },
      });

      expect(error.message).toContain('400');
      expect(error.message).toContain('Invalid order ID');
    });
  });

  describe('similar service matching', () => {
    it('should find exact substring matches', () => {
      const error = ErrorHandler.enhance('SERVICE_NOT_FOUND', 'Not found', {
        service: 'order',
        availableServices: ['orders', 'catalog', 'members'],
      });

      const suggestions = error.recovery.suggestions.join(' ');
      expect(suggestions).toContain('orders');
    });

    it('should find fuzzy matches', () => {
      const error = ErrorHandler.enhance('SERVICE_NOT_FOUND', 'Not found', {
        service: 'catlog', // typo
        availableServices: ['catalog', 'orders', 'members'],
      });

      const suggestions = error.recovery.suggestions.join(' ');
      expect(suggestions).toContain('catalog');
    });

    it('should limit to top 3 matches', () => {
      const error = ErrorHandler.enhance('SERVICE_NOT_FOUND', 'Not found', {
        service: 'a',
        availableServices: ['api', 'app', 'auth', 'account', 'admin'],
      });

      // Count how many services are mentioned in suggestions
      const suggestions = error.recovery.suggestions.join(' ');
      const matches = ['api', 'app', 'auth', 'account', 'admin'].filter((s) =>
        suggestions.includes(s)
      );

      // Should have some matches but not all 5
      expect(matches.length).toBeGreaterThan(0);
      expect(matches.length).toBeLessThanOrEqual(3);
    });
  });

  describe('alternative tools', () => {
    it('should include get_service_stats for SERVICE_NOT_FOUND', () => {
      const error = ErrorHandler.enhance('SERVICE_NOT_FOUND', 'Not found', {
        service: 'orders',
      });

      const altTools = error.recovery.alternativeTools;
      expect(altTools).toBeDefined();
      expect(altTools?.find((t) => t.tool === 'get_service_stats')).toBeDefined();
    });

    it('should include introspect_graphql_schema for GraphQL errors', () => {
      const error = ErrorHandler.enhance('GRAPHQL_ERROR', 'Query failed', {
        service: 'catalog',
      });

      const altTools = error.recovery.alternativeTools;
      expect(altTools).toBeDefined();
      expect(
        altTools?.find((t) => t.tool === 'introspect_graphql_schema')
      ).toBeDefined();
    });

    it('should include explore_rest_patterns for RESOURCE_NOT_FOUND', () => {
      const error = ErrorHandler.enhance('RESOURCE_NOT_FOUND', 'Not found', {
        service: 'orders',
      });

      const altTools = error.recovery.alternativeTools;
      expect(altTools).toBeDefined();
      expect(altTools?.find((t) => t.tool === 'explore_rest_patterns')).toBeDefined();
    });

    it('should include example params for alternative tools', () => {
      const error = ErrorHandler.enhance('GRAPHQL_ERROR', 'Query failed', {
        service: 'catalog',
      });

      const introspectTool = error.recovery.alternativeTools?.find(
        (t) => t.tool === 'introspect_graphql_schema'
      );

      expect(introspectTool?.exampleParams).toBeDefined();
      expect(introspectTool?.exampleParams?.service).toBe('catalog');
      expect(introspectTool?.confidence).toBeDefined();
    });
  });

  describe('error categories and severities', () => {
    it('should assign correct category for configuration errors', () => {
      const error = ErrorHandler.enhance('SERVICE_NOT_FOUND', 'Not found', {});
      expect(error.category).toBe('configuration');
    });

    it('should assign correct category for auth errors', () => {
      const error = ErrorHandler.enhance('AUTH_FAILED', 'Auth failed', {});
      expect(error.category).toBe('authentication');
    });

    it('should assign correct category for network errors', () => {
      const error = ErrorHandler.enhance('NETWORK_ERROR', 'Network failed', {});
      expect(error.category).toBe('network');
    });

    it('should assign correct category for validation errors', () => {
      const error = ErrorHandler.enhance('VALIDATION_ERROR', 'Validation failed', {});
      expect(error.category).toBe('validation');
    });

    it('should assign correct severity levels', () => {
      const critical = ErrorHandler.enhance('INVALID_SERVICE_CONFIG', 'Config invalid', {});
      const error = ErrorHandler.enhance('AUTH_FAILED', 'Auth failed', {});
      const warning = ErrorHandler.enhance('TIMEOUT_ERROR', 'Timeout', {});
      const info = ErrorHandler.enhance('RESOURCE_NOT_FOUND', 'Not found', {});

      expect(critical.severity).toBe('critical');
      expect(error.severity).toBe('error');
      expect(warning.severity).toBe('warning');
      expect(info.severity).toBe('info');
    });
  });

  describe('context preservation', () => {
    it('should preserve tool name', () => {
      const error = ErrorHandler.enhance('EXECUTION_ERROR', 'Failed', {
        tool: 'call_rest_api',
      });

      expect(error.context.tool).toBe('call_rest_api');
    });

    it('should preserve user intent', () => {
      const error = ErrorHandler.enhance('SERVICE_NOT_FOUND', 'Not found', {
        service: 'orders',
        userIntent: 'fetch order data for member',
      });

      expect(error.context.userIntent).toBe('fetch order data for member');
    });

    it('should include available options', () => {
      const error = ErrorHandler.enhance('SERVICE_NOT_FOUND', 'Not found', {
        availableServices: ['catalog', 'members'],
      });

      expect(error.context.availableOptions).toEqual(['catalog', 'members']);
    });
  });

  describe('backward compatibility', () => {
    it('should create simple error format', () => {
      const error = ErrorHandler.createSimpleError('TEST_ERROR', 'Test message');

      expect(error.code).toBe('TEST_ERROR');
      expect(error.message).toBe('Test message');
      expect(error.details).toBeUndefined();
    });
  });

  describe('unknown error codes', () => {
    it('should handle unknown error codes gracefully', () => {
      const error = ErrorHandler.enhance('UNKNOWN_ERROR_CODE', 'Some error', {});

      expect(error.code).toBe('UNKNOWN_ERROR_CODE');
      expect(error.category).toBe('internal');
      expect(error.severity).toBe('error');
      expect(error.recovery.canRetry).toBe(false);
      expect(error.recovery.suggestions.length).toBeGreaterThan(0);
    });
  });
});
