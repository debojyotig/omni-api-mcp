/**
 * Dataset discovery types
 * Defines types for service catalog and dataset discovery
 */

/**
 * Service capabilities
 */
export interface ServiceCapabilities {
  /** Can query/read data */
  query: boolean;
  /** Can modify data (POST/PUT/DELETE) */
  mutate: boolean;
  /** Supports aggregation operations */
  aggregate: boolean;
  /** Supports streaming responses */
  stream: boolean;
  /** Supports search/filtering */
  search: boolean;
}

/**
 * Data model relationship
 */
export interface DataModelRelationship {
  /** Source entity */
  from: string;
  /** Target entity */
  to: string;
  /** Relationship type */
  type: 'one-to-one' | 'one-to-many' | 'many-to-many';
}

/**
 * Data model information
 */
export interface DataModel {
  /** List of entities/resources (e.g., "trace", "span", "metric") */
  entities: string[];
  /** Relationships between entities */
  relationships: DataModelRelationship[];
}

/**
 * Query pattern example
 */
export interface QueryPattern {
  /** Pattern identifier */
  id: string;
  /** Human-readable description */
  description: string;
  /** Example query (REST path or GraphQL query) */
  exampleQuery: string;
  /** Category (e.g., "error-monitoring", "metrics") */
  category: string;
}

/**
 * Dataset information (complete service metadata)
 */
export interface DatasetInfo {
  /** Service identifier */
  id: string;
  /** Human-readable name */
  name: string;
  /** Service description */
  description: string;
  /** API type */
  type: 'rest' | 'graphql';
  /** Service capabilities */
  capabilities: ServiceCapabilities;
  /** Tags for categorization */
  tags: string[];
  /** Primary category */
  category: string;
  /** Data model (entities and relationships) */
  dataModel?: DataModel;
  /** Common query patterns */
  queryPatterns?: QueryPattern[];
  /** Service availability status */
  status: 'available' | 'degraded' | 'unavailable';
  /** Last health check timestamp */
  lastChecked: Date;
  /** Base URL */
  baseUrl?: string;
  /** Authentication type */
  authType?: string;
  /** Documentation URL */
  documentation?: string;
}

/**
 * Options for dataset discovery
 */
export interface DiscoverDatasetsOptions {
  /** Filter by category */
  category?: string;
  /** Filter by tags (any match) */
  tags?: string[];
  /** Include query pattern examples */
  includeExamples?: boolean;
  /** Include data model information */
  includeDataModel?: boolean;
}

/**
 * Response from discover_datasets tool
 */
export interface DiscoverDatasetsResponse {
  /** Success flag */
  success: boolean;
  /** Total number of datasets found */
  total: number;
  /** List of datasets */
  datasets: DatasetInfo[];
  /** Error information (if failed) */
  error?: {
    message: string;
    code: string;
    details?: any;
  };
}

/**
 * Extended service configuration with dataset discovery metadata
 */
export interface EnrichedServiceConfig {
  /** Service ID */
  id: string;
  /** Service name */
  name: string;
  /** Service description */
  description?: string;
  /** API type */
  type: 'rest' | 'graphql';
  /** Base URL */
  baseUrl?: string;
  /** Enabled flag */
  enabled: boolean;
  /** Authentication configuration */
  auth?: {
    type: string;
    [key: string]: any;
  };
  /** Tags */
  tags?: string[];
  /** Category */
  category?: string;
  /** Capabilities */
  capabilities?: ServiceCapabilities;
  /** Data model */
  dataModel?: DataModel;
  /** Query patterns */
  queryPatterns?: QueryPattern[];
  /** Documentation URL */
  documentation?: string;
  /** Timeout */
  timeout?: number;
  /** Retries */
  retries?: number;
}
