# Enhancement: Universal Response Size Management System
## Generic Solution for Large API Response Handling

**Status:** Proposed
**Target:** omni-api-mcp v2.0
**Scope:** All services (REST, GraphQL, any future protocols)

---

## Problem Statement

### Root Cause
API calls can return responses that exceed token limits, causing:
- Tool execution failures
- Memory exhaustion in clients (VS Code extension)
- Poor user experience
- Cascade failures in multi-call operations

### Current Issues
1. **No response size prediction** before making calls
2. **No automatic response truncation** or pagination
3. **No intelligent fallback strategies** when responses are too large
4. **Service-specific workarounds** instead of generic solutions
5. **No token budget management** across conversation context

### Universal Scope
This affects ALL APIs, not just DataDog:
- **DataDog:** APM spans, logs (seen: 287k tokens)
- **GitHub:** Large PR diffs, commit histories
- **Stripe:** Transaction lists, detailed objects
- **Salesforce:** Large record sets
- **AWS:** CloudWatch logs, S3 listings
- **Any REST API:** Pagination, filtering, large payloads

---

## Solution Architecture

### Core Principles

1. **Service Agnostic:** Works for any REST/GraphQL API
2. **Proactive:** Predict and prevent large responses
3. **Adaptive:** Learn from API behavior
4. **Transparent:** Clear communication to user
5. **Configurable:** Per-service customization when needed

### Architecture Diagram

```
┌─────────────────────────────────────────────────────────────────┐
│                     User Request (MCP Tool Call)                 │
└────────────────────────┬────────────────────────────────────────┘
                         │
                         ▼
┌─────────────────────────────────────────────────────────────────┐
│              Request Analyzer & Size Predictor                   │
│  • Estimate response size based on parameters                   │
│  • Check historical data for similar requests                   │
│  • Apply service-specific heuristics                            │
└────────────────────────┬────────────────────────────────────────┘
                         │
            ┌────────────┴────────────┐
            │                         │
            ▼                         ▼
    Size OK?                     Size Too Large?
            │                         │
            │                         ▼
            │            ┌────────────────────────────┐
            │            │  Request Optimizer         │
            │            │  • Auto-paginate           │
            │            │  • Add filters             │
            │            │  • Reduce limit            │
            │            │  • Suggest aggregation     │
            │            └────────────┬───────────────┘
            │                         │
            └────────────┬────────────┘
                         │
                         ▼
┌─────────────────────────────────────────────────────────────────┐
│                    Execute API Request                           │
└────────────────────────┬────────────────────────────────────────┘
                         │
                         ▼
┌─────────────────────────────────────────────────────────────────┐
│              Response Size Monitor & Handler                     │
│  • Measure actual response size                                 │
│  • Truncate if needed                                           │
│  • Store metadata for learning                                  │
│  • Provide continuation options                                 │
└────────────────────────┬────────────────────────────────────────┘
                         │
                         ▼
┌─────────────────────────────────────────────────────────────────┐
│              Return Optimized Response                           │
│  • Data (truncated if necessary)                                │
│  • Metadata (size, truncation info)                             │
│  • Suggestions (how to refine query)                            │
│  • Continuation (pagination cursor)                             │
└─────────────────────────────────────────────────────────────────┘
```

---

## Implementation Components

### 1. Response Size Predictor

**Purpose:** Estimate response size BEFORE making the call

```typescript
interface SizeEstimate {
  estimatedTokens: number;
  confidence: 'high' | 'medium' | 'low';
  factors: {
    parameterBased: number;      // Based on limit, pageSize, etc.
    historicalBased: number;      // Based on past similar calls
    heuristicBased: number;       // Service-specific patterns
  };
  recommendation: 'proceed' | 'optimize' | 'abort';
}

class ResponseSizePredictor {
  /**
   * Generic estimation based on request parameters
   */
  estimateSize(request: ApiRequest): SizeEstimate {
    const factors = {
      parameterBased: this.estimateFromParameters(request),
      historicalBased: this.estimateFromHistory(request),
      heuristicBased: this.estimateFromHeuristics(request)
    };

    const estimated = this.weightedAverage(factors);

    return {
      estimatedTokens: estimated,
      confidence: this.calculateConfidence(factors),
      factors,
      recommendation: this.getRecommendation(estimated)
    };
  }

  /**
   * Estimate based on request parameters (generic)
   */
  private estimateFromParameters(request: ApiRequest): number {
    let estimate = 1000; // Base overhead

    // Check limit/page size parameters (common across all APIs)
    const limitParams = [
      'limit', 'pageSize', 'per_page', 'count', 'maxResults', 'top'
    ];

    for (const param of limitParams) {
      const value = this.getParamValue(request, param);
      if (value) {
        // Heuristic: each item ~2000 tokens on average
        estimate += value * 2000;
      }
    }

    // Check time range parameters (common in observability/logging APIs)
    const timeRange = this.getTimeRange(request);
    if (timeRange) {
      const hours = timeRange.hours;
      // Longer time ranges = more data
      estimate *= Math.log10(hours + 1) + 1;
    }

    // Check for aggregation vs detail queries
    if (this.isAggregationQuery(request)) {
      estimate *= 0.1; // Aggregations are much smaller
    }

    // Check for field selection (GraphQL, REST with fields param)
    const selectedFields = this.getSelectedFields(request);
    if (selectedFields) {
      const ratio = selectedFields.length / this.getTotalFields(request.endpoint);
      estimate *= ratio;
    }

    return Math.floor(estimate);
  }

  /**
   * Estimate based on historical similar requests
   */
  private estimateFromHistory(request: ApiRequest): number {
    const history = this.queryHistory({
      service: request.service,
      endpoint: request.endpoint,
      method: request.method,
      similarParams: true
    });

    if (history.length === 0) return 0;

    // Calculate average and consider variance
    const sizes = history.map(h => h.responseTokens);
    const avg = sizes.reduce((a, b) => a + b, 0) / sizes.length;
    const variance = this.calculateVariance(sizes);

    // Add safety margin based on variance
    return Math.floor(avg + (variance * 0.5));
  }

  /**
   * Service-specific heuristics
   */
  private estimateFromHeuristics(request: ApiRequest): number {
    const serviceHeuristics = {
      datadog: this.datadogHeuristics,
      github: this.githubHeuristics,
      stripe: this.stripeHeuristics,
      // ... extensible for all services
    };

    const heuristic = serviceHeuristics[request.service];
    return heuristic ? heuristic(request) : 0;
  }

  /**
   * DataDog-specific heuristics (example)
   */
  private datadogHeuristics(request: ApiRequest): number {
    if (request.path.includes('/spans/events/search')) {
      const limit = request.body?.data?.attributes?.page?.limit || 25;
      // Each span is approximately 2500 tokens
      return limit * 2500;
    }
    if (request.path.includes('/spans/analytics/aggregate')) {
      const groupBy = request.body?.data?.attributes?.group_by || [];
      // Aggregations are much smaller
      return groupBy.length * 500;
    }
    return 5000; // Default estimate
  }

  /**
   * GitHub-specific heuristics (example)
   */
  private githubHeuristics(request: ApiRequest): number {
    if (request.path.includes('/pulls') && request.path.includes('/files')) {
      const perPage = request.queryParams?.per_page || 30;
      // PR file diffs can be very large
      return perPage * 5000;
    }
    if (request.path.includes('/commits')) {
      const perPage = request.queryParams?.per_page || 30;
      return perPage * 1000;
    }
    return 3000;
  }
}
```

### 2. Request Optimizer

**Purpose:** Automatically optimize requests that are predicted to be too large

```typescript
interface OptimizationStrategy {
  name: string;
  description: string;
  apply: (request: ApiRequest) => ApiRequest;
  estimatedReduction: number; // Percentage
}

class RequestOptimizer {
  private strategies: OptimizationStrategy[] = [
    {
      name: 'reduce_limit',
      description: 'Reduce the number of items requested',
      apply: (req) => this.reduceLimitParameter(req),
      estimatedReduction: 50
    },
    {
      name: 'add_pagination',
      description: 'Break into multiple smaller requests',
      apply: (req) => this.addPagination(req),
      estimatedReduction: 80
    },
    {
      name: 'add_filters',
      description: 'Add filters to narrow results',
      apply: (req) => this.suggestFilters(req),
      estimatedReduction: 70
    },
    {
      name: 'use_aggregation',
      description: 'Switch to aggregation endpoint if available',
      apply: (req) => this.switchToAggregation(req),
      estimatedReduction: 90
    },
    {
      name: 'select_fields',
      description: 'Request only necessary fields',
      apply: (req) => this.selectFields(req),
      estimatedReduction: 40
    },
    {
      name: 'reduce_timerange',
      description: 'Reduce time window for time-based queries',
      apply: (req) => this.reduceTimeRange(req),
      estimatedReduction: 60
    }
  ];

  /**
   * Optimize request to reduce response size
   */
  optimize(
    request: ApiRequest,
    estimate: SizeEstimate,
    maxTokens: number = 25000
  ): OptimizationResult {
    if (estimate.estimatedTokens <= maxTokens) {
      return { optimized: false, request };
    }

    const applicableStrategies = this.getApplicableStrategies(request);
    const appliedStrategies: string[] = [];
    let optimizedRequest = { ...request };

    for (const strategy of applicableStrategies) {
      const before = this.predictor.estimateSize(optimizedRequest);
      optimizedRequest = strategy.apply(optimizedRequest);
      const after = this.predictor.estimateSize(optimizedRequest);

      appliedStrategies.push(strategy.name);

      if (after.estimatedTokens <= maxTokens) {
        break; // Success!
      }
    }

    return {
      optimized: true,
      request: optimizedRequest,
      strategies: appliedStrategies,
      before: estimate.estimatedTokens,
      after: this.predictor.estimateSize(optimizedRequest).estimatedTokens,
      message: this.generateOptimizationMessage(appliedStrategies)
    };
  }

  /**
   * Generic limit reduction (works for most APIs)
   */
  private reduceLimitParameter(request: ApiRequest): ApiRequest {
    const limitParams = ['limit', 'pageSize', 'per_page', 'count', 'maxResults', 'top'];

    for (const param of limitParams) {
      const current = this.getParamValue(request, param);
      if (current && current > 10) {
        return this.setParamValue(request, param, 10);
      }
    }

    return request;
  }

  /**
   * Generic field selection (REST, GraphQL)
   */
  private selectFields(request: ApiRequest): ApiRequest {
    const service = this.getServiceConfig(request.service);
    const essentialFields = service?.essentialFields?.[request.endpoint];

    if (essentialFields) {
      if (request.type === 'graphql') {
        // Modify GraphQL query to select only essential fields
        return this.modifyGraphQLFields(request, essentialFields);
      } else {
        // Add fields parameter to REST request
        return this.setParamValue(request, 'fields', essentialFields.join(','));
      }
    }

    return request;
  }

  /**
   * Switch to aggregation endpoint (service-specific mapping)
   */
  private switchToAggregation(request: ApiRequest): ApiRequest {
    const aggregationMappings = {
      datadog: {
        '/api/v2/spans/events/search': '/api/v2/spans/analytics/aggregate',
        '/api/v2/logs/events/search': '/api/v2/logs/analytics/aggregate'
      },
      // Other services can define their own mappings
    };

    const mapping = aggregationMappings[request.service]?.[request.path];
    if (mapping) {
      return {
        ...request,
        path: mapping,
        body: this.convertToAggregationQuery(request.body)
      };
    }

    return request;
  }

  /**
   * Reduce time range for time-based queries
   */
  private reduceTimeRange(request: ApiRequest): ApiRequest {
    const timeRange = this.getTimeRange(request);
    if (!timeRange) return request;

    // Reduce to 25% of original range, minimum 1 hour
    const newHours = Math.max(1, Math.floor(timeRange.hours * 0.25));
    return this.setTimeRange(request, newHours);
  }
}
```

### 3. Response Size Monitor

**Purpose:** Handle responses that are too large despite optimization

```typescript
class ResponseSizeMonitor {
  private maxTokens = 25000;
  private warningThreshold = 20000;

  /**
   * Monitor and handle response size
   */
  async handleResponse(
    response: ApiResponse,
    request: ApiRequest
  ): Promise<ManagedResponse> {
    const tokens = this.estimateTokens(response);

    // Log for future predictions
    this.logResponseSize({
      service: request.service,
      endpoint: request.endpoint,
      parameters: request.parameters,
      responseTokens: tokens
    });

    // Handle based on size
    if (tokens <= this.maxTokens) {
      return this.createSuccessResponse(response, tokens);
    }

    if (tokens <= this.maxTokens * 2) {
      // Moderate oversize - truncate with summary
      return this.createTruncatedResponse(response, tokens);
    }

    // Severe oversize - provide only metadata
    return this.createMetadataOnlyResponse(response, tokens);
  }

  /**
   * Create truncated response with continuation options
   */
  private createTruncatedResponse(
    response: ApiResponse,
    tokens: number
  ): ManagedResponse {
    const truncated = this.truncateData(response.data, this.maxTokens);
    const summary = this.generateSummary(response.data);

    return {
      success: true,
      statusCode: response.statusCode,
      data: truncated.data,
      summary,
      metadata: {
        totalTokens: tokens,
        includedTokens: truncated.tokens,
        truncated: true,
        totalItems: this.countItems(response.data),
        includedItems: truncated.count,
        reason: 'Response size exceeded limit'
      },
      continuation: {
        hasMore: true,
        nextCursor: truncated.cursor,
        suggestions: this.getSuggestions(response, tokens)
      },
      headers: response.headers
    };
  }

  /**
   * Smart truncation strategies
   */
  private truncateData(data: any, maxTokens: number): TruncatedData {
    // Strategy 1: Array truncation (most common)
    if (Array.isArray(data)) {
      return this.truncateArray(data, maxTokens);
    }

    // Strategy 2: Object field selection
    if (typeof data === 'object' && data !== null) {
      return this.truncateObject(data, maxTokens);
    }

    // Strategy 3: String truncation
    if (typeof data === 'string') {
      return this.truncateString(data, maxTokens);
    }

    return { data, tokens: this.estimateTokens(data), count: 1 };
  }

  /**
   * Generate intelligent summary of truncated data
   */
  private generateSummary(data: any): Summary {
    if (Array.isArray(data)) {
      return {
        type: 'array',
        totalCount: data.length,
        sampleItems: data.slice(0, 3),
        statistics: this.generateStatistics(data),
        commonPatterns: this.identifyPatterns(data)
      };
    }

    return {
      type: typeof data,
      summary: this.createTextSummary(data)
    };
  }

  /**
   * Generate helpful suggestions for refining query
   */
  private getSuggestions(response: ApiResponse, tokens: number): Suggestion[] {
    const suggestions: Suggestion[] = [];

    // Suggest pagination
    if (this.supportsPagination(response)) {
      suggestions.push({
        type: 'pagination',
        description: 'Use pagination to retrieve data in smaller chunks',
        example: this.generatePaginationExample(response)
      });
    }

    // Suggest filtering
    const filters = this.detectAvailableFilters(response);
    if (filters.length > 0) {
      suggestions.push({
        type: 'filtering',
        description: 'Add filters to narrow down results',
        availableFilters: filters,
        example: this.generateFilterExample(filters)
      });
    }

    // Suggest aggregation
    if (this.hasAggregationAlternative(response)) {
      suggestions.push({
        type: 'aggregation',
        description: 'Use aggregation to get summary statistics instead of raw data',
        example: this.generateAggregationExample(response)
      });
    }

    // Suggest field selection
    suggestions.push({
      type: 'field_selection',
      description: 'Select only the fields you need',
      availableFields: this.extractFieldNames(response.data),
      example: 'Add fields=id,name,status to your request'
    });

    return suggestions;
  }
}
```

### 4. Token Budget Manager

**Purpose:** Manage total context size across multiple API calls

```typescript
class TokenBudgetManager {
  private budget = {
    total: 150000,           // Total conversation budget
    perResponse: 25000,      // Max per single response
    warning: 100000,         // Warning threshold
    reserved: 20000          // Reserved for system/user messages
  };

  private usage = {
    conversation: 0,
    responses: [] as ResponseRecord[]
  };

  /**
   * Check if request can proceed within budget
   */
  canProceed(estimatedTokens: number): BudgetCheck {
    const available = this.budget.total - this.usage.conversation - this.budget.reserved;
    const wouldExceed = this.usage.conversation + estimatedTokens > this.budget.warning;

    return {
      allowed: estimatedTokens <= available,
      available,
      estimated: estimatedTokens,
      wouldExceedWarning: wouldExceed,
      recommendation: this.getBudgetRecommendation(estimatedTokens, available)
    };
  }

  /**
   * Update budget after response
   */
  recordResponse(tokens: number, metadata: ResponseMetadata): void {
    this.usage.conversation += tokens;
    this.usage.responses.push({
      timestamp: Date.now(),
      tokens,
      service: metadata.service,
      endpoint: metadata.endpoint,
      truncated: metadata.truncated
    });

    // Trigger cleanup if approaching limit
    if (this.usage.conversation > this.budget.warning) {
      this.suggestCleanup();
    }
  }

  /**
   * Suggest cleanup strategies when budget is tight
   */
  private suggestCleanup(): void {
    const suggestions = [
      'Consider summarizing earlier responses',
      'Archive old API responses to free up context',
      'Use aggregation instead of detailed queries',
      'Split investigation into multiple focused sessions'
    ];

    this.emit('budget-warning', {
      usage: this.usage.conversation,
      budget: this.budget.total,
      suggestions
    });
  }
}
```

### 5. Configuration System

**Purpose:** Service-specific and global configuration

```typescript
interface ServiceConfig {
  // Response size configuration
  responseSize: {
    defaultLimit: number;
    maxLimit: number;
    estimatedTokensPerItem: number;
  };

  // Pagination configuration
  pagination: {
    supportsOffsetBased: boolean;
    supportsCursorBased: boolean;
    limitParameter: string;      // e.g., 'limit', 'per_page', 'pageSize'
    offsetParameter?: string;
    cursorParameter?: string;
  };

  // Aggregation endpoints mapping
  aggregation?: {
    [detailEndpoint: string]: string; // Map to aggregation alternative
  };

  // Essential fields for field selection
  essentialFields?: {
    [endpoint: string]: string[];
  };

  // Time range parameters
  timeRange?: {
    fromParameter: string;
    toParameter: string;
    format: 'unix_ms' | 'unix_s' | 'iso8601' | 'relative';
  };
}

// Configuration file: config/service-response-limits.json
{
  "global": {
    "maxTokensPerResponse": 25000,
    "warningThreshold": 20000,
    "defaultLimit": 10,
    "enableAutoOptimization": true
  },

  "services": {
    "datadog": {
      "responseSize": {
        "defaultLimit": 10,
        "maxLimit": 100,
        "estimatedTokensPerItem": 2500
      },
      "pagination": {
        "supportsOffsetBased": false,
        "supportsCursorBased": true,
        "limitParameter": "page.limit",
        "cursorParameter": "page.cursor"
      },
      "aggregation": {
        "/api/v2/spans/events/search": "/api/v2/spans/analytics/aggregate",
        "/api/v2/logs/events/search": "/api/v2/logs/analytics/aggregate"
      },
      "essentialFields": {
        "/api/v2/spans/events/search": ["service", "resource_name", "http.status_code", "duration"]
      },
      "timeRange": {
        "fromParameter": "filter.from",
        "toParameter": "filter.to",
        "format": "relative"
      }
    },

    "github": {
      "responseSize": {
        "defaultLimit": 30,
        "maxLimit": 100,
        "estimatedTokensPerItem": 1500
      },
      "pagination": {
        "supportsOffsetBased": true,
        "supportsCursorBased": false,
        "limitParameter": "per_page",
        "offsetParameter": "page"
      },
      "essentialFields": {
        "/repos/{owner}/{repo}/pulls": ["number", "title", "state", "created_at"]
      }
    },

    "stripe": {
      "responseSize": {
        "defaultLimit": 10,
        "maxLimit": 100,
        "estimatedTokensPerItem": 2000
      },
      "pagination": {
        "supportsOffsetBased": false,
        "supportsCursorBased": true,
        "limitParameter": "limit",
        "cursorParameter": "starting_after"
      }
    }
  }
}
```

---

## Enhanced Tool Interface

### New MCP Tool: `call_api_smart`

```typescript
/**
 * Enhanced API calling with automatic size management
 */
interface CallApiSmartParams {
  service: string;
  method: string;
  path: string;

  // Standard parameters
  queryParams?: Record<string, any>;
  body?: any;
  headers?: Record<string, string>;

  // Size management parameters
  sizeManagement?: {
    maxTokens?: number;           // Override default max
    autoOptimize?: boolean;       // Enable/disable auto-optimization
    preferAggregation?: boolean;  // Prefer aggregation over details
    truncateStrategy?: 'smart' | 'simple' | 'none';
  };

  // Pagination parameters
  pagination?: {
    enabled: boolean;
    strategy?: 'auto' | 'manual';
    itemsPerPage?: number;
  };
}

interface CallApiSmartResponse {
  success: boolean;
  statusCode: number;
  data: any;

  // Size information
  sizeInfo: {
    estimatedTokens: number;
    actualTokens: number;
    optimized: boolean;
    truncated: boolean;
  };

  // Optimization details
  optimization?: {
    applied: boolean;
    strategies: string[];
    originalEstimate: number;
    optimizedEstimate: number;
    message: string;
  };

  // Truncation details
  truncation?: {
    totalItems: number;
    includedItems: number;
    summary: any;
  };

  // Continuation
  continuation?: {
    hasMore: boolean;
    nextCursor?: string;
    nextRequest?: ApiRequest;
    suggestions: Suggestion[];
  };

  // Standard fields
  headers: Record<string, string>;
  requestDetails: RequestDetails;
}
```

### Usage Examples

```typescript
// Example 1: Automatic optimization
const result = await call_api_smart({
  service: 'datadog',
  method: 'POST',
  path: '/api/v2/spans/events/search',
  body: {
    filter: {
      query: 'service:my-service',
      from: 'now-4h',
      to: 'now'
    },
    page: { limit: 100 } // Will be auto-reduced if needed
  },
  sizeManagement: {
    autoOptimize: true,
    preferAggregation: true
  }
});

// Result includes optimization details
if (result.optimization?.applied) {
  console.log(`Applied: ${result.optimization.strategies.join(', ')}`);
  console.log(`Reduced from ${result.optimization.originalEstimate} to ${result.optimization.optimizedEstimate} tokens`);
}

// Example 2: Smart truncation with suggestions
const result = await call_api_smart({
  service: 'github',
  method: 'GET',
  path: '/repos/owner/repo/pulls',
  queryParams: { state: 'all', per_page: 100 }
});

if (result.truncation) {
  console.log(`Showing ${result.truncation.includedItems} of ${result.truncation.totalItems} items`);

  // Get suggestions for refinement
  result.continuation?.suggestions.forEach(s => {
    console.log(`Suggestion: ${s.description}`);
    console.log(`Example: ${s.example}`);
  });
}

// Example 3: Pagination
const result = await call_api_smart({
  service: 'stripe',
  method: 'GET',
  path: '/v1/charges',
  pagination: {
    enabled: true,
    strategy: 'auto',
    itemsPerPage: 10
  }
});

// Continue to next page
if (result.continuation?.hasMore) {
  const nextResult = await call_api_smart(result.continuation.nextRequest);
}
```

---

## Integration with Existing Tools

### Backward Compatibility

```typescript
// Existing tool still works
await call_rest_api({
  service: 'datadog',
  method: 'POST',
  path: '/api/v2/spans/events/search',
  body: { /* ... */ }
});

// But internally uses new system
class RestApiTool {
  async execute(params: CallRestApiParams): Promise<ApiResponse> {
    // Use smart API with default settings
    return this.smartApi.call({
      ...params,
      sizeManagement: {
        autoOptimize: true, // Enable by default
        maxTokens: 25000
      }
    });
  }
}
```

### Progressive Enhancement

```typescript
// Phase 1: Add warnings
if (estimatedSize > maxTokens) {
  return {
    success: false,
    warning: 'Response may be too large',
    estimatedTokens: estimatedSize,
    suggestions: [/* ... */]
  };
}

// Phase 2: Add auto-optimization (opt-in)
if (config.autoOptimize && estimatedSize > maxTokens) {
  request = optimizer.optimize(request);
}

// Phase 3: Make auto-optimization default
// Users can opt-out if needed
```

---

## Monitoring & Analytics

### Track Optimization Effectiveness

```typescript
interface OptimizationMetrics {
  totalRequests: number;
  optimizationsApplied: number;
  strategiesUsed: Record<string, number>;
  avgSizeReduction: number;
  successRate: number;

  // Per service
  byService: Record<string, {
    requests: number;
    optimizations: number;
    avgReduction: number;
  }>;
}

// Collect metrics
this.metrics.record({
  service: 'datadog',
  optimized: true,
  strategy: 'reduce_limit',
  before: 50000,
  after: 10000,
  success: true
});

// Generate reports
const report = this.metrics.generateReport();
// {
//   totalRequests: 1000,
//   optimizationsApplied: 450,
//   avgSizeReduction: 65%,
//   successRate: 98%,
//   mostEffectiveStrategy: 'use_aggregation'
// }
```

---

## Benefits

### Generic & Reusable
✅ Works for ANY API (REST, GraphQL, etc.)
✅ No service-specific code in core logic
✅ Extensible via configuration

### Proactive
✅ Prevents problems before they occur
✅ Estimates size before making calls
✅ Auto-optimizes when needed

### Intelligent
✅ Learns from historical data
✅ Applies appropriate strategies
✅ Provides actionable suggestions

### User-Friendly
✅ Transparent about what's happening
✅ Clear suggestions for improvement
✅ Continuation options when truncated

### Performance
✅ Reduces wasted API calls
✅ Minimizes token usage
✅ Prevents crashes

---

## Implementation Roadmap

### Phase 1: Foundation (2 weeks)
- [ ] Implement ResponseSizePredictor (generic)
- [ ] Create historical data storage
- [ ] Add basic parameter-based estimation
- [ ] Unit tests for core logic

### Phase 2: Optimization (2 weeks)
- [ ] Implement RequestOptimizer
- [ ] Add generic optimization strategies
- [ ] Create service configuration system
- [ ] Integration tests

### Phase 3: Monitoring (1 week)
- [ ] Implement ResponseSizeMonitor
- [ ] Add truncation logic
- [ ] Create summary generation
- [ ] Add suggestions engine

### Phase 4: Integration (1 week)
- [ ] Update existing tools to use new system
- [ ] Add `call_api_smart` tool
- [ ] Update documentation
- [ ] Migration guide

### Phase 5: Service Configs (1 week)
- [ ] Create configurations for top 10 services
- [ ] Test with real API calls
- [ ] Tune heuristics
- [ ] Performance optimization

### Phase 6: Analytics (1 week)
- [ ] Add metrics collection
- [ ] Create reporting dashboard
- [ ] Set up monitoring alerts
- [ ] Documentation

**Total Estimated Time:** 8 weeks

---

## Success Metrics

### Technical Metrics
- [ ] 95%+ of API calls succeed on first try
- [ ] Average response size < 20k tokens
- [ ] <5% of responses need truncation
- [ ] Historical prediction accuracy > 80%

### User Experience Metrics
- [ ] Zero crashes due to large responses
- [ ] 50%+ reduction in manual query refinement
- [ ] Positive user feedback on suggestions
- [ ] Faster investigation workflows

### Performance Metrics
- [ ] <100ms overhead per request
- [ ] <10MB memory for historical data
- [ ] Sub-second optimization decisions

---

## Conclusion

This generic, service-agnostic enhancement addresses the **root cause** of large response issues:

1. **Predict** size before calling
2. **Optimize** requests automatically
3. **Handle** large responses gracefully
4. **Learn** from history
5. **Suggest** better approaches

The system works for **any API** without service-specific code in the core logic, using configuration for customization. This makes it maintainable, extensible, and future-proof.

---

## Appendix: Configuration Examples

See `/config/service-response-limits.json` for complete service configurations.

**Next Steps:**
1. Review and approve design
2. Create detailed technical spec
3. Begin Phase 1 implementation
4. Set up testing framework
