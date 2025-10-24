# Changelog

All notable changes to omni-api-mcp will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added

#### Response Size Management System (Checkpoint 1A)

- **ResponseSizeManager Class** - Intelligent response size prediction system
  - Three-strategy estimation: Historical (50%), Parametric (30%), Heuristic (20%)
  - Learns from actual response sizes (tracks last 10 calls per endpoint)
  - Detects common limit parameters (`limit`, `pageSize`, `per_page`, `count`, `maxResults`)
  - Analyzes time ranges to predict data volume
  - Endpoint-based heuristics (search vs aggregate vs single resource)

- **Automatic Size Checking** in API Tools
  - `call_rest_api` now estimates response size before making requests
  - `call_graphql` now estimates response size before executing queries
  - Requests exceeding 25k tokens are automatically aborted with helpful suggestions
  - Actual response sizes are tracked for continuous learning

- **Optimization Suggestions**
  - Suggests reducing limit parameters
  - Recommends narrowing time ranges
  - Proposes using aggregation endpoints instead of search
  - Provides specific parameter changes with reasoning

- **New MCP Tool: `get_response_statistics`**
  - View average, max, and call count per endpoint
  - Filter statistics by service
  - Sorted by average tokens (largest first)
  - Helps identify problematic endpoints needing optimization

- **Event Emission**
  - `size-tracked` event when actual sizes are recorded
  - `optimization-suggested` event when optimizations are recommended

- **Comprehensive Documentation**
  - API Reference: `docs/api/RESPONSE_SIZE_MANAGER.md`
  - 31 test cases covering all functionality
  - Example usage in tool implementations

### Changed

- `call_rest_api` and `call_graphql` tools now accept optional `ResponseSizeManager` instance
- `ToolRegistry` constructor updated to accept `ResponseSizeManager` parameter
- Server initialization now includes ResponseSizeManager setup

### Technical Details

- **Location**: `src/safety/response-size-manager.ts`
- **Tests**: `tests/unit/safety/response-size-manager.test.ts` (31 tests, all passing)
- **Integration**: `src/tools/generic/call-rest-api.ts`, `src/tools/generic/call-graphql.ts`
- **New Tool**: `src/tools/safety/get-response-statistics.ts`
- **Test Coverage**: 100% for ResponseSizeManager core logic

### Performance Impact

- Estimation overhead: < 1ms per API call
- Memory usage: ~100 bytes per endpoint × 10 historical entries
- Statistics are in-memory only (reset on server restart)

### Breaking Changes

None - ResponseSizeManager is optional and backward compatible.

## [1.0.0] - Initial Release

### Added

- Core MCP server implementation
- 30+ API service integrations (DataDog, GitHub, ServiceNow, etc.)
- Service configuration system (`config/services.json`)
- Basic authentication providers (Bearer, OAuth2, API Key, Basic)
- Pattern learning engine with SQLite storage
- Cache management system
- Health checking functionality
- MCP tool registry system

#### API Tools

- `call_rest_api` - Make authenticated REST API calls
- `call_graphql` - Execute GraphQL queries and mutations
- `introspect_graphql_schema` - Discover GraphQL schema
- `explore_rest_patterns` - Find REST endpoints by pattern
- `analyze_rest_response` - Analyze API response structure

#### Learning Tools

- `save_api_pattern` - Save successful API patterns
- `search_learned_patterns` - Find previously learned patterns
- `get_service_stats` - Get service and pattern statistics

#### Diagnostic Tools

- `get_system_health` - Check server and service health
- `interpret_api_response` - Interpret API response meaning
- `summarize_multi_api_results` - Correlate data from multiple APIs

### Technical Stack

- Runtime: Node.js 18+, TypeScript 5
- MCP SDK: `@modelcontextprotocol/sdk` v1.20.1
- Database: SQLite (`better-sqlite3`)
- HTTP Client: Axios
- Testing: Jest
- Validation: Zod, AJV

---

## Legend

- `Added` - New features
- `Changed` - Changes to existing functionality
- `Deprecated` - Soon-to-be removed features
- `Removed` - Removed features
- `Fixed` - Bug fixes
- `Security` - Security improvements
