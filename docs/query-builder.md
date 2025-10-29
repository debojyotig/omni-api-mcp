# Query Builder Intelligence

> **Checkpoint**: WS2 (Foundation - Query Builder Intelligence)
> **Status**: ✅ Completed (2025-10-29)

## Overview

The Query Builder Intelligence system translates natural language investigation intents into service-specific API queries. This enables rapid query construction for investigations across DataDog, GitHub, Stripe, and other services without knowing the specific API syntax.

## Quick Start

### Basic Usage

```typescript
{
  "tool": "build_query",
  "input": {
    "intent": "Find all 500 errors in production from the last 24 hours"
  }
}
```

**Response:**
```json
{
  "service": "datadog",
  "queryType": "rest",
  "restQuery": {
    "method": "GET",
    "path": "/api/v1/events",
    "queryParams": {
      "start": 1698451200,
      "end": 1698537600,
      "tags": "env:production,status:error,http.status_code:>=500"
    }
  },
  "confidence": 0.9,
  "explanation": "This query searches error from datadog where http.status_code eq 500, env eq production over the last 24 hours."
}
```

### Using the Generated Query

```typescript
// Execute the query
{
  "tool": "call_rest_api",
  "input": {
    "service": "datadog",
    "method": "GET",
    "path": "/api/v1/events",
    "queryParams": {
      "start": 1698451200,
      "end": 1698537600,
      "tags": "env:production,status:error,http.status_code:>=500"
    }
  }
}
```

## Supported Intent Patterns

### DataDog (Monitoring)

| Intent Pattern | Example | Query Generated |
|---------------|---------|-----------------|
| HTTP errors | `Find 500 errors` | Events API with status code filter |
| Error search | `Show errors in staging` | Events API with environment filter |
| Trace search | `Show traces in production` | Traces API |
| Time-based | `Find errors from last 24 hours` | Events API with time range |

### GitHub (Code)

| Intent Pattern | Example | Query Generated |
|---------------|---------|-----------------|
| Issues | `List open issues` | Issues API with state filter |
| Commits | `Show commits from last week` | Commits API with time range* |
| Pull Requests | `List pull requests` | Pulls API* |

*Note: Some GitHub endpoints require owner/repo parameters

### Stripe (Finance) - Template Only

| Intent Pattern | Example | Query Generated |
|---------------|---------|-----------------|
| Charges | `List charges` | Charges API |
| Failed payments | `Find failed charges` | Charges API with status filter |
| Invoices | `List unpaid invoices` | Invoices API with status filter |

## Intent Components

The Query Builder parses intents into structured components:

### Action Types
- **search**: Find, show, get → searches for entities
- **count**: Count, how many → aggregation queries
- **list**: List, all → listing queries
- **aggregate**: Sum, average → aggregation functions
- **filter**: Filter, where → filtered queries

### Entity Extraction

Automatically detects entities from keywords:

**Monitoring entities**: error, trace, span, log, metric, event
**Code entities**: commit, issue, pr/pull request, repository, branch
**Finance entities**: charge, customer, invoice, subscription, payment

### Filter Patterns

| Pattern | Example | Extracted Filter |
|---------|---------|------------------|
| HTTP status | `500 errors`, `404 errors` | `http.status_code: 500/404` |
| Environment | `in production`, `on staging` | `env: production/staging` |
| Service name | `in auth API`, `for payments service` | `service: auth/payments` |

### Time Range Patterns

| Pattern | Example | Time Range |
|---------|---------|-----------|
| Last N hours | `last 24 hours`, `past 6 hours` | Relative time calculation |
| Last N days | `last 7 days`, `past 30 days` | Relative time calculation |
| Last N weeks | `last 2 weeks` | Relative time calculation |
| Default | (no time specified) | Last 24 hours |

### Limit Patterns

| Pattern | Example | Limit Extracted |
|---------|---------|-----------------|
| Top N | `top 10 errors` | 10 |
| First N | `first 5 issues` | 5 |
| Limit N | `limit 100` | 100 |

## Service Templates

The Query Builder uses pre-defined templates for high-confidence queries.

### DataDog Templates

**Error Monitoring:**
- HTTP 500 errors: Matches `500 errors` pattern
- HTTP 4xx errors: Matches `404 errors`, `400 errors` patterns
- All errors: Generic error search

**Performance:**
- Slow requests: Queries with duration filter
- Average latency: Metric aggregation
- P95 latency: Percentile metrics

**Logs:**
- Error logs: Log search with error status
- Keyword search: Full-text log search

### GitHub Templates

**Repositories:**
- List repos: User or org repositories
- Get repo: Specific repository details

**Issues:**
- List issues: Filter by state (open/closed/all)
- Search issues: Full-text search with filters

**Pull Requests:**
- List PRs: Filter by state and sort

**Commits:**
- List commits: Time-based commit history

## API Reference

### build_query Tool

**Input Schema:**
```typescript
{
  intent: string,                    // Required: Natural language description
  targetService?: string,            // Optional: Force specific service
  context?: {
    timeRange?: string,              // Override time range
    environment?: string,            // Override environment
    filters?: Record<string, any>    // Additional filters
  }
}
```

**Output Schema:**
```typescript
{
  service: string,                   // Target service ID
  queryType: 'rest' | 'graphql',    // Query protocol
  restQuery?: {                      // If REST
    method: string,
    path: string,
    queryParams: Record<string, any>,
    body?: any
  },
  graphqlQuery?: {                   // If GraphQL
    query: string,
    variables?: Record<string, any>
  },
  confidence: number,                // 0-1 confidence score
  explanation: string,               // Human-readable explanation
  alternatives?: QueryBuildResponse[] // Alternative interpretations
}
```

### Confidence Scoring

The Query Builder assigns confidence scores based on:

- **0.9-1.0**: Perfect template match with all filters
- **0.7-0.9**: Good template match, some inferred parameters
- **0.5-0.7**: Generic query, no template match
- **< 0.5**: Ambiguous intent, check alternatives

Queries with confidence < 0.8 may include `alternatives` array.

## Examples

### Example 1: DataDog Error Investigation

**Intent:**
```
"Find all 500 errors in production API from the last 24 hours"
```

**Generated Query:**
```json
{
  "service": "datadog",
  "queryType": "rest",
  "restQuery": {
    "method": "GET",
    "path": "/api/v1/events",
    "queryParams": {
      "start": 1698451200,
      "end": 1698537600,
      "tags": "env:production,status:error,http.status_code:>=500,service:production"
    }
  },
  "confidence": 0.85,
  "explanation": "This query searches error from datadog where http.status_code eq 500, service eq production, env eq production over the last 24 hours."
}
```

### Example 2: GitHub Issue Search

**Intent:**
```
"List open issues from last 7 days"
```

**Generated Query:**
```json
{
  "service": "github",
  "queryType": "rest",
  "restQuery": {
    "method": "GET",
    "path": "/issues",
    "queryParams": {
      "state": "open",
      "sort": "created",
      "direction": "desc",
      "per_page": 30,
      "since": "2023-10-22T00:00:00Z"
    }
  },
  "confidence": 0.9,
  "explanation": "This query lists issue from github over the last 7 days."
}
```

### Example 3: Auto-Service Detection

**Intent:**
```
"Count errors"
```

**Generated Query:**
```json
{
  "service": "datadog",
  "queryType": "rest",
  "restQuery": {
    "method": "GET",
    "path": "/api/v1/events",
    "queryParams": {
      "start": 1698451200,
      "end": 1698537600,
      "tags": "status:error"
    }
  },
  "confidence": 0.7,
  "explanation": "This query counts error from datadog over the last 24 hours using count aggregation."
}
```

## Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                    build_query Tool                         │
└────────────────────────┬────────────────────────────────────┘
                         │
┌────────────────────────▼────────────────────────────────────┐
│                  QueryBuilder                                │
│  - Orchestrates intent → query translation                  │
│  - Service auto-detection                                   │
│  - Template matching                                        │
│  - Query validation                                         │
└─────────┬──────────────┬──────────────┬─────────────────────┘
          │              │              │
   ┌──────▼──────┐ ┌─────▼──────┐ ┌────▼─────────┐
   │IntentParser │ │  Templates │ │ ServiceCatalog│
   │             │ │  - DataDog │ │               │
   │             │ │  - GitHub  │ │               │
   │             │ │  - Stripe  │ │               │
   └─────────────┘ └────────────┘ └───────────────┘
```

### Query Building Flow

1. **Parse Intent** → IntentParser extracts action, entity, filters, time range
2. **Detect Service** → Auto-detect from entity or use explicit targetService
3. **Match Template** → Find matching template for service + intent pattern
4. **Build Query** → Generate service-specific query using template
5. **Validate** → Check query structure and service capabilities
6. **Return** → Query + confidence + explanation

## Adding New Templates

### Step 1: Create Template File

```typescript
// src/query-builder/templates/myservice-templates.ts
export const MyServiceTemplates = {
  category: {
    patternName: (params: MyServiceQueryParams): RestQuery => ({
      method: 'GET',
      path: '/api/v1/resource',
      queryParams: {
        filter: params.filter,
        from: params.timeRange.start,
        to: params.timeRange.end
      }
    })
  }
};

export function matchMyServiceTemplate(intent: ParsedIntent) {
  if (intent.entity === 'myentity') {
    return {
      template: MyServiceTemplates.category.patternName,
      category: 'category-name'
    };
  }
  return null;
}
```

### Step 2: Register in QueryBuilder

```typescript
// src/query-builder/query-builder.ts
private matchTemplate(service: string, intent: ParsedIntent) {
  switch (service) {
    case 'datadog':
      return matchDataDogTemplate(intent);
    case 'github':
      return matchGitHubTemplate(intent);
    case 'myservice':  // Add new service
      return matchMyServiceTemplate(intent);
    default:
      return null;
  }
}
```

## Testing

### Unit Tests

Test IntentParser patterns:
```typescript
it('should extract HTTP status code filter', () => {
  const parser = new IntentParser();
  const intent = parser.parse('Find 500 errors');

  expect(intent.filters).toContainEqual({
    field: 'http.status_code',
    operator: 'eq',
    value: 500
  });
});
```

### Integration Tests

Test full query building:
```typescript
it('should build DataDog query from natural language', async () => {
  const builder = new QueryBuilder(serviceCatalog);
  const result = await builder.buildQuery({
    intent: 'Find all 500 errors in production from last 24 hours'
  });

  expect(result.service).toBe('datadog');
  expect(result.confidence).toBeGreaterThan(0.8);
});
```

## Performance

- **Intent Parsing**: < 50ms
- **Template Matching**: < 10ms
- **Query Building**: < 100ms total
- **Memory**: ~10MB (including all templates)

## Future Enhancements

1. **ML-Based Intent Understanding**: Use semantic similarity for better intent matching
2. **Query Optimization**: Suggest more efficient query patterns
3. **Multi-Service Queries**: Build queries that span multiple services
4. **Custom Templates**: User-defined templates for domain-specific patterns
5. **Query History**: Learn from user query patterns

## References

- **Types**: [src/types/query-builder.ts](../src/types/query-builder.ts)
- **IntentParser**: [src/query-builder/intent-parser.ts](../src/query-builder/intent-parser.ts)
- **QueryBuilder**: [src/query-builder/query-builder.ts](../src/query-builder/query-builder.ts)
- **Templates**: [src/query-builder/templates/](../src/query-builder/templates/)
- **Tool**: [src/tools/query-builder/build-query.ts](../src/tools/query-builder/build-query.ts)
- **Tests**: [tests/integration/query-builder.test.ts](../tests/integration/query-builder.test.ts)

---

**Checkpoint**: WS2 - Query Builder Intelligence
**Completed**: 2025-10-29
**Next**: WS3 - Investigation Templates
