/**
 * Pattern storage types
 * Defines structures for learned API patterns
 */

/**
 * REST API pattern
 */
export interface RestPattern {
  method: string;
  path: string;
  pathParams?: Record<string, string>;
  queryParams?: Record<string, any>;
  body?: any;
  expectedStatus: number;
  responseShape?: any; // JSON Schema
}

/**
 * GraphQL API pattern
 */
export interface GraphQLPattern {
  query: string;
  variables?: Record<string, any>;
  operationName?: string;
  responseShape?: any;
}

/**
 * API pattern metadata
 */
export interface PatternMetadata {
  createdAt: string;
  lastUsed: string;
  successCount: number;
  failureCount: number;
  avgResponseTime: number;
}

/**
 * Complete API pattern
 */
export interface APIPattern {
  id: string;
  name: string;
  description: string;
  service: string;
  apiType: 'rest' | 'graphql';
  pattern: RestPattern | GraphQLPattern;
  tags: string[];
  metadata: PatternMetadata;
}

/**
 * Pattern query for searching
 */
export interface PatternQuery {
  service?: string;
  apiType?: 'rest' | 'graphql';
  tags?: string[];
  name?: string;
  limit?: number;
}

/**
 * Pattern usage record
 */
export interface PatternUsage {
  patternId: string;
  timestamp: string;
  success: boolean;
  responseTime: number;
  error?: string;
}
