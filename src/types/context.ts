/**
 * Context Management Types
 *
 * Enables context sharing across tool calls to reduce redundant API requests
 * and maintain session state.
 */

/**
 * Context entry metadata
 */
export interface ContextMetadata {
  /** When this context entry was created */
  createdAt: string;
  /** When this context entry was last accessed */
  lastAccessedAt: string;
  /** How many times this context entry has been accessed */
  accessCount: number;
  /** Trace ID that created this context entry */
  traceId?: string;
  /** Tool that created this context entry */
  tool?: string;
}

/**
 * Stored context entry
 */
export interface ContextEntry<T = any> {
  /** Unique identifier for this context entry */
  id: string;
  /** Type of data stored (api_response, schema, auth_token, etc.) */
  type: string;
  /** The actual data */
  data: T;
  /** Metadata about this entry */
  metadata: ContextMetadata;
  /** Related context entries (IDs) */
  relatedEntries?: string[];
  /** Tags for categorization */
  tags?: string[];
}

/**
 * Session context containing multiple entries
 */
export interface SessionContext {
  /** Unique session identifier */
  sessionId: string;
  /** When the session started */
  startedAt: string;
  /** When the session was last active */
  lastActiveAt: string;
  /** All context entries in this session */
  entries: Map<string, ContextEntry>;
  /** Session-level metadata */
  metadata?: Record<string, any>;
}

/**
 * Context hint for tool outputs
 */
export interface ContextHint {
  /** Session ID this result belongs to */
  sessionId: string;
  /** ID of the result stored in context */
  resultId: string;
  /** IDs of related context entries */
  relatedEntries?: string[];
  /** Suggested context keys for reuse */
  reuseKeys?: string[];
}

/**
 * Tool input context parameters (optional)
 */
export interface ToolContextInput {
  /** Session ID to maintain context across calls */
  sessionId?: string;
  /** Related context entries to reuse */
  context?: {
    /** IDs of previous results to reference */
    relatedCalls?: string[];
    /** Specific context keys to reuse */
    reuseKeys?: string[];
    /** Additional context metadata */
    metadata?: Record<string, any>;
  };
}

/**
 * Tool output with context information
 */
export interface ToolContextOutput {
  /** Context hint for this result */
  contextHint?: ContextHint;
  /** Whether context was reused */
  contextReused?: boolean;
  /** Which context entries were reused */
  reusedEntries?: string[];
}

/**
 * Context entry types
 */
export enum ContextEntryType {
  /** API response data */
  API_RESPONSE = 'api_response',
  /** Discovered GraphQL schema */
  GRAPHQL_SCHEMA = 'graphql_schema',
  /** Discovered REST endpoints */
  REST_ENDPOINTS = 'rest_endpoints',
  /** Auth token (within session only) */
  AUTH_TOKEN = 'auth_token',
  /** Pattern learning result */
  PATTERN_RESULT = 'pattern_result',
  /** Analyzed response structure */
  RESPONSE_ANALYSIS = 'response_analysis',
  /** Health check result */
  HEALTH_STATUS = 'health_status',
  /** Custom user-defined type */
  CUSTOM = 'custom',
}

/**
 * Context manager configuration
 */
export interface ContextManagerConfig {
  /** TTL for context entries in milliseconds (default: 5 minutes) */
  ttl?: number;
  /** Maximum number of entries per session (default: 100) */
  maxEntriesPerSession?: number;
  /** Maximum number of active sessions (default: 1000) */
  maxSessions?: number;
  /** Whether to enable context persistence */
  enablePersistence?: boolean;
}

/**
 * Context query options
 */
export interface ContextQueryOptions {
  /** Filter by entry type */
  type?: ContextEntryType | string;
  /** Filter by tags */
  tags?: string[];
  /** Filter by tool name */
  tool?: string;
  /** Limit number of results */
  limit?: number;
  /** Sort by (createdAt, lastAccessedAt, accessCount) */
  sortBy?: 'createdAt' | 'lastAccessedAt' | 'accessCount';
  /** Sort order */
  sortOrder?: 'asc' | 'desc';
}
