/**
 * Telemetry and logging types for the MCP server
 * Provides structured logging with trace correlation
 */

/**
 * Log levels matching Pino levels
 */
export enum LogLevel {
  TRACE = 'trace',
  DEBUG = 'debug',
  INFO = 'info',
  WARN = 'warn',
  ERROR = 'error',
  FATAL = 'fatal',
}

/**
 * Module names for child loggers
 */
export enum LogModule {
  TOOLS = 'tools',
  API_CLIENT = 'api-client',
  LEARNING = 'pattern-learning',
  CACHE = 'cache',
  AUTH = 'auth',
  HEALTH = 'health',
  SERVER = 'server',
}

/**
 * Tool execution context for logging
 */
export interface ToolExecutionContext {
  toolName: string;
  traceId?: string;
  startTime: number;
  input?: any;
}

/**
 * API call context for logging
 */
export interface APICallContext {
  service: string;
  method: string;
  path: string;
  traceId?: string;
  startTime: number;
}

/**
 * Cache operation context for logging
 */
export interface CacheOperationContext {
  operation: 'get' | 'set' | 'delete' | 'clear';
  key?: string;
  type?: string;
  traceId?: string;
}

/**
 * Pattern learning context for logging
 */
export interface PatternLearningContext {
  operation: 'save' | 'search' | 'suggest' | 'record';
  patternId?: string;
  service?: string;
  traceId?: string;
}

/**
 * Error log context
 */
export interface ErrorContext {
  error: Error | unknown;
  context?: Record<string, any>;
  traceId?: string;
}

/**
 * Structured log entry
 */
export interface LogEntry {
  level: LogLevel;
  module: LogModule;
  message: string;
  timestamp: number;
  traceId?: string;
  data?: Record<string, any>;
  error?: {
    message: string;
    code?: string;
    stack?: string;
  };
}

/**
 * Log configuration
 */
export interface LogConfig {
  level: LogLevel;
  pretty: boolean; // Use pino-pretty for development
  redact: string[]; // Fields to redact (PII, secrets)
  destination?: string; // File path for logs (optional)
}
