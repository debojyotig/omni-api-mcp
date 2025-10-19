# Supply Chain API MCP Server - Design Document

## Executive Summary

This MCP (Model Context Protocol) server provides AI agents with the ability to dynamically interact with undocumented supply chain APIs for incident triaging and root cause analysis. Unlike traditional API integration approaches that require comprehensive documentation, this server employs a **self-discovering, adaptive architecture** that learns API structures on-the-fly.

### Key Innovation
The server uses **meta-tools** that can explore, learn, and interact with any REST or GraphQL API with minimal upfront configuration—eliminating the need for extensive API documentation.

---

## Problem Statement

### Current Challenges
1. **Undocumented APIs**: Multiple supply chain APIs (REST, GraphQL) lack comprehensive documentation
2. **Frequent Incidents**: Member-facing issues with missing data, incorrect data, inconsistencies
3. **Manual Triaging**: Time-consuming manual correlation across multiple systems
4. **API Evolution**: APIs change frequently, breaking hardcoded integrations
5. **Onboarding Friction**: Adding new APIs requires significant development effort

### Solution Requirements
- Work with undocumented APIs
- Minimal configuration per API
- Self-discovery and adaptation
- Intelligent data correlation
- Extensible architecture
- Fast incident resolution

---

## Architecture Overview

### High-Level Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                    Triaging Chat Client                     │
│                  (Claude-powered UI)                        │
└───────────────────────────┬─────────────────────────────────┘
                            │ MCP Protocol
                            │
┌───────────────────────────┴─────────────────────────────────┐
│                  Supply Chain API MCP Server                │
├─────────────────────────────────────────────────────────────┤
│  ┌──────────────────────────────────────────────────────┐   │
│  │              Tool Layer (MCP Tools)                  │   │
│  ├──────────────────────────────────────────────────────┤   │
│  │  • Generic API Tools  • Discovery Tools              │   │
│  │  • Diagnostic Tools   • Learning Tools               │   │
│  └──────────────────────────────────────────────────────┘   │
│  ┌──────────────────────────────────────────────────────┐   │
│  │              Core Engine Layer                       │   │
│  ├──────────────────────────────────────────────────────┤   │
│  │  • API Client Manager  • Schema Discovery Engine     │   │
│  │  • Auth Manager        • Pattern Learning Engine     │   │
│  │  • Response Processor  • Cache Manager               │   │
│  └──────────────────────────────────────────────────────┘   │
│  ┌──────────────────────────────────────────────────────┐   │
│  │           Configuration & State Layer                │   │
│  ├──────────────────────────────────────────────────────┤   │
│  │  • Service Registry    • Learned Patterns DB         │   │
│  │  • Auth Credentials    • Schema Cache                │   │
│  └──────────────────────────────────────────────────────┘   │
└───────────────────────────┬─────────────────────────────────┘
                            │
        ┌───────────────────┼───────────────────┐
        │                   │                   │
┌───────▼────────┐  ┌──────▼──────┐  ┌────────▼─────────┐
│  Orders API    │  │ Catalog API │  │ Fulfillment API  │
│    (REST)      │  │  (GraphQL)  │  │     (REST)       │
└────────────────┘  └─────────────┘  └──────────────────┘
```

---

## Core Components

### 1. Tool Layer

The tool layer exposes capabilities to AI agents through MCP tools. Tools are organized into four categories:

#### 1.1 Generic API Tools
These tools provide direct, flexible access to APIs without requiring pre-defined schemas.

##### **Tool: `call_rest_api`**
```typescript
{
  name: "call_rest_api",
  description: "Make a REST API call to any registered service. Handles authentication automatically. Supports path templating, query parameters, and request bodies.",

  inputSchema: {
    type: "object",
    properties: {
      service: {
        type: "string",
        description: "Service identifier from registry (e.g., 'orders', 'inventory')",
        examples: ["orders", "inventory", "members"]
      },
      method: {
        type: "string",
        enum: ["GET", "POST", "PUT", "PATCH", "DELETE"],
        description: "HTTP method"
      },
      path: {
        type: "string",
        description: "API path. Can include templates like '/members/{id}' or direct paths like '/members/12345'",
        examples: [
          "/api/v1/members/{memberId}",
          "/members/12345/orders",
          "/orders?status=pending"
        ]
      },
      pathParams: {
        type: "object",
        description: "Parameters to substitute in path templates",
        examples: [{ "memberId": "12345" }]
      },
      queryParams: {
        type: "object",
        description: "Query string parameters",
        examples: [{ "limit": 10, "status": "active" }]
      },
      body: {
        type: "object",
        description: "Request body for POST/PUT/PATCH requests"
      },
      headers: {
        type: "object",
        description: "Additional headers (auth headers are added automatically)"
      }
    },
    required: ["service", "method", "path"]
  }
}
```

**Implementation Logic:**
1. Retrieve service config from registry
2. Apply authentication (token injection, header addition)
3. Substitute path parameters
4. Append query parameters
5. Execute request with retry logic
6. Process and return response with metadata
7. Cache successful patterns (optional)

**Response Format:**
```typescript
{
  success: boolean,
  statusCode: number,
  data: any,
  headers: Record<string, string>,
  requestDetails: {
    url: string,
    method: string,
    duration: number
  },
  error?: {
    message: string,
    code: string,
    details: any
  }
}
```

##### **Tool: `call_graphql`**
```typescript
{
  name: "call_graphql",
  description: "Execute any GraphQL query or mutation against a registered service. Automatically handles authentication and provides detailed error information.",

  inputSchema: {
    type: "object",
    properties: {
      service: {
        type: "string",
        description: "Service identifier from registry"
      },
      query: {
        type: "string",
        description: "GraphQL query or mutation string",
        examples: [
          "query GetMember($id: ID!) { member(id: $id) { id name email orders { id status } } }",
          "mutation UpdateOrder($id: ID!, $status: String!) { updateOrder(id: $id, status: $status) { id status } }"
        ]
      },
      variables: {
        type: "object",
        description: "Variables for the query",
        examples: [{ "id": "12345" }]
      },
      operationName: {
        type: "string",
        description: "Optional operation name for queries with multiple operations"
      }
    },
    required: ["service", "query"]
  }
}
```

**Implementation Logic:**
1. Retrieve service config
2. Apply authentication
3. Execute GraphQL request
4. Parse and structure response
5. Extract and format errors
6. Cache successful query patterns

**Response Format:**
```typescript
{
  success: boolean,
  data: any,
  errors?: Array<{
    message: string,
    path?: string[],
    extensions?: any
  }>,
  requestDetails: {
    operationName?: string,
    duration: number
  }
}
```

#### 1.2 Discovery Tools
These tools enable the AI to explore and understand API structures dynamically.

##### **Tool: `introspect_graphql_schema`**
```typescript
{
  name: "introspect_graphql_schema",
  description: "Discover the complete schema of a GraphQL API including types, queries, mutations, and fields. Use this to understand what data is available before making queries.",

  inputSchema: {
    type: "object",
    properties: {
      service: {
        type: "string",
        description: "Service identifier"
      },
      typeName: {
        type: "string",
        description: "Optional: Get details for a specific type (e.g., 'Member', 'Order')"
      },
      includeDeprecated: {
        type: "boolean",
        description: "Include deprecated fields and types",
        default: false
      }
    },
    required: ["service"]
  }
}
```

**Implementation Logic:**
1. Execute standard GraphQL introspection query
2. Parse schema structure
3. Organize by types, queries, mutations
4. Extract field details (types, arguments, descriptions)
5. Cache schema with TTL
6. Return structured schema information

**Response Format:**
```typescript
{
  success: boolean,
  schema: {
    queryType: {
      name: string,
      fields: Array<{
        name: string,
        description?: string,
        args: Array<{ name: string, type: string, description?: string }>,
        type: string
      }>
    },
    mutationType?: { /* same structure */ },
    types: Array<{
      name: string,
      kind: "OBJECT" | "INTERFACE" | "ENUM" | "INPUT_OBJECT",
      description?: string,
      fields?: Array<{ name: string, type: string, description?: string }>
    }>
  },
  cachedAt: string
}
```

##### **Tool: `explore_rest_patterns`**
```typescript
{
  name: "explore_rest_patterns",
  description: "Attempt to discover REST API endpoints using common patterns. Useful when you need to find an endpoint but don't know the exact path.",

  inputSchema: {
    type: "object",
    properties: {
      service: {
        type: "string",
        description: "Service identifier"
      },
      resource: {
        type: "string",
        description: "Resource name to search for (e.g., 'members', 'orders', 'products')"
      },
      resourceId: {
        type: "string",
        description: "Optional: Specific resource ID to try"
      },
      patterns: {
        type: "array",
        items: { type: "string" },
        description: "Custom patterns to try. Use {resource} and {id} as placeholders",
        default: [
          "/api/v1/{resource}",
          "/api/v2/{resource}",
          "/api/{resource}",
          "/{resource}",
          "/api/v1/{resource}/{id}",
          "/api/v2/{resource}/{id}",
          "/api/{resource}/{id}",
          "/{resource}/{id}"
        ]
      }
    },
    required: ["service", "resource"]
  }
}
```

**Implementation Logic:**
1. Generate list of endpoint patterns to try
2. Make lightweight GET requests (HEAD if supported)
3. Record success/failure for each pattern
4. Return successful patterns with sample responses
5. Cache successful patterns for future use

**Response Format:**
```typescript
{
  success: boolean,
  foundPatterns: Array<{
    pattern: string,
    fullPath: string,
    statusCode: number,
    method: string,
    sampleResponse?: any,
    responseStructure: {
      isArray: boolean,
      topLevelKeys: string[],
      estimatedSchema?: any
    }
  }>,
  testedPatterns: number,
  successfulPatterns: number
}
```

##### **Tool: `analyze_rest_response`**
```typescript
{
  name: "analyze_rest_response",
  description: "Analyze a REST API response to infer its structure, identify patterns, and suggest related endpoints.",

  inputSchema: {
    type: "object",
    properties: {
      service: {
        type: "string",
        description: "Service identifier"
      },
      response: {
        type: "object",
        description: "The response data to analyze"
      },
      endpoint: {
        type: "string",
        description: "The endpoint that returned this response"
      }
    },
    required: ["service", "response", "endpoint"]
  }
}
```

**Implementation Logic:**
1. Analyze response structure (shape, nesting, types)
2. Identify common patterns (pagination, HAL links, etc.)
3. Extract potential related endpoints from response
4. Infer data relationships
5. Generate JSON schema
6. Suggest follow-up queries

**Response Format:**
```typescript
{
  structure: {
    type: "object" | "array",
    schema: any, // JSON Schema
    depth: number,
    totalFields: number
  },
  patterns: {
    pagination?: { type: string, keys: string[] },
    links?: Array<{ rel: string, href: string }>,
    embedded?: string[]
  },
  relatedEndpoints: string[],
  suggestions: string[]
}
```

#### 1.3 Diagnostic Tools
These tools help correlate data and identify root causes.

##### **Tool: `correlate_member_data`**
```typescript
{
  name: "correlate_member_data",
  description: "Fetch and correlate member data across multiple services. Identifies inconsistencies and missing data.",

  inputSchema: {
    type: "object",
    properties: {
      memberId: {
        type: "string",
        description: "Member identifier"
      },
      services: {
        type: "array",
        items: { type: "string" },
        description: "List of services to query. If not specified, queries all available services"
      },
      dataPoints: {
        type: "array",
        items: { type: "string" },
        description: "Specific data points to correlate (e.g., 'email', 'status', 'orders')"
      }
    },
    required: ["memberId"]
  }
}
```

**Implementation Logic:**
1. Identify available services from registry
2. Attempt to fetch member data from each service
3. Normalize data structures
4. Compare data points across services
5. Identify inconsistencies
6. Flag missing data
7. Generate correlation report

**Response Format:**
```typescript
{
  memberId: string,
  servicesQueried: string[],
  data: {
    [serviceName: string]: {
      success: boolean,
      data?: any,
      error?: string,
      endpoint: string
    }
  },
  correlations: Array<{
    field: string,
    values: { [serviceName: string]: any },
    consistent: boolean,
    discrepancy?: string
  }>,
  missingData: Array<{
    service: string,
    expectedFields: string[]
  }>,
  summary: string
}
```

##### **Tool: `trace_order_timeline`**
```typescript
{
  name: "trace_order_timeline",
  description: "Reconstruct the complete timeline of an order across all systems. Identifies where issues occurred.",

  inputSchema: {
    type: "object",
    properties: {
      orderId: {
        type: "string",
        description: "Order identifier"
      },
      includeSystemLogs: {
        type: "boolean",
        description: "Include system-level logs if available",
        default: false
      }
    },
    required: ["orderId"]
  }
}
```

**Implementation Logic:**
1. Query order from all relevant services
2. Extract timestamp and status from each source
3. Normalize timestamps
4. Sort events chronologically
5. Identify state transitions
6. Flag anomalies (gaps, conflicts, unexpected states)
7. Build visual timeline

**Response Format:**
```typescript
{
  orderId: string,
  timeline: Array<{
    timestamp: string,
    service: string,
    event: string,
    status?: string,
    data: any,
    anomaly?: string
  }>,
  statusProgression: string[],
  issues: Array<{
    type: "missing_transition" | "conflicting_data" | "stuck_state" | "time_gap",
    description: string,
    affectedServices: string[],
    timestamp?: string
  }>,
  currentState: {
    [serviceName: string]: {
      status: string,
      lastUpdated: string
    }
  }
}
```

##### **Tool: `validate_data_consistency`**
```typescript
{
  name: "validate_data_consistency",
  description: "Validate that a specific data entity is consistent across multiple systems based on business rules.",

  inputSchema: {
    type: "object",
    properties: {
      entityType: {
        type: "string",
        enum: ["member", "order", "product", "inventory"],
        description: "Type of entity to validate"
      },
      entityId: {
        type: "string",
        description: "Entity identifier"
      },
      rules: {
        type: "array",
        items: {
          type: "object",
          properties: {
            name: { type: "string" },
            description: { type: "string" },
            check: { type: "string" }
          }
        },
        description: "Optional: Custom validation rules to apply"
      }
    },
    required: ["entityType", "entityId"]
  }
}
```

**Implementation Logic:**
1. Fetch entity from all relevant services
2. Load default validation rules for entity type
3. Apply custom rules if provided
4. Execute each validation rule
5. Collect violations
6. Generate validation report

**Response Format:**
```typescript
{
  entityType: string,
  entityId: string,
  valid: boolean,
  validations: Array<{
    rule: string,
    description: string,
    passed: boolean,
    details?: string,
    affectedServices?: string[]
  }>,
  violations: Array<{
    severity: "critical" | "warning" | "info",
    rule: string,
    message: string,
    recommendation?: string
  }>,
  summary: string
}
```

#### 1.4 Learning Tools
These tools manage the optional learning layer that improves performance over time.

##### **Tool: `save_api_pattern`**
```typescript
{
  name: "save_api_pattern",
  description: "Save a successful API interaction pattern for future reference. This helps speed up future investigations.",

  inputSchema: {
    type: "object",
    properties: {
      name: {
        type: "string",
        description: "Descriptive name for the pattern (e.g., 'get_member_orders')"
      },
      description: {
        type: "string",
        description: "What this pattern accomplishes"
      },
      service: {
        type: "string",
        description: "Service identifier"
      },
      apiType: {
        type: "string",
        enum: ["rest", "graphql"]
      },
      pattern: {
        type: "object",
        description: "The pattern details (endpoint, query, etc.)"
      },
      tags: {
        type: "array",
        items: { type: "string" },
        description: "Tags for categorization (e.g., ['member', 'orders', 'history'])"
      }
    },
    required: ["name", "service", "apiType", "pattern"]
  }
}
```

##### **Tool: `search_learned_patterns`**
```typescript
{
  name: "search_learned_patterns",
  description: "Search for previously successful API patterns. Use this to find known working approaches before exploring.",

  inputSchema: {
    type: "object",
    properties: {
      query: {
        type: "string",
        description: "Search query (searches name, description, tags)"
      },
      service: {
        type: "string",
        description: "Filter by service"
      },
      tags: {
        type: "array",
        items: { type: "string" },
        description: "Filter by tags"
      },
      limit: {
        type: "number",
        description: "Maximum results to return",
        default: 10
      }
    }
  }
}
```

##### **Tool: `get_service_stats`**
```typescript
{
  name: "get_service_stats",
  description: "Get statistics and health information for a service, including success rates and common patterns.",

  inputSchema: {
    type: "object",
    properties: {
      service: {
        type: "string",
        description: "Service identifier"
      },
      timeframe: {
        type: "string",
        enum: ["1h", "24h", "7d", "30d"],
        description: "Timeframe for statistics",
        default: "24h"
      }
    },
    required: ["service"]
  }
}
```

---

### 2. Core Engine Layer

#### 2.1 API Client Manager

**Responsibilities:**
- Manage HTTP/GraphQL client instances per service
- Handle connection pooling
- Implement retry logic with exponential backoff
- Manage timeouts
- Circuit breaker pattern for failing services

**Key Classes:**

```typescript
class APIClientManager {
  private clients: Map<string, RESTClient | GraphQLClient>;
  private circuitBreakers: Map<string, CircuitBreaker>;

  getClient(service: string): Client;
  executeRequest(service: string, request: Request): Promise<Response>;
  getCircuitState(service: string): CircuitState;
}

class RESTClient {
  constructor(config: RESTServiceConfig);

  async request(options: RequestOptions): Promise<Response>;
  private async retryRequest(options: RequestOptions, attempt: number): Promise<Response>;
}

class GraphQLClient {
  constructor(config: GraphQLServiceConfig);

  async query(query: string, variables?: any): Promise<Response>;
  async introspect(): Promise<Schema>;
  private async executeWithRetry(operation: Operation): Promise<Response>;
}
```

**Configuration:**
```typescript
interface ClientConfig {
  timeout: number; // default: 30000ms
  retries: number; // default: 3
  retryDelay: number; // default: 1000ms
  circuitBreakerThreshold: number; // default: 5 failures
  circuitBreakerTimeout: number; // default: 60000ms
}
```

#### 2.2 Authentication Manager

**Responsibilities:**
- Manage authentication credentials
- Handle token refresh
- Support multiple auth types
- Secure credential storage

**Supported Auth Types:**
1. **Bearer Token**: Static or dynamic bearer tokens
2. **API Key**: Header or query parameter based
3. **Basic Auth**: Username/password
4. **OAuth 2.0**: Client credentials flow with token refresh
5. **Custom**: Plugin system for custom auth

**Key Classes:**

```typescript
class AuthManager {
  private credentialStore: CredentialStore;
  private tokenCache: Map<string, TokenInfo>;

  async getAuthHeaders(service: string): Promise<Headers>;
  async refreshToken(service: string): Promise<void>;
  registerAuthProvider(type: string, provider: AuthProvider): void;
}

interface AuthProvider {
  getHeaders(config: AuthConfig): Promise<Headers>;
  refresh?(config: AuthConfig): Promise<TokenInfo>;
  validate?(token: string): Promise<boolean>;
}

// Built-in providers
class BearerAuthProvider implements AuthProvider { }
class APIKeyAuthProvider implements AuthProvider { }
class OAuth2Provider implements AuthProvider { }
```

**Configuration Schema:**
```typescript
interface AuthConfig {
  type: "bearer" | "apiKey" | "basic" | "oauth2" | "custom";

  // Bearer token
  token?: string;
  tokenEnvVar?: string;

  // API Key
  apiKey?: string;
  apiKeyEnvVar?: string;
  apiKeyHeader?: string; // default: "X-API-Key"
  apiKeyParam?: string; // for query param auth

  // Basic auth
  username?: string;
  usernameEnvVar?: string;
  password?: string;
  passwordEnvVar?: string;

  // OAuth 2.0
  tokenUrl?: string;
  clientId?: string;
  clientIdEnvVar?: string;
  clientSecret?: string;
  clientSecretEnvVar?: string;
  scope?: string;

  // Custom
  customProvider?: string;
  customConfig?: any;
}
```

#### 2.3 Schema Discovery Engine

**Responsibilities:**
- GraphQL schema introspection
- REST endpoint pattern discovery
- Response structure analysis
- Schema caching and invalidation

**Key Classes:**

```typescript
class SchemaDiscoveryEngine {
  private schemaCache: SchemaCache;
  private restDiscovery: RESTDiscoveryEngine;
  private graphqlDiscovery: GraphQLDiscoveryEngine;

  async discoverGraphQLSchema(service: string): Promise<GraphQLSchema>;
  async discoverRESTEndpoints(service: string, hints?: DiscoveryHints): Promise<RESTEndpoints>;
  async analyzeResponse(response: any): Promise<ResponseAnalysis>;
  getCachedSchema(service: string): Schema | null;
}

class GraphQLDiscoveryEngine {
  async introspect(client: GraphQLClient): Promise<GraphQLSchema>;
  private parseIntrospectionResult(result: any): GraphQLSchema;
}

class RESTDiscoveryEngine {
  async explorePatterns(client: RESTClient, resource: string, patterns: string[]): Promise<FoundEndpoints>;
  async analyzeResponse(data: any, endpoint: string): Promise<ResponseAnalysis>;
  private inferSchema(data: any): JSONSchema;
  private extractLinks(data: any): Link[];
}
```

**Schema Cache Structure:**
```typescript
interface CachedSchema {
  service: string;
  type: "graphql" | "rest";
  schema: any;
  discoveredAt: string;
  lastValidated: string;
  ttl: number; // Time to live in seconds
  version?: string;
}
```

#### 2.4 Pattern Learning Engine

**Responsibilities:**
- Record successful API interactions
- Identify patterns in API usage
- Provide pattern suggestions
- Pattern similarity matching

**Key Classes:**

```typescript
class PatternLearningEngine {
  private patternStore: PatternStore;
  private patternMatcher: PatternMatcher;

  async savePattern(pattern: APIPattern): Promise<void>;
  async searchPatterns(query: PatternQuery): Promise<APIPattern[]>;
  async suggestPatterns(context: Context): Promise<APIPattern[]>;
  async recordUsage(patternId: string, success: boolean): Promise<void>;
}

interface APIPattern {
  id: string;
  name: string;
  description: string;
  service: string;
  apiType: "rest" | "graphql";
  pattern: RestPattern | GraphQLPattern;
  tags: string[];
  metadata: {
    createdAt: string;
    lastUsed: string;
    successCount: number;
    failureCount: number;
    avgResponseTime: number;
  };
}

interface RestPattern {
  method: string;
  path: string;
  pathParams?: Record<string, string>;
  queryParams?: Record<string, any>;
  body?: any;
  expectedStatus: number;
  responseShape?: JSONSchema;
}

interface GraphQLPattern {
  query: string;
  variables?: Record<string, any>;
  operationName?: string;
  responseShape?: any;
}
```

**Pattern Matching Library Decision:**

After code review, we identified that the initial custom fuzzy matching implementation was reinventing the wheel. The PatternMatcher has been refactored to use **Fuse.js**, a battle-tested fuzzy search library with 65k+ GitHub stars.

**Why Fuse.js:**
- Proven performance on large datasets
- Configurable weighted search matching our scoring requirements
- Active maintenance and community support
- Reduces custom code maintenance burden

**Configuration:**
```typescript
// Fuse.js configuration for pattern matching
const fuseOptions = {
  keys: [
    { name: 'service', weight: 0.4 },      // 40% weight (exact match highly important)
    { name: 'apiType', weight: 0.2 },      // 20% weight
    { name: 'tags', weight: 0.15 },        // 15% weight (per tag)
    { name: 'name', weight: 0.15 },        // 15% weight
    { name: 'description', weight: 0.1 }   // 10% weight
  ],
  threshold: 0.4,                          // Similarity threshold (0-1, lower = stricter)
  includeScore: true,
  useExtendedSearch: true
};
```

**Optional Enhancement: Semantic Search**

For advanced pattern matching beyond keyword similarity, semantic search can be enabled using **@xenova/transformers**:

```typescript
interface SemanticSearchConfig {
  enabled: boolean;
  model: string;                    // 'Xenova/all-MiniLM-L6-v2'
  hybridWeight: {
    fuzzy: number;                  // 0.6 (60% Fuse.js)
    semantic: number;               // 0.4 (40% embeddings)
  };
  minSemanticSimilarity: number;    // 0.7 threshold
}

class HybridPatternSearch {
  // Combines Fuse.js fuzzy matching with semantic similarity
  async search(query: string, patterns: APIPattern[]): Promise<ScoredPattern[]> {
    const fuzzyResults = this.fuseSearch(query, patterns);
    const semanticResults = await this.semanticSearch(query, patterns);
    return this.combineScores(fuzzyResults, semanticResults);
  }
}
```

**Benefits of Semantic Search:**
- Matches "get user info" with "retrieve member details" despite different keywords
- Better handles synonym and concept-based queries
- Runs locally using @xenova/transformers (no API calls)
- Optional feature (can be disabled for simpler deployments)

#### 2.5 Response Processor

**Responsibilities:**
- Normalize API responses
- Extract metadata
- Handle errors consistently
- Format responses for AI consumption

**Key Classes:**

```typescript
class ResponseProcessor {
  processRESTResponse(response: HTTPResponse): ProcessedResponse;
  processGraphQLResponse(response: GraphQLResponse): ProcessedResponse;
  processError(error: Error, context: RequestContext): ProcessedError;
  extractMetadata(response: any): ResponseMetadata;
}

interface ProcessedResponse {
  success: boolean;
  data: any;
  metadata: ResponseMetadata;
  error?: ProcessedError;
}

interface ResponseMetadata {
  statusCode?: number;
  headers: Record<string, string>;
  duration: number;
  timestamp: string;
  service: string;
  endpoint: string;
  cached: boolean;
}

interface ProcessedError {
  message: string;
  code: string;
  statusCode?: number;
  details: any;
  recoverable: boolean;
  suggestions: string[];
}
```

#### 2.6 Cache Manager

**Responsibilities:**
- Cache API responses (optional, configurable)
- Cache schemas
- Cache learned patterns
- TTL management
- Cache invalidation

**Library Decision: cache-manager**

Instead of building custom caching from scratch, we use the **cache-manager** library (v7.2.3), which provides production-ready caching with multiple backend support.

**Why cache-manager:**
- Multiple backends (memory, Redis, filesystem) with consistent API
- Battle-tested in production environments
- Active maintenance (latest release: 5 days ago)
- Avoids building custom TTL/eviction logic
- Easy to switch backends without code changes

**Key Classes:**

```typescript
import { caching } from 'cache-manager';

class CacheManager {
  private memoryCache: Cache;      // For schemas and patterns
  private responseCache?: Cache;   // Optional response caching

  async init(): Promise<void> {
    // Memory cache for schemas (1 hour TTL)
    this.memoryCache = await caching('memory', {
      max: 100,
      ttl: 3600000  // 1 hour
    });

    // Optional: Redis cache for distributed deployments
    // this.memoryCache = await caching('redis', {
    //   host: process.env.REDIS_HOST,
    //   port: parseInt(process.env.REDIS_PORT || '6379'),
    //   ttl: 3600000
    // });
  }

  async get<T>(key: string): Promise<T | null>;
  async set<T>(key: string, value: T, ttl?: number): Promise<void>;
  async invalidate(pattern: string): Promise<void>;
  async clear(): Promise<void>;

  // Specific cache methods
  async cacheSchema(service: string, schema: any, ttl: number): Promise<void>;
  async getCachedSchema(service: string): Promise<any | null>;
  async cachePattern(pattern: APIPattern): Promise<void>;
}

interface CacheStore {
  // Backends supported by cache-manager:
  // - memory (default, built-in)
  // - redis (via cache-manager-redis-yet)
  // - filesystem (via cache-manager-fs-hash)
  // - ioredis (via cache-manager-ioredis-yet)
}
```

**Cache Configuration:**
```typescript
interface CacheConfig {
  enabled: boolean;
  type: "memory" | "redis" | "filesystem" | "sqlite";
  defaultTTL: number; // seconds
  maxSize: number; // MB

  // TTL overrides
  schemaTTL: number; // default: 3600 (1 hour)
  responseTTL: number; // default: 300 (5 minutes)
  patternTTL: number; // default: 86400 (24 hours)

  // Redis config (if type === "redis")
  redis?: {
    host: string;
    port: number;
    password?: string;
    db?: number;
  };
}
```

---

### 3. Configuration & State Layer

#### 3.1 Service Registry

**Purpose:** Central configuration for all integrated APIs

**Configuration Schema:**

```typescript
interface ServiceRegistry {
  version: string; // Config schema version
  services: {
    [serviceId: string]: ServiceConfig;
  };
}

interface ServiceConfig {
  name: string;
  description?: string;
  type: "rest" | "graphql";
  enabled: boolean;

  // Connection details
  baseUrl?: string; // For REST
  endpoint?: string; // For GraphQL

  // Authentication
  auth: AuthConfig;

  // Optional metadata
  tags?: string[];
  owner?: string;
  documentation?: string;

  // Advanced config
  timeout?: number;
  retries?: number;
  rateLimit?: {
    requestsPerSecond: number;
    burst?: number;
  };
}
```

**Example Configuration File:**

```json
{
  "version": "1.0",
  "services": {
    "orders": {
      "name": "Orders Service",
      "description": "Handles order management and fulfillment",
      "type": "rest",
      "enabled": true,
      "baseUrl": "https://api.orders.internal.example.com",
      "auth": {
        "type": "bearer",
        "tokenEnvVar": "ORDERS_API_TOKEN"
      },
      "tags": ["orders", "fulfillment"],
      "rateLimit": {
        "requestsPerSecond": 10
      }
    },
    "catalog": {
      "name": "Product Catalog",
      "description": "Product information and inventory",
      "type": "graphql",
      "enabled": true,
      "endpoint": "https://api.catalog.internal.example.com/graphql",
      "auth": {
        "type": "apiKey",
        "apiKeyHeader": "X-Catalog-Key",
        "apiKeyEnvVar": "CATALOG_API_KEY"
      },
      "tags": ["products", "inventory"]
    },
    "members": {
      "name": "Member Service",
      "description": "Member profiles and authentication",
      "type": "rest",
      "enabled": true,
      "baseUrl": "https://api.members.internal.example.com",
      "auth": {
        "type": "oauth2",
        "tokenUrl": "https://auth.internal.example.com/oauth/token",
        "clientIdEnvVar": "MEMBER_SERVICE_CLIENT_ID",
        "clientSecretEnvVar": "MEMBER_SERVICE_CLIENT_SECRET",
        "scope": "read:members"
      },
      "tags": ["members", "auth"]
    },
    "fulfillment": {
      "name": "Fulfillment Service",
      "description": "Shipping and delivery tracking",
      "type": "rest",
      "enabled": true,
      "baseUrl": "https://api.fulfillment.internal.example.com",
      "auth": {
        "type": "basic",
        "usernameEnvVar": "FULFILLMENT_USER",
        "passwordEnvVar": "FULFILLMENT_PASS"
      },
      "tags": ["shipping", "fulfillment"]
    }
  }
}
```

#### 3.2 Learned Patterns Database

**Purpose:** Store and retrieve successful API interaction patterns

**Schema:**

```typescript
interface PatternDatabase {
  patterns: APIPattern[];
  metadata: {
    totalPatterns: number;
    lastUpdated: string;
    version: string;
  };
}

// Stored in JSON file or SQLite database
```

**Storage Options:**
1. **JSON File** (default for simplicity)
   - File: `learned-patterns.json`
   - Pros: Simple, no dependencies
   - Cons: Not suitable for high concurrency

2. **SQLite** (recommended for production)
   - File: `patterns.db`
   - Pros: ACID, better performance, queryable
   - Cons: Additional dependency

**SQLite Schema:**
```sql
CREATE TABLE patterns (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT,
  service TEXT NOT NULL,
  api_type TEXT NOT NULL,
  pattern_data TEXT NOT NULL, -- JSON
  tags TEXT, -- JSON array
  created_at TEXT NOT NULL,
  last_used TEXT NOT NULL,
  success_count INTEGER DEFAULT 0,
  failure_count INTEGER DEFAULT 0,
  avg_response_time REAL,
  FOREIGN KEY (service) REFERENCES services(id)
);

CREATE INDEX idx_patterns_service ON patterns(service);
CREATE INDEX idx_patterns_name ON patterns(name);
CREATE INDEX idx_patterns_last_used ON patterns(last_used);

CREATE VIRTUAL TABLE patterns_fts USING fts5(
  name, description, tags,
  content=patterns,
  content_rowid=rowid
);
```

#### 3.3 Schema Cache

**Purpose:** Cache discovered API schemas to reduce discovery overhead

**Implementation:**
- Store in filesystem: `cache/schemas/`
- Each service gets a separate JSON file
- Include TTL and version info

**File Structure:**
```
cache/
  schemas/
    orders-service.json
    catalog-service.json
    members-service.json
  responses/ (optional, if response caching enabled)
    {service}/{hash}.json
```

**Schema File Format:**
```json
{
  "service": "catalog",
  "type": "graphql",
  "version": "1.0",
  "discoveredAt": "2025-10-17T10:30:00Z",
  "lastValidated": "2025-10-17T18:00:00Z",
  "ttl": 3600,
  "schema": {
    "queryType": { },
    "mutationType": { },
    "types": [ ]
  }
}
```

---

## Implementation Details

### Technology Stack

**Language:** TypeScript
- Strong typing for API schemas
- Excellent tooling
- Official MCP SDK support

**Core Dependencies:**
```json
{
  "dependencies": {
    "@modelcontextprotocol/sdk": "^1.0.0",
    "axios": "^1.6.0",
    "graphql": "^16.8.0",
    "graphql-request": "^6.1.0",
    "zod": "^3.22.0",
    "dotenv": "^16.3.0"
  },
  "devDependencies": {
    "@types/node": "^20.10.0",
    "typescript": "^5.3.0",
    "tsx": "^4.7.0"
  }
}
```

**Optional Dependencies:**
```json
{
  "optionalDependencies": {
    "better-sqlite3": "^9.2.0",
    "ioredis": "^5.3.0"
  }
}
```

### Project Structure

```
supply-chain-api-mcp/
├── src/
│   ├── index.ts                      # MCP server entry point
│   ├── config/
│   │   ├── loader.ts                 # Config file loader
│   │   ├── validator.ts              # Config validation
│   │   └── schema.ts                 # Config type definitions
│   ├── tools/
│   │   ├── registry.ts               # Tool registration
│   │   ├── generic/
│   │   │   ├── call-rest-api.ts
│   │   │   └── call-graphql.ts
│   │   ├── discovery/
│   │   │   ├── introspect-graphql.ts
│   │   │   ├── explore-rest.ts
│   │   │   └── analyze-response.ts
│   │   ├── diagnostic/
│   │   │   ├── correlate-member.ts
│   │   │   ├── trace-order.ts
│   │   │   └── validate-consistency.ts
│   │   └── learning/
│   │       ├── save-pattern.ts
│   │       ├── search-patterns.ts
│   │       └── service-stats.ts
│   ├── engine/
│   │   ├── client-manager.ts
│   │   ├── rest-client.ts
│   │   ├── graphql-client.ts
│   │   ├── auth-manager.ts
│   │   ├── auth-providers/
│   │   │   ├── bearer.ts
│   │   │   ├── api-key.ts
│   │   │   ├── basic.ts
│   │   │   └── oauth2.ts
│   │   ├── schema-discovery.ts
│   │   ├── rest-discovery.ts
│   │   ├── graphql-discovery.ts
│   │   ├── pattern-learning.ts
│   │   ├── pattern-matcher.ts
│   │   ├── response-processor.ts
│   │   └── cache-manager.ts
│   ├── storage/
│   │   ├── pattern-store.ts
│   │   ├── schema-cache.ts
│   │   ├── stores/
│   │   │   ├── json-store.ts
│   │   │   ├── sqlite-store.ts
│   │   │   └── redis-store.ts
│   │   └── migrations/             # SQLite migrations
│   ├── types/
│   │   ├── api.ts                   # API type definitions
│   │   ├── config.ts                # Config types
│   │   ├── tool.ts                  # Tool types
│   │   └── pattern.ts               # Pattern types
│   └── utils/
│       ├── logger.ts
│       ├── errors.ts
│       ├── circuit-breaker.ts
│       └── rate-limiter.ts
├── config/
│   ├── services.json                # Service registry
│   └── server.json                  # Server configuration
├── cache/                           # Generated at runtime
│   └── schemas/
├── data/                            # Generated at runtime
│   ├── learned-patterns.json        # or patterns.db
│   └── logs/
├── tests/
│   ├── unit/
│   ├── integration/
│   └── fixtures/
├── docs/
│   ├── DESIGN.md                    # This document
│   ├── API.md                       # Tool API reference
│   ├── CONFIGURATION.md             # Configuration guide
│   └── EXAMPLES.md                  # Usage examples
├── scripts/
│   ├── init-db.ts                   # Initialize SQLite database
│   └── validate-config.ts           # Validate configuration
├── .env.example                     # Example environment variables
├── package.json
├── tsconfig.json
└── README.md
```

### Environment Variables

```bash
# Service API Credentials
ORDERS_API_TOKEN=your_orders_token
CATALOG_API_KEY=your_catalog_key
MEMBER_SERVICE_CLIENT_ID=your_client_id
MEMBER_SERVICE_CLIENT_SECRET=your_client_secret
FULFILLMENT_USER=your_username
FULFILLMENT_PASS=your_password

# Server Configuration
CONFIG_PATH=./config/services.json
CACHE_DIR=./cache
DATA_DIR=./data
LOG_LEVEL=info

# Cache Configuration
CACHE_ENABLED=true
CACHE_TYPE=memory
CACHE_TTL=300

# Pattern Learning
PATTERN_LEARNING_ENABLED=true
PATTERN_STORE_TYPE=sqlite

# Optional: Redis (if using Redis cache)
REDIS_HOST=localhost
REDIS_PORT=6379
REDIS_PASSWORD=
```

---

## Tool Execution Flow

### Example: Triaging a Missing Order Issue

**User Input:** "Member 12345 says order ORD-999 is missing"

**AI Orchestration Flow:**

```
1. AI analyzes the problem
   → Need to check member data and order across systems

2. AI calls: search_learned_patterns({ query: "member orders" })
   → Finds known pattern: "get_member_from_orders_service"
   → Pattern shows: GET /api/v2/members/{id}

3. AI calls: call_rest_api({
     service: "orders",
     method: "GET",
     path: "/api/v2/members/{memberId}",
     pathParams: { memberId: "12345" }
   })
   → Success: Gets member data including email, status

4. AI calls: call_rest_api({
     service: "orders",
     method: "GET",
     path: "/api/v2/orders/{orderId}",
     pathParams: { orderId: "ORD-999" }
   })
   → 404 Not Found

5. AI calls: introspect_graphql_schema({ service: "catalog" })
   → Discovers: Query.order(id: String!): Order

6. AI calls: call_graphql({
     service: "catalog",
     query: "query GetOrder($id: String!) { order(id: $id) { id status items { name } } }",
     variables: { id: "ORD-999" }
   })
   → Success: Order exists in catalog service!

7. AI calls: trace_order_timeline({ orderId: "ORD-999" })
   → Timeline shows:
      - 2025-10-15 10:00: Order created in catalog
      - 2025-10-15 10:05: Payment processed
      - 2025-10-15 10:10: [MISSING] Should be in orders service
      - No fulfillment records found

8. AI calls: validate_data_consistency({
     entityType: "order",
     entityId: "ORD-999"
   })
   → Validation fails:
      - Order in catalog but not in orders service
      - No fulfillment record created
      - Data sync issue detected

9. AI synthesizes diagnosis:
   "Root Cause: Order ORD-999 was created in the catalog service but failed
   to sync to the orders service. This prevented fulfillment from being
   initiated. The sync likely failed around 2025-10-15 10:10.

   Recommendation:
   1. Check sync service logs for errors around 10:10
   2. Manually trigger order sync or create order in orders service
   3. Initiate fulfillment process"

10. AI optionally saves pattern:
    save_api_pattern({
      name: "diagnose_missing_order_in_orders_service",
      description: "Check if order exists in catalog but missing from orders service",
      service: "multi",
      pattern: { /* execution pattern */ }
    })
```

**Execution Time:** ~3-5 seconds
**API Calls Made:** 6
**Human Time Saved:** ~15-30 minutes of manual investigation

---

## Advanced Features

### 1. Circuit Breaker Pattern

Prevents cascading failures when services are down:

```typescript
class CircuitBreaker {
  private state: "CLOSED" | "OPEN" | "HALF_OPEN" = "CLOSED";
  private failureCount: number = 0;
  private lastFailureTime?: Date;

  async execute<T>(operation: () => Promise<T>): Promise<T> {
    if (this.state === "OPEN") {
      if (this.shouldAttemptReset()) {
        this.state = "HALF_OPEN";
      } else {
        throw new Error("Circuit breaker is OPEN");
      }
    }

    try {
      const result = await operation();
      this.onSuccess();
      return result;
    } catch (error) {
      this.onFailure();
      throw error;
    }
  }

  private shouldAttemptReset(): boolean {
    // Try to reset after timeout
    return this.lastFailureTime &&
           (Date.now() - this.lastFailureTime.getTime()) > this.config.timeout;
  }

  private onSuccess(): void {
    this.failureCount = 0;
    this.state = "CLOSED";
  }

  private onFailure(): void {
    this.failureCount++;
    this.lastFailureTime = new Date();

    if (this.failureCount >= this.config.threshold) {
      this.state = "OPEN";
    }
  }
}
```

### 2. Rate Limiting

Respects API rate limits:

```typescript
class RateLimiter {
  private tokens: number;
  private lastRefill: Date;

  async acquire(): Promise<void> {
    await this.refill();

    if (this.tokens < 1) {
      const waitTime = this.getWaitTime();
      await this.sleep(waitTime);
      await this.refill();
    }

    this.tokens--;
  }

  private async refill(): Promise<void> {
    const now = new Date();
    const timePassed = now.getTime() - this.lastRefill.getTime();
    const tokensToAdd = (timePassed / 1000) * this.config.requestsPerSecond;

    this.tokens = Math.min(
      this.config.burst || this.config.requestsPerSecond,
      this.tokens + tokensToAdd
    );
    this.lastRefill = now;
  }
}
```

### 3. Request/Response Logging

Comprehensive logging for debugging:

```typescript
interface RequestLog {
  id: string;
  timestamp: string;
  service: string;
  method: string;
  endpoint: string;
  duration: number;
  statusCode?: number;
  success: boolean;
  error?: string;
  fromCache: boolean;
}

class RequestLogger {
  async log(log: RequestLog): Promise<void> {
    // Log to file, database, or external service
    await this.storage.save(log);

    // Also emit metrics
    this.metrics.record("api_request", {
      service: log.service,
      success: log.success,
      duration: log.duration
    });
  }
}
```

### 4. Schema Version Detection

Detect when API schemas change:

```typescript
class SchemaVersionDetector {
  async detectChange(service: string, newSchema: Schema): Promise<boolean> {
    const cached = await this.cache.get(service);

    if (!cached) {
      return false; // First time seeing this schema
    }

    const diff = this.diffSchemas(cached.schema, newSchema);

    if (diff.hasChanges) {
      await this.notifySchemaChange(service, diff);
      return true;
    }

    return false;
  }

  private diffSchemas(old: Schema, new: Schema): SchemaDiff {
    // Compare schemas and identify:
    // - New fields/types
    // - Removed fields/types
    // - Changed field types
    // - Deprecated fields
  }
}
```

### 5. Smart Retry with Backoff

Intelligent retry logic:

```typescript
class SmartRetry {
  async execute<T>(
    operation: () => Promise<T>,
    options: RetryOptions
  ): Promise<T> {
    let lastError: Error;

    for (let attempt = 0; attempt < options.maxAttempts; attempt++) {
      try {
        return await operation();
      } catch (error) {
        lastError = error;

        // Don't retry on client errors (4xx)
        if (error.statusCode >= 400 && error.statusCode < 500) {
          throw error;
        }

        // Don't retry on last attempt
        if (attempt === options.maxAttempts - 1) {
          break;
        }

        // Calculate backoff
        const backoff = this.calculateBackoff(attempt, options);
        await this.sleep(backoff);
      }
    }

    throw lastError;
  }

  private calculateBackoff(attempt: number, options: RetryOptions): number {
    // Exponential backoff with jitter
    const exponential = options.baseDelay * Math.pow(2, attempt);
    const jitter = Math.random() * 0.1 * exponential;
    return Math.min(options.maxDelay, exponential + jitter);
  }
}
```

---

## Security Considerations

### 1. Credential Management

**Best Practices:**
- Store credentials in environment variables, never in code
- Support external secret managers (AWS Secrets Manager, HashiCorp Vault)
- Encrypt stored tokens
- Implement credential rotation

### 2. PII Handling

**Guidelines:**
- Log only non-PII fields
- Redact sensitive data in responses
- Support PII masking configuration
- Comply with data retention policies

**Configuration:**
```typescript
interface PIIConfig {
  enabled: boolean;
  fieldsToRedact: string[]; // e.g., ["email", "phone", "ssn"]
  redactionPattern: string; // e.g., "***REDACTED***"
  logPII: boolean; // default: false
}
```

### 3. Network Security

**Measures:**
- Support TLS/SSL for all connections
- Certificate validation
- Support mutual TLS (mTLS)
- Network isolation options

### 4. Access Control

**Future Enhancement:**
- Tool-level permissions
- Service-level access control
- Audit logging
- Session management

---

## Performance Optimization

### 1. Parallel Requests

When correlating data across services, make requests in parallel:

```typescript
async function correlateMemberData(memberId: string, services: string[]) {
  // Execute all service calls in parallel
  const results = await Promise.allSettled(
    services.map(service => this.fetchMemberFromService(service, memberId))
  );

  // Process results
  return this.processCorrelationResults(results);
}
```

### 2. Request Batching

For GraphQL, batch multiple queries:

```typescript
const batchedQuery = `
  query BatchedMemberData($id: ID!) {
    member(id: $id) { ...memberFields }
    orders(memberId: $id) { ...orderFields }
    subscriptions(memberId: $id) { ...subscriptionFields }
  }
`;
```

### 3. Response Streaming

For large responses, support streaming:

```typescript
async function* streamLargeResponse(service: string, endpoint: string) {
  const response = await this.client.stream(endpoint);

  for await (const chunk of response) {
    yield this.processChunk(chunk);
  }
}
```

### 4. Smart Caching

Cache strategically:
- Cache schemas aggressively (long TTL)
- Cache static data (product catalogs)
- Short TTL for dynamic data (order status)
- No caching for sensitive data

---

## Error Handling Strategy

### Error Types and Handling

```typescript
enum ErrorType {
  // Network errors
  CONNECTION_ERROR = "CONNECTION_ERROR",
  TIMEOUT_ERROR = "TIMEOUT_ERROR",

  // Authentication errors
  AUTH_ERROR = "AUTH_ERROR",
  TOKEN_EXPIRED = "TOKEN_EXPIRED",

  // API errors
  API_ERROR = "API_ERROR",
  NOT_FOUND = "NOT_FOUND",
  RATE_LIMITED = "RATE_LIMITED",

  // Validation errors
  INVALID_REQUEST = "INVALID_REQUEST",
  INVALID_CONFIG = "INVALID_CONFIG",

  // Internal errors
  INTERNAL_ERROR = "INTERNAL_ERROR",
}

class APIError extends Error {
  constructor(
    public type: ErrorType,
    message: string,
    public recoverable: boolean,
    public suggestions: string[],
    public details?: any
  ) {
    super(message);
  }
}
```

### Error Recovery

```typescript
class ErrorRecovery {
  async handleError(error: APIError, context: RequestContext): Promise<RecoveryAction> {
    switch (error.type) {
      case ErrorType.TOKEN_EXPIRED:
        // Attempt token refresh
        await this.authManager.refreshToken(context.service);
        return { action: "RETRY", delay: 0 };

      case ErrorType.RATE_LIMITED:
        // Wait and retry
        const retryAfter = error.details?.retryAfter || 60;
        return { action: "RETRY", delay: retryAfter * 1000 };

      case ErrorType.CONNECTION_ERROR:
        // Check circuit breaker
        if (this.circuitBreaker.isOpen(context.service)) {
          return { action: "FAIL", reason: "Circuit breaker open" };
        }
        return { action: "RETRY", delay: 1000 };

      case ErrorType.NOT_FOUND:
        // Try alternative patterns
        const alternatives = await this.findAlternativeEndpoints(context);
        if (alternatives.length > 0) {
          return { action: "TRY_ALTERNATIVE", alternatives };
        }
        return { action: "FAIL", reason: "Resource not found" };

      default:
        return { action: "FAIL", reason: error.message };
    }
  }
}
```

---

## Testing Strategy

### 1. Unit Tests

Test individual components:
- Auth providers
- Client managers
- Response processors
- Pattern matchers

### 2. Integration Tests

Test tool execution:
- Mock API responses
- Test error handling
- Verify response formatting

### 3. E2E Tests

Test complete workflows:
- Member data correlation
- Order timeline tracing
- Schema discovery

### 4. Test Fixtures

Mock API responses:
```
tests/
  fixtures/
    rest-responses/
      orders-get-member.json
      orders-get-order.json
    graphql-responses/
      catalog-member-query.json
      catalog-introspection.json
```

---

## Deployment

### 1. Standalone Server

Run as a standalone MCP server:

```bash
# Install dependencies
npm install

# Configure services
cp config/services.example.json config/services.json
# Edit config/services.json

# Set environment variables
cp .env.example .env
# Edit .env

# Start server
npm start
```

### 2. Docker Container

```dockerfile
FROM node:20-alpine

WORKDIR /app

COPY package*.json ./
RUN npm ci --production

COPY . .
RUN npm run build

CMD ["node", "dist/index.js"]
```

### 3. Configuration

MCP client configuration (Claude Desktop, etc.):

```json
{
  "mcpServers": {
    "supply-chain-api": {
      "command": "node",
      "args": ["/path/to/supply-chain-api-mcp/dist/index.js"],
      "env": {
        "CONFIG_PATH": "/path/to/config/services.json"
      }
    }
  }
}
```

---

## Monitoring & Observability

### 1. Metrics to Track

- Request count per service
- Success/failure rates
- Response times (p50, p95, p99)
- Cache hit rates
- Circuit breaker state changes
- Pattern usage statistics

### 2. Logging

Structured logging with levels:
- DEBUG: Detailed execution info
- INFO: Request/response summaries
- WARN: Recoverable errors, retries
- ERROR: Failures, exceptions

### 3. Health Checks

Expose health endpoint:
```typescript
interface HealthStatus {
  status: "healthy" | "degraded" | "unhealthy";
  services: {
    [service: string]: {
      status: "up" | "down" | "unknown";
      lastCheck: string;
      circuitBreakerState: string;
    }
  };
  cache: {
    enabled: boolean;
    hitRate: number;
  };
  uptime: number;
}
```

---

## Future Enhancements

### Phase 2 Features

1. **GraphQL Subscription Support**
   - Real-time updates
   - Event streaming

2. **Advanced Pattern Recognition**
   - ML-based pattern suggestion
   - Automatic pattern discovery

3. **Multi-Tenant Support**
   - Per-tenant service configurations
   - Isolated pattern learning

4. **Web Dashboard**
   - Visual tool for configuration
   - Real-time monitoring
   - Pattern management UI

5. **Plugin System**
   - Custom tool plugins
   - Custom auth providers
   - Custom storage backends

6. **API Mocking**
   - Record and replay mode
   - Development/testing support

7. **Workflow Automation**
   - Pre-defined diagnostic workflows
   - Automated remediation

8. **Enhanced Security**
   - mTLS support
   - Field-level encryption
   - Audit logging

---

## Conclusion

This design provides a flexible, self-discovering MCP server that can adapt to undocumented APIs with minimal configuration. The key innovations are:

1. **Generic meta-tools** that work with any API
2. **Dynamic schema discovery** for both REST and GraphQL
3. **Optional learning layer** that improves over time
4. **Comprehensive diagnostic tools** for incident triaging
5. **Extensible architecture** for easy enhancement

The server empowers AI agents to intelligently investigate supply chain data issues by providing the tools to explore, correlate, and analyze data across multiple undocumented systems—significantly reducing incident resolution time and improving member experience.

---

## Appendix

### A. MCP Protocol Overview

MCP (Model Context Protocol) is a standardized protocol for connecting AI models to external tools and data sources. Key concepts:

- **Tools**: Functions the AI can call
- **Resources**: Data the AI can read
- **Prompts**: Templates for AI interactions
- **Sampling**: AI-initiated requests

This server implements the **Tools** capability.

### B. Glossary

- **MCP**: Model Context Protocol
- **REST**: Representational State Transfer
- **GraphQL**: Query language for APIs
- **Introspection**: GraphQL feature to query schema
- **Circuit Breaker**: Pattern to prevent cascading failures
- **TTL**: Time To Live (cache expiration)
- **PII**: Personally Identifiable Information

### C. References

- MCP Specification: https://spec.modelcontextprotocol.io/
- MCP TypeScript SDK: https://github.com/modelcontextprotocol/typescript-sdk
- GraphQL Introspection: https://graphql.org/learn/introspection/
- Circuit Breaker Pattern: https://martinfowler.com/bliki/CircuitBreaker.html

---

**Document Version:** 1.0
**Last Updated:** 2025-10-17
**Author:** Supply Chain API MCP Team
