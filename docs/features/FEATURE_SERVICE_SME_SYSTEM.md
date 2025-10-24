# Feature Enhancement: Service Matter Expertise (SME) System

## Vision

Transform omni-api-mcp from a generic API client into an intelligent, service-specific Subject Matter Expert (SME) system. Each integrated service (DataDog, GitHub, Stripe, etc.) would have a comprehensive knowledge base of all possible API calls, query patterns, filters, and best practices pre-loaded into the system.

## Problem Statement

Currently, omni-api-mcp provides:
- Generic REST and GraphQL API calling capabilities
- Manual pattern learning through user interactions
- Basic endpoint discovery through pattern exploration
- Generic response analysis

**Limitations:**
1. Users must know the API structure beforehand
2. No built-in knowledge of service-specific query syntax
3. Limited guidance on filters, operators, and advanced features
4. Pattern learning is reactive (learned after use) not proactive
5. No validation of service-specific query patterns
6. Missing context about data sources, rate limits, and best practices

## Proposed Solution: Service SME System

### Core Concept

Create a **structured, declarative knowledge base** for each service that includes:
- All available endpoints with complete specifications
- Query syntax rules and operators
- Filter patterns and examples
- Data models and schemas
- Authentication requirements
- Rate limiting and best practices
- Pre-loaded common use cases

### Architecture

```
omni-api-mcp/
├── src/
│   └── sme/
│       ├── loader.ts              # SME knowledge base loader
│       ├── validator.ts           # Query/request validator
│       ├── suggester.ts           # Intelligent suggestions
│       └── registry.ts            # SME registry manager
├── knowledge/
│   ├── datadog/
│   │   ├── service.yaml           # Service metadata
│   │   ├── endpoints.yaml         # Endpoint specifications
│   │   ├── query-syntax.yaml     # Query language rules
│   │   ├── filters.yaml          # Filter patterns
│   │   ├── examples.yaml         # Common use cases
│   │   └── schemas/              # Request/response schemas
│   │       ├── metrics-query.json
│   │       ├── spans-search.json
│   │       └── timeseries-request.json
│   ├── github/
│   │   └── ...
│   └── stripe/
│       └── ...
└── tools/
    └── sme-tools.ts              # SME-enhanced MCP tools
```

### Knowledge Base Schema

#### 1. Service Metadata (`service.yaml`)

```yaml
service:
  id: datadog
  name: DataDog
  description: Cloud monitoring and analytics platform
  documentation: https://docs.datadoghq.com/api/

  versions:
    - v1
    - v2

  authentication:
    type: headers
    required:
      - name: DD-API-KEY
        description: API key for authentication
        env_var: DATADOG_API_KEY
      - name: DD-APPLICATION-KEY
        description: Application key for read operations
        env_var: DATADOG_APP_KEY
    optional:
      - name: Content-Type
        default: application/json

  rate_limiting:
    default_limit: 300
    window: 3600
    headers:
      limit: X-RateLimit-Limit
      remaining: X-RateLimit-Remaining
      reset: X-RateLimit-Reset

  base_urls:
    us1: https://api.datadoghq.com
    us3: https://api.us3.datadoghq.com
    us5: https://api.us5.datadoghq.com
    eu1: https://api.datadoghq.eu
    gov: https://api.ddog-gov.com

  default_region: us1
```

#### 2. Endpoints Specification (`endpoints.yaml`)

```yaml
endpoints:
  - id: submit_metrics
    version: v1
    method: POST
    path: /api/v1/series
    category: metrics
    description: Submit metrics to DataDog

    permissions:
      - metrics_write

    parameters:
      body:
        required: true
        schema: $ref:schemas/metrics-submission.json

    examples:
      - name: Submit custom gauge metric
        request:
          body:
            series:
              - metric: custom.api.latency
                points:
                  - [1636625471, 150]
                type: gauge
                tags:
                  - endpoint:users
                  - env:production

    rate_limit:
      limit: 100
      window: 3600

  - id: query_timeseries
    version: v2
    method: POST
    path: /api/v2/query/timeseries
    category: metrics
    description: Query timeseries data across various data sources

    permissions:
      - timeseries_query

    parameters:
      body:
        required: true
        schema: $ref:schemas/timeseries-request.json

    data_sources:
      - metrics
      - logs
      - rum
      - dora

    examples:
      - name: Query metric with aggregation
        request:
          body:
            data:
              type: timeseries_request
              attributes:
                from: 1636625471000
                to: 1636629071000
                interval: 5000
                queries:
                  - data_source: metrics
                    query: "avg:system.cpu.user{env:prod}"
                    name: a
                formulas:
                  - formula: a
                    limit:
                      count: 10
                      order: desc

  - id: search_spans
    version: v2
    method: POST
    path: /api/v2/spans/events/search
    category: apm
    description: Search and filter APM traces and spans

    permissions:
      - apm_read

    parameters:
      body:
        required: true
        schema: $ref:schemas/spans-search.json

    query_syntax: $ref:query-syntax.yaml#apm_traces

    examples:
      - name: Search traces by service and status
        request:
          body:
            data:
              type: search_request
              attributes:
                filter:
                  from: "now-1h"
                  to: "now"
                  query: "service:web-api @http.status_code:>=400"
                page:
                  limit: 100
                sort: "-timestamp"
```

#### 3. Query Syntax Rules (`query-syntax.yaml`)

```yaml
query_languages:
  metrics:
    name: DataDog Metrics Query Language
    description: Query language for metrics with tags and aggregations

    aggregation_functions:
      - name: avg
        description: Average value over time
        example: "avg:system.cpu.user{*}"
      - name: sum
        description: Sum of values
        example: "sum:custom.requests{service:api}"
      - name: max
        description: Maximum value
        example: "max:system.memory.used{*}"
      - name: min
        description: Minimum value
        example: "min:system.disk.free{*}"
      - name: count
        description: Count of data points
        example: "count:custom.events{*}"

    tag_filtering:
      syntax: "{tag_key:tag_value,tag_key2:tag_value2}"
      operators:
        - operator: AND
          symbol: ","
          example: "{env:prod,service:api}"
        - operator: OR
          symbol: " OR "
          functional: true
          example: "{env:prod OR env:staging}"
        - operator: NOT
          symbol: "NOT"
          functional: true
          example: "{host:* NOT host:excluded}"
        - operator: IN
          syntax: "tag IN (value1, value2)"
          example: "{region IN (us-east-1, us-west-2)}"

      wildcards:
        - pattern: "*"
          description: Multiple characters
          examples:
            - pattern: "host:web-*"
              matches: ["web-01", "web-02", "web-prod"]
            - pattern: "device:/dev/sda*"
              matches: ["/dev/sda1", "/dev/sda2"]
        - pattern: "?"
          description: Single character
          examples:
            - pattern: "host:web-0?"
              matches: ["web-01", "web-02"]

      grouping:
        enabled: true
        syntax: "(condition1 AND condition2) OR condition3"
        example: "(service:api AND env:prod) OR (service:web AND env:staging)"

    constraints:
      - Cannot mix symbolic operators (!, ,) with functional operators (NOT, AND, OR)
      - Tag keys are case-sensitive
      - Wildcard patterns cannot be used in tag keys, only values

  apm_traces:
    name: APM Trace Query Syntax
    description: Query language for filtering APM traces and spans

    reserved_attributes:
      - name: service
        description: Service name
        requires_prefix: false
        example: "service:web-store"
      - name: resource_name
        description: Resource or endpoint name
        requires_prefix: false
        example: "resource_name:/api/users"
      - name: operation_name
        description: Operation type
        requires_prefix: false
        example: "operation_name:http.request"
      - name: env
        description: Environment
        requires_prefix: false
        example: "env:production"
      - name: status
        description: Span status
        requires_prefix: false
        values: [ok, error, warning]
        example: "status:error"

    custom_attributes:
      prefix: "@"
      description: Custom span attributes require @ prefix
      examples:
        - attribute: "@http.status_code"
          description: HTTP response status code
          type: number
        - attribute: "@http.method"
          description: HTTP request method
          type: string
        - attribute: "@user.tier"
          description: Custom user tier tag
          type: string
        - attribute: "@peer.db.name"
          description: Database name
          type: string

    comparison_operators:
      - operator: ":"
        description: Exact match or equality
        example: "service:api"
      - operator: ":>"
        description: Greater than
        example: "@http.response_time:>500"
      - operator: ":<"
        description: Less than
        example: "@user.age:<18"
      - operator: ":>="
        description: Greater than or equal
        example: "@http.status_code:>=400"
      - operator: ":<="
        description: Less than or equal
        example: "@duration:<=1000"
      - operator: ":!="
        description: Not equal
        example: "@http.method:!=GET"

    boolean_operators:
      - operator: AND
        implicit: true
        description: Space-separated terms are ANDed
        example: "service:api env:prod"
      - operator: OR
        explicit: true
        example: "service:api OR service:web"
      - operator: NOT
        explicit: true
        example: "service:api NOT @http.status_code:200"

    time_expressions:
      relative:
        - "now"
        - "now-5m"
        - "now-1h"
        - "now-1d"
        - "now-7d"
      absolute:
        format: "UNIX timestamp in milliseconds"
        example: 1636625471000
```

#### 4. Filter Patterns (`filters.yaml`)

```yaml
filter_patterns:
  by_service:
    category: basic
    description: Filter by service name
    syntax: "service:{service_name}"
    examples:
      - query: "service:web-api"
        description: All spans from web-api service
      - query: "service:checkout-*"
        description: All services starting with checkout-

  by_http_status:
    category: http
    description: Filter by HTTP status code
    syntax: "@http.status_code:{operator}{value}"
    examples:
      - query: "@http.status_code:200"
        description: Only successful requests
      - query: "@http.status_code:>=400"
        description: All client and server errors
      - query: "@http.status_code:[500 TO 599]"
        description: Server errors only

  by_error_status:
    category: error
    description: Filter by error status
    syntax: "status:error"
    examples:
      - query: "status:error"
        description: All error spans
      - query: "service:api status:error"
        description: Errors from api service only

  by_latency:
    category: performance
    description: Filter by request latency
    syntax: "@duration:{operator}{value_ns}"
    examples:
      - query: "@duration:>1000000000"
        description: Requests taking more than 1 second (in nanoseconds)
      - query: "@duration:<100000000"
        description: Fast requests under 100ms

  by_environment:
    category: basic
    description: Filter by environment
    syntax: "env:{environment}"
    examples:
      - query: "env:production"
        description: Production environment only
      - query: "env:(production OR staging)"
        description: Production or staging environments

  by_resource:
    category: basic
    description: Filter by resource/endpoint
    syntax: "resource_name:{resource}"
    examples:
      - query: "resource_name:/api/users"
        description: Specific endpoint
      - query: "resource_name:/api/*"
        description: All API endpoints

  by_database:
    category: database
    description: Filter by database queries
    syntax: "@peer.db.{attribute}:{value}"
    examples:
      - query: "@peer.db.system:postgres"
        description: PostgreSQL database queries
      - query: "@peer.db.name:users @peer.db.system:mysql"
        description: MySQL queries on users database

  combined_patterns:
    category: advanced
    description: Complex multi-condition filters
    examples:
      - query: "service:checkout env:prod @http.status_code:>=400 @http.method:POST"
        description: Failed POST requests to checkout service in production
      - query: "(service:api AND env:prod) OR (service:web AND status:error)"
        description: Production API requests or web service errors
      - query: "service:payment @duration:>2000000000 -@http.status_code:200"
        description: Slow payment requests that didn't return 200
```

#### 5. Common Use Cases (`examples.yaml`)

```yaml
use_cases:
  - id: monitor_api_errors
    name: Monitor API Error Rates
    category: monitoring
    description: Track error rates for a specific service

    endpoints:
      - search_spans

    query:
      service: api
      filter: "service:api-gateway env:production @http.status_code:>=500"
      timeframe: "now-1h to now"

    example_request:
      method: POST
      path: /api/v2/spans/events/search
      body:
        data:
          type: search_request
          attributes:
            filter:
              from: "now-1h"
              to: "now"
              query: "service:api-gateway env:production @http.status_code:>=500"
            page:
              limit: 100

  - id: slow_database_queries
    name: Identify Slow Database Queries
    category: performance
    description: Find database queries taking longer than threshold

    endpoints:
      - search_spans

    query:
      filter: "@peer.db.system:postgres @duration:>1000000000"
      sort: "-@duration"

    example_request:
      method: POST
      path: /api/v2/spans/events/search
      body:
        data:
          type: search_request
          attributes:
            filter:
              from: "now-4h"
              to: "now"
              query: "@peer.db.system:postgres @duration:>1000000000"
            sort: "-@duration"
            page:
              limit: 50

  - id: compare_service_performance
    name: Compare Service Performance Across Environments
    category: analysis
    description: Compare latency metrics between environments

    endpoints:
      - query_timeseries

    metrics:
      - "avg:trace.request.duration{service:api,env:production}"
      - "avg:trace.request.duration{service:api,env:staging}"

    example_request:
      method: POST
      path: /api/v2/query/timeseries
      body:
        data:
          type: timeseries_request
          attributes:
            from: 1636625471000
            to: 1636629071000
            interval: 300000
            queries:
              - data_source: metrics
                query: "avg:trace.request.duration{service:api,env:production}"
                name: prod
              - data_source: metrics
                query: "avg:trace.request.duration{service:api,env:staging}"
                name: staging
            formulas:
              - formula: "(prod - staging) / staging * 100"
                alias: "percent_difference"

  - id: track_deployment_impact
    name: Track Deployment Impact
    category: deployment
    description: Monitor error rates before and after deployment

    endpoints:
      - search_spans
      - query_timeseries

    timeline:
      before: "deployment_time-1h to deployment_time"
      after: "deployment_time to deployment_time+1h"

    metrics:
      - error_count
      - latency_p95
      - request_rate
```

---

## Implementation Plan

### Phase 1: Core SME Infrastructure

**Goal:** Build the foundation for loading and managing service knowledge bases.

**Tasks:**
1. Create knowledge base schema definitions
2. Implement YAML/JSON loader for service configurations
3. Build SME registry to manage multiple service knowledge bases
4. Create validator for query syntax based on service rules
5. Implement schema validation for requests

**Deliverables:**
- `src/sme/loader.ts` - Load knowledge base files
- `src/sme/registry.ts` - Manage service SMEs
- `src/sme/validator.ts` - Validate queries against service rules
- Schema definitions for service metadata, endpoints, query syntax

### Phase 2: Enhanced MCP Tools

**Goal:** Enhance existing MCP tools with SME capabilities.

**Enhanced Tools:**

1. **`call_rest_api_sme`** - SME-enhanced REST API calling
   - Auto-validates request against service schema
   - Suggests corrections for invalid queries
   - Provides filter pattern suggestions
   - Warns about rate limits and best practices

2. **`suggest_query`** - Intelligent query suggestions
   - Based on user intent and service SME knowledge
   - Returns ranked suggestions with examples
   - Shows available filters and operators

3. **`validate_query`** - Query validation
   - Validates syntax against service rules
   - Checks required parameters
   - Suggests fixes for common errors

4. **`get_service_capabilities`** - Service discovery
   - Lists all available endpoints for a service
   - Shows data sources, query syntax, filters
   - Returns common use cases and examples

5. **`explain_query`** - Query explanation
   - Explains what a query does in plain English
   - Shows which filters are applied
   - Estimates result scope

**Example Enhanced Tool Usage:**

```typescript
// User calls with invalid query
await call_rest_api_sme({
  service: "datadog",
  endpoint: "search_spans",
  query: "service=api AND http.status_code:500" // Wrong syntax
});

// Response includes validation errors and suggestions
{
  success: false,
  validation_errors: [
    {
      field: "query",
      error: "Invalid operator '=' for service attribute",
      suggestion: "Use ':' operator instead: 'service:api'",
      corrected_query: "service:api AND @http.status_code:500"
    },
    {
      field: "query",
      error: "Missing '@' prefix for custom attribute 'http.status_code'",
      suggestion: "Custom attributes require '@' prefix",
      corrected_query: "service:api AND @http.status_code:500"
    }
  ],
  suggested_fix: {
    query: "service:api @http.status_code:500",
    explanation: "Filter for service 'api' AND HTTP status code 500"
  }
}
```

### Phase 3: DataDog SME Implementation

**Goal:** Create complete DataDog service knowledge base as reference implementation.

**Tasks:**
1. Document all DataDog API endpoints (v1 and v2)
2. Define query syntax rules for metrics and APM traces
3. Create comprehensive filter pattern library
4. Add common use case examples
5. Include request/response schemas
6. Document authentication and rate limiting

**Files to Create:**
```
knowledge/datadog/
├── service.yaml
├── endpoints.yaml
├── query-syntax.yaml
├── filters.yaml
├── examples.yaml
└── schemas/
    ├── metrics-submission.json
    ├── timeseries-request.json
    ├── timeseries-response.json
    ├── spans-search.json
    └── spans-response.json
```

### Phase 4: Knowledge Base Management Tools

**Goal:** Tools to build, update, and maintain service knowledge bases.

**Tools:**
1. **Knowledge Base Generator** - Parse OpenAPI/Swagger specs to generate initial knowledge base
2. **Pattern Learner** - Automatically add learned patterns to knowledge base
3. **Knowledge Validator** - Validate knowledge base files for correctness
4. **Documentation Scraper** - Extract examples and syntax from API documentation
5. **Usage Analyzer** - Analyze successful API calls to improve knowledge base

### Phase 5: Intelligent Features

**Goal:** Add AI-powered capabilities using SME knowledge.

**Features:**
1. **Intent-based Query Generation**
   - User: "Find slow database queries in production"
   - System: Generates appropriate query using SME knowledge

2. **Auto-completion and Suggestions**
   - As user types query, suggest valid filters and operators
   - Context-aware suggestions based on service capabilities

3. **Error Recovery**
   - Automatically fix common query syntax errors
   - Suggest alternative approaches when queries fail

4. **Performance Optimization**
   - Suggest more efficient query patterns
   - Warn about expensive operations

5. **Cross-service Translation**
   - Translate query patterns between similar services
   - Example: Convert DataDog query to Grafana query

---

## Benefits

### For Users

1. **Lower Learning Curve**
   - Don't need to memorize API syntax
   - Intelligent suggestions guide usage
   - Examples available for common tasks

2. **Fewer Errors**
   - Query validation before execution
   - Automatic syntax correction
   - Clear error messages with fixes

3. **Faster Development**
   - Quick discovery of available endpoints
   - Pre-built patterns for common use cases
   - Copy-paste examples that work

4. **Better Results**
   - Optimized queries based on best practices
   - Efficient use of filters and operators
   - Understanding of service capabilities

### For the System

1. **Consistent API Usage**
   - Standardized query patterns
   - Validated requests reduce errors
   - Better success rates

2. **Knowledge Accumulation**
   - Learned patterns enhance knowledge base
   - Continuous improvement over time
   - Community-contributed patterns

3. **Multi-service Support**
   - Same framework for all services
   - Reusable components
   - Easier to add new services

4. **Maintainability**
   - Declarative knowledge base
   - Version-controlled service specs
   - Easy to update when APIs change

---

## Example: DataDog as SME

### Before (Generic API Client)

```typescript
// User must know exact syntax
await call_rest_api({
  service: "datadog",
  method: "POST",
  path: "/api/v2/spans/events/search",
  body: {
    data: {
      type: "search_request",
      attributes: {
        filter: {
          from: "now-1h",
          to: "now",
          query: "???" // User unsure of syntax
        }
      }
    }
  }
});
```

### After (SME-Enhanced)

```typescript
// User describes intent
await suggest_query({
  service: "datadog",
  intent: "find slow API requests in production",
  category: "apm"
});

// System returns:
{
  suggestions: [
    {
      rank: 1,
      query: "service:api env:production @duration:>1000000000",
      explanation: "Filter for API service in production with duration over 1 second",
      endpoint: "search_spans",
      example_request: { /* full request body */ },
      filters_used: [
        { name: "service", value: "api" },
        { name: "env", value: "production" },
        { name: "@duration", operator: ">", value: "1000000000" }
      ]
    },
    {
      rank: 2,
      query: "service:api env:production @http.response_time:>1000",
      explanation: "Alternative using HTTP response time in milliseconds",
      // ...
    }
  ]
}

// User can then call with confidence
await call_rest_api_sme({
  service: "datadog",
  endpoint: "search_spans",
  query: "service:api env:production @duration:>1000000000",
  timeframe: { from: "now-1h", to: "now" }
});
```

---

## Future Enhancements

### 1. Machine Learning Integration

- Predict optimal query patterns based on user intent
- Recommend filters based on historical usage
- Anomaly detection in query results

### 2. Multi-Service Workflows

- Chain queries across multiple services
- Correlate data from different sources
- Unified query language across services

### 3. Visual Query Builder

- Drag-and-drop query construction
- Interactive filter selection
- Real-time query validation

### 4. Collaborative Knowledge Base

- Community contributions
- Voting on useful patterns
- Shared use case library

### 5. Service-Specific Optimizations

- Custom result interpreters per service
- Service-specific caching strategies
- Intelligent prefetching

---

## Getting Started

### Adding a New Service SME

1. **Create service directory:**
   ```bash
   mkdir -p knowledge/{service-name}/schemas
   ```

2. **Define service metadata:**
   ```yaml
   # knowledge/{service-name}/service.yaml
   service:
     id: my-service
     name: My Service
     # ... (see schema above)
   ```

3. **Document endpoints:**
   ```yaml
   # knowledge/{service-name}/endpoints.yaml
   endpoints:
     - id: endpoint_name
       method: GET/POST
       path: /api/v1/...
       # ... (see schema above)
   ```

4. **Define query syntax:**
   ```yaml
   # knowledge/{service-name}/query-syntax.yaml
   query_languages:
     default:
       # ... (see schema above)
   ```

5. **Add filter patterns and examples**

6. **Register in SME registry:**
   ```typescript
   // src/sme/registry.ts
   await registry.register('my-service', {
     knowledgeBasePath: 'knowledge/my-service'
   });
   ```

---

## Conclusion

The Service Matter Expertise (SME) system transforms omni-api-mcp from a generic API client into an intelligent, service-specific expert. By pre-loading comprehensive knowledge about each service's API, query syntax, filters, and best practices, we enable:

- **Easier onboarding** for new users
- **Fewer errors** through validation and suggestions
- **Faster development** with ready-to-use patterns
- **Better results** through optimized queries
- **Continuous improvement** via pattern learning

This approach is scalable across any number of services and creates a collaborative knowledge base that improves over time.

---

## Appendix: Complete DataDog SME File Structure

The complete DataDog SME implementation serves as the reference for all future service integrations. See the `knowledge/datadog/` directory for:

- Service metadata and configuration
- All API endpoints (v1 and v2)
- Complete query syntax rules
- Comprehensive filter patterns
- Common use case examples
- Request/response schemas
- Authentication guides
- Rate limiting information
- Best practices and optimization tips

This knowledge base was built from the research documented at the beginning of this document and represents a complete "SME" on the DataDog API.
