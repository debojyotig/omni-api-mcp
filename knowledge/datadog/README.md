# DataDog API Service Knowledge Base

This directory contains a comprehensive knowledge base for the DataDog API, making omni-api-mcp a Subject Matter Expert (SME) on DataDog's monitoring and observability platform.

## Overview

The DataDog SME knowledge base includes:
- Complete API endpoint specifications (v1 and v2)
- Query language syntax for metrics, APM traces, and logs
- Pre-built filter patterns for common scenarios
- Real-world use cases with complete examples
- Request/response schemas for validation
- Best practices and optimization tips

## Files

### Core Configuration

- **[service.yaml](service.yaml)** - Service metadata, authentication, rate limiting, and error codes
- **[endpoints.yaml](endpoints.yaml)** - Complete API endpoint specifications with parameters and examples
- **[query-syntax.yaml](query-syntax.yaml)** - Query language rules for metrics, APM traces, and logs
- **[filters.yaml](filters.yaml)** - Pre-built filter patterns organized by category
- **[examples.yaml](examples.yaml)** - Common use cases with complete working examples

### Request/Response Schemas

- **[schemas/timeseries-request.json](schemas/timeseries-request.json)** - JSON schema for v2 timeseries queries
- **[schemas/spans-search.json](schemas/spans-search.json)** - JSON schema for APM span searches

## Quick Start Examples

### 1. Monitor API Errors in Production

```bash
curl -X POST "https://api.datadoghq.com/api/v2/spans/events/search" \
  -H "DD-API-KEY: ${DATADOG_API_KEY}" \
  -H "DD-APPLICATION-KEY: ${DATADOG_APP_KEY}" \
  -H "Content-Type: application/json" \
  -d '{
    "data": {
      "type": "search_request",
      "attributes": {
        "filter": {
          "from": "now-1h",
          "to": "now",
          "query": "service:api env:production @http.status_code:>=500"
        },
        "page": {"limit": 100},
        "sort": "-timestamp"
      }
    }
  }'
```

### 2. Find Slow Database Queries

```bash
curl -X POST "https://api.datadoghq.com/api/v2/spans/events/search" \
  -H "DD-API-KEY: ${DATADOG_API_KEY}" \
  -H "DD-APPLICATION-KEY: ${DATADOG_APP_KEY}" \
  -H "Content-Type: application/json" \
  -d '{
    "data": {
      "type": "search_request",
      "attributes": {
        "filter": {
          "from": "now-4h",
          "to": "now",
          "query": "@peer.db.system:postgres @duration:>1000000000"
        },
        "sort": "-@duration",
        "page": {"limit": 20}
      }
    }
  }'
```

### 3. Query Metrics with Aggregation

```bash
curl -X POST "https://api.datadoghq.com/api/v2/query/timeseries" \
  -H "DD-API-KEY: ${DATADOG_API_KEY}" \
  -H "DD-APPLICATION-KEY: ${DATADOG_APP_KEY}" \
  -H "Content-Type: application/json" \
  -d '{
    "data": {
      "type": "timeseries_request",
      "attributes": {
        "from": 1636625471000,
        "to": 1636629071000,
        "interval": 300000,
        "queries": [{
          "data_source": "metrics",
          "query": "avg:system.cpu.user{env:prod,service:api}",
          "name": "cpu"
        }],
        "formulas": [{"formula": "cpu"}]
      }
    }
  }'
```

## Knowledge Base Structure

### Query Syntax Categories

1. **Metrics Query Language**
   - Aggregation functions (avg, sum, max, min, count, percentiles)
   - Tag filtering with Boolean operators (AND, OR, NOT, IN)
   - Wildcards (*, ?) for pattern matching
   - Arithmetic operations
   - Functions (abs, log10, cumsum, derivative, etc.)

2. **APM Trace Query Language**
   - Reserved attributes (service, resource_name, operation_name, env, status)
   - Custom attributes with @ prefix
   - Comparison operators (:, :>, :<, :>=, :<=, :!=)
   - Boolean operators (AND, OR, NOT, -)
   - Range queries

3. **Log Search Syntax**
   - Similar to APM with log-specific attributes
   - Status levels (debug, info, warning, error, etc.)
   - Source filtering

### Filter Pattern Categories

- **Basic**: service, environment, resource, operation
- **HTTP**: status codes, methods, URLs
- **Error**: error status, types, messages
- **Performance**: latency, duration, response time
- **Database**: system, name, operations, slow queries
- **User**: tiers, IDs (use sparingly)
- **Infrastructure**: hosts, regions, availability zones
- **Combined**: Complex multi-condition patterns

### Use Case Categories

- **Error Monitoring**: API errors, payment failures, unauthorized access
- **Performance**: Slow queries, P95 latency, high-traffic endpoints
- **Deployment**: Pre/post comparison, canary monitoring
- **Customer Experience**: Premium user tracking
- **Infrastructure**: Cross-region performance, connection pools
- **Security**: Unauthorized access, authentication failures
- **Troubleshooting**: User journeys, correlated errors

## Authentication

All API requests require two headers:

```bash
DD-API-KEY: your_api_key_here
DD-APPLICATION-KEY: your_app_key_here
```

Get your keys from:
- API Keys: https://app.datadoghq.com/organization-settings/api-keys
- Application Keys: https://app.datadoghq.com/organization-settings/application-keys

## Rate Limiting

- **Default Limit**: 300 requests per hour
- **Headers**: Check `X-RateLimit-Limit`, `X-RateLimit-Remaining`, `X-RateLimit-Reset`
- **Best Practice**: Implement exponential backoff for 429 errors

## Data Sources

The v2 timeseries endpoint supports:
- **metrics** - Infrastructure and custom metrics
- **logs** - Log events from the Events Platform
- **rum** - Real User Monitoring events
- **dora** - DORA metrics

Note: APM traces use the dedicated spans search endpoint.

## Time Formats

- **v1 API**: UNIX timestamp in seconds
- **v2 API**: UNIX timestamp in milliseconds
- **Relative**: "now", "now-15m", "now-1h", "now-1d", "now-7d"

## Best Practices

1. **Start Broad, Then Narrow**
   - Begin with service/env filter
   - Add specific conditions progressively

2. **Use Appropriate Time Windows**
   - Recent issues: Last 1-4 hours
   - Trend analysis: Last 24 hours to 7 days
   - Historical: Up to 15 months for metrics

3. **Avoid High Cardinality**
   - Don't use user IDs, request IDs as primary filters
   - Use service/env first, then specific IDs

4. **Tag Effectively**
   - Recommended: env, service, version, region, team
   - Avoid: user_id, request_id, timestamp, session_id

5. **Optimize Queries**
   - Use specific filters instead of wildcards when possible
   - Limit result sets appropriately
   - Cache frequently accessed data

## Common Errors

- **400**: Invalid parameters or request format
- **401**: Invalid or missing API key
- **403**: Insufficient permissions
- **429**: Rate limit exceeded (implement backoff)
- **500-599**: Server errors (retry with backoff)

## Reference Links

- [DataDog API Documentation](https://docs.datadoghq.com/api/)
- [APM Query Syntax](https://docs.datadoghq.com/tracing/trace_explorer/query_syntax/)
- [Metrics Advanced Filtering](https://docs.datadoghq.com/metrics/advanced-filtering/)
- [Using the API](https://docs.datadoghq.com/api/latest/using-the-api/)

## How This Knowledge Base Is Used

When integrated into omni-api-mcp, this knowledge base enables:

1. **Query Validation** - Validate queries against syntax rules before execution
2. **Smart Suggestions** - Suggest filters and operators based on intent
3. **Error Correction** - Auto-fix common syntax errors
4. **Use Case Discovery** - Find pre-built examples for common scenarios
5. **Schema Validation** - Validate request bodies against JSON schemas
6. **Best Practice Guidance** - Warn about anti-patterns and suggest improvements

## Contributing

To enhance this knowledge base:

1. Add new endpoints to `endpoints.yaml`
2. Document new filter patterns in `filters.yaml`
3. Add real-world examples to `examples.yaml`
4. Update query syntax rules in `query-syntax.yaml`
5. Create/update JSON schemas in `schemas/`

## Version History

- **2025-10** - Initial comprehensive knowledge base created
  - Complete v1 and v2 API coverage
  - 40+ filter patterns
  - 15+ use case examples
  - Full query syntax documentation
