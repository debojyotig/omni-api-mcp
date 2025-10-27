/**
 * Logger - Structured logging with Pino
 * Provides fast, production-ready observability for MCP server
 */

import pino, { type Logger as PinoLogger } from 'pino';
import { LogLevel, LogModule } from '../types/telemetry.js';

/**
 * Logger configuration options
 */
export interface LoggerConfig {
  level?: LogLevel | string;
  pretty?: boolean;
  redact?: string[];
  destination?: string;
}

/**
 * Default redaction paths for sensitive data
 */
const DEFAULT_REDACT_PATHS = [
  '*.password',
  '*.token',
  '*.apiKey',
  '*.secret',
  '*.authorization',
  '*.bearer',
  '*.api_key',
  '*.access_token',
  '*.refresh_token',
  'req.headers.authorization',
  'req.headers.cookie',
];

/**
 * Create a Pino logger instance
 * @param config - Logger configuration
 * @returns Configured Pino logger
 */
export function createLogger(config?: LoggerConfig): PinoLogger {
  const isDevelopment = process.env.NODE_ENV !== 'production';
  const logLevel = config?.level || process.env.LOG_LEVEL || (isDevelopment ? 'debug' : 'info');
  const usePretty = config?.pretty ?? isDevelopment;

  // Detect if running in stdio mode (MCP server)
  // When stdin is not a TTY, we're in stdio mode and MUST write logs to stderr
  const isStdioMode = !process.stdin.isTTY;

  const pinoConfig: pino.LoggerOptions = {
    level: logLevel,

    // Base fields in every log entry
    base: {
      service: 'omni-api-mcp',
      version: process.env.npm_package_version || '1.0.0',
      environment: process.env.NODE_ENV || 'development',
    },

    // Timestamp formatting
    timestamp: pino.stdTimeFunctions.isoTime,

    // Redact sensitive data
    redact: {
      paths: [...DEFAULT_REDACT_PATHS, ...(config?.redact || [])],
      remove: true, // Remove instead of masking
    },

    // Error serialization
    serializers: {
      error: pino.stdSerializers.err,
    },

    // Formatters for better structure
    formatters: {
      level: (label) => {
        return { level: label };
      },
    },
  };

  // Add pretty printing for development
  if (usePretty) {
    pinoConfig.transport = {
      target: 'pino-pretty',
      options: {
        colorize: true,
        translateTime: 'HH:MM:ss.l',
        ignore: 'pid,hostname',
        singleLine: false,
        messageFormat: '{module} | {msg}',
        // CRITICAL: In stdio mode, pino-pretty MUST write to stderr
        // Otherwise it pollutes stdout and breaks JSON-RPC protocol
        destination: isStdioMode ? 2 : 1, // 2 = stderr, 1 = stdout
      },
    };
  }

  // Create logger with optional file destination
  if (config?.destination) {
    return pino(pinoConfig, pino.destination(config.destination));
  }

  // In stdio mode without pretty printing, write to stderr
  if (isStdioMode && !usePretty) {
    return pino(pinoConfig, pino.destination(2)); // stderr
  }

  return pino(pinoConfig);
}

/**
 * Base logger instance
 */
export const logger = createLogger();

/**
 * Child loggers for different modules
 */
export const toolLogger = logger.child({ module: LogModule.TOOLS });
export const apiLogger = logger.child({ module: LogModule.API_CLIENT });
export const learningLogger = logger.child({ module: LogModule.LEARNING });
export const cacheLogger = logger.child({ module: LogModule.CACHE });
export const authLogger = logger.child({ module: LogModule.AUTH });
export const healthLogger = logger.child({ module: LogModule.HEALTH });
export const serverLogger = logger.child({ module: LogModule.SERVER });

/**
 * Create a child logger for a specific module
 * @param module - Module name
 * @param context - Additional context to include in all logs
 * @returns Child logger
 */
export function createChildLogger(
  module: LogModule | string,
  context?: Record<string, any>
): PinoLogger {
  return logger.child({ module, ...context });
}

/**
 * Generate a unique trace ID for request correlation
 * @returns UUID v4 trace ID
 */
export function generateTraceId(): string {
  // Simple UUID v4 implementation
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

/**
 * Measure execution time and log result
 * @param logger - Logger to use
 * @param name - Operation name
 * @param fn - Function to execute
 * @param context - Additional context
 * @returns Function result
 */
export async function loggedExecution<T>(
  logger: PinoLogger,
  name: string,
  fn: () => Promise<T>,
  context?: Record<string, any>
): Promise<T> {
  const startTime = Date.now();
  const traceId = generateTraceId();

  logger.debug({ ...context, traceId }, `${name} started`);

  try {
    const result = await fn();
    const duration = Date.now() - startTime;

    logger.info(
      { ...context, traceId, duration, success: true },
      `${name} completed`
    );

    return result;
  } catch (error) {
    const duration = Date.now() - startTime;

    logger.error(
      {
        ...context,
        traceId,
        duration,
        success: false,
        error: {
          message: error instanceof Error ? error.message : String(error),
          code: (error as any)?.code,
          stack: error instanceof Error ? error.stack : undefined,
        },
      },
      `${name} failed`
    );

    throw error;
  }
}

/**
 * Log levels for conditional logging
 */
export { LogLevel, LogModule };
