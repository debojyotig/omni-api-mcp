/**
 * AI-Optimized Error Types for Supply Chain API MCP Server
 *
 * These error types are designed to enable AI agents to:
 * 1. Understand what went wrong (structured codes)
 * 2. Decide next steps (recovery suggestions)
 * 3. Try alternatives (alternative tools)
 * 4. Preserve context (what was attempted)
 */

/**
 * Error category for grouping related errors
 */
export type ErrorCategory =
  | 'configuration'    // Config/service registry issues
  | 'authentication'   // Auth failures
  | 'network'          // Network/connectivity issues
  | 'validation'       // Input validation errors
  | 'api'              // API response errors
  | 'internal'         // Internal server errors
  | 'discovery'        // API discovery failures
  | 'pattern'          // Pattern learning failures
  | 'cache';           // Cache-related errors

/**
 * Error severity for prioritization
 */
export type ErrorSeverity =
  | 'critical'   // Unrecoverable, requires immediate attention
  | 'error'      // Recoverable with user intervention
  | 'warning'    // Recoverable automatically
  | 'info';      // Informational, no action needed

/**
 * Recovery action that AI can take
 */
export interface RecoveryAction {
  /** Human-readable description */
  description: string;
  /** Tool to call (if applicable) */
  tool?: string;
  /** Tool parameters (if applicable) */
  params?: Record<string, any>;
  /** Whether this action is automatic or requires user confirmation */
  automatic?: boolean;
}

/**
 * Alternative tool suggestion
 */
export interface AlternativeTool {
  /** Tool name */
  tool: string;
  /** Why this tool might help */
  reason: string;
  /** Example parameters */
  exampleParams?: Record<string, any>;
  /** Confidence this will work (0-1) */
  confidence?: number;
}

/**
 * Error context - what was attempted
 */
export interface ErrorContext {
  /** Service being accessed (if applicable) */
  service?: string;
  /** Tool being executed */
  tool?: string;
  /** User's apparent intent */
  userIntent?: string;
  /** Input parameters (sanitized) */
  input?: Record<string, any>;
  /** Available alternatives */
  availableOptions?: string[];
  /** Related errors (for chained failures) */
  relatedErrors?: string[];
}

/**
 * Recovery suggestions for AI agents
 */
export interface RecoverySuggestions {
  /** Whether the operation can be retried */
  canRetry: boolean;
  /** Retry delay in milliseconds (if retryable) */
  retryAfter?: number;
  /** Human-readable suggestions */
  suggestions: string[];
  /** Actionable recovery steps */
  actions?: RecoveryAction[];
  /** Alternative tools to try */
  alternativeTools?: AlternativeTool[];
}

/**
 * AI-friendly error structure
 */
export interface AIFriendlyError {
  /** Error code (machine-readable) */
  code: string;
  /** Human-readable error message */
  message: string;
  /** Error category */
  category: ErrorCategory;
  /** Error severity */
  severity: ErrorSeverity;
  /** Context about what was attempted */
  context: ErrorContext;
  /** Recovery suggestions */
  recovery: RecoverySuggestions;
  /** Technical details (for debugging) */
  details?: any;
  /** Timestamp when error occurred */
  timestamp: string;
  /** Original error (if wrapped) */
  originalError?: {
    name: string;
    message: string;
    stack?: string;
  };
}

/**
 * Standard error response for MCP tools
 */
export interface ErrorResponse {
  success: false;
  error: AIFriendlyError;
  /** Request details (for correlation) */
  requestDetails?: {
    url?: string;
    method?: string;
    duration: number;
  };
}

/**
 * Error code metadata
 */
export interface ErrorCodeMetadata {
  /** Error code */
  code: string;
  /** Error category */
  category: ErrorCategory;
  /** Error severity */
  severity: ErrorSeverity;
  /** Default message template (can use {var} placeholders) */
  messageTemplate: string;
  /** Default recovery suggestions */
  defaultSuggestions: string[];
  /** Whether this error is retryable */
  retryable: boolean;
  /** Retry delay (if retryable) */
  retryAfter?: number;
  /** Common causes */
  commonCauses?: string[];
  /** Alternative tools that might help */
  alternativeTools?: string[];
}
