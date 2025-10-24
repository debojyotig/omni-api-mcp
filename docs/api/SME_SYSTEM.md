# SME (Service Matter Expert) System API Reference

> **Status**: ✅ Complete (Checkpoint 1B)
> **Version**: 1.0.0
> **Last Updated**: 2025-10-24

## Table of Contents

- [Overview](#overview)
- [Architecture](#architecture)
- [Core Components](#core-components)
  - [KnowledgeBaseLoader](#knowledgebaseloader)
  - [QueryParser](#queryparser)
  - [QueryValidator](#queryvalidator)
  - [IntentMatcher](#intentmatcher)
  - [QuerySuggester](#querysuggester)
- [MCP Tools](#mcp-tools)
  - [validate_query](#validate_query)
  - [suggest_query](#suggest_query)
  - [explain_query](#explain_query)
  - [get_service_capabilities](#get_service_capabilities)
- [Knowledge Base Structure](#knowledge-base-structure)
- [Adding New Services](#adding-new-services)
- [Best Practices](#best-practices)
- [Troubleshooting](#troubleshooting)

---

## Overview

The SME (Service Matter Expert) System transforms omni-api-mcp from a generic API client into an intelligent, service-specific expert. It provides:

- **Query Validation** - Syntax checking with auto-correction
- **Smart Suggestions** - Natural language to query conversion
- **Query Explanation** - Plain English descriptions
- **Service Discovery** - Capability exploration

### Key Benefits

1. **Proactive Guidance** - Prevents errors before execution
2. **Knowledge-Driven** - Uses structured knowledge bases (2,442 lines for DataDog)
3. **Auto-Correction** - Fixes common syntax mistakes automatically
4. **Intent Matching** - Converts natural language to queries
5. **Cross-Service** - Extensible to any API with a knowledge base

### Quick Start

```typescript
// Initialize SME system
const kbLoader = new KnowledgeBaseLoader('./knowledge');
const datadogKB = await kbLoader.loadService('datadog');

// Use MCP tools
const result = await mcp.callTool('validate_query', {
  service: 'datadog',
  query: 'service:api http.status_code:>=500',  // Missing @
  queryType: 'apm'
});
// → Returns corrected query: 'service:api @http.status_code:>=500'
```

---

## Architecture

```
┌─────────────────────────────────────────────────┐
│              SME System                         │
├─────────────────────────────────────────────────┤
│  ┌──────────────┐  ┌──────────────┐            │
│  │  Knowledge   │  │    Query     │            │
│  │    Base      │→ │  Validator   │            │
│  │   Loader     │  │   (Parser)   │            │
│  └──────────────┘  └──────────────┘            │
│         ↓                  ↓                    │
│  ┌──────────────┐  ┌──────────────┐            │
│  │    Intent    │  │    Query     │            │
│  │   Matcher    │→ │  Suggester   │            │
│  └──────────────┘  └──────────────┘            │
│         ↓                  ↓                    │
│  ┌─────────────────────────────────┐           │
│  │       MCP Tools                 │           │
│  │  • validate_query               │           │
│  │  • suggest_query                │           │
│  │  • explain_query                │           │
│  │  • get_service_capabilities     │           │
│  └─────────────────────────────────┘           │
└─────────────────────────────────────────────────┘
```

### Data Flow

1. **Validation Flow**:
   ```
   User Query → QueryParser → QueryValidator → ValidationResult
                                                  ↓
                                             [valid: true]
                                                  OR
                                        [valid: false, corrections]
   ```

2. **Suggestion Flow**:
   ```
   User Intent → IntentMatcher → FilterPatterns → QuerySuggester → Suggestions
                                        ↓
                                   UseCases
   ```

---

## Core Components

### KnowledgeBaseLoader

**Location**: `src/sme/loader.ts`

Loads and caches YAML/JSON knowledge base files.

#### Constructor

```typescript
new KnowledgeBaseLoader(knowledgeBasePath: string)
```

**Parameters**:
- `knowledgeBasePath` - Path to knowledge base directory (default: `./knowledge`)

#### Methods

##### `loadService(serviceId: string, options?: LoaderOptions): Promise<KnowledgeBase>`

Loads a service knowledge base from YAML/JSON files.

**Parameters**:
- `serviceId` - Service identifier (e.g., `'datadog'`)
- `options` - Loader options
  - `cache?: boolean` - Use cache (default: `true`)

**Returns**: Promise<[KnowledgeBase](#knowledgebase-interface)>

**Example**:
```typescript
const loader = new KnowledgeBaseLoader('./knowledge');
const datadogKB = await loader.loadService('datadog');

console.log(datadogKB.service.name);  // "DataDog"
console.log(datadogKB.endpoints.length);  // 13
console.log(Object.keys(datadogKB.filterPatterns).length);  // 43
```

**Loaded Files**:
- `service.yaml` - Service metadata
- `endpoints.yaml` - API endpoints
- `query-syntax.yaml` - Query language rules
- `filters.yaml` - Filter patterns
- `examples.yaml` - Use case examples
- `schemas/*.json` - JSON schemas

---

### QueryParser

**Location**: `src/sme/query-parser.ts`

Parses DataDog metrics and APM queries into structured components.

#### Methods

##### `parseMetricsQuery(query: string): ParsedMetricsQuery`

Parses a metrics query into aggregation, metric name, and tag filters.

**Example**:
```typescript
const parser = new QueryParser();
const result = parser.parseMetricsQuery('avg:system.cpu.user{env:prod,service:api}');

// Result:
{
  aggregation: 'avg',
  metric: 'system.cpu.user',
  tagFilters: [
    { key: 'env', value: 'prod' },
    { key: 'service', value: 'api' }
  ],
  rawQuery: 'avg:system.cpu.user{env:prod,service:api}'
}
```

##### `parseApmQuery(query: string): ParsedApmQuery`

Parses an APM query into attributes and operators.

**Example**:
```typescript
const result = parser.parseApmQuery('service:api @http.status_code:>=500');

// Result:
{
  attributes: [
    { name: 'service', operator: ':', value: 'api' },
    { name: 'http.status_code', operator: ':>=', value: '500' }
  ],
  booleanOperators: [],
  rawQuery: 'service:api @http.status_code:>=500'
}
```

##### `detectQueryType(query: string): 'metrics' | 'apm' | 'logs'`

Detects the type of query based on syntax patterns.

---

### QueryValidator

**Location**: `src/sme/validator.ts`

Validates queries against knowledge base rules with auto-correction.

#### Constructor

```typescript
new QueryValidator(knowledgeBase: KnowledgeBase)
```

#### Methods

##### `validateMetricsQuery(query: string, options?: ValidationOptions): ValidationResult`

Validates a metrics query.

**Common Errors Detected**:
- Invalid aggregation functions
- Malformed tag syntax
- Missing required elements

**Example**:
```typescript
const validator = new QueryValidator(datadogKB);
const result = validator.validateMetricsQuery('invalid_agg:system.cpu{*}');

// Result:
{
  valid: false,
  errors: [{
    field: 'aggregation',
    error: 'Invalid aggregation function: invalid_agg',
    suggestion: 'Use one of: avg, sum, min, max, count',
    severity: 'critical'
  }],
  warnings: [],
  queryType: 'metrics'
}
```

##### `validateApmQuery(query: string, options?: ValidationOptions): ValidationResult`

Validates an APM query with auto-correction.

**Common Errors Detected**:
- Missing `@` prefix for custom attributes
- Invalid operators (`:=` should be `:`, `:=>` should be `:>=`)
- Boolean operator errors

**Example**:
```typescript
const result = validator.validateApmQuery('service:api http.status_code:>=500');

// Result:
{
  valid: false,
  errors: [{
    field: 'http.status_code',
    error: 'Missing @ prefix for custom attribute',
    suggestion: 'Add @ prefix: @http.status_code',
    correctedValue: '@http.status_code:>=500',
    severity: 'critical',
    position: 12
  }],
  warnings: [],
  correctedQuery: 'service:api @http.status_code:>=500',
  queryType: 'apm'
}
```

---

### IntentMatcher

**Location**: `src/sme/intent-matcher.ts`

Matches user intent to filter patterns and use cases.

#### Methods

##### `matchFilterPatterns(intent: string): FilterMatch[]`

Matches intent keywords to filter patterns using weighted scoring.

**Scoring**:
- Name match: 10 points
- Category match: 8 points
- Description match: 5 points
- Multi-keyword bonus: +3 per additional match

**Example**:
```typescript
const matcher = new IntentMatcher(datadogKB);
const matches = matcher.matchFilterPatterns('slow database queries');

// Returns ranked matches:
[
  { name: 'by_latency', pattern: {...}, score: 18, reason: 'Matched in: description' },
  { name: 'by_database', pattern: {...}, score: 15, reason: 'Matched in: category' }
]
```

##### `matchUseCases(intent: string): UseCaseMatch[]`

Matches intent to pre-built use case examples.

##### `analyzeIntent(intent: string): IntentAnalysis`

Analyzes intent to extract keywords, entities, and determine query type.

**Example**:
```typescript
const analysis = matcher.analyzeIntent('Find slow database queries in production');

// Returns:
{
  keywords: ['slow', 'database', 'queries', 'production'],
  category: 'performance',
  entities: [
    { type: 'environment', value: 'production' }
  ],
  queryType: 'apm'
}
```

---

### QuerySuggester

**Location**: `src/sme/suggester.ts`

Generates query suggestions from natural language intent.

#### Methods

##### `suggestQueries(intent: string, options?: SuggestionOptions): QuerySuggestion[]`

Generates ranked query suggestions.

**Options**:
- `category?: string` - Filter by category
- `maxSuggestions?: number` - Max results (default: 5)
- `minConfidence?: number` - Min confidence threshold (default: 0.3)
- `includeExamples?: boolean` - Include complete API requests (default: false)

**Example**:
```typescript
const suggester = new QuerySuggester(datadogKB);
const suggestions = suggester.suggestQueries(
  'find slow database queries in production',
  { maxSuggestions: 3, minConfidence: 0.5 }
);

// Returns:
[
  {
    rank: 1,
    query: '@peer.db.system:postgres @duration:>1000000000 env:production',
    explanation: 'Find PostgreSQL queries taking longer than 1 second in production',
    filters_used: [
      { name: 'by_database', score: 15 },
      { name: 'by_latency', score: 18 },
      { name: 'by_environment', score: 10 }
    ],
    endpoint: 'search_spans',
    confidence: 0.85,
    use_case_id: 'slow-db-queries'
  }
]
```

##### `explainQuery(query: string): QueryExplanation`

Explains a query in plain English.

**Example**:
```typescript
const explanation = suggester.explainQuery('service:api @http.status_code:>=500');

// Returns:
{
  explanation: 'Filter for service "api" AND HTTP status code >= 500 (server errors)',
  filters: [
    { type: 'attribute', name: 'service', value: 'api', operator: ':' },
    { type: 'attribute', name: 'http.status_code', value: '500', operator: ':>=' }
  ],
  scope: 'Filtered to specific service with error status codes',
  estimated_volume: 'low',
  warnings: []
}
```

---

## MCP Tools

### validate_query

Validates query syntax before execution with auto-correction.

**Input Schema**:
```typescript
{
  service: string;        // 'datadog'
  query: string;          // Query to validate
  queryType: 'metrics' | 'apm' | 'logs';
}
```

**Output**:
```typescript
{
  success: boolean;
  valid: boolean;
  errors: ValidationError[];
  warnings: ValidationError[];
  correctedQuery?: string;
  queryType: string;
  error?: string;
}
```

**Usage**: See [examples/sme-examples.md](../examples/sme-examples.md#example-1-validate-query)

---

### suggest_query

Generates query suggestions from natural language intent.

**Input Schema**:
```typescript
{
  service: string;           // 'datadog'
  intent: string;            // Natural language intent
  category?: string;         // Optional filter
  maxSuggestions?: number;   // Default: 5
  minConfidence?: number;    // Default: 0.3
  includeExamples?: boolean; // Default: false
}
```

**Output**:
```typescript
{
  success: boolean;
  suggestions: QuerySuggestion[];
  totalFound: number;
  intent: string;
  intentAnalysis: IntentAnalysis;
  error?: string;
}
```

**Usage**: See [examples/sme-examples.md](../examples/sme-examples.md#example-2-get-suggestions)

---

### explain_query

Explains queries in plain English with scope estimation.

**Input Schema**:
```typescript
{
  service: string;  // 'datadog'
  query: string;    // Query to explain
}
```

**Output**:
```typescript
{
  success: boolean;
  query: string;
  queryType: 'metrics' | 'apm' | 'logs';
  explanation: QueryExplanation;
  error?: string;
}
```

**Usage**: See [examples/sme-examples.md](../examples/sme-examples.md#example-3-explain-query)

---

### get_service_capabilities

Discovers service endpoints, query languages, and filter patterns.

**Input Schema**:
```typescript
{
  service: string;    // 'datadog'
  category?: string;  // Optional filter
}
```

**Output**:
```typescript
{
  success: boolean;
  service: ServiceMetadataSummary;
  endpoints: EndpointSummary[];
  queryLanguages: QueryLanguageSummary[];
  filterPatterns: FilterPatternSummary[];
  useCases: UseCaseSummary[];
  endpointsByCategory: Record<string, EndpointSummary[]>;
  filterPatternsByCategory: Record<string, FilterPatternSummary[]>;
  statistics: CapabilitiesStatistics;
  error?: string;
}
```

**Usage**: See [examples/sme-examples.md](../examples/sme-examples.md#example-4-discover-capabilities)

---

## Knowledge Base Structure

### Directory Layout

```
knowledge/
└── datadog/
    ├── service.yaml           # Service metadata
    ├── endpoints.yaml         # API endpoints
    ├── query-syntax.yaml      # Query language rules
    ├── filters.yaml           # Pre-built filter patterns
    ├── examples.yaml          # Use case examples
    └── schemas/
        ├── timeseries-request.json
        └── spans-search.json
```

### service.yaml

```yaml
id: datadog
name: DataDog
description: Observability platform for metrics, traces, and logs
documentation: https://docs.datadoghq.com/api/latest/
versions:
  - v1
  - v2
authentication:
  type: headers
  required:
    - name: DD-API-KEY
      env_var: DATADOG_API_KEY
    - name: DD-APPLICATION-KEY
      env_var: DATADOG_APP_KEY
rate_limiting:
  requests_per_minute: 300
  requests_per_hour: 18000
```

### endpoints.yaml

```yaml
- id: query_timeseries
  version: v2
  method: POST
  path: /api/v2/query/timeseries
  category: metrics
  description: Query time series data with flexible syntax
  permissions:
    - timeseries_query
  parameters:
    body:
      data:
        type: timeseries_request
        attributes:
          from: string (timestamp)
          to: string (timestamp)
          queries: array of query objects
```

### query-syntax.yaml

```yaml
metrics_query_language:
  name: Metrics Query Language
  description: Query language for aggregating and filtering time series metrics
  aggregation_functions:
    - name: avg
      description: Average value
    - name: sum
      description: Sum of values
  tag_filtering:
    syntax: "{key:value,key:value}"
    operators:
      - AND (comma separated)
      - OR (pipe separated)
```

---

## Adding New Services

To add a new service to the SME system:

### Step 1: Create Directory Structure

```bash
mkdir -p knowledge/my-service/schemas
```

### Step 2: Create service.yaml

```yaml
id: my-service
name: My Service
description: Service description
documentation: https://docs.example.com
versions:
  - v1
authentication:
  type: headers
  required:
    - name: X-API-Key
      env_var: MY_SERVICE_API_KEY
```

### Step 3: Define Endpoints (endpoints.yaml)

```yaml
- id: search_data
  version: v1
  method: POST
  path: /api/v1/search
  category: search
  description: Search for data
```

### Step 4: Document Query Syntax (query-syntax.yaml)

```yaml
search_query_language:
  name: Search Query Language
  description: Query syntax for searching
  operators:
    - operator: ":"
      description: Equals
```

### Step 5: Add Filter Patterns (filters.yaml)

```yaml
by_status:
  category: filtering
  description: Filter by status
  syntax: "status:{value}"
  examples:
    - value: "active"
      description: Active items
```

### Step 6: Load in Application

```typescript
const kbLoader = new KnowledgeBaseLoader('./knowledge');
const myServiceKB = await kbLoader.loadService('my-service');
```

---

## Best Practices

### 1. Always Validate Before Execution

```typescript
// Validate first
const validation = await mcp.callTool('validate_query', {
  service: 'datadog',
  query: userQuery,
  queryType: 'apm'
});

// Use corrected query if invalid
const finalQuery = validation.valid ? userQuery : validation.correctedQuery;
```

### 2. Use Suggestions for Complex Queries

```typescript
// Get suggestions from intent
const suggestions = await mcp.callTool('suggest_query', {
  service: 'datadog',
  intent: 'find slow API requests in production'
});

// Use top suggestion
const query = suggestions.suggestions[0].query;
```

### 3. Explain Queries for Documentation

```typescript
// Generate documentation
const explanation = await mcp.callTool('explain_query', {
  service: 'datadog',
  query: savedQuery
});

console.log(`Query: ${explanation.query}`);
console.log(`Purpose: ${explanation.explanation.explanation}`);
```

### 4. Cache Knowledge Bases

The KnowledgeBaseLoader automatically caches loaded knowledge bases. Reuse the same loader instance:

```typescript
// Good: Reuse loader
const loader = new KnowledgeBaseLoader('./knowledge');
const kb1 = await loader.loadService('datadog');  // Loads from disk
const kb2 = await loader.loadService('datadog');  // Loads from cache

// Bad: Creates multiple loaders
const kb1 = await new KnowledgeBaseLoader('./knowledge').loadService('datadog');
const kb2 = await new KnowledgeBaseLoader('./knowledge').loadService('datadog');
```

---

## Troubleshooting

### Knowledge Base Loading Errors

**Error**: `Service not found: datadog`

**Solution**: Verify the knowledge base directory exists:
```bash
ls -la knowledge/datadog/
```

---

**Error**: `YAML parsing error`

**Solution**: Validate YAML syntax:
```bash
npm install -g js-yaml
js-yaml knowledge/datadog/service.yaml
```

### Validation Errors

**Error**: Query marked invalid but looks correct

**Solution**: Check for hidden characters or encoding issues. Re-type the query.

---

**Error**: Corrected query still failing

**Solution**: The validator only checks syntax, not semantics. Verify metric/attribute names exist in your account.

### Performance Issues

**Symptom**: Slow suggestion generation

**Solution**: Reduce `maxSuggestions` or increase `minConfidence`:
```typescript
const suggestions = await mcp.callTool('suggest_query', {
  intent: 'find errors',
  maxSuggestions: 3,      // Reduce from default 5
  minConfidence: 0.5       // Increase from default 0.3
});
```

---

## API Reference Summary

| Component | File | Purpose |
|-----------|------|---------|
| KnowledgeBaseLoader | `src/sme/loader.ts` | Load YAML/JSON knowledge bases |
| QueryParser | `src/sme/query-parser.ts` | Parse query syntax |
| QueryValidator | `src/sme/validator.ts` | Validate queries with auto-correction |
| IntentMatcher | `src/sme/intent-matcher.ts` | Match intent to patterns |
| QuerySuggester | `src/sme/suggester.ts` | Generate query suggestions |

| MCP Tool | Purpose | Input | Output |
|----------|---------|-------|--------|
| validate_query | Validate query syntax | service, query, queryType | ValidationResult |
| suggest_query | Generate query suggestions | service, intent, options | QuerySuggestion[] |
| explain_query | Explain query in plain English | service, query | QueryExplanation |
| get_service_capabilities | Discover service features | service, category | ServiceCapabilities |

---

**See Also**:
- [Usage Examples](../examples/sme-examples.md)
- [Feature Specification](../features/FEATURE_SERVICE_SME_SYSTEM.md)
- [Knowledge Base: DataDog](../../knowledge/datadog/)
