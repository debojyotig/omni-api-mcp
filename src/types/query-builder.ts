/**
 * Query Builder Type Definitions
 *
 * Types for translating natural language investigation intents
 * into service-specific API queries.
 */

/**
 * Request to build a query from natural language intent
 */
export interface QueryBuildRequest {
  /** Natural language description of what to query */
  intent: string;

  /** Optional: Target service ID (auto-detected if not provided) */
  targetService?: string;

  /** Optional: Additional context */
  context?: {
    timeRange?: string;
    environment?: string;
    filters?: Record<string, any>;
  };
}

/**
 * Response containing the built query
 */
export interface QueryBuildResponse {
  /** Target service ID */
  service: string;

  /** Query type */
  queryType: 'rest' | 'graphql';

  /** REST query (if queryType is 'rest') */
  restQuery?: RestQuery;

  /** GraphQL query (if queryType is 'graphql') */
  graphqlQuery?: GraphQLQuery;

  /** Confidence score (0-1) indicating how confident the query is correct */
  confidence: number;

  /** Human-readable explanation of what the query does */
  explanation: string;

  /** Alternative query interpretations (for low-confidence queries) */
  alternatives?: QueryBuildResponse[];
}

/**
 * REST API query structure
 */
export interface RestQuery {
  /** HTTP method */
  method: 'GET' | 'POST' | 'PUT' | 'DELETE' | 'PATCH';

  /** API path */
  path: string;

  /** Query parameters */
  queryParams: Record<string, any>;

  /** Request body (for POST/PUT/PATCH) */
  body?: any;
}

/**
 * GraphQL query structure
 */
export interface GraphQLQuery {
  /** GraphQL query or mutation string */
  query: string;

  /** Query variables */
  variables?: Record<string, any>;

  /** Operation name (optional) */
  operationName?: string;
}

/**
 * Parsed natural language intent
 */
export interface ParsedIntent {
  /** Action type */
  action: 'search' | 'aggregate' | 'filter' | 'count' | 'list';

  /** Target entity */
  entity: string;

  /** Filters to apply */
  filters: IntentFilter[];

  /** Time range */
  timeRange?: TimeRange;

  /** Aggregation specification */
  aggregation?: Aggregation;

  /** Sort specification */
  sort?: Sort;

  /** Result limit */
  limit?: number;
}

/**
 * Filter specification
 */
export interface IntentFilter {
  /** Field name */
  field: string;

  /** Comparison operator */
  operator: 'eq' | 'ne' | 'gt' | 'gte' | 'lt' | 'lte' | 'contains' | 'matches' | 'in';

  /** Filter value */
  value: any;
}

/**
 * Time range specification
 */
export interface TimeRange {
  /** Start time (ISO 8601) */
  start: string;

  /** End time (ISO 8601) */
  end: string;

  /** Human-readable relative time (e.g., "last 24 hours") */
  relative?: string;
}

/**
 * Aggregation specification
 */
export interface Aggregation {
  /** Aggregation function */
  function: 'count' | 'sum' | 'avg' | 'max' | 'min';

  /** Field to aggregate (optional for count) */
  field?: string;

  /** Group by fields */
  groupBy?: string[];
}

/**
 * Sort specification
 */
export interface Sort {
  /** Field to sort by */
  field: string;

  /** Sort order */
  order: 'asc' | 'desc';
}

/**
 * Query validation result
 */
export interface QueryValidation {
  /** Whether the query is valid */
  valid: boolean;

  /** Confidence score (0-1) */
  confidence: number;

  /** Validation errors */
  errors: string[];

  /** Warnings */
  warnings?: string[];
}

/**
 * Service query template
 */
export interface ServiceTemplate {
  /** Template ID */
  id: string;

  /** Template name */
  name: string;

  /** Template description */
  description: string;

  /** Service ID this template is for */
  service: string;

  /** Template category */
  category: string;

  /** Template function that generates the query */
  template: (params: any) => RestQuery | GraphQLQuery;

  /** Intent pattern matcher */
  matches: (intent: ParsedIntent) => boolean;
}
