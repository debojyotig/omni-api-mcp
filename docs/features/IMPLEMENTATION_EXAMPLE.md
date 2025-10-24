# Implementation Example: Generic Response Size Management

This document shows practical implementation examples of the generic response size management system.

---

## Real-World Example: How It Handles Different APIs

### Example 1: DataDog (Observability API)

```typescript
// User makes a call that would normally crash
await call_api_smart({
  service: 'datadog',
  method: 'POST',
  path: '/api/v2/spans/events/search',
  body: {
    filter: {
      query: 'env:production',  // Very broad!
      from: 'now-24h',          // Long time range!
      to: 'now'
    },
    page: { limit: 1000 }        // Huge limit!
  }
});

// 🤖 System responds:
{
  success: true,
  statusCode: 200,

  // Automatically optimized!
  optimization: {
    applied: true,
    strategies: [
      'use_aggregation',    // Switched to aggregate endpoint
      'reduce_timerange',   // 24h → 4h
      'reduce_limit'        // 1000 → 10
    ],
    message: "Request was optimized to prevent large response. Original estimate: 2.5M tokens. Optimized: 5k tokens."
  },

  // The actual aggregated data (small!)
  data: {
    buckets: [
      { service: 'api', count: 15234 },
      { service: 'web', count: 8421 },
      // ... more aggregates
    ]
  },

  // Helpful suggestions
  continuation: {
    suggestions: [
      {
        type: 'filtering',
        description: 'Add service filter to narrow results',
        example: 'query: "env:production service:api"'
      },
      {
        type: 'details',
        description: 'To see individual spans, filter to specific service first',
        example: {
          path: '/api/v2/spans/events/search',
          body: {
            filter: {
              query: 'env:production service:api',
              from: 'now-1h',
              to: 'now'
            },
            page: { limit: 10 }
          }
        }
      }
    ]
  }
}
```

### Example 2: GitHub (Code Repository API)

```typescript
// User requests large PR diff
await call_api_smart({
  service: 'github',
  method: 'GET',
  path: '/repos/facebook/react/pulls/28000/files',
  queryParams: {
    per_page: 100  // Requesting all files
  }
});

// 🤖 System responds:
{
  success: true,
  statusCode: 200,

  // Automatically truncated
  data: [
    { filename: 'src/component.js', changes: 150, ... },
    { filename: 'src/utils.js', changes: 75, ... },
    // ... first 10 files only
  ],

  truncation: {
    totalItems: 87,      // PR has 87 files
    includedItems: 10,   // Only showing 10
    summary: {
      totalFiles: 87,
      totalAdditions: 3421,
      totalDeletions: 1823,
      fileTypes: {
        '.js': 45,
        '.ts': 32,
        '.css': 10
      },
      largestChanges: [
        { file: 'src/big-refactor.js', changes: 450 },
        { file: 'src/components/App.js', changes: 320 }
      ]
    }
  },

  continuation: {
    hasMore: true,
    suggestions: [
      {
        type: 'pagination',
        description: 'Use pagination to see more files',
        example: 'queryParams: { per_page: 10, page: 2 }'
      },
      {
        type: 'filtering',
        description: 'Filter by file extension',
        example: 'Add to path: /pulls/28000/files?filename=*.js'
      }
    ]
  }
}
```

### Example 3: Stripe (Payment API)

```typescript
// User requests all transactions
await call_api_smart({
  service: 'stripe',
  method: 'GET',
  path: '/v1/charges',
  queryParams: {
    limit: 100,
    created: { gte: '2024-01-01' }  // Full year!
  }
});

// 🤖 System responds:
{
  success: true,
  statusCode: 200,

  optimization: {
    applied: true,
    strategies: ['reduce_limit'],
    message: 'Reduced limit from 100 to 10 items. Use pagination for more.'
  },

  data: {
    data: [
      { id: 'ch_123', amount: 5000, ... },
      // ... 10 charges
    ],
    has_more: true,
    url: '/v1/charges'
  },

  continuation: {
    hasMore: true,
    nextCursor: 'ch_109',
    nextRequest: {
      service: 'stripe',
      method: 'GET',
      path: '/v1/charges',
      queryParams: {
        limit: 10,
        starting_after: 'ch_109'
      }
    },
    suggestions: [
      {
        type: 'date_range',
        description: 'Narrow date range for better performance',
        example: 'created: { gte: "2024-10-01", lte: "2024-10-31" }'
      },
      {
        type: 'aggregation',
        description: 'Use Balance Transactions API for summaries',
        example: 'GET /v1/balance_transactions/summary'
      }
    ]
  }
}
```

---

## How The Generic System Works

### 1. Parameter Detection (Works for ANY API)

```typescript
class GenericParameterDetector {
  // Common pagination parameter names across APIs
  private readonly LIMIT_PARAMS = [
    'limit', 'pageSize', 'per_page', 'count', 'maxResults',
    'top', 'size', 'max', 'page_size', 'items_per_page'
  ];

  private readonly OFFSET_PARAMS = [
    'offset', 'page', 'skip', 'start', 'from'
  ];

  private readonly CURSOR_PARAMS = [
    'cursor', 'after', 'starting_after', 'next', 'continuation_token'
  ];

  // Detect limit in any request format
  detectLimit(request: ApiRequest): number | null {
    // Check query parameters
    for (const param of this.LIMIT_PARAMS) {
      const value = request.queryParams?.[param];
      if (typeof value === 'number') return value;
    }

    // Check nested body (like DataDog)
    const nestedPaths = [
      'page.limit',
      'data.attributes.page.limit',
      'pagination.limit',
      'options.limit'
    ];

    for (const path of nestedPaths) {
      const value = this.getNestedValue(request.body, path);
      if (typeof value === 'number') return value;
    }

    return null;
  }

  // Detect time range (works for logs, metrics, traces, etc.)
  detectTimeRange(request: ApiRequest): TimeRange | null {
    // Common time parameter patterns
    const patterns = [
      { from: 'from', to: 'to' },
      { from: 'start', to: 'end' },
      { from: 'startTime', to: 'endTime' },
      { from: 'since', to: 'until' },
      { from: 'after', to: 'before' }
    ];

    for (const pattern of patterns) {
      const fromValue = this.findParameter(request, pattern.from);
      const toValue = this.findParameter(request, pattern.to);

      if (fromValue && toValue) {
        return this.parseTimeRange(fromValue, toValue);
      }
    }

    return null;
  }

  // Works for query params, body, nested structures
  private findParameter(request: ApiRequest, name: string): any {
    // Check top-level query params
    if (request.queryParams?.[name]) {
      return request.queryParams[name];
    }

    // Check body (multiple nesting levels)
    const paths = [
      name,
      `filter.${name}`,
      `data.attributes.filter.${name}`,
      `query.${name}`,
      `options.${name}`
    ];

    for (const path of paths) {
      const value = this.getNestedValue(request.body, path);
      if (value !== undefined) return value;
    }

    return null;
  }
}
```

### 2. Generic Optimization Strategies

```typescript
class GenericOptimizer {
  /**
   * Strategy 1: Reduce Limit (works for 90% of APIs)
   */
  reduceLimitStrategy = {
    name: 'reduce_limit',

    canApply: (request: ApiRequest) => {
      const limit = this.detector.detectLimit(request);
      return limit !== null && limit > 10;
    },

    apply: (request: ApiRequest) => {
      const currentLimit = this.detector.detectLimit(request);
      const newLimit = 10; // Safe default

      // Find where the limit is and update it
      return this.updateParameter(request, {
        parameter: this.detector.getLimitParameterName(request),
        value: newLimit,
        oldValue: currentLimit
      });
    },

    estimateReduction: (request: ApiRequest) => {
      const currentLimit = this.detector.detectLimit(request);
      return ((currentLimit - 10) / currentLimit) * 100; // Percentage
    }
  };

  /**
   * Strategy 2: Add Pagination (works for any list endpoint)
   */
  paginationStrategy = {
    name: 'add_pagination',

    canApply: (request: ApiRequest) => {
      // Check if endpoint returns lists
      return this.isListEndpoint(request.path);
    },

    apply: (request: ApiRequest) => {
      const paginationType = this.detector.detectPaginationType(request.service);

      if (paginationType === 'offset') {
        return this.addOffsetPagination(request, 0, 10);
      } else if (paginationType === 'cursor') {
        return this.addCursorPagination(request, null, 10);
      } else {
        return this.addPageBasedPagination(request, 1, 10);
      }
    }
  };

  /**
   * Strategy 3: Reduce Time Range (works for time-series data)
   */
  reduceTimeRangeStrategy = {
    name: 'reduce_timerange',

    canApply: (request: ApiRequest) => {
      const timeRange = this.detector.detectTimeRange(request);
      return timeRange !== null && timeRange.hours > 4;
    },

    apply: (request: ApiRequest) => {
      const current = this.detector.detectTimeRange(request);
      const reduced = this.reduceTimeRange(current, 0.25); // 25% of original

      return this.updateTimeRange(request, reduced);
    }
  };

  /**
   * Strategy 4: Field Selection (works for REST & GraphQL)
   */
  fieldSelectionStrategy = {
    name: 'select_fields',

    canApply: (request: ApiRequest) => {
      const config = this.getServiceConfig(request.service);
      return config?.essentialFields?.[request.endpoint] !== undefined;
    },

    apply: (request: ApiRequest) => {
      const essentialFields = this.getEssentialFields(request);

      if (request.type === 'graphql') {
        return this.modifyGraphQLQuery(request, essentialFields);
      } else {
        // Add fields parameter to REST request
        return this.addFieldsParameter(request, essentialFields);
      }
    }
  };

  /**
   * Generic parameter update (works across all request formats)
   */
  private updateParameter(
    request: ApiRequest,
    update: { parameter: string; value: any; oldValue?: any }
  ): ApiRequest {
    const cloned = JSON.parse(JSON.stringify(request));

    // Try query params first
    if (cloned.queryParams?.[update.parameter] !== undefined) {
      cloned.queryParams[update.parameter] = update.value;
      return cloned;
    }

    // Try common body paths
    const bodyPaths = [
      update.parameter,
      `page.${update.parameter}`,
      `data.attributes.page.${update.parameter}`,
      `pagination.${update.parameter}`
    ];

    for (const path of bodyPaths) {
      if (this.hasPath(cloned.body, path)) {
        this.setNestedValue(cloned.body, path, update.value);
        return cloned;
      }
    }

    // If not found, add to most appropriate location
    return this.addParameter(cloned, update.parameter, update.value);
  }
}
```

### 3. Smart Truncation (Works for Any Response)

```typescript
class GenericTruncator {
  /**
   * Truncate any response intelligently
   */
  truncate(data: any, maxTokens: number): TruncatedData {
    const type = this.detectDataType(data);

    switch (type) {
      case 'array':
        return this.truncateArray(data, maxTokens);

      case 'object':
        return this.truncateObject(data, maxTokens);

      case 'string':
        return this.truncateString(data, maxTokens);

      default:
        return { data, tokens: this.estimateTokens(data), truncated: false };
    }
  }

  /**
   * Array truncation with intelligent sampling
   */
  private truncateArray(arr: any[], maxTokens: number): TruncatedData {
    if (arr.length === 0) {
      return { data: arr, tokens: 10, truncated: false };
    }

    // Estimate tokens per item
    const sampleItem = arr[0];
    const tokensPerItem = this.estimateTokens(sampleItem);
    const maxItems = Math.floor(maxTokens / tokensPerItem);

    if (arr.length <= maxItems) {
      return {
        data: arr,
        tokens: arr.length * tokensPerItem,
        truncated: false
      };
    }

    // Intelligent sampling: first few + last few + random middle
    const included = this.smartSample(arr, maxItems);

    return {
      data: included,
      tokens: included.length * tokensPerItem,
      truncated: true,
      metadata: {
        totalItems: arr.length,
        includedItems: included.length,
        sampling: 'smart'
      }
    };
  }

  /**
   * Smart sampling strategy
   */
  private smartSample<T>(arr: T[], count: number): T[] {
    if (count >= arr.length) return arr;

    const firstCount = Math.ceil(count * 0.4);   // 40% from start
    const lastCount = Math.ceil(count * 0.2);    // 20% from end
    const randomCount = count - firstCount - lastCount; // 40% random

    const result = [
      ...arr.slice(0, firstCount),                  // First items
      ...this.randomSample(                         // Random middle items
        arr.slice(firstCount, -lastCount),
        randomCount
      ),
      ...arr.slice(-lastCount)                      // Last items
    ];

    return result;
  }

  /**
   * Generate summary of truncated data
   */
  generateSummary(data: any[], included: any[]): Summary {
    return {
      total: data.length,
      included: included.length,

      // Statistics
      statistics: {
        numeric: this.generateNumericStats(data),
        categorical: this.generateCategoricalStats(data)
      },

      // Common patterns
      patterns: this.identifyCommonPatterns(data),

      // Sample data
      samples: {
        first: data.slice(0, 3),
        last: data.slice(-3)
      }
    };
  }

  /**
   * Generic numeric statistics
   */
  private generateNumericStats(data: any[]): Record<string, Stats> {
    const numericFields = this.detectNumericFields(data[0]);
    const stats: Record<string, Stats> = {};

    for (const field of numericFields) {
      const values = data.map(item => this.getNestedValue(item, field))
                        .filter(v => typeof v === 'number');

      if (values.length > 0) {
        stats[field] = {
          min: Math.min(...values),
          max: Math.max(...values),
          avg: values.reduce((a, b) => a + b, 0) / values.length,
          count: values.length
        };
      }
    }

    return stats;
  }

  /**
   * Generic categorical statistics
   */
  private generateCategoricalStats(data: any[]): Record<string, Distribution> {
    const categoricalFields = this.detectCategoricalFields(data[0]);
    const stats: Record<string, Distribution> = {};

    for (const field of categoricalFields) {
      const values = data.map(item => this.getNestedValue(item, field));
      const distribution = this.calculateDistribution(values);

      stats[field] = distribution;
    }

    return stats;
  }
}
```

---

## Configuration-Driven Behavior

### Service Configuration File

```json
{
  "datadog": {
    "pagination": {
      "type": "cursor",
      "limitParam": "data.attributes.page.limit",
      "cursorParam": "data.attributes.page.cursor"
    },
    "timeRange": {
      "fromParam": "data.attributes.filter.from",
      "toParam": "data.attributes.filter.to",
      "format": "relative"
    },
    "aggregationMappings": {
      "/api/v2/spans/events/search": "/api/v2/spans/analytics/aggregate"
    }
  },

  "github": {
    "pagination": {
      "type": "offset",
      "limitParam": "per_page",
      "offsetParam": "page"
    },
    "essentialFields": {
      "/repos/{owner}/{repo}/pulls": ["number", "title", "state", "user.login"]
    }
  },

  "stripe": {
    "pagination": {
      "type": "cursor",
      "limitParam": "limit",
      "cursorParam": "starting_after"
    }
  }
}
```

### How Configuration Is Used

```typescript
class ConfigurableOptimizer {
  optimize(request: ApiRequest): ApiRequest {
    const config = this.loadConfig(request.service);

    // Use config to guide optimization
    if (config.aggregationMappings?.[request.path]) {
      return this.switchToAggregation(request, config);
    }

    if (config.pagination) {
      return this.addPagination(request, config.pagination);
    }

    // Fall back to generic strategies
    return this.applyGenericOptimizations(request);
  }

  private addPagination(
    request: ApiRequest,
    paginationConfig: PaginationConfig
  ): ApiRequest {
    // Config-driven pagination
    const limit = 10;

    if (paginationConfig.type === 'cursor') {
      return this.setNestedValue(
        request,
        paginationConfig.limitParam,
        limit
      );
    }

    if (paginationConfig.type === 'offset') {
      return {
        ...request,
        queryParams: {
          ...request.queryParams,
          [paginationConfig.limitParam]: limit,
          [paginationConfig.offsetParam]: 0
        }
      };
    }

    return request;
  }
}
```

---

## Benefits of This Generic Approach

### 1. **One Implementation, All Services**

```typescript
// DataDog
call_api_smart({ service: 'datadog', ... }) // ✅ Works

// GitHub
call_api_smart({ service: 'github', ... })  // ✅ Works

// Stripe
call_api_smart({ service: 'stripe', ... })  // ✅ Works

// Future service
call_api_smart({ service: 'future-api', ... }) // ✅ Works (with basic config)
```

### 2. **No Service-Specific Code**

```typescript
// ❌ Bad (service-specific)
if (service === 'datadog') {
  // DataDog-specific logic
} else if (service === 'github') {
  // GitHub-specific logic
}

// ✅ Good (generic)
const limit = detector.detectLimit(request); // Works for any service
const optimized = optimizer.reduceLimitStrategy.apply(request);
```

### 3. **Easy to Add New Services**

```typescript
// Just add configuration - no code changes!
{
  "new-api": {
    "pagination": { "type": "cursor", "limitParam": "limit" },
    "estimatedTokensPerItem": 1500
  }
}

// System automatically works with new service
```

### 4. **Learns and Improves**

```typescript
// Every call improves predictions
this.history.record({
  service: 'any-service',
  endpoint: '/any/endpoint',
  parameters: { limit: 10 },
  actualTokens: 15234
});

// Future calls use this data
const estimate = predictor.estimateFromHistory(similarRequest);
// Now more accurate!
```

---

## Conclusion

This generic, configuration-driven approach:

✅ **Solves the root cause** (large responses)
✅ **Works for ANY API** (not just DataDog)
✅ **Requires minimal configuration** (smart defaults)
✅ **Learns and improves** (historical data)
✅ **Easy to maintain** (no service-specific code)
✅ **Future-proof** (new services work automatically)

The system acts as an intelligent middleware layer that makes working with ANY API safer, faster, and more reliable.
