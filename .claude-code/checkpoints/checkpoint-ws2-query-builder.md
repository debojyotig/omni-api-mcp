# Checkpoint WS2: Query Builder Intelligence

**Project**: omni-api-mcp
**Duration**: 2 weeks
**Priority**: Critical Path
**Dependencies**: WS1 (Dataset Discovery)

## Overview

Implement intelligent query builder that translates natural language investigation intents into service-specific API queries. The query builder leverages LLM (via omni-agent) to understand user intent and converts it to the appropriate API call format.

## Goals

1. Create `build_query` MCP tool for intent-to-query translation
2. Implement service-specific query templates
3. Add intent parser using LLM knowledge
4. Support multi-service query planning
5. Enable query validation and error handling

## Tasks

### Task 1: Create `build_query` Tool

**File**: `src/tools/query-builder/build-query.ts` (new)

**Implementation**:
```typescript
interface QueryBuildRequest {
  intent: string                    // "Find all 500 errors in production API"
  targetService?: string            // "datadog" (optional, auto-detect if not provided)
  context?: {
    timeRange?: string              // "last 24 hours"
    environment?: string            // "production"
    filters?: Record<string, any>
  }
}

interface QueryBuildResponse {
  service: string                   // "datadog"
  queryType: 'rest' | 'graphql'

  // REST query
  restQuery?: {
    method: string                  // "GET"
    path: string                    // "/api/v1/query"
    queryParams: Record<string, any>
    body?: any
  }

  // GraphQL query
  graphqlQuery?: {
    query: string
    variables?: Record<string, any>
  }

  // Metadata
  confidence: number                // 0-1 (how confident the query is correct)
  explanation: string               // "This query searches for HTTP 500 errors..."
  alternatives?: QueryBuildResponse[]  // Alternative interpretations
}

export const build_query_tool = {
  name: 'build_query',
  description: 'Build service-specific query from natural language intent',
  inputSchema: {
    type: 'object',
    properties: {
      intent: {
        type: 'string',
        description: 'Natural language description of what to query'
      },
      targetService: {
        type: 'string',
        description: 'Optional: Target service ID (auto-detected if not provided)'
      },
      context: {
        type: 'object',
        description: 'Optional: Additional context (time range, environment, filters)'
      }
    },
    required: ['intent']
  }
}
```

**Acceptance Criteria**:
- [ ] Tool translates natural language to service queries
- [ ] Supports DataDog, GitHub, Stripe, and other configured services
- [ ] Auto-detects target service from intent (>80% accuracy)
- [ ] Returns confidence score for each query
- [ ] Suggests alternatives for ambiguous intents

### Task 2: Implement Intent Parser

**File**: `src/query-builder/intent-parser.ts` (new)

**Purpose**: Parse natural language intent to extract key components

**Implementation**:
```typescript
interface ParsedIntent {
  action: 'search' | 'aggregate' | 'filter' | 'count' | 'list'
  entity: string                    // "errors", "traces", "commits", "issues"
  filters: {
    field: string                   // "http.status_code"
    operator: 'eq' | 'gt' | 'lt' | 'contains' | 'matches'
    value: any
  }[]
  timeRange?: {
    start: string
    end: string
    relative?: string               // "last 24 hours"
  }
  aggregation?: {
    function: 'count' | 'sum' | 'avg' | 'max' | 'min'
    field?: string
    groupBy?: string[]
  }
  sort?: {
    field: string
    order: 'asc' | 'desc'
  }
  limit?: number
}

export class IntentParser {
  /**
   * Parse natural language intent
   * Uses keyword extraction + pattern matching
   */
  parse(intent: string, context?: any): ParsedIntent {
    // Extract key components
    const action = this.extractAction(intent)
    const entity = this.extractEntity(intent)
    const filters = this.extractFilters(intent)
    const timeRange = this.extractTimeRange(intent, context)
    const aggregation = this.extractAggregation(intent)

    return {
      action,
      entity,
      filters,
      timeRange,
      aggregation,
      sort: this.extractSort(intent),
      limit: this.extractLimit(intent)
    }
  }

  private extractAction(intent: string): ParsedIntent['action'] {
    const intentLower = intent.toLowerCase()

    if (/\b(count|how many)\b/.test(intentLower)) return 'count'
    if (/\b(aggregate|sum|average)\b/.test(intentLower)) return 'aggregate'
    if (/\b(filter|where|with)\b/.test(intentLower)) return 'filter'
    if (/\b(find|search|get|show)\b/.test(intentLower)) return 'search'
    if (/\b(list|all)\b/.test(intentLower)) return 'list'

    return 'search'  // Default
  }

  private extractEntity(intent: string): string {
    const intentLower = intent.toLowerCase()

    // Common entities by service
    const entities = [
      'error', 'trace', 'span', 'metric', 'log',      // DataDog
      'commit', 'issue', 'pr', 'pull request', 'repo', // GitHub
      'charge', 'customer', 'invoice', 'subscription'  // Stripe
    ]

    for (const entity of entities) {
      if (intentLower.includes(entity)) {
        return entity
      }
    }

    return 'event'  // Default generic entity
  }

  private extractFilters(intent: string): ParsedIntent['filters'] {
    const filters: ParsedIntent['filters'] = []

    // Extract HTTP status codes (e.g., "500 errors")
    const statusMatch = intent.match(/\b([45]\d{2})\s+errors?\b/i)
    if (statusMatch) {
      filters.push({
        field: 'http.status_code',
        operator: 'eq',
        value: parseInt(statusMatch[1])
      })
    }

    // Extract service name (e.g., "in production API")
    const serviceMatch = intent.match(/\b(?:in|for)\s+(\w+)\s+(?:api|service)/i)
    if (serviceMatch) {
      filters.push({
        field: 'service',
        operator: 'eq',
        value: serviceMatch[1].toLowerCase()
      })
    }

    // Extract environment (e.g., "in production")
    const envMatch = intent.match(/\b(?:in|on)\s+(production|staging|dev|test)/i)
    if (envMatch) {
      filters.push({
        field: 'env',
        operator: 'eq',
        value: envMatch[1].toLowerCase()
      })
    }

    return filters
  }

  private extractTimeRange(intent: string, context?: any): ParsedIntent['timeRange'] | undefined {
    const intentLower = intent.toLowerCase()

    // Relative time ranges
    const relativePatterns = [
      { pattern: /last\s+(\d+)\s+hours?/, unit: 'hours' },
      { pattern: /last\s+(\d+)\s+days?/, unit: 'days' },
      { pattern: /last\s+(\d+)\s+weeks?/, unit: 'weeks' },
      { pattern: /past\s+(\d+)\s+hours?/, unit: 'hours' },
      { pattern: /past\s+(\d+)\s+days?/, unit: 'days' }
    ]

    for (const { pattern, unit } of relativePatterns) {
      const match = intentLower.match(pattern)
      if (match) {
        const value = parseInt(match[1])
        return {
          start: this.calculateRelativeTime(value, unit),
          end: new Date().toISOString(),
          relative: `last ${value} ${unit}`
        }
      }
    }

    // Use context time range if provided
    if (context?.timeRange) {
      return context.timeRange
    }

    // Default: last 24 hours
    return {
      start: this.calculateRelativeTime(24, 'hours'),
      end: new Date().toISOString(),
      relative: 'last 24 hours'
    }
  }

  private calculateRelativeTime(value: number, unit: string): string {
    const now = new Date()
    const ms = value * (unit === 'hours' ? 3600000 : unit === 'days' ? 86400000 : 604800000)
    return new Date(now.getTime() - ms).toISOString()
  }

  private extractAggregation(intent: string): ParsedIntent['aggregation'] | undefined {
    const intentLower = intent.toLowerCase()

    if (/\bcount\b/.test(intentLower)) {
      return { function: 'count' }
    }

    if (/\baverage|avg\b/.test(intentLower)) {
      return { function: 'avg' }
    }

    if (/\bsum|total\b/.test(intentLower)) {
      return { function: 'sum' }
    }

    return undefined
  }

  private extractSort(intent: string): ParsedIntent['sort'] | undefined {
    // Not implemented in MVP
    return undefined
  }

  private extractLimit(intent: string): number | undefined {
    const match = intent.match(/\b(?:top|first|limit)\s+(\d+)\b/i)
    return match ? parseInt(match[1]) : undefined
  }
}
```

**Acceptance Criteria**:
- [ ] Parser extracts action, entity, filters, time range
- [ ] Parser handles common patterns (>20 patterns)
- [ ] Parser works with DataDog, GitHub, Stripe queries
- [ ] Fallback to defaults when parsing fails
- [ ] Parse accuracy > 80% on test cases

### Task 3: Implement Service-Specific Templates

**File**: `src/query-builder/templates/datadog-templates.ts` (new)

**Purpose**: Pre-defined query templates for DataDog service

**Implementation**:
```typescript
export const DataDogTemplates = {
  /**
   * Error monitoring queries
   */
  errorMonitoring: {
    http500Errors: (filters: any) => ({
      method: 'GET',
      path: '/api/v1/query',
      queryParams: {
        query: `service:${filters.service} env:${filters.env} @http.status_code:>=500`,
        from: filters.timeRange.start,
        to: filters.timeRange.end
      }
    }),

    allErrors: (filters: any) => ({
      method: 'GET',
      path: '/api/v1/query',
      queryParams: {
        query: `service:${filters.service} env:${filters.env} status:error`,
        from: filters.timeRange.start,
        to: filters.timeRange.end
      }
    })
  },

  /**
   * Performance monitoring queries
   */
  performance: {
    slowRequests: (filters: any, threshold = 1000) => ({
      method: 'GET',
      path: '/api/v1/query',
      queryParams: {
        query: `service:${filters.service} @duration:>${threshold}`,
        from: filters.timeRange.start,
        to: filters.timeRange.end
      }
    }),

    averageLatency: (filters: any) => ({
      method: 'GET',
      path: '/api/v1/query',
      queryParams: {
        query: `avg:trace.servlet.request.duration{service:${filters.service}}`,
        from: filters.timeRange.start,
        to: filters.timeRange.end
      }
    })
  },

  /**
   * Log aggregation queries
   */
  logs: {
    errorLogs: (filters: any) => ({
      method: 'GET',
      path: '/api/v1/logs/queries/list',
      queryParams: {
        query: `service:${filters.service} status:error`,
        from: filters.timeRange.start,
        to: filters.timeRange.end,
        sort: 'desc'
      }
    })
  }
}
```

**Similar Templates for**:
- GitHub: `src/query-builder/templates/github-templates.ts`
- Stripe: `src/query-builder/templates/stripe-templates.ts`

**Acceptance Criteria**:
- [ ] DataDog templates cover 10+ common query patterns
- [ ] GitHub templates cover repo/issue/PR queries
- [ ] Stripe templates cover payment/customer queries
- [ ] Templates parameterized (accept filters, time range)
- [ ] Each template tested with real API

### Task 4: Implement Query Builder Core

**File**: `src/query-builder/query-builder.ts` (new)

**Purpose**: Main query builder orchestrator

**Implementation**:
```typescript
export class QueryBuilder {
  private intentParser: IntentParser
  private templates: Map<string, any>  // service -> templates
  private serviceCatalog: ServiceCatalog

  constructor() {
    this.intentParser = new IntentParser()
    this.templates = new Map([
      ['datadog', DataDogTemplates],
      ['github', GitHubTemplates],
      ['stripe', StripeTemplates]
    ])
  }

  /**
   * Build query from natural language intent
   */
  async buildQuery(request: QueryBuildRequest): Promise<QueryBuildResponse> {
    // Step 1: Parse intent
    const parsedIntent = this.intentParser.parse(request.intent, request.context)

    // Step 2: Detect target service (if not provided)
    const targetService = request.targetService || await this.detectService(parsedIntent)

    // Step 3: Get service capabilities
    const dataset = await this.serviceCatalog.getDataset(targetService)
    if (!dataset) {
      throw new Error(`Service not found: ${targetService}`)
    }

    // Step 4: Match template or build custom query
    const query = this.matchTemplate(targetService, parsedIntent) ||
                  this.buildCustomQuery(targetService, parsedIntent, dataset)

    // Step 5: Validate query
    const validation = this.validateQuery(query, dataset)

    return {
      service: targetService,
      queryType: dataset.type,
      restQuery: dataset.type === 'rest' ? query : undefined,
      graphqlQuery: dataset.type === 'graphql' ? query : undefined,
      confidence: validation.confidence,
      explanation: this.generateExplanation(parsedIntent, query),
      alternatives: validation.confidence < 0.8 ? await this.getAlternatives(request) : undefined
    }
  }

  /**
   * Detect which service to query based on intent
   */
  private async detectService(intent: ParsedIntent): Promise<string> {
    // Match entity to service
    const entityServiceMap: Record<string, string> = {
      'error': 'datadog',
      'trace': 'datadog',
      'log': 'datadog',
      'commit': 'github',
      'issue': 'github',
      'pr': 'github',
      'charge': 'stripe',
      'customer': 'stripe'
    }

    const detectedService = entityServiceMap[intent.entity]
    if (detectedService) {
      return detectedService
    }

    // Fallback: use first available service
    const datasets = await this.serviceCatalog.discover({})
    return datasets[0]?.id || 'datadog'
  }

  /**
   * Match intent to pre-defined template
   */
  private matchTemplate(service: string, intent: ParsedIntent): any {
    const templates = this.templates.get(service)
    if (!templates) return null

    // Example: Match "http 500 errors" pattern
    if (
      service === 'datadog' &&
      intent.action === 'search' &&
      intent.entity === 'error' &&
      intent.filters.some(f => f.field === 'http.status_code' && f.value >= 500)
    ) {
      return templates.errorMonitoring.http500Errors({
        service: intent.filters.find(f => f.field === 'service')?.value || 'api',
        env: intent.filters.find(f => f.field === 'env')?.value || 'production',
        timeRange: intent.timeRange
      })
    }

    return null
  }

  /**
   * Build custom query when no template matches
   */
  private buildCustomQuery(service: string, intent: ParsedIntent, dataset: DatasetInfo): any {
    // Fallback: Build generic query
    // This is less optimal than templates but works for any intent

    if (dataset.type === 'rest') {
      return {
        method: 'GET',
        path: `/api/v1/${intent.entity}`,
        queryParams: this.intentFiltersToQueryParams(intent.filters)
      }
    }

    return null
  }

  private intentFiltersToQueryParams(filters: ParsedIntent['filters']): Record<string, any> {
    const params: Record<string, any> = {}
    for (const filter of filters) {
      params[filter.field] = filter.value
    }
    return params
  }

  /**
   * Validate built query
   */
  private validateQuery(query: any, dataset: DatasetInfo): { confidence: number, errors: string[] } {
    const errors: string[] = []
    let confidence = 1.0

    // Check if query uses supported capabilities
    if (query.queryParams?.aggregate && !dataset.capabilities.aggregate) {
      errors.push('Service does not support aggregation')
      confidence -= 0.3
    }

    // Check required fields
    if (!query.method || !query.path) {
      errors.push('Invalid query structure')
      confidence -= 0.5
    }

    return { confidence: Math.max(0, confidence), errors }
  }

  /**
   * Generate human-readable explanation
   */
  private generateExplanation(intent: ParsedIntent, query: any): string {
    return `This query ${intent.action}s ${intent.entity} with filters: ${intent.filters.map(f => `${f.field} ${f.operator} ${f.value}`).join(', ')}`
  }

  /**
   * Generate alternative query interpretations
   */
  private async getAlternatives(request: QueryBuildRequest): Promise<QueryBuildResponse[]> {
    // Not implemented in MVP
    return []
  }
}
```

**Acceptance Criteria**:
- [ ] Query builder builds valid queries for DataDog/GitHub/Stripe
- [ ] Auto-detects target service (>80% accuracy)
- [ ] Matches templates when possible (>70% match rate)
- [ ] Falls back to custom query when no template matches
- [ ] Validates queries before returning
- [ ] Confidence score calculated correctly

### Task 5: Integration with MCP Tool

**File**: `src/tools/query-builder/index.ts` (new)

**Purpose**: Expose query builder as MCP tool

**Implementation**:
```typescript
import { QueryBuilder } from '../../query-builder/query-builder.js'

const queryBuilder = new QueryBuilder()

export const buildQueryHandler = async (args: any) => {
  try {
    const response = await queryBuilder.buildQuery(args)

    return {
      content: [
        {
          type: 'text',
          text: JSON.stringify(response, null, 2)
        }
      ]
    }
  } catch (error) {
    return {
      content: [
        {
          type: 'text',
          text: `Error building query: ${error.message}`
        }
      ],
      isError: true
    }
  }
}
```

**Acceptance Criteria**:
- [ ] Tool registered in MCP server
- [ ] Tool accessible from omni-agent
- [ ] Tool returns properly formatted MCP response
- [ ] Errors handled gracefully

## Testing

### Unit Tests

**File**: `tests/query-builder/intent-parser.test.ts`

```typescript
describe('IntentParser', () => {
  const parser = new IntentParser()

  it('should parse "Find 500 errors in production API"', () => {
    const intent = parser.parse('Find 500 errors in production API')

    expect(intent.action).toBe('search')
    expect(intent.entity).toBe('error')
    expect(intent.filters).toContainEqual({
      field: 'http.status_code',
      operator: 'eq',
      value: 500
    })
    expect(intent.filters).toContainEqual({
      field: 'env',
      operator: 'eq',
      value: 'production'
    })
  })

  it('should extract time range "last 24 hours"', () => {
    const intent = parser.parse('Show errors in the last 24 hours')

    expect(intent.timeRange?.relative).toBe('last 24 hours')
  })

  it('should parse aggregation "count errors"', () => {
    const intent = parser.parse('Count errors by service')

    expect(intent.action).toBe('count')
    expect(intent.aggregation?.function).toBe('count')
  })
})
```

### Integration Tests

**File**: `tests/integration/query-builder.test.ts`

```typescript
describe('QueryBuilder Integration', () => {
  const builder = new QueryBuilder()

  it('should build DataDog query from natural language', async () => {
    const response = await builder.buildQuery({
      intent: 'Find all 500 errors in production API in the last 24 hours'
    })

    expect(response.service).toBe('datadog')
    expect(response.confidence).toBeGreaterThan(0.8)
    expect(response.restQuery?.queryParams.query).toContain('status_code:>=500')
  })

  it('should auto-detect GitHub service', async () => {
    const response = await builder.buildQuery({
      intent: 'Show all open issues in repo xyz'
    })

    expect(response.service).toBe('github')
  })

  it('should provide alternatives for ambiguous intent', async () => {
    const response = await builder.buildQuery({
      intent: 'Show me errors'  // Ambiguous: DataDog? Application logs?
    })

    expect(response.confidence).toBeLessThan(0.8)
    expect(response.alternatives).toBeDefined()
  })
})
```

## Performance Targets

- Query building latency: < 100ms
- Template matching: < 10ms
- Intent parsing: < 50ms
- Confidence score calculation: < 10ms
- Memory footprint: < 10MB

## Documentation

**File**: `docs/query-builder.md` (new)

Document:
1. How to use `build_query` tool
2. Intent parsing patterns
3. Service-specific templates
4. How to add new templates
5. Examples for common queries

## Acceptance Criteria (Summary)

- [ ] `build_query` tool implemented and working
- [ ] Intent parser handles 20+ common patterns
- [ ] Templates for DataDog, GitHub, Stripe
- [ ] Auto-service detection >80% accuracy
- [ ] Query validation implemented
- [ ] Confidence scoring implemented
- [ ] Unit tests pass (>90% coverage)
- [ ] Integration tests pass
- [ ] Documentation complete

## Next Workstream

After completing WS2, proceed to:
- **WS3: Investigation Templates** - Uses query builder for template execution
- **WS5: Investigation Orchestrator** (omni-agent) - Calls query builder

## Notes

- Intent parsing is heuristic-based (not ML) for MVP - good enough for 80% of cases
- Future: Can enhance with semantic similarity using ONNX embeddings
- Templates are the key to high-confidence queries - invest time here
- Query builder should be stateless (no memory of past queries)
