# SME System Usage Examples

> **Examples**: Complete working examples for the Service Matter Expert system
> **Version**: 1.0.0
> **Last Updated**: 2025-10-24

## Table of Contents

1. [Example 1: Validate Query Before Execution](#example-1-validate-query-before-execution)
2. [Example 2: Get Query Suggestions from Intent](#example-2-get-query-suggestions-from-intent)
3. [Example 3: Explain an Existing Query](#example-3-explain-an-existing-query)
4. [Example 4: Discover Service Capabilities](#example-4-discover-service-capabilities)
5. [Example 5: Auto-Correct Common Errors](#example-5-auto-correct-common-errors)
6. [Example 6: Build Queries from Natural Language](#example-6-build-queries-from-natural-language)
7. [Example 7: Integration with call_rest_api](#example-7-integration-with-call_rest_api)
8. [Example 8: Filter Suggestions by Category](#example-8-filter-suggestions-by-category)
9. [Example 9: Complex Multi-Condition Queries](#example-9-complex-multi-condition-queries)
10. [Example 10: Validate and Execute Pipeline](#example-10-validate-and-execute-pipeline)

---

## Example 1: Validate Query Before Execution

**Use Case**: Prevent errors by validating query syntax before making API calls

```typescript
import { KnowledgeBaseLoader } from './sme/loader.js';
import { ValidateQueryTool } from './tools/sme/validate-query.js';

// Initialize
const loader = new KnowledgeBaseLoader('./knowledge');
const datadogKB = await loader.loadService('datadog');
const validateTool = new ValidateQueryTool(datadogKB);

// User provides query (with missing @ prefix)
const userQuery = 'service:api http.status_code:>=500';

// Validate
const result = await validateTool.execute({
  service: 'datadog',
  query: userQuery,
  queryType: 'apm'
});

console.log('Valid:', result.valid);
// → false

console.log('Errors:', result.errors);
// → [{
//     field: 'http.status_code',
//     error: 'Missing @ prefix for custom attribute',
//     suggestion: 'Add @ prefix to custom attributes',
//     correctedValue: '@http.status_code:>=500',
//     severity: 'critical'
//   }]

console.log('Corrected Query:', result.correctedQuery);
// → 'service:api @http.status_code:>=500'

// Use corrected query
const finalQuery = result.correctedQuery;
```

**Output**:
```json
{
  "success": true,
  "valid": false,
  "errors": [
    {
      "field": "http.status_code",
      "error": "Missing @ prefix for custom attribute",
      "suggestion": "Add @ prefix to custom attributes",
      "correctedValue": "@http.status_code:>=500",
      "severity": "critical",
      "position": 12
    }
  ],
  "warnings": [],
  "correctedQuery": "service:api @http.status_code:>=500",
  "queryType": "apm"
}
```

---

## Example 2: Get Query Suggestions from Intent

**Use Case**: Convert natural language to DataDog queries

```typescript
import { SuggestQueryTool } from './tools/sme/suggest-query.js';

// Initialize
const suggestTool = new SuggestQueryTool(datadogKB);

// User provides natural language intent
const intent = 'find slow database queries in production';

// Get suggestions
const result = await suggestTool.execute({
  service: 'datadog',
  intent: intent,
  maxSuggestions: 3,
  minConfidence: 0.5
});

console.log(`Found ${result.totalFound} suggestions`);

// Use top suggestion
const topSuggestion = result.suggestions[0];
console.log('Query:', topSuggestion.query);
// → '@peer.db.system:postgres @duration:>1000000000 env:production'

console.log('Explanation:', topSuggestion.explanation);
// → 'Find PostgreSQL queries taking longer than 1 second in production'

console.log('Confidence:', topSuggestion.confidence);
// → 0.85

console.log('Endpoint:', topSuggestion.endpoint);
// → 'search_spans'

// Use the suggested query
const query = topSuggestion.query;
```

**Output**:
```json
{
  "success": true,
  "suggestions": [
    {
      "rank": 1,
      "query": "@peer.db.system:postgres @duration:>1000000000 env:production",
      "explanation": "Find PostgreSQL queries taking longer than 1 second in production",
      "filters_used": [
        {"name": "by_database", "score": 15},
        {"name": "by_latency", "score": 18},
        {"name": "by_environment", "score": 10}
      ],
      "endpoint": "search_spans",
      "confidence": 0.85,
      "use_case_id": "slow-db-queries"
    }
  ],
  "totalFound": 1,
  "intent": "find slow database queries in production",
  "intentAnalysis": {
    "keywords": ["slow", "database", "queries", "production"],
    "category": "performance",
    "entities": [{"type": "environment", "value": "production"}],
    "queryType": "apm"
  }
}
```

---

## Example 3: Explain an Existing Query

**Use Case**: Understand what a query does before modifying it

```typescript
import { ExplainQueryTool } from './tools/sme/explain-query.js';

// Initialize
const explainTool = new ExplainQueryTool(datadogKB);

// Existing query from documentation or teammate
const existingQuery = 'service:api env:production @http.status_code:>=500';

// Explain it
const result = await explainTool.execute({
  service: 'datadog',
  query: existingQuery
});

console.log('Explanation:', result.explanation.explanation);
// → 'Filter for service "api" AND environment "production" AND HTTP status code >= 500'

console.log('Query Type:', result.queryType);
// → 'apm'

console.log('Scope:', result.explanation.scope);
// → 'Filtered to specific service and environment with error status codes'

console.log('Filters:', result.explanation.filters);
// → [
//     {type: 'attribute', name: 'service', value: 'api', operator: ':'},
//     {type: 'attribute', name: 'env', value: 'production', operator: ':'},
//     {type: 'attribute', name: 'http.status_code', value: '500', operator: ':>='}
//   ]

console.log('Estimated Volume:', result.explanation.estimated_volume);
// → 'low'
```

**Output**:
```json
{
  "success": true,
  "query": "service:api env:production @http.status_code:>=500",
  "queryType": "apm",
  "explanation": {
    "explanation": "Filter for service \"api\" AND environment \"production\" AND HTTP status code >= 500",
    "filters": [
      {"type": "attribute", "name": "service", "value": "api", "operator": ":"},
      {"type": "attribute", "name": "env", "value": "production", "operator": ":"},
      {"type": "attribute", "name": "http.status_code", "value": "500", "operator": ":>="}
    ],
    "scope": "Filtered to specific service and environment with error status codes",
    "estimated_volume": "low",
    "warnings": []
  }
}
```

---

## Example 4: Discover Service Capabilities

**Use Case**: Explore what DataDog API can do before building queries

```typescript
import { GetServiceCapabilitiesTool } from './tools/sme/get-service-capabilities.js';

// Initialize
const capabilitiesTool = new GetServiceCapabilitiesTool(datadogKB);

// Discover all capabilities
const result = await capabilitiesTool.execute({
  service: 'datadog'
});

console.log('Service:', result.service.name);
// → 'DataDog'

console.log('Total Endpoints:', result.statistics.totalEndpoints);
// → 13

console.log('Filter Patterns:', result.statistics.totalFilterPatterns);
// → 43

console.log('Use Cases:', result.statistics.totalUseCases);
// → 15

// Explore metrics endpoints
const metricsEndpoints = result.endpointsByCategory['metrics'];
console.log('Metrics Endpoints:', metricsEndpoints.map(e => e.id));
// → ['query_timeseries', 'query_scalar', ...]

// Explore filter patterns
const errorPatterns = result.filterPatternsByCategory['error_monitoring'];
console.log('Error Monitoring Patterns:', errorPatterns.map(p => p.id));
// → ['by_error_status', 'by_http_status', ...]
```

**Output**:
```json
{
  "success": true,
  "service": {
    "id": "datadog",
    "name": "DataDog",
    "description": "Observability platform for metrics, traces, and logs",
    "documentation": "https://docs.datadoghq.com/api/latest/",
    "versions": ["v1", "v2"],
    "authenticationType": "headers"
  },
  "statistics": {
    "totalEndpoints": 13,
    "totalFilterPatterns": 43,
    "totalUseCases": 15,
    "categories": ["metrics", "apm", "logs", "error_monitoring", "performance"]
  }
}
```

---

## Example 5: Auto-Correct Common Errors

**Use Case**: Fix multiple syntax errors automatically

```typescript
// Query with multiple errors
const badQuery = 'service=api http.status_code=>500 env=production';
//               ↑ Should be :    ↑ Missing @    ↑ Should be :>=   ↑ Should be :

const result = await validateTool.execute({
  service: 'datadog',
  query: badQuery,
  queryType: 'apm'
});

console.log('Errors Found:', result.errors.length);
// → 3

console.log('Corrected Query:', result.correctedQuery);
// → 'service:api @http.status_code:>=500 env:production'

// All errors fixed in one pass!
```

---

## Example 6: Build Queries from Natural Language

**Use Case**: Help users who don't know query syntax

```typescript
const intents = [
  'show all 500 errors',
  'find slow API requests',
  'monitor database performance',
  'track deployment errors'
];

for (const intent of intents) {
  const result = await suggestTool.execute({
    service: 'datadog',
    intent: intent,
    maxSuggestions: 1
  });

  if (result.suggestions.length > 0) {
    console.log(`Intent: ${intent}`);
    console.log(`Query:  ${result.suggestions[0].query}`);
    console.log(`Confidence: ${result.suggestions[0].confidence}\n`);
  }
}
```

**Output**:
```
Intent: show all 500 errors
Query:  @http.status_code:>=500 status:error
Confidence: 0.82

Intent: find slow API requests
Query:  service:api @duration:>1000000000
Confidence: 0.78

Intent: monitor database performance
Query:  @peer.db.system:* @duration:>*
Confidence: 0.71

Intent: track deployment errors
Query:  env:production status:error @deployment.id:*
Confidence: 0.69
```

---

## Example 7: Integration with call_rest_api

**Use Case**: Complete workflow from intent to API execution

```typescript
// Step 1: Get suggestion from intent
const suggestion = await suggestTool.execute({
  service: 'datadog',
  intent: 'find 500 errors in production API service',
  includeExamples: true
});

const topSuggestion = suggestion.suggestions[0];

// Step 2: Validate the suggested query
const validation = await validateTool.execute({
  service: 'datadog',
  query: topSuggestion.query,
  queryType: 'apm'
});

console.log('Query is valid:', validation.valid);

// Step 3: Execute with call_rest_api
const apiResult = await mcp.callTool('call_rest_api', {
  service: 'datadog',
  method: 'POST',
  path: `/api/v2/spans/events/${topSuggestion.endpoint}`,
  body: topSuggestion.example_request
});

console.log('API Results:', apiResult);
```

---

## Example 8: Filter Suggestions by Category

**Use Case**: Get suggestions for specific monitoring use cases

```typescript
// Performance monitoring suggestions
const perfResult = await suggestTool.execute({
  service: 'datadog',
  intent: 'monitor performance',
  category: 'performance',
  maxSuggestions: 5
});

console.log('Performance Suggestions:', perfResult.suggestions.length);
perfResult.suggestions.forEach(s => {
  console.log(`- ${s.query} (confidence: ${s.confidence})`);
});

// Error monitoring suggestions
const errorResult = await suggestTool.execute({
  service: 'datadog',
  intent: 'track errors',
  category: 'error_monitoring',
  maxSuggestions: 5
});

console.log('\nError Monitoring Suggestions:', errorResult.suggestions.length);
errorResult.suggestions.forEach(s => {
  console.log(`- ${s.query} (confidence: ${s.confidence})`);
});
```

---

## Example 9: Complex Multi-Condition Queries

**Use Case**: Build queries with multiple filters

```typescript
// Complex intent
const complexIntent = `
  Find slow database queries (>2 seconds)
  in the production API service
  with error status
  from the last hour
`;

const result = await suggestTool.execute({
  service: 'datadog',
  intent: complexIntent,
  minConfidence: 0.6
});

const suggestion = result.suggestions[0];
console.log('Complex Query:', suggestion.query);
// → 'service:api env:production @peer.db.system:* @duration:>2000000000 status:error'

console.log('Filters Used:', suggestion.filters_used.map(f => f.name));
// → ['by_service', 'by_environment', 'by_database', 'by_latency', 'by_error_status']

// Explain the generated query
const explanation = await explainTool.execute({
  service: 'datadog',
  query: suggestion.query
});

console.log('Explanation:', explanation.explanation.explanation);
```

---

## Example 10: Validate and Execute Pipeline

**Use Case**: Production-ready query execution with validation

```typescript
async function executeDataDogQuery(
  userQuery: string,
  queryType: 'metrics' | 'apm'
): Promise<any> {
  // Step 1: Validate query
  const validation = await validateTool.execute({
    service: 'datadog',
    query: userQuery,
    queryType
  });

  // Step 2: Use corrected query if needed
  const finalQuery = validation.valid
    ? userQuery
    : validation.correctedQuery;

  if (!validation.valid) {
    console.log('Query auto-corrected:', {
      original: userQuery,
      corrected: finalQuery,
      errors: validation.errors
    });
  }

  // Step 3: Explain query for logging
  const explanation = await explainTool.execute({
    service: 'datadog',
    query: finalQuery
  });

  console.log('Executing query:', explanation.explanation.explanation);
  console.log('Estimated volume:', explanation.explanation.estimated_volume);

  // Step 4: Execute API call
  const apiResult = await mcp.callTool('call_rest_api', {
    service: 'datadog',
    method: 'POST',
    path: '/api/v2/spans/events/search',
    body: {
      filter: {
        query: finalQuery,
        from: 'now-1h',
        to: 'now'
      },
      page: { limit: 100 }
    }
  });

  return apiResult;
}

// Usage
const result = await executeDataDogQuery(
  'service:api http.status_code:>=500',  // Missing @
  'apm'
);
```

**Console Output**:
```
Query auto-corrected: {
  original: 'service:api http.status_code:>=500',
  corrected: 'service:api @http.status_code:>=500',
  errors: [{field: 'http.status_code', error: 'Missing @ prefix', ...}]
}
Executing query: Filter for service "api" AND HTTP status code >= 500
Estimated volume: low
```

---

## Additional Resources

- [API Reference](../api/SME_SYSTEM.md) - Complete API documentation
- [Knowledge Base Structure](../api/SME_SYSTEM.md#knowledge-base-structure) - How knowledge bases work
- [Adding New Services](../api/SME_SYSTEM.md#adding-new-services) - Extend to other APIs
- [Best Practices](../api/SME_SYSTEM.md#best-practices) - Recommended patterns

---

## Tips & Tricks

### 1. Always Use Suggestions for New Users

New users don't need to learn query syntax. Just use natural language:

```typescript
const result = await suggestTool.execute({
  service: 'datadog',
  intent: 'what I want to find'  // Plain English!
});
```

### 2. Chain Validation with Execution

Never execute without validating first:

```typescript
const validation = await validateTool.execute({...});
if (!validation.valid) {
  console.error('Invalid query:', validation.errors);
  return;
}
// Now safe to execute
```

### 3. Use Explanations for Documentation

Generate automatic documentation:

```typescript
const queries = ['query1', 'query2', 'query3'];
for (const query of queries) {
  const explanation = await explainTool.execute({service: 'datadog', query});
  console.log(`- \`${query}\`: ${explanation.explanation.explanation}`);
}
```

### 4. Explore Capabilities Before Building

Don't guess what's available. Discover first:

```typescript
const capabilities = await capabilitiesTool.execute({
  service: 'datadog',
  category: 'metrics'  // See only metrics features
});
```

---

**Next Steps**:
- Try these examples with your own DataDog account
- Modify queries to match your use cases
- Create your own knowledge bases for other services
- Integrate SME tools into your monitoring workflows
