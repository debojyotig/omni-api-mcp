# DataDog API Patterns - Official Reference

**Last Updated**: 2025-10-30
**Based on**: datadog-api-client-python official SDK

This document contains official API patterns extracted from DataDog's Python client SDK to ensure our query templates match the official specifications exactly.

---

## Table of Contents

1. [Sort Values](#sort-values)
2. [Aggregation Functions](#aggregation-functions)
3. [Request Body Structures](#request-body-structures)
4. [Reserved Namespaces](#reserved-namespaces)
5. [Common Mistakes](#common-mistakes)
6. [Best Practices](#best-practices)

---

## Sort Values

### RUM Events (v2/rum/events/search)

**Valid sort values:**
- `"timestamp"` - Ascending (oldest first)
- `"-timestamp"` - Descending (newest first) ⭐ Recommended default

**WRONG values:**
- ❌ `"timestamp_ascending"` - Not valid
- ❌ `"timestamp_descending"` - Not valid

**Source**: `datadog-api-client-python/datadog_api_client/v2/model/rum_sort.py`

### APM Spans (v2/spans/events/search)

**Valid sort values:**
- `"timestamp"` - Ascending (oldest first)
- `"-timestamp"` - Descending (newest first) ⭐ Recommended default
- `"-duration"` - Sort by duration descending

**WRONG values:**
- ❌ `"timestamp_ascending"` - Not valid
- ❌ `"timestamp_descending"` - Not valid

**Source**: `datadog-api-client-python/datadog_api_client/v2/model/spans_sort.py`

---

## Aggregation Functions

### Valid for Both RUM and APM

All aggregation functions are identical for RUM and APM analytics:

| Function | Description | Example Use Case |
|----------|-------------|------------------|
| `count` | Count of events | Total error count |
| `cardinality` | Unique count | Unique users affected |
| `pc75` | 75th percentile | Latency p75 |
| `pc90` | 90th percentile | Latency p90 ⭐ |
| `pc95` | 95th percentile | Latency p95 |
| `pc98` | 98th percentile | Latency p98 |
| `pc99` | 99th percentile | Latency p99 |
| `sum` | Sum of values | Total bytes transferred |
| `min` | Minimum value | Fastest response |
| `max` | Maximum value | Slowest response |
| `avg` | Average value | Average response time |
| `median` | Median (50th percentile) | Median latency |

**Sources**:
- `datadog-api-client-python/datadog_api_client/v2/model/rum_aggregation_function.py`
- `datadog-api-client-python/datadog_api_client/v2/model/spans_aggregation_function.py`

### TypeScript Type Definition

```typescript
export type DataDogAggregationFunction =
  | 'count'
  | 'cardinality'
  | 'pc75'
  | 'pc90'  // Default for most use cases
  | 'pc95'
  | 'pc98'
  | 'pc99'
  | 'sum'
  | 'min'
  | 'max'
  | 'avg'
  | 'median';
```

---

## Request Body Structures

### RUM Events Search (POST /api/v2/rum/events/search)

**Structure**: No `data` wrapper (unlike APM)

```json
{
  "filter": {
    "from": "now-15m",
    "to": "now",
    "query": "@type:error AND service:web"
  },
  "options": {
    "time_offset": 0,
    "timezone": "GMT"
  },
  "page": {
    "limit": 25
  },
  "sort": "-timestamp"
}
```

**Source**: `examples/v2/rum/SearchRUMEvents.py`

---

### RUM Events Aggregate (POST /api/v2/rum/analytics/aggregate)

**Structure**: No `data` wrapper, includes optional `group_by`

```json
{
  "compute": [
    {
      "aggregation": "pc90",
      "metric": "@view.time_spent",
      "type": "total"
    }
  ],
  "filter": {
    "from": "now-15m",
    "to": "now",
    "query": "@type:view AND service:web"
  },
  "group_by": [
    {
      "facet": "@view.name",
      "limit": 10,
      "total": false
    }
  ],
  "options": {
    "time_offset": 0,
    "timezone": "GMT"
  },
  "page": {
    "limit": 25
  }
}
```

**Key Points**:
- `compute` array with `type: "total"` or `type: "timeseries"`
- `group_by` is optional but powerful for faceted analysis
- `time_offset` defaults to 0 (GMT timezone)

**Source**: `examples/v2/rum/AggregateRUMEvents.py`

---

### APM Spans Search (POST /api/v2/spans/events/search)

**Structure**: Uses `data` wrapper with `attributes` (unlike RUM)

```json
{
  "data": {
    "attributes": {
      "filter": {
        "from": "now-15m",
        "query": "service:web env:prod",
        "to": "now"
      },
      "options": {
        "timezone": "GMT"
      },
      "page": {
        "limit": 25
      },
      "sort": "-timestamp"
    },
    "type": "search_request"
  }
}
```

**Key Points**:
- Requires `data.type: "search_request"`
- Uses `data.attributes` wrapper
- No `time_offset` in options (only for RUM)

**Source**: `examples/v2/spans/ListSpans.py`

---

### APM Spans Aggregate (POST /api/v2/spans/analytics/aggregate)

**Structure**: Uses `data` wrapper with `type: "aggregate_request"`

```json
{
  "data": {
    "attributes": {
      "compute": [
        {
          "aggregation": "count",
          "interval": "5m",
          "type": "timeseries"
        }
      ],
      "filter": {
        "from": "now-15m",
        "query": "service:web",
        "to": "now"
      }
    },
    "type": "aggregate_request"
  }
}
```

**Key Points**:
- Requires `data.type: "aggregate_request"`
- `compute.type` can be `"timeseries"` or `"total"`
- `interval` is required for timeseries (e.g., "5m", "1h")

**Source**: `examples/v2/spans/AggregateSpans.py`

---

### Metrics Query Timeseries (POST /api/v2/query/timeseries)

**Structure**: Uses `data` wrapper with formulas

```json
{
  "data": {
    "attributes": {
      "formulas": [
        {
          "formula": "query1",
          "limit": {
            "count": 10,
            "order": "desc"
          }
        }
      ],
      "from": 1568899800000,
      "to": 1568923200000,
      "queries": [
        {
          "data_source": "metrics",
          "query": "avg:system.cpu.user{env:prod} by {host}",
          "name": "query1"
        }
      ],
      "interval": 5000
    },
    "type": "timeseries_request"
  }
}
```

**Key Points**:
- Time is Unix timestamp in **milliseconds** (not seconds!)
- `interval` in milliseconds (5000 = 5 seconds)
- `formulas` can reference multiple queries by name
- `order` can be `"desc"` or `"asc"`

**Source**: `examples/v2/metrics/QueryTimeseriesData.py`

---

## Reserved Namespaces

### trace.* Namespace

⚠️ **CRITICAL**: The `trace.*` metric namespace is **reserved** and cannot be used for custom metrics.

**What this means:**
- You CANNOT create custom metrics starting with `trace.`
- This namespace is exclusively for DataDog's built-in APM metrics
- Custom metrics with `trace.*` prefix will be **rejected**

**Correct approach:**
- For trace data: Use APM span queries (`/api/v2/spans/events/search`)
- For custom span metrics: Create span-based metrics without `trace.*` prefix

**Official documentation**: DataDog APM Metrics

**Why this restriction exists:**
- `trace.*` metrics are automatically generated from 100% of traces
- They provide consistent request counts, error counts, and latency measures
- User-defined metrics would conflict with built-in metrics

---

## Common Mistakes

### ❌ Mistake 1: Using wrong sort enum values

**Wrong:**
```typescript
sort: 'timestamp_ascending'  // ❌ Not a valid enum value
```

**Correct:**
```typescript
sort: '-timestamp'  // ✅ Descending (newest first)
sort: 'timestamp'   // ✅ Ascending (oldest first)
```

---

### ❌ Mistake 2: Using wrong endpoint for metric queries

**Wrong:**
```typescript
// ❌ This is the metrics INGESTION endpoint, not query!
GET /api/v2/metrics
```

**Correct:**
```typescript
// ✅ Use timeseries query endpoint
POST /api/v2/query/timeseries

// ✅ Or metric search for discovery
GET /api/v1/search?q=service:web
```

---

### ❌ Mistake 3: Mixing RUM and APM request structures

**Wrong:**
```typescript
// ❌ RUM search does NOT use data wrapper
{
  data: {
    attributes: {
      filter: { ... }
    }
  }
}
```

**Correct:**
```typescript
// ✅ RUM search body is flat
{
  filter: { ... },
  options: { ... },
  page: { ... },
  sort: '-timestamp'
}
```

---

### ❌ Mistake 4: Hardcoded time intervals

**Wrong:**
```typescript
interval: 5000  // ❌ Always 5 seconds, regardless of time range
```

**Correct:**
```typescript
// ✅ Dynamic interval based on time range
function calculateInterval(durationHours: number): number {
  if (durationHours <= 1) return 60000;      // 1 minute
  if (durationHours <= 6) return 300000;     // 5 minutes
  if (durationHours <= 24) return 900000;    // 15 minutes
  if (durationHours <= 168) return 3600000;  // 1 hour
  return 14400000;                           // 4 hours
}
```

---

### ❌ Mistake 5: Not using group_by for faceted analysis

**Wrong:**
```typescript
// ❌ Get aggregate without grouping - less useful
{
  compute: [{ aggregation: 'pc90', metric: '@view.time_spent', type: 'total' }],
  filter: { ... }
}
```

**Correct:**
```typescript
// ✅ Group by service to see per-service breakdown
{
  compute: [{ aggregation: 'pc90', metric: '@view.time_spent', type: 'total' }],
  filter: { ... },
  group_by: [
    {
      facet: 'service',
      limit: 10,
      total: false
    }
  ]
}
```

---

## Best Practices

### 1. Always Use Descending Sort by Default

**Why:** Users typically want to see the most recent events first.

```typescript
sort: '-timestamp'  // ✅ Newest first (recommended default)
```

---

### 2. Use Percentile Metrics for Latency

**Why:** DataDog strongly recommends percentiles (pc90, pc95, pc99) over averages for latency analysis.

```typescript
aggregation: 'pc90'  // ✅ Better than 'avg' for latency
```

**Source**: DataDog APM Metrics documentation

---

### 3. Group Results for Better Insights

**Why:** Ungrouped aggregates hide important patterns. Use `group_by` to break down by service, environment, view, etc.

```typescript
group_by: [
  {
    facet: 'service',     // Group by service
    limit: 10,            // Top 10 services
    total: false          // Don't include total row
  }
]
```

---

### 4. Use Dynamic Intervals Based on Time Range

**Why:** 5-second intervals for 30-day ranges create massive datasets and slow queries.

**Rule of thumb:**
- ≤ 1 hour: 1-minute intervals
- 1-6 hours: 5-minute intervals
- 6-24 hours: 15-minute intervals
- 1-7 days: 1-hour intervals
- > 7 days: 4-hour intervals

---

### 5. Validate Metric Names Against Reserved Namespaces

**Why:** `trace.*` namespace is reserved and will cause errors.

```typescript
function validateMetricName(name: string): boolean {
  if (name.startsWith('trace.')) {
    throw new Error('trace.* namespace is reserved. Use APM span queries instead.');
  }
  return true;
}
```

---

### 6. Use time_offset for RUM Queries

**Why:** Official SDK always includes `time_offset: 0`. Omitting it may cause unexpected behavior.

```typescript
options: {
  time_offset: 0,  // ✅ Always include for RUM
  timezone: 'GMT'
}
```

---

### 7. Query APM Spans, Not trace.* Metrics

**Why:** `trace.*` metrics are read-only and auto-generated. For detailed trace analysis, use APM span search.

**Wrong:**
```typescript
// ❌ Can't query trace.* metrics directly for custom analysis
query: 'avg:trace.servlet.request.duration{service:web}'
```

**Correct:**
```typescript
// ✅ Use APM span aggregation
POST /api/v2/spans/analytics/aggregate
{
  compute: [{ aggregation: 'avg', metric: 'duration', type: 'total' }],
  filter: { query: 'service:web' }
}
```

---

## Implementation Checklist

When implementing DataDog query templates:

- [ ] Use correct sort values (`timestamp`, `-timestamp`)
- [ ] Use `DataDogAggregationFunction` type for type safety
- [ ] Add `time_offset: 0` to RUM options
- [ ] Support `group_by` for faceted analysis
- [ ] Calculate dynamic intervals based on time range
- [ ] Validate metric names (reject `trace.*`)
- [ ] Use correct request structure (RUM vs APM wrappers)
- [ ] Default to descending sort (newest first)
- [ ] Use millisecond timestamps for metrics queries
- [ ] Use relative time strings for RUM/APM (`now-15m`)

---

## References

**Official SDK**: `datadog-api-client-python`
- Location: `/private/tmp/datadog-api-client-python/`
- Examples: `/examples/v2/rum/`, `/examples/v2/spans/`, `/examples/v2/metrics/`
- Models: `/datadog_api_client/v2/model/`

**Official Documentation**:
- [DataDog API Reference](https://docs.datadoghq.com/api/latest/)
- [APM Metrics](https://docs.datadoghq.com/tracing/metrics/)
- [RUM Events](https://docs.datadoghq.com/real_user_monitoring/)

---

**Last Updated**: 2025-10-30 based on official Python SDK analysis
