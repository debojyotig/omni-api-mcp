# Response Size Manager API Reference

## Overview

The **Response Size Manager** is an intelligent system that predicts API response sizes before making calls, preventing application crashes from oversized responses. It uses machine learning from historical data, parametric analysis, and heuristic rules to estimate token counts and provide optimization suggestions.

**Key Features:**
- 🔮 **Predictive Estimation** - Three-strategy approach (historical, parametric, heuristic)
- 📊 **Learning System** - Learns from actual response sizes over time
- ⚡ **Auto-Optimization** - Suggests parameter changes to reduce response sizes
- 🛡️ **Safety** - Aborts requests that would exceed 25k token limit
- 📈 **Statistics** - Tracks response sizes per endpoint for analysis

## Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                   Response Size Manager                      │
├─────────────────────────────────────────────────────────────┤
│                                                              │
│  ┌──────────────┐   ┌──────────────┐   ┌──────────────┐    │
│  │  Historical  │   │  Parametric  │   │  Heuristic   │    │
│  │  Estimation  │   │  Estimation  │   │  Estimation  │    │
│  │   (50%)      │   │   (30%)      │   │   (20%)      │    │
│  └──────────────┘   └──────────────┘   └──────────────┘    │
│         │                   │                   │           │
│         └───────────────────┴───────────────────┘           │
│                             │                                │
│                     Weighted Average                         │
│                             │                                │
│                             ▼                                │
│              ┌─────────────────────────┐                     │
│              │   Size Estimate         │                     │
│              │   + Recommendation      │                     │
│              │   + Optimizations       │                     │
│              └─────────────────────────┘                     │
│                                                              │
└─────────────────────────────────────────────────────────────┘
```

## Core Class: ResponseSizeManager

### Constructor

```typescript
const manager = new ResponseSizeManager();
```

No configuration required - uses sensible defaults.

### Constants

- **TOKEN_LIMIT**: 25,000 tokens (safety threshold)
- **CHARS_PER_TOKEN**: 4 characters per token estimate
- **HISTORICAL_WEIGHT**: 50% (highest weight)
- **PARAMETRIC_WEIGHT**: 30%
- **HEURISTIC_WEIGHT**: 20%
- **MAX_HISTORY_SIZE**: 10 entries per endpoint

## Main Methods

### estimateResponseSize()

Estimates the token count for an API request before execution.

**Signature:**
```typescript
estimateResponseSize(request: ApiRequest): SizeEstimate
```

**Parameters:**

```typescript
interface ApiRequest {
  service: string;      // Service identifier
  method: string;       // HTTP method
  path: string;         // API endpoint path
  queryParams?: Record<string, any>;
  body?: any;
  pathParams?: Record<string, any>;
}
```

**Returns:**

```typescript
interface SizeEstimate {
  estimatedTokens: number;  // Predicted token count
  confidence: number;       // 0.0 to 1.0
  recommendation: 'proceed' | 'reduce' | 'aggregate' | 'abort';
  suggestedChanges?: OptimizationSuggestion[];
}
```

**Example:**

```typescript
const estimate = manager.estimateResponseSize({
  service: 'datadog',
  method: 'POST',
  path: '/api/v2/spans/events/search',
  body: {
    filter: { query: 'service:api env:production' },
    page: { limit: 100 }
  }
});

console.log(`Estimated: ${estimate.estimatedTokens} tokens`);
console.log(`Confidence: ${(estimate.confidence * 100).toFixed(0)}%`);
console.log(`Recommendation: ${estimate.recommendation}`);

if (estimate.recommendation === 'abort') {
  console.log('Suggested changes:', estimate.suggestedChanges);
}
```

### trackActualSize()

Records the actual response size for learning.

**Signature:**
```typescript
trackActualSize(request: ApiRequest, actualTokens: number): void
```

**Parameters:**
- `request`: The API request that was made
- `actualTokens`: Actual token count in the response

**Example:**

```typescript
// After successful API call
const actualTokens = Math.ceil(JSON.stringify(response.data).length / 4);
manager.trackActualSize(request, actualTokens);
```

### getStatistics()

Returns statistics for all tracked endpoints.

**Signature:**
```typescript
getStatistics(): Map<string, EndpointStats>
```

**Returns:**

```typescript
interface EndpointStats {
  avg: number;      // Average tokens
  max: number;      // Maximum tokens observed
  count: number;    // Number of calls tracked
}
```

**Example:**

```typescript
const stats = manager.getStatistics();

for (const [endpoint, data] of stats.entries()) {
  console.log(`${endpoint}:`);
  console.log(`  Average: ${data.avg} tokens`);
  console.log(`  Max: ${data.max} tokens`);
  console.log(`  Calls: ${data.count}`);
}
```

## Estimation Strategies

### 1. Historical Estimation (50% weight)

Uses average of past response sizes for the same endpoint.

**How it works:**
- Stores last 10 actual response sizes per endpoint
- Calculates rolling average
- Higher confidence with more historical data

**Endpoint Key Format:**
```
{service}:{method}:{normalized_path}
```

**Example:**
```
datadog:POST:/api/v2/spans/events/search
```

### 2. Parametric Estimation (30% weight)

Analyzes request parameters to predict size.

**Formula:**
```
estimate = 100 (base)
  + (limit × 200 tokens/item)
  + (timeRangeHours × 1000 tokens/hour)
  + (fieldCount / 5 × 100)
```

**Detected Parameters:**
- **Limit**: `limit`, `pageSize`, `per_page`, `count`, `maxResults`
- **Time Range**: `from`/`to`, `start`/`end` (in body or query params)
- **Fields**: `fields` parameter (array or comma-separated string)

### 3. Heuristic Estimation (20% weight)

Pattern-based estimates by endpoint type.

**Rules:**

| Endpoint Pattern | Estimated Tokens | Rationale |
|-----------------|------------------|-----------|
| `/search`, `/events` | 15,000 | Search endpoints return large result sets |
| `/aggregate`, `/analytics` | 2,000 | Aggregations return summarized data |
| `/list`, `/items` | 8,000 | List endpoints return medium datasets |
| `/{resource}/{id}` | 500 | Single resource endpoints are small |
| Default | 5,000 | Conservative estimate for unknown patterns |

## Recommendation Logic

| Estimated Tokens | Recommendation | Action |
|-----------------|---------------|--------|
| > 25,000 | `abort` | Block request immediately |
| 20,000 - 25,000 | `reduce` | Suggest reducing limit/time range |
| 15,000 - 20,000 | `aggregate` | Suggest using aggregation endpoint |
| < 15,000 | `proceed` | Safe to execute |

## Optimization Suggestions

### Types of Suggestions

1. **Reduce Limit Parameter**
   ```typescript
   {
     parameter: 'limit',
     currentValue: 500,
     suggestedValue: 20,
     reason: 'Reduce page size to decrease response size'
   }
   ```

2. **Narrow Time Range**
   ```typescript
   {
     parameter: 'timeRange',
     currentValue: '24 hours',
     suggestedValue: '1 hour',
     reason: 'Narrow time window to reduce data volume'
   }
   ```

3. **Use Aggregation Endpoint**
   ```typescript
   {
     parameter: 'approach',
     currentValue: 'search endpoint',
     suggestedValue: 'use /api/v2/spans/analytics/aggregate instead',
     reason: 'Response would exceed safe limit; use aggregation for summarized data'
   }
   ```

## Events

The ResponseSizeManager emits events for tracking and monitoring.

### Event: size-tracked

Emitted when actual size is tracked.

```typescript
manager.on('size-tracked', (event) => {
  console.log(`Tracked ${event.actualTokens} tokens for ${event.key}`);
});
```

**Event Payload:**
```typescript
{
  key: string;          // Endpoint key
  actualTokens: number; // Actual token count
}
```

### Event: optimization-suggested

Emitted when optimization is recommended.

```typescript
manager.on('optimization-suggested', (event) => {
  console.log('Optimization suggested:', event.estimate.suggestedChanges);
});
```

**Event Payload:**
```typescript
{
  request: ApiRequest;
  estimate: SizeEstimate;
}
```

## Integration with MCP Tools

### call_rest_api Integration

The `call_rest_api` tool automatically uses ResponseSizeManager:

1. **Before API Call**: Estimates response size
2. **If `abort` recommended**: Returns error with suggestions
3. **After Successful Call**: Tracks actual size

**Example Error Response:**
```json
{
  "success": false,
  "error": {
    "code": "RESPONSE_TOO_LARGE",
    "message": "API call would exceed safe token limit (estimated: 280000 tokens)",
    "additionalContext": {
      "estimatedTokens": 280000,
      "suggestedChanges": [
        {
          "parameter": "approach",
          "currentValue": "search endpoint",
          "suggestedValue": "use /api/v2/spans/analytics/aggregate instead",
          "reason": "Response would exceed 25k token safe limit"
        }
      ]
    }
  }
}
```

### call_graphql Integration

Similar integration for GraphQL queries:

```typescript
// GraphQL request
const result = await callGraphQL({
  service: 'countries',
  query: 'query { countries { code name capital } }' // Returns all countries
});

// If estimated > 25k tokens, receives:
{
  "success": false,
  "aiError": {
    "code": "RESPONSE_TOO_LARGE",
    "message": "GraphQL query would exceed safe token limit"
  }
}
```

### get_response_statistics Tool

New MCP tool to view statistics.

**Usage:**
```typescript
// Get all statistics
const stats = await getResponseStatistics({});

// Filter by service
const ddStats = await getResponseStatistics({
  service: 'datadog'
});
```

**Response:**
```json
{
  "success": true,
  "statistics": [
    {
      "endpoint": "datadog:POST:/api/v2/spans/events/search",
      "averageTokens": 12500,
      "maxTokens": 28000,
      "callCount": 15
    }
  ],
  "totalEndpoints": 1,
  "summary": {
    "totalEndpointsTracked": 1,
    "filteredBy": "datadog"
  }
}
```

## Configuration

### Adjusting Weights

Modify weights to tune estimation accuracy:

```typescript
class CustomResponseSizeManager extends ResponseSizeManager {
  constructor() {
    super();
    // Override weights in constructor if needed
    // (requires modification to make weights protected)
  }
}
```

### Changing Token Limit

The 25k token limit is based on typical LLM context windows. To adjust:

```typescript
// Modify TOKEN_LIMIT constant in response-size-manager.ts
private readonly TOKEN_LIMIT = 30000; // Increase to 30k
```

## Best Practices

### 1. Trust the System

Don't override `abort` recommendations without good reason. The system is designed to prevent crashes.

### 2. Review Statistics Regularly

Use `get_response_statistics` to identify problematic endpoints:

```typescript
const stats = await getResponseStatistics({});

// Find endpoints with high average
const highAvg = stats.statistics
  .filter(s => s.averageTokens > 15000)
  .sort((a, b) => b.averageTokens - a.averageTokens);

console.log('Endpoints to optimize:', highAvg);
```

### 3. Use Aggregation When Possible

For analytics/reporting, prefer aggregation endpoints:

```typescript
// Bad: Returns all raw events
GET /api/v2/spans/events/search?limit=1000

// Good: Returns summarized data
GET /api/v2/spans/analytics/aggregate
```

### 4. Narrow Time Ranges

For time-series data, use smaller windows:

```typescript
// Bad: 24 hours of data
{ from: now - 86400000, to: now }

// Good: 1 hour of data
{ from: now - 3600000, to: now }
```

### 5. Reduce Page Sizes

Use pagination with smaller limits:

```typescript
// Bad: Large page size
{ limit: 500 }

// Good: Reasonable page size
{ limit: 20 }
```

## Troubleshooting

### Issue: Inaccurate Estimates

**Symptoms:** Estimates consistently too high or too low.

**Solutions:**
1. Let the system learn - estimates improve after 5-10 calls per endpoint
2. Check if parameters are being detected (verify with logs)
3. Adjust weights if specific strategy is consistently wrong

### Issue: Too Many Aborts

**Symptoms:** Valid requests being blocked.

**Solutions:**
1. Review `suggestedChanges` and apply recommendations
2. Use aggregation endpoints instead of search
3. Reduce time ranges or page sizes
4. Consider if you really need all that data

### Issue: No Statistics Showing

**Symptoms:** `get_response_statistics` returns empty.

**Solutions:**
1. Ensure requests are going through `call_rest_api` or `call_graphql`
2. Check that ResponseSizeManager is initialized in server
3. Statistics are in-memory only - check if server restarted

## Performance Considerations

- **Memory Usage**: Max 10 entries × number of unique endpoints × ~100 bytes
- **Estimation Speed**: < 1ms per estimate
- **No Persistence**: Statistics lost on server restart (future enhancement)
- **Thread Safety**: Not thread-safe (Node.js single-threaded, so not an issue)

## Future Enhancements

Planned improvements:

1. **Persistent Storage**: Save statistics to database
2. **Adaptive Weights**: Auto-tune weights based on accuracy
3. **Service-Specific Rules**: Custom heuristics per service
4. **Response Streaming**: Support for streaming responses
5. **Cost Estimation**: Predict API costs in addition to size

## Related Documentation

- [Development Strategy](../development/DEVELOPMENT_STRATEGY.md)
- [Enhancement Proposal](../features/ENHANCEMENT_RESPONSE_SIZE_MANAGEMENT.md)
- [Checkpoint 1A](../../.claude-code/checkpoints/checkpoint-1a.md)

## Support

For issues or questions:
- Check [CLAUDE.md](../../CLAUDE.md) for project context
- Review test suite: `tests/unit/safety/response-size-manager.test.ts`
- See example usage in MCP tools: `src/tools/generic/call-rest-api.ts`
