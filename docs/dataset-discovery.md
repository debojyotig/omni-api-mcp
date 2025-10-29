# Dataset Discovery & Service Catalog

> **Checkpoint**: WS1 (Foundation - Service Intelligence)
> **Status**: ✅ Completed (2025-10-29)

## Overview

The Dataset Discovery system enables omni-api-mcp to expose a rich service catalog through the `discover_datasets` MCP tool. This allows AI agents to:

- **Discover available services** dynamically without hardcoded knowledge
- **Filter by category and tags** to find relevant data sources
- **Understand service capabilities** (query, mutate, aggregate, stream, search)
- **Access data models** showing entities and relationships
- **Get example queries** to understand how to use each service

## Architecture

### Components

```
┌─────────────────────────────────────────────────────────────┐
│                     MCP Tool Layer                          │
│                   discover_datasets                         │
└────────────────────────┬────────────────────────────────────┘
                         │
┌────────────────────────▼────────────────────────────────────┐
│                  ServiceCatalog                             │
│  - In-memory dataset index                                  │
│  - Category/tag indexes for fast filtering                  │
│  - Statistics aggregation                                   │
└────────────────────────┬────────────────────────────────────┘
                         │
┌────────────────────────▼────────────────────────────────────┐
│               CapabilityDetector                            │
│  - Analyzes tags, description, type                         │
│  - Infers service capabilities                              │
└────────────────────────┬────────────────────────────────────┘
                         │
┌────────────────────────▼────────────────────────────────────┐
│              config/services.json                           │
│  - Service configurations                                   │
│  - Enriched metadata (capabilities, dataModel, patterns)    │
└─────────────────────────────────────────────────────────────┘
```

### Key Design Decisions

1. **In-Memory Catalog**: All service metadata loaded at startup for fast access
2. **Index-Based Filtering**: Pre-built indexes by category and tags for O(1) lookups
3. **Lazy Loading**: Optional fields (dataModel, queryPatterns) excluded by default
4. **Automatic Detection**: Capabilities inferred from configuration if not explicit
5. **Separation of Concerns**: Discovery separate from pattern learning and health checks

## Using the discover_datasets Tool

### Basic Discovery

Get all available services:

```typescript
{
  // No filters - returns all enabled services
}

// Response:
{
  "success": true,
  "total": 15,
  "datasets": [
    {
      "id": "datadog",
      "name": "Datadog API",
      "description": "Monitoring and observability platform",
      "type": "rest",
      "capabilities": {
        "query": true,
        "mutate": true,
        "aggregate": true,
        "stream": false,
        "search": true
      },
      "tags": ["monitoring", "observability", "metrics", "logs", "apm"],
      "category": "monitoring",
      "status": "available",
      "lastChecked": "2025-10-29T10:30:00Z",
      "baseUrl": "https://api.datadoghq.com",
      "authType": "api-key"
    }
    // ... more datasets
  ]
}
```

### Filter by Category

Find all monitoring services:

```typescript
{
  "category": "monitoring"
}

// Returns only datasets with category: "monitoring"
```

Available categories:
- `monitoring` - Observability and APM platforms (DataDog, etc.)
- `code` - Source code and repositories (GitHub, etc.)
- `finance` - Financial and crypto data (CoinGecko, Coinbase, etc.)
- `testing` - Test APIs (JSONPlaceholder, HTTPBin)
- `data` - General data sources (Countries, SpaceX)

### Filter by Tags

Find all cryptocurrency-related services:

```typescript
{
  "tags": ["crypto"]
}

// Returns CoinGecko, Coinbase, CoinCap (all tagged with "crypto")
```

Find GraphQL services:

```typescript
{
  "tags": ["graphql"]
}

// Returns Countries, SpaceX
```

Tag logic uses **OR** matching - services matching ANY tag are returned.

### Combine Filters

Find monitoring services with aggregation capability:

```typescript
{
  "category": "monitoring",
  "tags": ["aggregation"]
}

// Returns DataDog (monitoring category + aggregation tag)
```

### Include Examples

Get query patterns for how to use services:

```typescript
{
  "category": "monitoring",
  "includeExamples": true
}

// Response includes queryPatterns:
{
  "datasets": [
    {
      "id": "datadog",
      // ... other fields ...
      "queryPatterns": [
        {
          "id": "query-metrics",
          "description": "Query time-series metrics with aggregation",
          "exampleQuery": "GET /api/v1/query?query=avg:system.cpu.user{*}&from=1h&to=now",
          "category": "metrics"
        }
      ]
    }
  ]
}
```

### Include Data Model

Understand service schema and relationships:

```typescript
{
  "category": "code",
  "includeDataModel": true
}

// Response includes dataModel:
{
  "datasets": [
    {
      "id": "github",
      // ... other fields ...
      "dataModel": {
        "entities": ["repository", "user", "organization", "issue", "pull_request", "commit"],
        "relationships": [
          {
            "from": "repository",
            "to": "issue",
            "type": "one-to-many"
          },
          {
            "from": "user",
            "to": "repository",
            "type": "one-to-many"
          }
        ]
      }
    }
  ]
}
```

## Service Metadata Schema

### DatasetInfo

Complete service metadata returned by discover_datasets:

```typescript
interface DatasetInfo {
  // Core identification
  id: string;                    // Unique service ID (e.g., "datadog")
  name: string;                  // Display name (e.g., "Datadog API")
  description: string;           // Human-readable description
  type: 'rest' | 'graphql';     // API protocol type

  // Capabilities
  capabilities: {
    query: boolean;      // Supports reading/querying data
    mutate: boolean;     // Supports create/update/delete
    aggregate: boolean;  // Supports aggregation (metrics, analytics)
    stream: boolean;     // Supports streaming/real-time data
    search: boolean;     // Supports search/filtering
  };

  // Organization
  tags: string[];        // Tags for filtering (e.g., ["monitoring", "apm"])
  category: string;      // Primary category (e.g., "monitoring")

  // Optional enriched metadata
  dataModel?: {
    entities: string[];           // Domain entities (e.g., ["metric", "log"])
    relationships: Array<{
      from: string;               // Source entity
      to: string;                 // Target entity
      type: 'one-to-one' | 'one-to-many' | 'many-to-many';
    }>;
  };

  queryPatterns?: Array<{
    id: string;           // Pattern identifier
    description: string;  // What this pattern does
    exampleQuery: string; // Example API call
    category: string;     // Pattern category
  }>;

  // Status and connection
  status: 'available' | 'degraded' | 'unavailable';
  lastChecked: string;   // ISO 8601 timestamp
  baseUrl?: string;      // API base URL
  authType?: string;     // Authentication method
  documentation?: string; // Docs URL
}
```

## Capability Detection

The `CapabilityDetector` automatically infers service capabilities from configuration.

### Detection Logic

#### Query Capability
**Default**: All REST and GraphQL services support querying
```typescript
query: true  // Always true for REST/GraphQL
```

#### Mutate Capability
**Detected from**:
- **Tags**: `crud`, `write`, `mutate`, `create`, `update`, `delete` → `true`
- **Tags**: `read-only`, `readonly`, `public` → `false`
- **Description**: Contains mutation keywords → `true`
- **Default**: `false` (assume read-only)

Example:
```json
{
  "tags": ["crud"],           // Has CRUD → mutate: true
  "tags": ["read-only"]       // Read-only → mutate: false
}
```

#### Aggregate Capability
**Detected from**:
- **Tags**: `aggregation`, `metrics`, `analytics`, `monitoring`, `observability`, `apm`
- **Description**: Contains "aggregate", "aggregation", "metrics", "analytics", "sum", "avg"

Example:
```json
{
  "tags": ["metrics", "monitoring"],  // Metrics-focused → aggregate: true
  "description": "Time-series analytics platform"  // Contains "analytics" → aggregate: true
}
```

#### Stream Capability
**Detected from**:
- **Tags**: `streaming`, `stream`, `realtime`, `websocket`, `sse`, `events`
- **Description**: Contains streaming keywords

#### Search Capability
**Detected from**:
- **Tags**: `search`, `filter`, `query`, `find`
- **Description**: Contains search keywords

### Explicit Capabilities

Override automatic detection by setting `capabilities` explicitly:

```json
{
  "id": "my-service",
  "capabilities": {
    "query": true,
    "mutate": false,    // Explicitly read-only
    "aggregate": true,
    "stream": false,
    "search": true
  }
}
```

## Enriching services.json

### Minimal Configuration

Basic service without enrichment:

```json
{
  "id": "my-api",
  "name": "My API",
  "type": "rest",
  "enabled": true,
  "baseUrl": "https://api.example.com",
  "authentication": {
    "type": "bearer",
    "tokenEnvVar": "MY_API_TOKEN"
  }
}
```

Capabilities will be auto-detected, category defaults to "uncategorized".

### Enriched Configuration

Full enrichment with metadata:

```json
{
  "id": "my-api",
  "name": "My API",
  "description": "Analytics platform with time-series data",
  "type": "rest",
  "enabled": true,
  "baseUrl": "https://api.example.com",
  "authentication": {
    "type": "bearer",
    "tokenEnvVar": "MY_API_TOKEN"
  },

  // Organization
  "tags": ["analytics", "metrics", "aggregation", "timeseries"],
  "category": "monitoring",

  // Explicit capabilities
  "capabilities": {
    "query": true,
    "mutate": false,
    "aggregate": true,
    "stream": false,
    "search": true
  },

  // Data model
  "dataModel": {
    "entities": ["metric", "tag", "query", "dashboard"],
    "relationships": [
      {
        "from": "dashboard",
        "to": "query",
        "type": "one-to-many"
      },
      {
        "from": "metric",
        "to": "tag",
        "type": "many-to-many"
      }
    ]
  },

  // Query patterns
  "queryPatterns": [
    {
      "id": "query-metric",
      "description": "Query time-series metric with filters",
      "exampleQuery": "GET /api/v1/metrics?name=cpu.usage&from=1h&aggregation=avg",
      "category": "metrics"
    },
    {
      "id": "list-dashboards",
      "description": "List all dashboards",
      "exampleQuery": "GET /api/v1/dashboards",
      "category": "dashboards"
    }
  ],

  // Documentation
  "documentation": "https://docs.example.com/api"
}
```

### Best Practices

1. **Always provide category** - Helps users filter services
2. **Use descriptive tags** - Include domain keywords for discovery
3. **Document data models** - Helps AI understand relationships
4. **Include query patterns** - Shows how to use the service
5. **Set explicit capabilities** - Override auto-detection when needed

### Common Tags

| Domain | Tags |
|--------|------|
| Monitoring | `monitoring`, `observability`, `apm`, `metrics`, `logs`, `traces` |
| Code | `code`, `repositories`, `git`, `version-control` |
| Finance | `finance`, `payments`, `billing`, `crypto`, `market-data` |
| Data | `data`, `analytics`, `search`, `query` |
| DevOps | `ci-cd`, `deployment`, `infrastructure`, `automation` |
| Communication | `messaging`, `notifications`, `email`, `chat` |

### Common Categories

- `monitoring` - Observability platforms
- `code` - Source control and repositories
- `finance` - Financial services and payments
- `data` - Data sources and databases
- `testing` - Test and development APIs
- `infrastructure` - Cloud and DevOps platforms
- `communication` - Messaging and notifications
- `uncategorized` - Default fallback

## ServiceCatalog API

### Initialization

```typescript
import { ServiceCatalog } from './services/service-catalog';
import { APIClientManager } from './engine/client-manager';

const clientManager = new APIClientManager(registry);
const catalog = new ServiceCatalog(clientManager);

// Load and index all services
await catalog.initialize();
```

### Discovery

```typescript
// Get all enabled services
const all = catalog.discover({});

// Filter by category
const monitoring = catalog.discover({ category: 'monitoring' });

// Filter by tags
const cryptoServices = catalog.discover({ tags: ['crypto'] });

// Get with examples and data model
const enriched = catalog.discover({
  category: 'monitoring',
  includeExamples: true,
  includeDataModel: true
});
```

### Lookup by ID

```typescript
// Get specific service (enabled only)
const datadog = catalog.getDatasetById('datadog');

// Include disabled services
const disabled = catalog.getDatasetById('disabled-service', true);
```

### Metadata Queries

```typescript
// Get all categories
const categories = catalog.getCategories();
// → ['monitoring', 'code', 'finance', 'data', 'testing']

// Get all tags
const tags = catalog.getTags();
// → ['monitoring', 'metrics', 'crypto', 'graphql', ...]

// Get statistics
const stats = catalog.getStats();
// → {
//   totalDatasets: 15,
//   enabledDatasets: 13,
//   categoriesCount: 5,
//   tagsCount: 25,
//   byType: { rest: 11, graphql: 2 },
//   byCapability: { query: 13, mutate: 5, aggregate: 3, stream: 0, search: 10 }
// }
```

### Refresh

```typescript
// Reload from configuration (e.g., after config change)
await catalog.refresh();
```

## Tool Comparison

Understanding the different service-related tools:

### discover_datasets
**Purpose**: Service catalog and capabilities
**Use When**: Need to find available services, understand what they can do
**Returns**: Service metadata, capabilities, data models, examples
**Example**: "What monitoring services are available?"

### get_service_stats
**Purpose**: Pattern learning statistics
**Use When**: Need to understand learned API patterns and success rates
**Returns**: Total patterns, patterns by service, success rates
**Example**: "How many DataDog API patterns have we learned?"

**Note**: After refactoring, `get_service_stats` NO LONGER returns service listing. Use `discover_datasets` for service catalog.

### search_learned_patterns
**Purpose**: Find specific learned patterns
**Use When**: Looking for proven API call patterns
**Returns**: Matching patterns with usage count and last used timestamp
**Example**: "Find patterns for querying Bitcoin prices"

### get_system_health
**Purpose**: Real-time operational health
**Use When**: Need to check if services are currently responsive
**Returns**: Service health status, latency, uptime
**Example**: "Is DataDog API currently available?"

## Integration Testing

Comprehensive integration tests verify the full flow:

```typescript
import { ServiceCatalog } from '../../src/services/service-catalog.js';
import { DiscoverDatasetsTool } from '../../src/tools/discovery/discover-datasets.js';
import { APIClientManager } from '../../src/engine/client-manager.js';

describe('Dataset Discovery Integration', () => {
  let catalog: ServiceCatalog;
  let tool: DiscoverDatasetsTool;

  beforeAll(async () => {
    const { registry } = await loadServiceRegistry({ configPath: CONFIG_PATH });
    const clientManager = new APIClientManager(registry);
    catalog = new ServiceCatalog(clientManager);
    await catalog.initialize();
    tool = new DiscoverDatasetsTool(catalog);
  });

  it('should discover all available services', async () => {
    const result = await tool.execute({});
    expect(result.success).toBe(true);
    expect(result.total).toBeGreaterThan(8);
  });

  it('should filter by category', async () => {
    const result = await tool.execute({ category: 'monitoring' });
    expect(result.datasets.every(d => d.category === 'monitoring')).toBe(true);
  });
});
```

See [tests/integration/dataset-discovery.test.ts](../tests/integration/dataset-discovery.test.ts) for full suite.

## Performance Characteristics

- **Initialization**: O(n) where n = number of services (runs once at startup)
- **Category filter**: O(1) lookup via index + O(m) where m = matching services
- **Tag filter**: O(k) where k = number of tags + O(m) where m = matching services
- **Memory**: ~5KB per service (without dataModel/queryPatterns)
- **Typical query**: <1ms for filtering

The in-memory catalog with pre-built indexes ensures fast discovery even with 100+ services.

## Future Enhancements

Potential improvements for future checkpoints:

1. **Dynamic Health Updates**: Periodically update dataset status based on health checks
2. **Usage Analytics**: Track which datasets are queried most frequently
3. **Capability Discovery**: Auto-detect capabilities from OpenAPI/GraphQL schemas
4. **Semantic Search**: Natural language search across service descriptions
5. **Relationship Inference**: Automatically detect data relationships between services
6. **Caching**: Cache discovery results with TTL for even faster access

## References

- **Types**: [src/types/dataset.ts](../src/types/dataset.ts)
- **ServiceCatalog**: [src/services/service-catalog.ts](../src/services/service-catalog.ts)
- **CapabilityDetector**: [src/services/capability-detector.ts](../src/services/capability-detector.ts)
- **Tool**: [src/tools/discovery/discover-datasets.ts](../src/tools/discovery/discover-datasets.ts)
- **Configuration**: [config/services.json](../config/services.json)
- **Tests**: [tests/integration/dataset-discovery.test.ts](../tests/integration/dataset-discovery.test.ts)

---

**Checkpoint**: WS1 - Dataset Discovery & Service Catalog
**Completed**: 2025-10-29
**Next**: WS1B - SME Knowledge System
