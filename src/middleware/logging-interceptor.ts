/**
 * Logging Interceptor - Auto-instrumentation for tools and API calls
 * Provides transparent logging without modifying tool/client logic
 */

import type { Logger as PinoLogger } from 'pino';
import { generateTraceId } from '../engine/logger.js';
import type {
  ToolExecutionContext,
  APICallContext,
  CacheOperationContext,
  PatternLearningContext,
} from '../types/telemetry.js';

/**
 * Tool execution wrapper with automatic logging
 * @param logger - Logger to use
 * @param toolName - Name of the tool
 * @param execute - Tool execution function
 * @param input - Tool input
 * @returns Tool execution result
 */
export async function logToolExecution<TInput, TOutput>(
  logger: PinoLogger,
  toolName: string,
  execute: (input: TInput) => Promise<TOutput>,
  input: TInput
): Promise<TOutput> {
  const traceId = generateTraceId();
  const startTime = Date.now();

  const context: ToolExecutionContext = {
    toolName,
    traceId,
    startTime,
  };

  // Log start (DEBUG level to reduce noise)
  logger.debug(
    {
      tool: toolName,
      traceId,
      input: sanitizeInput(input),
    },
    'Tool execution started'
  );

  try {
    const result = await execute(input);
    const duration = Date.now() - startTime;

    // Log success (INFO level)
    logger.info(
      {
        tool: toolName,
        traceId,
        duration,
        success: (result as any)?.success ?? true,
        statusCode: (result as any)?.statusCode,
      },
      'Tool execution completed'
    );

    return result;
  } catch (error) {
    const duration = Date.now() - startTime;

    // Log failure (ERROR level)
    logger.error(
      {
        tool: toolName,
        traceId,
        duration,
        success: false,
        error: {
          message: error instanceof Error ? error.message : String(error),
          code: (error as any)?.code,
          stack: error instanceof Error ? error.stack : undefined,
        },
      },
      'Tool execution failed'
    );

    throw error;
  }
}

/**
 * API call wrapper with automatic logging
 * @param logger - Logger to use
 * @param service - Service identifier
 * @param method - HTTP method
 * @param path - API path
 * @param execute - API call function
 * @param traceId - Optional trace ID for correlation
 * @returns API call result
 */
export async function logAPICall<T>(
  logger: PinoLogger,
  service: string,
  method: string,
  path: string,
  execute: () => Promise<T>,
  traceId?: string
): Promise<T> {
  const callTraceId = traceId || generateTraceId();
  const startTime = Date.now();

  const context: APICallContext = {
    service,
    method,
    path,
    traceId: callTraceId,
    startTime,
  };

  // Log API call start (DEBUG level)
  logger.debug(
    {
      service,
      method,
      path,
      traceId: callTraceId,
    },
    'API call started'
  );

  try {
    const result = await execute();
    const duration = Date.now() - startTime;

    // Log API call success (INFO level)
    logger.info(
      {
        service,
        method,
        path,
        traceId: callTraceId,
        duration,
        statusCode: (result as any)?.status || (result as any)?.statusCode,
        success: true,
      },
      'API call completed'
    );

    return result;
  } catch (error) {
    const duration = Date.now() - startTime;

    // Log API call failure (ERROR level)
    logger.error(
      {
        service,
        method,
        path,
        traceId: callTraceId,
        duration,
        success: false,
        error: {
          message: error instanceof Error ? error.message : String(error),
          code: (error as any)?.code || (error as any)?.statusCode,
          stack: error instanceof Error ? error.stack : undefined,
        },
      },
      'API call failed'
    );

    throw error;
  }
}

/**
 * Cache operation wrapper with automatic logging
 * @param logger - Logger to use
 * @param operation - Cache operation type
 * @param execute - Cache operation function
 * @param key - Cache key (optional)
 * @param type - Cache type (optional)
 * @returns Cache operation result
 */
export async function logCacheOperation<T>(
  logger: PinoLogger,
  operation: CacheOperationContext['operation'],
  execute: () => Promise<T>,
  key?: string,
  type?: string
): Promise<T> {
  const startTime = Date.now();

  // Log cache operation (TRACE level - very verbose)
  logger.trace(
    {
      operation,
      key,
      type,
    },
    'Cache operation started'
  );

  try {
    const result = await execute();
    const duration = Date.now() - startTime;

    // Log based on result
    const hit = result !== undefined && result !== null;
    logger.trace(
      {
        operation,
        key,
        type,
        duration,
        hit,
      },
      hit ? 'Cache hit' : 'Cache miss'
    );

    return result;
  } catch (error) {
    const duration = Date.now() - startTime;

    logger.debug(
      {
        operation,
        key,
        type,
        duration,
        error: {
          message: error instanceof Error ? error.message : String(error),
        },
      },
      'Cache operation failed'
    );

    throw error;
  }
}

/**
 * Pattern learning operation wrapper with automatic logging
 * @param logger - Logger to use
 * @param operation - Pattern learning operation type
 * @param execute - Pattern learning function
 * @param context - Additional context
 * @returns Pattern learning result
 */
export async function logPatternLearning<T>(
  logger: PinoLogger,
  operation: PatternLearningContext['operation'],
  execute: () => Promise<T>,
  context?: Partial<PatternLearningContext>
): Promise<T> {
  const startTime = Date.now();
  const traceId = context?.traceId || generateTraceId();

  logger.debug(
    {
      operation,
      ...context,
      traceId,
    },
    'Pattern learning operation started'
  );

  try {
    const result = await execute();
    const duration = Date.now() - startTime;

    logger.info(
      {
        operation,
        ...context,
        traceId,
        duration,
        success: true,
      },
      'Pattern learning operation completed'
    );

    return result;
  } catch (error) {
    const duration = Date.now() - startTime;

    logger.error(
      {
        operation,
        ...context,
        traceId,
        duration,
        success: false,
        error: {
          message: error instanceof Error ? error.message : String(error),
          code: (error as any)?.code,
        },
      },
      'Pattern learning operation failed'
    );

    throw error;
  }
}

/**
 * Sanitize input for logging (remove sensitive data)
 * @param input - Input to sanitize
 * @returns Sanitized input
 */
function sanitizeInput(input: any): any {
  if (!input || typeof input !== 'object') {
    return input;
  }

  const sanitized = { ...input };

  // Remove known sensitive fields
  const sensitiveFields = [
    'password',
    'token',
    'apiKey',
    'secret',
    'authorization',
    'bearer',
    'api_key',
    'access_token',
    'refresh_token',
  ];

  for (const field of sensitiveFields) {
    if (field in sanitized) {
      sanitized[field] = '[REDACTED]';
    }
  }

  // Recursively sanitize nested objects
  for (const key in sanitized) {
    if (typeof sanitized[key] === 'object' && sanitized[key] !== null) {
      sanitized[key] = sanitizeInput(sanitized[key]);
    }
  }

  return sanitized;
}

/**
 * Create a logging wrapper for any async function
 * @param logger - Logger to use
 * @param name - Operation name
 * @param fn - Function to wrap
 * @param context - Additional context
 * @returns Wrapped function
 */
export function createLoggingWrapper<TArgs extends any[], TReturn>(
  logger: PinoLogger,
  name: string,
  fn: (...args: TArgs) => Promise<TReturn>,
  context?: Record<string, any>
): (...args: TArgs) => Promise<TReturn> {
  return async (...args: TArgs): Promise<TReturn> => {
    const traceId = generateTraceId();
    const startTime = Date.now();

    logger.debug(
      {
        operation: name,
        traceId,
        ...context,
      },
      `${name} started`
    );

    try {
      const result = await fn(...args);
      const duration = Date.now() - startTime;

      logger.info(
        {
          operation: name,
          traceId,
          duration,
          success: true,
          ...context,
        },
        `${name} completed`
      );

      return result;
    } catch (error) {
      const duration = Date.now() - startTime;

      logger.error(
        {
          operation: name,
          traceId,
          duration,
          success: false,
          error: {
            message: error instanceof Error ? error.message : String(error),
            code: (error as any)?.code,
            stack: error instanceof Error ? error.stack : undefined,
          },
          ...context,
        },
        `${name} failed`
      );

      throw error;
    }
  };
}
