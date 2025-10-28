# Checkpoint WS1: Dataset Discovery & Service Catalog

**Project**: omni-api-mcp
**Duration**: 1 week
**Priority**: Critical Path
**Dependencies**: None (foundation workstream)

## Overview

Enable omni-api-mcp to expose dataset discovery capabilities, allowing omni-agent to dynamically discover what services/APIs are available, their capabilities, and how to query them.

## Goals

1. Create `discover_datasets` MCP tool to list all configured services
2. Enrich service metadata with capabilities, tags, and relationships
3. Implement capability detection for each service
4. Add service schema/data model information
5. Enable dynamic service discovery (no hardcoding in omni-agent)

## Tasks

### Task 1: Create `discover_datasets` Tool

**File**: `src/tools/discovery/discover-datasets.ts` (new)

**Implementation**:
```typescript
interface DatasetInfo {
  id: string                    // "datadog", "github", "stripe"
  name: string                  // "DataDog Monitoring"
  description: string
  type: 'rest' | 'graphql'

  // Capabilities
  capabilities: {
    query: boolean              // Can query data
    mutate: boolean            // Can modify data
    aggregate: boolean         // Supports aggregation
    stream: boolean            // Supports streaming
    search: boolean            // Supports search
  }

  // Tags for categorization
  tags: string[]               // ["monitoring", "apm", "logs"]

  // Data model
  dataModel: {
    entities: string[]         // ["trace", "metric", "log"]
    relationships: {
      from: string             // "trace"
      to: string               // "span"
      type: 'one-to-many' | 'many-to-many'
    }[]
  }

  // Query patterns
  queryPatterns: {
    id: string                 // "error-monitoring"
    description: string
    exampleQuery: string
    category: string
  }[]

  // Status
  status: 'available' | 'degraded' | 'unavailable'
  lastChecked: string
}

export const discover_datasets_tool = {
  name: 'discover_datasets',
  description: 'Discover all available datasets/services with their capabilities and metadata',
  inputSchema: {
    type: 'object',
    properties: {
      category: {
        type: 'string',
        description: 'Optional: Filter by category (monitoring, code, payments, etc.)'
      },
      tags: {
        type: 'array',
        items: { type: 'string' },
        description: 'Optional: Filter by tags'
      },
      includeExamples: {
        type: 'boolean',
        description: 'Include example queries (default: false)'
      }
    }
  }
}
```

**Acceptance Criteria**:
- [ ] Tool lists all services from `config/services.json`
- [ ] Tool returns enriched metadata (capabilities, tags, data model)
- [ ] Tool supports filtering by category and tags
- [ ] Tool includes health status for each service
- [ ] Response size < 10k tokens for 30 services

### Task 2: Enrich Service Metadata

**File**: `config/services.json` (update)

**Add to Each Service**:
```json
{
  "id": "datadog",
  "name": "DataDog Monitoring",

  // NEW: Capabilities
  "capabilities": {
    "query": true,
    "mutate": false,
    "aggregate": true,
    "stream": false,
    "search": true
  },

  // NEW: Tags
  "tags": ["monitoring", "apm", "logs", "metrics"],

  // NEW: Data model
  "dataModel": {
    "entities": ["trace", "span", "metric", "log"],
    "relationships": [
      { "from": "trace", "to": "span", "type": "one-to-many" }
    ]
  },

  // NEW: Categories
  "category": "monitoring"
}
```

**Acceptance Criteria**:
- [ ] All 30+ services have capabilities defined
- [ ] All services have tags (min 2, max 5)
- [ ] All services have category assigned
- [ ] Data models defined for top 10 services (DataDog, GitHub, Stripe, etc.)

### Task 3: Implement Capability Detection

**File**: `src/services/capability-detector.ts` (new)

**Purpose**: Automatically detect service capabilities by analyzing service configuration

**Implementation**:
```typescript
export class CapabilityDetector {
  /**
   * Detect capabilities from service configuration
   */
  detectCapabilities(service: ServiceConfig): ServiceCapabilities {
    return {
      query: this.hasQueryEndpoints(service),
      mutate: this.hasMutateEndpoints(service),
      aggregate: this.hasAggregateSupport(service),
      stream: this.hasStreamingSupport(service),
      search: this.hasSearchSupport(service)
    }
  }

  private hasQueryEndpoints(service: ServiceConfig): boolean {
    // Check if service has GET endpoints
    return service.endpoints?.some(e => e.method === 'GET') || false
  }

  private hasMutateEndpoints(service: ServiceConfig): boolean {
    // Check if service has POST/PUT/DELETE endpoints
    return service.endpoints?.some(e =>
      ['POST', 'PUT', 'DELETE', 'PATCH'].includes(e.method)
    ) || false
  }

  // ... more detection logic
}
```

**Acceptance Criteria**:
- [ ] Capability detector analyzes service config
- [ ] Auto-detects query/mutate/aggregate/stream/search capabilities
- [ ] Capabilities stored in service metadata cache
- [ ] Cache updated when service config changes

### Task 4: Add Service Health Checking

**File**: `src/services/health-checker.ts` (enhance existing)

**Enhancement**: Add health status to discovery response

**Implementation**:
```typescript
interface ServiceHealth {
  status: 'available' | 'degraded' | 'unavailable'
  lastChecked: Date
  latency: number  // ms
  errorRate: number  // 0-1
}

export class HealthChecker {
  // Existing health check logic...

  /**
   * Get health status for dataset discovery
   */
  async getDiscoveryHealth(serviceId: string): Promise<ServiceHealth> {
    const health = await this.checkHealth(serviceId)

    return {
      status: this.determineStatus(health),
      lastChecked: new Date(),
      latency: health.latency,
      errorRate: health.errorRate
    }
  }

  private determineStatus(health: HealthCheckResult): 'available' | 'degraded' | 'unavailable' {
    if (health.status === 'down') return 'unavailable'
    if (health.latency > 5000 || health.errorRate > 0.1) return 'degraded'
    return 'available'
  }
}
```

**Acceptance Criteria**:
- [ ] Health status included in discovery response
- [ ] Status calculated from recent health checks
- [ ] Degraded status when latency > 5s or error rate > 10%
- [ ] Cache health status (5min TTL)

### Task 5: Create Service Catalog Index

**File**: `src/services/service-catalog.ts` (new)

**Purpose**: In-memory index of all services for fast discovery

**Implementation**:
```typescript
export class ServiceCatalog {
  private services: Map<string, DatasetInfo> = new Map()
  private categoryIndex: Map<string, string[]> = new Map()
  private tagIndex: Map<string, string[]> = new Map()

  /**
   * Initialize catalog from services.json
   */
  async initialize(): Promise<void> {
    const services = await this.loadServicesFromConfig()
    const detector = new CapabilityDetector()

    for (const service of services) {
      const capabilities = detector.detectCapabilities(service)
      const datasetInfo = this.buildDatasetInfo(service, capabilities)

      this.services.set(service.id, datasetInfo)
      this.indexByCategory(service.id, datasetInfo.category)
      this.indexByTags(service.id, datasetInfo.tags)
    }
  }

  /**
   * Discover datasets with filters
   */
  discover(options: DiscoverOptions): DatasetInfo[] {
    let results = Array.from(this.services.values())

    if (options.category) {
      const ids = this.categoryIndex.get(options.category) || []
      results = results.filter(s => ids.includes(s.id))
    }

    if (options.tags && options.tags.length > 0) {
      results = results.filter(s =>
        options.tags!.some(tag => s.tags.includes(tag))
      )
    }

    return results
  }

  // ... indexing methods
}
```

**Acceptance Criteria**:
- [ ] Catalog loads all services on startup
- [ ] Fast lookup by category (<1ms)
- [ ] Fast lookup by tags (<1ms)
- [ ] Catalog refreshes when services.json changes
- [ ] Memory footprint < 5MB for 30 services

## Testing

### Unit Tests

**File**: `tests/tools/discover-datasets.test.ts`

```typescript
describe('discover_datasets', () => {
  it('should list all available services', async () => {
    const result = await discoverDatasets({})
    expect(result.datasets).toHaveLength(30)
  })

  it('should filter by category', async () => {
    const result = await discoverDatasets({ category: 'monitoring' })
    expect(result.datasets.every(d => d.category === 'monitoring')).toBe(true)
  })

  it('should filter by tags', async () => {
    const result = await discoverDatasets({ tags: ['apm'] })
    expect(result.datasets.every(d => d.tags.includes('apm'))).toBe(true)
  })

  it('should include health status', async () => {
    const result = await discoverDatasets({})
    expect(result.datasets[0].status).toMatch(/available|degraded|unavailable/)
  })

  it('should return response < 10k tokens', async () => {
    const result = await discoverDatasets({ includeExamples: true })
    const tokens = estimateTokens(JSON.stringify(result))
    expect(tokens).toBeLessThan(10000)
  })
})
```

### Integration Tests

**File**: `tests/integration/dataset-discovery.test.ts`

```typescript
describe('Dataset Discovery Integration', () => {
  it('should discover DataDog service with capabilities', async () => {
    const catalog = new ServiceCatalog()
    await catalog.initialize()

    const datasets = catalog.discover({})
    const datadog = datasets.find(d => d.id === 'datadog')

    expect(datadog).toBeDefined()
    expect(datadog?.capabilities.query).toBe(true)
    expect(datadog?.tags).toContain('monitoring')
  })

  it('should detect GitHub capabilities', async () => {
    const catalog = new ServiceCatalog()
    await catalog.initialize()

    const github = catalog.discover({ category: 'code' })[0]

    expect(github.capabilities.query).toBe(true)
    expect(github.capabilities.mutate).toBe(true)
  })
})
```

## Performance Targets

- Discovery query latency: < 10ms (cached)
- Memory footprint: < 5MB for 30 services
- Response size: < 10k tokens for full catalog
- Health check latency: < 50ms per service
- Catalog initialization: < 100ms

## Documentation

**File**: `docs/dataset-discovery.md` (new)

Document:
1. How to use `discover_datasets` tool
2. Service metadata schema
3. Capability definitions
4. How to add new services with metadata
5. Examples for common discovery queries

## Acceptance Criteria (Summary)

- [ ] `discover_datasets` tool implemented and working
- [ ] All services have enriched metadata (capabilities, tags, data models)
- [ ] Service catalog loads and indexes services < 100ms
- [ ] Discovery queries return results < 10ms
- [ ] Health status included in discovery responses
- [ ] Response size < 10k tokens for full catalog
- [ ] Unit tests pass (>90% coverage)
- [ ] Integration tests pass
- [ ] Documentation complete

## Next Workstream

After completing WS1, proceed to:
- **WS2: Query Builder Intelligence** - Uses dataset discovery to build queries
- **WS5: Investigation Orchestrator** (omni-agent) - Consumes discovery data

## Notes

- This is a foundation workstream - many other workstreams depend on it
- Keep response size small (use aggregation, pagination if needed)
- Cache aggressively (service metadata rarely changes)
- Consider adding service relationships (e.g., "GitHub and DataDog both tag code deployments")
