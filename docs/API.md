# API Reference

This document provides a comprehensive reference for all tools provided by the Supply Chain API MCP Server.

## Table of Contents

- [Generic API Tools](#generic-api-tools)
  - [call_rest_api](#call_rest_api)
  - [call_graphql](#call_graphql)
- [Discovery Tools](#discovery-tools)
  - [introspect_graphql_schema](#introspect_graphql_schema)
  - [explore_rest_patterns](#explore_rest_patterns)
  - [analyze_rest_response](#analyze_rest_response)
- [Diagnostic Tools](#diagnostic-tools)
  - [correlate_member_data](#correlate_member_data)
  - [trace_order_timeline](#trace_order_timeline)
  - [validate_data_consistency](#validate_data_consistency)
- [Learning Tools](#learning-tools)
  - [save_api_pattern](#save_api_pattern)
  - [search_learned_patterns](#search_learned_patterns)
  - [get_service_stats](#get_service_stats)

---

## Generic API Tools

### call_rest_api

Makes a REST API call to any registered service with automatic authentication.

**Input Schema:**

```typescript
{
  service: string;           // Required: Service identifier (e.g., "orders", "inventory")
  method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE"; // Required
  path: string;             // Required: API path (e.g., "/api/v1/members/{id}")
  pathParams?: {            // Optional: Path template substitutions
    [key: string]: string;
  };
  queryParams?: {           // Optional: Query string parameters
    [key: string]: any;
  };
  body?: object;            // Optional: Request body (for POST/PUT/PATCH)
  headers?: {               // Optional: Additional headers
    [key: string]: string;
  };
}
```

**Response:**

```typescript
{
  success: boolean;
  statusCode: number;
  data: any;
  headers: {
    [key: string]: string;
  };
  requestDetails: {
    url: string;
    method: string;
    duration: number;      // milliseconds
  };
  error?: {
    message: string;
    code: string;
    details: any;
  };
}
```

**Examples:**

```json
// Example 1: Get member by ID
{
  "service": "orders",
  "method": "GET",
  "path": "/api/v1/members/{memberId}",
  "pathParams": {
    "memberId": "12345"
  }
}

// Example 2: Get orders with query parameters
{
  "service": "orders",
  "method": "GET",
  "path": "/api/v1/orders",
  "queryParams": {
    "memberId": "12345",
    "status": "pending",
    "limit": 10
  }
}

// Example 3: Create a new order
{
  "service": "orders",
  "method": "POST",
  "path": "/api/v1/orders",
  "body": {
    "memberId": "12345",
    "items": [
      { "productId": "PROD-001", "quantity": 2 }
    ]
  }
}
```

**Error Codes:**

- `CONNECTION_ERROR`: Unable to connect to service
- `TIMEOUT_ERROR`: Request timed out
- `AUTH_ERROR`: Authentication failed
- `API_ERROR`: API returned an error
- `NOT_FOUND`: Resource not found (404)
- `RATE_LIMITED`: Too many requests

---

### call_graphql

Executes a GraphQL query or mutation against a registered service.

**Input Schema:**

```typescript
{
  service: string;          // Required: Service identifier
  query: string;           // Required: GraphQL query or mutation
  variables?: {            // Optional: Query variables
    [key: string]: any;
  };
  operationName?: string;  // Optional: For queries with multiple operations
}
```

**Response:**

```typescript
{
  success: boolean;
  data: any;
  errors?: Array<{
    message: string;
    path?: string[];
    extensions?: any;
  }>;
  requestDetails: {
    operationName?: string;
    duration: number;      // milliseconds
  };
}
```

**Examples:**

```json
// Example 1: Simple query
{
  "service": "catalog",
  "query": "query GetMember($id: ID!) { member(id: $id) { id name email } }",
  "variables": {
    "id": "12345"
  }
}

// Example 2: Complex query with nested data
{
  "service": "catalog",
  "query": "query GetMemberWithOrders($id: ID!) { member(id: $id) { id name orders { id status createdAt items { name quantity } } } }",
  "variables": {
    "id": "12345"
  }
}

// Example 3: Mutation
{
  "service": "catalog",
  "query": "mutation UpdateMember($id: ID!, $email: String!) { updateMember(id: $id, email: $email) { id email updatedAt } }",
  "variables": {
    "id": "12345",
    "email": "newemail@example.com"
  }
}
```

---

## Discovery Tools

### introspect_graphql_schema

Discovers the complete schema of a GraphQL API including types, queries, mutations, and fields.

**Input Schema:**

```typescript
{
  service: string;              // Required: Service identifier
  typeName?: string;           // Optional: Get details for specific type
  includeDeprecated?: boolean; // Optional: Include deprecated fields (default: false)
}
```

**Response:**

```typescript
{
  success: boolean;
  schema: {
    queryType: {
      name: string;
      fields: Array<{
        name: string;
        description?: string;
        args: Array<{
          name: string;
          type: string;
          description?: string;
        }>;
        type: string;
      }>;
    };
    mutationType?: {
      // Same structure as queryType
    };
    types: Array<{
      name: string;
      kind: "OBJECT" | "INTERFACE" | "ENUM" | "INPUT_OBJECT";
      description?: string;
      fields?: Array<{
        name: string;
        type: string;
        description?: string;
      }>;
    }>;
  };
  cachedAt: string;
}
```

**Examples:**

```json
// Example 1: Full schema introspection
{
  "service": "catalog"
}

// Example 2: Get specific type details
{
  "service": "catalog",
  "typeName": "Member"
}

// Example 3: Include deprecated fields
{
  "service": "catalog",
  "includeDeprecated": true
}
```

**Use Cases:**

- Understand available queries before making requests
- Discover what data fields are available
- Find the correct query names and arguments
- Explore API capabilities without documentation

---

### explore_rest_patterns

Attempts to discover REST API endpoints using common patterns.

**Input Schema:**

```typescript
{
  service: string;         // Required: Service identifier
  resource: string;        // Required: Resource name (e.g., "members", "orders")
  resourceId?: string;     // Optional: Specific resource ID to try
  patterns?: string[];     // Optional: Custom patterns to try
}
```

**Default Patterns:**

```
/api/v1/{resource}
/api/v2/{resource}
/api/{resource}
/{resource}
/api/v1/{resource}/{id}
/api/v2/{resource}/{id}
/api/{resource}/{id}
/{resource}/{id}
```

**Response:**

```typescript
{
  success: boolean;
  foundPatterns: Array<{
    pattern: string;
    fullPath: string;
    statusCode: number;
    method: string;
    sampleResponse?: any;
    responseStructure: {
      isArray: boolean;
      topLevelKeys: string[];
      estimatedSchema?: any;
    };
  }>;
  testedPatterns: number;
  successfulPatterns: number;
}
```

**Examples:**

```json
// Example 1: Find member endpoints
{
  "service": "orders",
  "resource": "members"
}

// Example 2: Find specific member endpoint
{
  "service": "orders",
  "resource": "members",
  "resourceId": "12345"
}

// Example 3: Custom patterns
{
  "service": "orders",
  "resource": "orders",
  "patterns": [
    "/v1/customer-orders",
    "/v2/customer-orders/{id}",
    "/legacy/orders"
  ]
}
```

**Use Cases:**

- Find endpoints when API is undocumented
- Discover API versioning patterns
- Test different URL structures
- Validate endpoint existence

---

### analyze_rest_response

Analyzes a REST API response to infer structure, identify patterns, and suggest related endpoints.

**Input Schema:**

```typescript
{
  service: string;     // Required: Service identifier
  response: object;    // Required: Response data to analyze
  endpoint: string;    // Required: Endpoint that returned this response
}
```

**Response:**

```typescript
{
  structure: {
    type: "object" | "array";
    schema: any;         // JSON Schema
    depth: number;
    totalFields: number;
  };
  patterns: {
    pagination?: {
      type: string;
      keys: string[];
    };
    links?: Array<{
      rel: string;
      href: string;
    }>;
    embedded?: string[];
  };
  relatedEndpoints: string[];
  suggestions: string[];
}
```

**Examples:**

```json
// Example 1: Analyze member response
{
  "service": "orders",
  "response": {
    "id": "12345",
    "name": "John Doe",
    "email": "john@example.com",
    "orders": [
      { "id": "ORD-001", "status": "shipped" }
    ]
  },
  "endpoint": "/api/v1/members/12345"
}
```

**Response Example:**

```json
{
  "structure": {
    "type": "object",
    "depth": 2,
    "totalFields": 5,
    "schema": {
      "type": "object",
      "properties": {
        "id": { "type": "string" },
        "name": { "type": "string" },
        "email": { "type": "string" },
        "orders": {
          "type": "array",
          "items": {
            "type": "object",
            "properties": {
              "id": { "type": "string" },
              "status": { "type": "string" }
            }
          }
        }
      }
    }
  },
  "relatedEndpoints": [
    "/api/v1/orders/ORD-001"
  ],
  "suggestions": [
    "Use /api/v1/members/12345/orders to get full order list",
    "Access individual order via /api/v1/orders/{orderId}"
  ]
}
```

---

## Diagnostic Tools

### correlate_member_data

Fetches and correlates member data across multiple services, identifying inconsistencies and missing data.

**Input Schema:**

```typescript
{
  memberId: string;       // Required: Member identifier
  services?: string[];    // Optional: Specific services to query
  dataPoints?: string[];  // Optional: Specific data points to correlate
}
```

**Response:**

```typescript
{
  memberId: string;
  servicesQueried: string[];
  data: {
    [serviceName: string]: {
      success: boolean;
      data?: any;
      error?: string;
      endpoint: string;
    };
  };
  correlations: Array<{
    field: string;
    values: {
      [serviceName: string]: any;
    };
    consistent: boolean;
    discrepancy?: string;
  }>;
  missingData: Array<{
    service: string;
    expectedFields: string[];
  }>;
  summary: string;
}
```

**Examples:**

```json
// Example 1: Correlate across all services
{
  "memberId": "12345"
}

// Example 2: Check specific services
{
  "memberId": "12345",
  "services": ["orders", "catalog", "members"]
}

// Example 3: Correlate specific data points
{
  "memberId": "12345",
  "dataPoints": ["email", "status", "createdAt"]
}
```

**Use Cases:**

- Investigate data inconsistency issues
- Verify member data across systems
- Find missing synchronizations
- Detect data quality issues

---

### trace_order_timeline

Reconstructs the complete timeline of an order across all systems to identify where issues occurred.

**Input Schema:**

```typescript
{
  orderId: string;              // Required: Order identifier
  includeSystemLogs?: boolean; // Optional: Include system logs (default: false)
}
```

**Response:**

```typescript
{
  orderId: string;
  timeline: Array<{
    timestamp: string;
    service: string;
    event: string;
    status?: string;
    data: any;
    anomaly?: string;
  }>;
  statusProgression: string[];
  issues: Array<{
    type: "missing_transition" | "conflicting_data" | "stuck_state" | "time_gap";
    description: string;
    affectedServices: string[];
    timestamp?: string;
  }>;
  currentState: {
    [serviceName: string]: {
      status: string;
      lastUpdated: string;
    };
  };
}
```

**Examples:**

```json
// Example 1: Basic timeline
{
  "orderId": "ORD-999"
}

// Example 2: Include system logs
{
  "orderId": "ORD-999",
  "includeSystemLogs": true
}
```

**Use Cases:**

- Trace order fulfillment issues
- Find stuck orders
- Identify where sync failed
- Reconstruct order history

---

### validate_data_consistency

Validates that a data entity is consistent across multiple systems based on business rules.

**Input Schema:**

```typescript
{
  entityType: "member" | "order" | "product" | "inventory"; // Required
  entityId: string;    // Required: Entity identifier
  rules?: Array<{      // Optional: Custom validation rules
    name: string;
    description: string;
    check: string;
  }>;
}
```

**Response:**

```typescript
{
  entityType: string;
  entityId: string;
  valid: boolean;
  validations: Array<{
    rule: string;
    description: string;
    passed: boolean;
    details?: string;
    affectedServices?: string[];
  }>;
  violations: Array<{
    severity: "critical" | "warning" | "info";
    rule: string;
    message: string;
    recommendation?: string;
  }>;
  summary: string;
}
```

**Examples:**

```json
// Example 1: Validate order
{
  "entityType": "order",
  "entityId": "ORD-999"
}

// Example 2: Validate member
{
  "entityType": "member",
  "entityId": "12345"
}

// Example 3: Custom validation rules
{
  "entityType": "order",
  "entityId": "ORD-999",
  "rules": [
    {
      "name": "payment_matches_total",
      "description": "Payment amount should match order total",
      "check": "payment.amount === order.total"
    }
  ]
}
```

**Built-in Validation Rules:**

**For Orders:**
- Order exists in all required systems
- Status is consistent across systems
- Payment matches order total
- Inventory was reserved
- Fulfillment initiated for shipped orders

**For Members:**
- Email is valid format
- Status is consistent
- Profile data is complete
- No duplicate accounts

---

## Learning Tools

### save_api_pattern

Saves a successful API interaction pattern for future reference.

**Input Schema:**

```typescript
{
  name: string;           // Required: Pattern name
  description?: string;   // Optional: What this pattern does
  service: string;       // Required: Service identifier
  apiType: "rest" | "graphql"; // Required
  pattern: object;       // Required: Pattern details
  tags?: string[];       // Optional: Categorization tags
}
```

**Examples:**

```json
// Example 1: Save REST pattern
{
  "name": "get_member_orders",
  "description": "Fetch all orders for a member",
  "service": "orders",
  "apiType": "rest",
  "pattern": {
    "method": "GET",
    "path": "/api/v2/members/{memberId}/orders",
    "pathParams": {
      "memberId": "{memberId}"
    }
  },
  "tags": ["member", "orders", "history"]
}

// Example 2: Save GraphQL pattern
{
  "name": "get_member_profile_with_orders",
  "description": "Get member profile including order history",
  "service": "catalog",
  "apiType": "graphql",
  "pattern": {
    "query": "query GetMember($id: ID!) { member(id: $id) { id name email orders { id status } } }",
    "variables": {
      "id": "{memberId}"
    }
  },
  "tags": ["member", "profile", "orders"]
}
```

---

### search_learned_patterns

Searches for previously successful API patterns.

**Input Schema:**

```typescript
{
  query?: string;      // Optional: Search query
  service?: string;    // Optional: Filter by service
  tags?: string[];     // Optional: Filter by tags
  limit?: number;      // Optional: Max results (default: 10)
}
```

**Response:**

```typescript
{
  patterns: Array<{
    id: string;
    name: string;
    description: string;
    service: string;
    apiType: "rest" | "graphql";
    pattern: any;
    tags: string[];
    metadata: {
      createdAt: string;
      lastUsed: string;
      successCount: number;
      failureCount: number;
      avgResponseTime: number;
    };
  }>;
  total: number;
}
```

**Examples:**

```json
// Example 1: Search by query
{
  "query": "member orders"
}

// Example 2: Filter by service and tags
{
  "service": "orders",
  "tags": ["member"]
}

// Example 3: Get most used patterns
{
  "limit": 5
}
```

---

### get_service_stats

Gets statistics and health information for a service.

**Input Schema:**

```typescript
{
  service: string;                           // Required: Service identifier
  timeframe?: "1h" | "24h" | "7d" | "30d";  // Optional: Stats timeframe
}
```

**Response:**

```typescript
{
  service: string;
  timeframe: string;
  health: {
    status: "healthy" | "degraded" | "unhealthy";
    lastCheck: string;
    circuitBreakerState: "CLOSED" | "OPEN" | "HALF_OPEN";
  };
  stats: {
    totalRequests: number;
    successfulRequests: number;
    failedRequests: number;
    successRate: number;
    avgResponseTime: number;
    p95ResponseTime: number;
    p99ResponseTime: number;
  };
  topPatterns: Array<{
    name: string;
    usageCount: number;
  }>;
  errors: Array<{
    type: string;
    count: number;
    lastOccurred: string;
  }>;
}
```

**Examples:**

```json
// Example 1: Get recent stats
{
  "service": "orders",
  "timeframe": "1h"
}

// Example 2: Get daily stats
{
  "service": "catalog",
  "timeframe": "24h"
}
```

---

## Common Response Patterns

### Success Response

All tools follow a consistent success response pattern:

```typescript
{
  success: true,
  // Tool-specific data fields
  ...
}
```

### Error Response

All tools use a consistent error response pattern:

```typescript
{
  success: false,
  error: {
    message: string;      // Human-readable error message
    code: string;         // Error code for programmatic handling
    details?: any;        // Additional error context
  }
}
```

### Common Error Codes

- `CONNECTION_ERROR`: Cannot connect to service
- `TIMEOUT_ERROR`: Request exceeded timeout
- `AUTH_ERROR`: Authentication failed
- `TOKEN_EXPIRED`: Auth token expired
- `API_ERROR`: API returned an error
- `NOT_FOUND`: Resource not found
- `RATE_LIMITED`: Too many requests
- `INVALID_REQUEST`: Invalid input parameters
- `INVALID_CONFIG`: Service configuration error
- `INTERNAL_ERROR`: Internal server error

---

## Rate Limiting

The MCP server respects rate limits configured for each service. If a rate limit is exceeded:

1. The request will wait until capacity is available
2. A `RATE_LIMITED` error may be returned if wait exceeds timeout
3. Retry-After header is honored when provided by APIs

---

## Authentication

All tools automatically handle authentication based on service configuration. You don't need to provide auth headers or tokens—the server manages this transparently.

Supported auth types:
- Bearer tokens
- API keys
- Basic authentication
- OAuth 2.0 (with automatic token refresh)
- Custom authentication providers

---

## Caching

The server implements intelligent caching:

- **Schema Cache**: GraphQL schemas are cached (default: 1 hour TTL)
- **Response Cache**: Configurable per-service (default: off)
- **Pattern Cache**: Learned patterns are persisted

Cache behavior is transparent to tool users but improves performance for repeated queries.

---

## Best Practices

1. **Use discovery tools first**: Before calling an API, use `introspect_graphql_schema` or `explore_rest_patterns` to understand structure

2. **Search learned patterns**: Check `search_learned_patterns` for known working approaches

3. **Save successful patterns**: After discovering a working pattern, use `save_api_pattern` to help future investigations

4. **Use diagnostic tools for complex issues**: For multi-system issues, prefer `correlate_member_data` or `trace_order_timeline` over individual API calls

5. **Handle errors gracefully**: Check the `success` field and handle errors appropriately

6. **Be specific with path parameters**: Use path templates with `pathParams` rather than string interpolation

7. **Tag patterns meaningfully**: Use descriptive tags when saving patterns for better searchability

---

## Version

API Version: 1.0
Last Updated: 2025-10-17
