# Usage Examples

This document provides practical examples of using the Supply Chain API MCP Server for common incident triaging scenarios.

## Table of Contents

- [Basic Examples](#basic-examples)
- [Diagnostic Workflows](#diagnostic-workflows)
- [Discovery Workflows](#discovery-workflows)
- [Advanced Patterns](#advanced-patterns)
- [Real-World Scenarios](#real-world-scenarios)

---

## Basic Examples

### Example 1: Simple REST API Call

**Scenario:** Get member information by ID

```json
// Tool: call_rest_api
{
  "service": "orders",
  "method": "GET",
  "path": "/api/v1/members/{memberId}",
  "pathParams": {
    "memberId": "12345"
  }
}
```

**Response:**
```json
{
  "success": true,
  "statusCode": 200,
  "data": {
    "id": "12345",
    "name": "John Doe",
    "email": "john@example.com",
    "status": "active",
    "createdAt": "2025-01-15T10:30:00Z"
  },
  "requestDetails": {
    "url": "https://api.orders.example.com/api/v1/members/12345",
    "method": "GET",
    "duration": 245
  }
}
```

---

### Example 2: GraphQL Query

**Scenario:** Get member with orders using GraphQL

```json
// Tool: call_graphql
{
  "service": "catalog",
  "query": "query GetMember($id: ID!) { member(id: $id) { id name email orders { id status total createdAt } } }",
  "variables": {
    "id": "12345"
  }
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "member": {
      "id": "12345",
      "name": "John Doe",
      "email": "john@example.com",
      "orders": [
        {
          "id": "ORD-001",
          "status": "delivered",
          "total": 99.99,
          "createdAt": "2025-10-10T14:30:00Z"
        },
        {
          "id": "ORD-002",
          "status": "shipped",
          "total": 149.99,
          "createdAt": "2025-10-15T09:15:00Z"
        }
      ]
    }
  },
  "requestDetails": {
    "duration": 312
  }
}
```

---

### Example 3: Discover GraphQL Schema

**Scenario:** Explore what queries are available in the catalog service

```json
// Tool: introspect_graphql_schema
{
  "service": "catalog"
}
```

**Response:**
```json
{
  "success": true,
  "schema": {
    "queryType": {
      "name": "Query",
      "fields": [
        {
          "name": "member",
          "description": "Get a member by ID",
          "args": [
            {
              "name": "id",
              "type": "ID!",
              "description": "Member ID"
            }
          ],
          "type": "Member"
        },
        {
          "name": "order",
          "description": "Get an order by ID",
          "args": [
            {
              "name": "id",
              "type": "String!",
              "description": "Order ID"
            }
          ],
          "type": "Order"
        }
      ]
    },
    "types": [
      {
        "name": "Member",
        "kind": "OBJECT",
        "fields": [
          { "name": "id", "type": "ID!" },
          { "name": "name", "type": "String" },
          { "name": "email", "type": "String" },
          { "name": "orders", "type": "[Order]" }
        ]
      },
      {
        "name": "Order",
        "kind": "OBJECT",
        "fields": [
          { "name": "id", "type": "ID!" },
          { "name": "status", "type": "String" },
          { "name": "total", "type": "Float" },
          { "name": "createdAt", "type": "DateTime" }
        ]
      }
    ]
  },
  "cachedAt": "2025-10-17T10:30:00Z"
}
```

---

### Example 4: Explore REST Endpoints

**Scenario:** Find the correct endpoint for member orders (API is undocumented)

```json
// Tool: explore_rest_patterns
{
  "service": "orders",
  "resource": "members",
  "resourceId": "12345"
}
```

**Response:**
```json
{
  "success": true,
  "foundPatterns": [
    {
      "pattern": "/api/v2/members/{id}",
      "fullPath": "/api/v2/members/12345",
      "statusCode": 200,
      "method": "GET",
      "sampleResponse": {
        "id": "12345",
        "name": "John Doe",
        "email": "john@example.com"
      },
      "responseStructure": {
        "isArray": false,
        "topLevelKeys": ["id", "name", "email", "status", "createdAt"]
      }
    },
    {
      "pattern": "/api/v2/members/{id}/orders",
      "fullPath": "/api/v2/members/12345/orders",
      "statusCode": 200,
      "method": "GET",
      "responseStructure": {
        "isArray": true,
        "topLevelKeys": ["id", "status", "total", "createdAt"]
      }
    }
  ],
  "testedPatterns": 8,
  "successfulPatterns": 2
}
```

---

## Diagnostic Workflows

### Scenario 1: Missing Order Investigation

**Problem:** Member reports order ORD-999 is missing

**Step 1: Get member information**
```json
// Tool: call_rest_api
{
  "service": "orders",
  "method": "GET",
  "path": "/api/v2/members/{memberId}",
  "pathParams": {
    "memberId": "12345"
  }
}
```

**Step 2: Search for the order in orders service**
```json
// Tool: call_rest_api
{
  "service": "orders",
  "method": "GET",
  "path": "/api/v2/orders/{orderId}",
  "pathParams": {
    "orderId": "ORD-999"
  }
}
```

**Result:** 404 Not Found

**Step 3: Check catalog service**
```json
// Tool: call_graphql
{
  "service": "catalog",
  "query": "query GetOrder($id: String!) { order(id: $id) { id status createdAt items { name quantity } } }",
  "variables": {
    "id": "ORD-999"
  }
}
```

**Result:** Order found in catalog!

**Step 4: Trace order timeline**
```json
// Tool: trace_order_timeline
{
  "orderId": "ORD-999"
}
```

**Response:**
```json
{
  "orderId": "ORD-999",
  "timeline": [
    {
      "timestamp": "2025-10-15T10:00:00Z",
      "service": "catalog",
      "event": "order_created",
      "status": "pending",
      "data": { "total": 99.99 }
    },
    {
      "timestamp": "2025-10-15T10:05:00Z",
      "service": "catalog",
      "event": "payment_processed",
      "status": "paid"
    },
    {
      "timestamp": "2025-10-15T10:10:00Z",
      "service": "catalog",
      "event": "ready_for_fulfillment",
      "status": "ready",
      "anomaly": "Expected sync to orders service did not occur"
    }
  ],
  "statusProgression": ["pending", "paid", "ready"],
  "issues": [
    {
      "type": "missing_transition",
      "description": "Order created in catalog but never synced to orders service",
      "affectedServices": ["catalog", "orders"],
      "timestamp": "2025-10-15T10:10:00Z"
    }
  ],
  "currentState": {
    "catalog": {
      "status": "ready",
      "lastUpdated": "2025-10-15T10:10:00Z"
    },
    "orders": {
      "status": "not_found",
      "lastUpdated": null
    }
  }
}
```

**Diagnosis:** Order sync from catalog to orders service failed at 10:10. Need to manually trigger sync or investigate sync service.

---

### Scenario 2: Data Inconsistency

**Problem:** Member email is different across systems

**Tool: correlate_member_data**
```json
{
  "memberId": "12345",
  "dataPoints": ["email", "status", "name"]
}
```

**Response:**
```json
{
  "memberId": "12345",
  "servicesQueried": ["orders", "catalog", "members"],
  "data": {
    "orders": {
      "success": true,
      "data": {
        "id": "12345",
        "name": "John Doe",
        "email": "john.old@example.com",
        "status": "active"
      },
      "endpoint": "/api/v2/members/12345"
    },
    "catalog": {
      "success": true,
      "data": {
        "id": "12345",
        "name": "John Doe",
        "email": "john.new@example.com",
        "status": "active"
      },
      "endpoint": "/graphql"
    },
    "members": {
      "success": true,
      "data": {
        "id": "12345",
        "name": "John Doe",
        "email": "john.new@example.com",
        "status": "active"
      },
      "endpoint": "/api/v1/members/12345"
    }
  },
  "correlations": [
    {
      "field": "email",
      "values": {
        "orders": "john.old@example.com",
        "catalog": "john.new@example.com",
        "members": "john.new@example.com"
      },
      "consistent": false,
      "discrepancy": "Email in 'orders' service differs from 'catalog' and 'members'"
    },
    {
      "field": "name",
      "values": {
        "orders": "John Doe",
        "catalog": "John Doe",
        "members": "John Doe"
      },
      "consistent": true
    },
    {
      "field": "status",
      "values": {
        "orders": "active",
        "catalog": "active",
        "members": "active"
      },
      "consistent": true
    }
  ],
  "missingData": [],
  "summary": "Member data is inconsistent. Email field differs between 'orders' service and other services. The 'orders' service may have stale data."
}
```

**Diagnosis:** Orders service has outdated email. Member likely updated email in members service, which synced to catalog but not to orders.

---

### Scenario 3: Validate Order Consistency

**Problem:** Verify order data is correct across systems

**Tool: validate_data_consistency**
```json
{
  "entityType": "order",
  "entityId": "ORD-123"
}
```

**Response:**
```json
{
  "entityType": "order",
  "entityId": "ORD-123",
  "valid": false,
  "validations": [
    {
      "rule": "order_exists_in_all_systems",
      "description": "Order should exist in catalog, orders, and fulfillment services",
      "passed": true,
      "details": "Order found in all required systems"
    },
    {
      "rule": "status_consistency",
      "description": "Order status should be consistent across systems",
      "passed": false,
      "details": "Status mismatch: catalog='shipped', fulfillment='pending'",
      "affectedServices": ["catalog", "fulfillment"]
    },
    {
      "rule": "payment_matches_total",
      "description": "Payment amount should match order total",
      "passed": true,
      "details": "Payment $99.99 matches order total $99.99"
    },
    {
      "rule": "fulfillment_initiated",
      "description": "Shipped orders should have fulfillment records",
      "passed": false,
      "details": "Order marked as shipped but fulfillment status is pending",
      "affectedServices": ["catalog", "fulfillment"]
    }
  ],
  "violations": [
    {
      "severity": "critical",
      "rule": "status_consistency",
      "message": "Order status is inconsistent between catalog (shipped) and fulfillment (pending)",
      "recommendation": "Update fulfillment service status or investigate why shipment was not processed"
    },
    {
      "severity": "critical",
      "rule": "fulfillment_initiated",
      "message": "Order shows as shipped but fulfillment is still pending",
      "recommendation": "Check fulfillment service logs and ensure shipment was actually created"
    }
  ],
  "summary": "Order data validation failed with 2 critical violations. Order status is inconsistent and fulfillment may not have been properly initiated."
}
```

**Diagnosis:** Order marked as shipped in catalog but fulfillment service hasn't processed it. Potential data sync issue or premature status update.

---

## Discovery Workflows

### Workflow 1: Discovering an Unknown API

**Scenario:** You need to access a new "inventory" service that has no documentation

**Step 1: Try to introspect (if GraphQL)**
```json
// Tool: introspect_graphql_schema
{
  "service": "inventory"
}
```

**If fails:** Service is likely REST

**Step 2: Explore common patterns**
```json
// Tool: explore_rest_patterns
{
  "service": "inventory",
  "resource": "products"
}
```

**Response:**
```json
{
  "success": true,
  "foundPatterns": [
    {
      "pattern": "/api/v1/products",
      "fullPath": "/api/v1/products",
      "statusCode": 200,
      "method": "GET",
      "responseStructure": {
        "isArray": true,
        "topLevelKeys": ["id", "sku", "name", "quantity", "location"]
      }
    },
    {
      "pattern": "/api/v1/products/{id}",
      "fullPath": "/api/v1/products/PROD-001",
      "statusCode": 200,
      "method": "GET",
      "responseStructure": {
        "isArray": false,
        "topLevelKeys": ["id", "sku", "name", "quantity", "location", "lastUpdated"]
      }
    }
  ],
  "testedPatterns": 8,
  "successfulPatterns": 2
}
```

**Step 3: Get sample data**
```json
// Tool: call_rest_api
{
  "service": "inventory",
  "method": "GET",
  "path": "/api/v1/products/PROD-001"
}
```

**Step 4: Analyze response structure**
```json
// Tool: analyze_rest_response
{
  "service": "inventory",
  "response": {
    "id": "PROD-001",
    "sku": "ABC123",
    "name": "Widget",
    "quantity": 50,
    "location": "Warehouse A",
    "lastUpdated": "2025-10-17T08:00:00Z",
    "_links": {
      "self": "/api/v1/products/PROD-001",
      "stock-movements": "/api/v1/products/PROD-001/movements"
    }
  },
  "endpoint": "/api/v1/products/PROD-001"
}
```

**Response:**
```json
{
  "structure": {
    "type": "object",
    "depth": 2,
    "totalFields": 7,
    "schema": {
      "type": "object",
      "properties": {
        "id": { "type": "string" },
        "sku": { "type": "string" },
        "name": { "type": "string" },
        "quantity": { "type": "number" },
        "location": { "type": "string" },
        "lastUpdated": { "type": "string", "format": "date-time" },
        "_links": { "type": "object" }
      }
    }
  },
  "patterns": {
    "links": [
      {
        "rel": "self",
        "href": "/api/v1/products/PROD-001"
      },
      {
        "rel": "stock-movements",
        "href": "/api/v1/products/PROD-001/movements"
      }
    ]
  },
  "relatedEndpoints": [
    "/api/v1/products/PROD-001/movements"
  ],
  "suggestions": [
    "API uses HAL (Hypertext Application Language) with _links",
    "Try GET /api/v1/products/PROD-001/movements for stock movement history"
  ]
}
```

**Step 5: Save discovered pattern**
```json
// Tool: save_api_pattern
{
  "name": "get_product_inventory",
  "description": "Get current inventory for a product",
  "service": "inventory",
  "apiType": "rest",
  "pattern": {
    "method": "GET",
    "path": "/api/v1/products/{productId}",
    "pathParams": {
      "productId": "{productId}"
    }
  },
  "tags": ["inventory", "products"]
}
```

---

### Workflow 2: Learning from Successful Queries

**Step 1: Search for existing patterns**
```json
// Tool: search_learned_patterns
{
  "query": "member orders"
}
```

**Response:**
```json
{
  "patterns": [
    {
      "id": "pat_001",
      "name": "get_member_orders_history",
      "description": "Fetch complete order history for a member",
      "service": "orders",
      "apiType": "rest",
      "pattern": {
        "method": "GET",
        "path": "/api/v2/members/{memberId}/orders",
        "queryParams": {
          "limit": 50,
          "sort": "createdAt:desc"
        }
      },
      "tags": ["member", "orders", "history"],
      "metadata": {
        "createdAt": "2025-10-10T12:00:00Z",
        "lastUsed": "2025-10-17T09:30:00Z",
        "successCount": 47,
        "failureCount": 2,
        "avgResponseTime": 285
      }
    }
  ],
  "total": 1
}
```

**Step 2: Use the learned pattern**
```json
// Tool: call_rest_api
{
  "service": "orders",
  "method": "GET",
  "path": "/api/v2/members/{memberId}/orders",
  "pathParams": {
    "memberId": "12345"
  },
  "queryParams": {
    "limit": 50,
    "sort": "createdAt:desc"
  }
}
```

---

## Advanced Patterns

### Pattern 1: Multi-Service Data Aggregation

**Scenario:** Build a complete member profile from multiple services

**AI orchestrates the following:**

1. Get member from members service
2. Get orders from orders service
3. Get products from catalog service
4. Get loyalty points from loyalty service
5. Aggregate and correlate all data

```typescript
// Pseudo-code showing AI logic
async function buildMemberProfile(memberId: string) {
  // Execute in parallel
  const [member, orders, loyalty] = await Promise.all([
    call_rest_api({ service: "members", method: "GET", path: `/members/${memberId}` }),
    call_rest_api({ service: "orders", method: "GET", path: `/members/${memberId}/orders` }),
    call_graphql({
      service: "loyalty",
      query: "query GetPoints($id: ID!) { member(id: $id) { points tier } }",
      variables: { id: memberId }
    })
  ]);

  // Correlate and return
  return {
    profile: member.data,
    orderHistory: orders.data,
    loyaltyInfo: loyalty.data
  };
}
```

---

### Pattern 2: Progressive Discovery

**Scenario:** Systematically explore a new API

```typescript
// AI logic for progressive discovery
async function exploreNewService(serviceName: string) {
  // Step 1: Try GraphQL introspection
  const schema = await introspect_graphql_schema({ service: serviceName });

  if (schema.success) {
    // GraphQL API - use introspection results
    return analyzeGraphQLSchema(schema);
  }

  // Step 2: REST API - try common resources
  const resources = ["members", "orders", "products", "customers"];
  const discoveries = [];

  for (const resource of resources) {
    const result = await explore_rest_patterns({
      service: serviceName,
      resource: resource
    });

    if (result.foundPatterns.length > 0) {
      discoveries.push(...result.foundPatterns);

      // Save successful patterns
      for (const pattern of result.foundPatterns) {
        await save_api_pattern({
          name: `get_${resource}`,
          service: serviceName,
          apiType: "rest",
          pattern: pattern,
          tags: [resource]
        });
      }
    }
  }

  return discoveries;
}
```

---

### Pattern 3: Intelligent Error Recovery

**Scenario:** Automatically try alternatives when an endpoint fails

```typescript
// AI logic for error recovery
async function getMemberOrders(memberId: string) {
  // Try preferred pattern
  let result = await call_rest_api({
    service: "orders",
    method: "GET",
    path: "/api/v2/members/{memberId}/orders",
    pathParams: { memberId }
  });

  if (!result.success && result.error.code === "NOT_FOUND") {
    // Try alternative patterns
    const alternatives = [
      "/api/v1/members/{memberId}/orders",
      "/members/{memberId}/orders",
      "/orders?memberId={memberId}"
    ];

    for (const altPath of alternatives) {
      result = await call_rest_api({
        service: "orders",
        method: "GET",
        path: altPath,
        pathParams: { memberId }
      });

      if (result.success) {
        // Save successful alternative
        await save_api_pattern({
          name: "get_member_orders_alt",
          description: "Alternative endpoint that worked",
          service: "orders",
          apiType: "rest",
          pattern: {
            method: "GET",
            path: altPath
          },
          tags: ["member", "orders", "alternative"]
        });
        break;
      }
    }
  }

  return result;
}
```

---

## Real-World Scenarios

### Scenario: Black Friday Incident

**Context:** During Black Friday, orders are failing to process

**Investigation Flow:**

1. **Check service health**
```json
// Tool: get_service_stats
{
  "service": "orders",
  "timeframe": "1h"
}
```

**Response shows:**
- Success rate: 45% (normally 99%)
- p99 response time: 8500ms (normally 300ms)
- Circuit breaker: OPEN

2. **Check specific failed order**
```json
// Tool: trace_order_timeline
{
  "orderId": "ORD-BF-12345"
}
```

**Identifies:** Orders timing out at payment step

3. **Check related services**
```json
// Tool: get_service_stats
{
  "service": "payments",
  "timeframe": "1h"
}
```

**Identifies:** Payment service also degraded

4. **Correlate multiple failed orders**
```typescript
// AI identifies pattern across 50 failed orders
// All failing at payment step
// All started between 10:00-10:30
// Recommendation: Check payment service deployment logs at 10:00
```

**Resolution:** Recent payment service deployment caused performance degradation. Rollback fixes the issue.

---

### Scenario: Data Migration Validation

**Context:** Migrated member data from legacy to new system. Need to validate.

**Validation Flow:**

1. **Get sample of member IDs**
2. **For each member, correlate data**

```json
// Tool: correlate_member_data
{
  "memberId": "12345",
  "services": ["legacy-members", "new-members"]
}
```

3. **Validate consistency**

```json
// Tool: validate_data_consistency
{
  "entityType": "member",
  "entityId": "12345"
}
```

4. **Aggregate results across all members**
5. **Report discrepancies**

**Outcome:** Identifies that 2% of members have email mismatches. Runs corrective sync.

---

## Tips and Best Practices

### 1. Use Discovery Before Direct Calls

Always explore first if API is unknown:
```typescript
// Good
1. introspect_graphql_schema or explore_rest_patterns
2. Use discovered patterns
3. Save successful patterns

// Not ideal
1. Guess endpoint paths
2. Trial and error
```

### 2. Leverage Learned Patterns

Check for existing knowledge:
```typescript
// Before trying new approach
const patterns = await search_learned_patterns({
  query: "member orders"
});

if (patterns.patterns.length > 0) {
  // Use known working pattern
  use(patterns.patterns[0]);
} else {
  // Explore and learn
  explore();
}
```

### 3. Use Diagnostic Tools for Complex Issues

For multi-system issues, use purpose-built tools:
```typescript
// Instead of multiple manual API calls
correlate_member_data({ memberId: "12345" });
trace_order_timeline({ orderId: "ORD-123" });
validate_data_consistency({ entityType: "order", entityId: "ORD-123" });
```

### 4. Save Successful Discoveries

Always save patterns that work:
```typescript
// After successful discovery
save_api_pattern({
  name: "descriptive_name",
  service: "service",
  apiType: "rest",
  pattern: { /* working pattern */ },
  tags: ["searchable", "tags"]
});
```

### 5. Parallel Execution

Request independent data in parallel:
```typescript
// Parallel (fast)
Promise.all([
  call_rest_api({ service: "orders", ... }),
  call_rest_api({ service: "catalog", ... }),
  call_graphql({ service: "loyalty", ... })
]);

// Sequential (slow)
await call_rest_api({ service: "orders", ... });
await call_rest_api({ service: "catalog", ... });
await call_graphql({ service: "loyalty", ... });
```

---

## Next Steps

- Review [API Reference](API.md) for complete tool documentation
- See [Configuration Guide](CONFIGURATION.md) for setup
- Read [Design Document](DESIGN.md) for architecture understanding

---

**Document Version:** 1.0
**Last Updated:** 2025-10-17
