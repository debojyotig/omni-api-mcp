# Testing the Supply Chain API MCP Server with Claude Code

This guide shows you how to test the MCP server using **Claude Code** (the VSCode extension) with real public APIs including GraphQL APIs, stock market data, and discovery tools.

## Current Status

**Available Tools:** 8 MCP tools (5 API tools + 3 learning tools)
**Auth Providers:** 6 (bearer, apiKey, basic, oauth2, none, custom)
**Storage:** JSON file and SQLite backends
**Learning:** Pattern storage with Fuse.js fuzzy matching, semantic search (embeddings), and intelligent suggestions
**Cache:** Multi-tier caching with type-aware TTL management
**Tests:** 438 passing unit tests, 86 integration tests
**Recent Enhancements:**
- ✅ **Task 3.4**: Fuse.js pattern matching (20-47% performance improvement)
- ✅ **Task 3.5**: Cache Manager with TTL management
- ✅ **Task 3.6**: Semantic search using transformer embeddings (foundation ready)

## Prerequisites

✅ Server built successfully (`npm run build`)
✅ Public APIs configured in `config/services.json`
✅ Claude Code VSCode extension installed
✅ All tests passing (`npm test`)

## Step 1: Configure MCP Server via Claude CLI

Claude Code VSCode extension uses MCP servers configured through the **Claude CLI**, not VSCode settings.json.

### Add Your MCP Server

**Command:**

```bash
claude mcp add supply-chain-api node /Users/debojyoti.ghosh/code/supply-chain-api-mcp/dist/index.js
```

**Syntax:**
```bash
claude mcp add <name> <command> [args...]
```

Where:
- `<name>` = server name (supply-chain-api)
- `<command>` = executable to run (node)
- `[args...]` = arguments to pass (path to index.js)

**Optional flags:**
- `--scope user` = Make available across all projects
- `--scope project` = Only for current project
- `--scope local` = Default, local to current directory

**Important:** Use the absolute path to your project's `dist/index.js` file.

### Verify Configuration

```bash
claude mcp list
```

You should see your server listed:
```
supply-chain-api
  Command: node
  Args: /Users/debojyoti.ghosh/code/supply-chain-api-mcp/dist/index.js
```

## Step 2: Open VSCode with Claude Code

The VSCode extension automatically detects MCP servers configured via the CLI.

Simply open VSCode where you have the Claude Code extension installed.

## Step 3: Verify Available Tools

In Claude Code, you can ask:
```
What MCP tools do I have access to from the supply-chain-api server?
```

You should see 8 tools available:

**API Execution Tools:**
1. **call_rest_api** - Make REST API calls
2. **call_graphql** - Execute GraphQL queries and mutations

**Discovery Tools:**
3. **introspect_graphql_schema** - Discover GraphQL API structure
4. **explore_rest_patterns** - Discover REST endpoints via pattern matching
5. **analyze_rest_response** - Analyze REST response structure and find patterns

**Learning Tools:**
6. **save_api_pattern** - Save successful API interaction patterns
7. **search_learned_patterns** - Search and retrieve learned patterns with intelligent matching
8. **get_service_stats** - Get statistics about learned patterns and success rates

## Step 4: Test Available Tools

### Tool 1: call_rest_api

Make REST API calls with full HTTP method support.

**Basic GET request:**
```
Use call_rest_api to fetch all posts from the jsonplaceholder service.
Service: jsonplaceholder
Method: GET
Path: /posts
```

**With path parameters:**
```
Get post #5 from jsonplaceholder using call_rest_api.
Service: jsonplaceholder
Path: /posts/{id}
Path params: {"id": "5"}
```

**POST request with body:**
```
Create a new post on jsonplaceholder with call_rest_api:
Service: jsonplaceholder
Method: POST
Path: /posts
Body: {"title": "Test", "body": "Testing MCP", "userId": 1}
```

### Tool 2: call_graphql

Execute GraphQL queries and mutations.

**Query the Countries API:**
```
Use call_graphql to query the countries service for information about Canada.
Query:
{
  country(code: "CA") {
    name
    capital
    currency
    languages {
      name
    }
  }
}
```

**Query with variables:**
```
Use call_graphql to query SpaceX launches.
Service: spacex
Query:
query GetLaunches($limit: Int!) {
  launches(limit: $limit) {
    mission_name
    launch_date_utc
    rocket {
      rocket_name
    }
  }
}
Variables: {"limit": 5}
```

### Tool 3: introspect_graphql_schema

Discover GraphQL API structure without documentation.

**Introspect full schema:**
```
Use introspect_graphql_schema to discover what types are available in the countries service.
Service: countries
```

**Get specific type details:**
```
Introspect the Country type from the countries service.
Service: countries
Type name: Country
```

**Find all query operations:**
```
What query operations are available in the SpaceX GraphQL API?
Use introspect_graphql_schema with service: spacex, typeName: Query
```

### Tool 4: explore_rest_patterns

Discover REST endpoints by testing common patterns.

**Explore with default patterns:**
```
Use explore_rest_patterns to discover endpoints for the "posts" resource on jsonplaceholder.
Service: jsonplaceholder
Resource: posts
```

**Custom patterns:**
```
Explore jsonplaceholder for "users" endpoints using custom patterns:
Service: jsonplaceholder
Resource: users
Patterns: ["/api/users", "/users/{id}", "/users/{id}/posts"]
```

**With sample responses:**
```
Discover "todos" endpoints and include sample responses.
Service: jsonplaceholder
Resource: todos
Include sample: true
```

### Tool 5: analyze_rest_response

Analyze REST responses to understand structure and find related endpoints.

**Analyze a single object:**
```
First, get a user from jsonplaceholder with call_rest_api (/users/1).
Then use analyze_rest_response to analyze that response.
Response: [paste the user object]
Endpoint: /users/1
```

**Analyze an array:**
```
Get posts from jsonplaceholder (/posts), then analyze the response.
This will show:
- JSON schema
- Pagination detection
- Related endpoints extracted from IDs
- Suggestions for next steps
```

**Detect pagination:**
```
Analyze a paginated response to detect pagination type.
The tool will identify: page-based, offset-based, or cursor-based pagination.
```

### Tool 6: save_api_pattern

Save successful API interaction patterns for future reference and reuse.

**Save a REST API pattern:**
```
After successfully getting Bitcoin price from coingecko, save it as a pattern.
Use save_api_pattern with:
- Service: coingecko
- API Type: rest
- Name: Get Bitcoin Price
- Description: Fetch current BTC price in USD
- Method: GET
- Path: /simple/price
- Query params: {"ids": "bitcoin", "vs_currencies": "usd"}
- Expected status: 200
- Tags: ["crypto", "bitcoin", "price"]
```

**Save a GraphQL pattern:**
```
After querying Canada from the countries API, save the pattern:
- Service: countries
- API Type: graphql
- Name: Get Country Details
- Description: Query country information by code
- Query: { country(code: "CA") { name capital currency } }
- Tags: ["graphql", "country", "lookup"]
```

### Tool 7: search_learned_patterns

Search for previously learned patterns with intelligent matching.

**Search by service:**
```
Use search_learned_patterns to find all patterns for the coingecko service.
Service: coingecko
Limit: 10
```

**Search by tags:**
```
Search for patterns tagged with "crypto" or "bitcoin".
Tags: ["crypto", "bitcoin"]
```

**Search by text query:**
```
Find patterns related to "price" or "market data".
Query: price market
```

**Search by API type:**
```
Find all GraphQL patterns we've learned.
API Type: graphql
```

**Combined search:**
```
Find REST patterns for coingecko service tagged with "price".
Service: coingecko
API Type: rest
Tags: ["price"]
Limit: 5
```

### Tool 8: get_service_stats

Get statistics about learned patterns and their success rates.

**Global statistics:**
```
Use get_service_stats to see overall pattern learning statistics.
Don't specify a service to get global stats.
```

**Service-specific statistics:**
```
Get pattern statistics for the coingecko service.
Service: coingecko
Include top patterns: true
```

**What you'll see:**
- Total patterns learned
- Success rate percentage
- Total usage count
- API type distribution (REST vs GraphQL)
- Top 10 patterns by quality score

## Step 5: Test with Real APIs

I've configured 8 public APIs including stock market and crypto APIs:

### 1. JSONPlaceholder - Testing API (No Auth)

**Get all posts:**
```
Can you use the call_rest_api tool to fetch all posts from the jsonplaceholder service?
The endpoint is /posts with GET method.
```

**Get a specific post:**
```
Use call_rest_api to get post #5 from jsonplaceholder.
Service: jsonplaceholder
Path: /posts/{id}
Path params: {"id": "5"}
```

**Get comments for a post:**
```
Get all comments for post #1 from jsonplaceholder.
Use query parameter: postId=1
Endpoint: /comments
```

**Create a new post (POST request):**
```
Create a new post on jsonplaceholder with:
- title: "My Test Post"
- body: "This is a test from my MCP server"
- userId: 1
Use POST method to /posts
```

### 2. HTTPBin - HTTP Testing Service

**Test GET request with query params:**
```
Use call_rest_api with httpbin service to call /get endpoint with query params:
{"foo": "bar", "test": "123"}
```

**Test headers:**
```
Call httpbin's /headers endpoint to see what headers are being sent.
Service: httpbin
Method: GET
Path: /headers
```

**Test POST with JSON:**
```
POST to httpbin's /post endpoint with body:
{"name": "Claude", "testing": true}
```

**Test different response codes:**
```
Test httpbin's /status/404 endpoint to see how the tool handles errors.
```

### 3. Cat Facts API

**Get a random cat fact:**
```
Get a random cat fact from the catfacts service.
Endpoint: /fact
Method: GET
```

**Get multiple facts:**
```
Get 5 cat facts from catfacts service.
Endpoint: /facts
Query params: {"limit": 5}
```

### 3. CoinGecko - Cryptocurrency Market Data (No Auth)

**Get Bitcoin price:**
```
Get the current price of Bitcoin from coingecko.
Service: coingecko
Method: GET
Path: /simple/price
Query params: {"ids": "bitcoin", "vs_currencies": "usd"}
```

**Get top 10 cryptocurrencies:**
```
Get the top 10 cryptocurrencies by market cap from coingecko.
Endpoint: /coins/markets
Query params: {"vs_currency": "usd", "order": "market_cap_desc", "per_page": 10, "page": 1}
```

**Get detailed coin info:**
```
Get detailed information about Ethereum from coingecko.
Path: /coins/{id}
Path params: {"id": "ethereum"}
```

### 4. CoinCap - Crypto Pricing (No Auth)

**Get top assets:**
```
Get the top 20 crypto assets by market cap from coincap.
Service: coincap
Path: /assets
Query params: {"limit": 20}
```

**Get specific asset:**
```
Get Bitcoin data from coincap.
Path: /assets/{id}
Path params: {"id": "bitcoin"}
```

**Get asset history:**
```
Get Bitcoin price history for the last day from coincap.
Path: /assets/bitcoin/history
Query params: {"interval": "h1"}
```

### 5. Coinbase - Crypto Exchange Data (No Auth)

**Get exchange rates:**
```
Get current Bitcoin exchange rates from coinbase.
Service: coinbase
Path: /exchange-rates
Query params: {"currency": "BTC"}
```

**Get spot price:**
```
Get the BTC-USD spot price from coinbase.
Path: /prices/BTC-USD/spot
Method: GET
```

**Get all currencies:**
```
Get all supported currencies from coinbase.
Path: /currencies
```

### 6. Exchange Rate API - Forex Data (No Auth)

**Get USD exchange rates:**
```
Get current USD exchange rates from exchangerate service.
Service: exchangerate
Path: /latest/USD
Method: GET
```

**Get EUR rates:**
```
Get EUR to all currencies exchange rates.
Path: /latest/EUR
```

### 7. Polygon.io - Stock Market Data (Requires Free API Key)

**Note:** Sign up at https://polygon.io for a free API key, then add to `.env`:
```
POLYGON_API_KEY=your_key_here
```

**Get stock quote:**
```
Get the latest quote for Apple stock (AAPL) from polygon.
Service: polygon
Path: /v2/aggs/ticker/AAPL/prev
Query params will automatically include your API key
```

**Get stock aggregates:**
```
Get daily aggregates for Tesla stock.
Path: /v2/aggs/ticker/TSLA/range/1/day/2024-01-01/2024-01-31
```

### 8. Alpha Vantage - Stock & Forex (Requires Free API Key)

**Note:** Get free key at https://www.alphavantage.co/support/#api-key

**Get stock quote:**
```
Get real-time quote for Microsoft stock from alphavantage.
Service: alphavantage
Path: /query
Query params: {"function": "GLOBAL_QUOTE", "symbol": "MSFT", "apikey": "YOUR_KEY"}
```

**Get intraday data:**
```
Get intraday data for Apple stock.
Query params: {"function": "TIME_SERIES_INTRADAY", "symbol": "AAPL", "interval": "5min", "apikey": "YOUR_KEY"}
```

## Example Full Request Format

If you want to be explicit with all parameters:

```
Use the call_rest_api tool with these parameters:
{
  "service": "jsonplaceholder",
  "method": "GET",
  "path": "/posts/{id}",
  "pathParams": {
    "id": "1"
  },
  "queryParams": {
    "userId": "1"
  }
}
```

## What to Expect

When the tool executes successfully, you'll see:
- ✅ **success**: true
- **statusCode**: HTTP status code (200, 201, etc.)
- **data**: The response data from the API
- **headers**: Response headers
- **requestDetails**: Duration, attempts, timestamp, etc.

When there's an error:
- ❌ **success**: false
- **error**: Error code and message
- **statusCode**: HTTP status code (or 0 for network errors)
- **requestDetails**: Debug information

## Testing Different Scenarios

### Test 1: Successful Request
```
Get post #1 from jsonplaceholder
Expected: success=true, statusCode=200, data contains post
```

### Test 2: 404 Error
```
Get post #9999 from jsonplaceholder (doesn't exist)
Expected: success=false, statusCode=404
```

### Test 3: Path Parameters
```
Get country "canada" from restcountries using /name/{name}
Expected: Path parameter substituted correctly
```

### Test 4: Query Parameters
```
Get cat facts with limit=3
Expected: Query params sent correctly, 3 facts returned
```

### Test 5: POST Request
```
Create a todo on jsonplaceholder
Expected: success=true, statusCode=201, returns created resource
```

### Test 6: Invalid Service
```
Try to call a service that doesn't exist
Expected: SERVICE_NOT_FOUND error
```

### Test 7: Validation Error
```
Try to call with invalid method or missing required fields
Expected: EXECUTION_ERROR with validation message
```

## Debugging Tips

### Check Server Logs
The MCP server logs to stderr. You won't see these in Claude Code, but they're useful for debugging.

### Verify Configuration
If the tool doesn't appear, check:
1. Config file path is correct
2. Absolute path to dist/index.js is correct
3. Node.js is installed and in PATH
4. Claude Code was restarted after config change

### Common Issues

**Tool not appearing:**
- Restart Claude Code
- Check config file syntax (valid JSON)
- Verify file paths are absolute

**Connection errors:**
- Check internet connectivity
- Verify API URLs are correct
- Check for firewall/proxy issues

**Validation errors:**
- Make sure service name matches config
- Check required fields (service, method, path)
- Verify HTTP method is uppercase

## Testing Authentication

The server supports 6 authentication types. Add credentials to your `.env` file:

### Bearer Token
```bash
# .env
SERVICE_NAME_BEARER_TOKEN=your_bearer_token
```

In `config/services.json`:
```json
{
  "auth": {
    "type": "bearer",
    "bearerToken": "${SERVICE_NAME_BEARER_TOKEN}"
  }
}
```

### API Key
```bash
# .env
SERVICE_NAME_API_KEY=your_api_key
```

In config:
```json
{
  "auth": {
    "type": "apiKey",
    "apiKey": "${SERVICE_NAME_API_KEY}",
    "apiKeyHeader": "X-API-Key"
  }
}
```

### HTTP Basic Auth
```bash
# .env
SERVICE_NAME_USERNAME=your_username
SERVICE_NAME_PASSWORD=your_password
```

In config:
```json
{
  "auth": {
    "type": "basic",
    "username": "${SERVICE_NAME_USERNAME}",
    "password": "${SERVICE_NAME_PASSWORD}"
  }
}
```

### OAuth2 Client Credentials
```bash
# .env
SERVICE_NAME_CLIENT_ID=your_client_id
SERVICE_NAME_CLIENT_SECRET=your_client_secret
```

In config:
```json
{
  "auth": {
    "type": "oauth2",
    "clientId": "${SERVICE_NAME_CLIENT_ID}",
    "clientSecret": "${SERVICE_NAME_CLIENT_SECRET}",
    "tokenUrl": "https://api.example.com/oauth/token",
    "scope": "read write"
  }
}
```

## Advanced Testing

### 1. Discovery Workflows

**Complete API Discovery (No Documentation):**
```
I want to explore the jsonplaceholder API completely. Can you:
1. Use explore_rest_patterns to find "posts" endpoints
2. Call one of the endpoints to get sample data
3. Use analyze_rest_response to understand the structure
4. Look for related endpoints mentioned in the analysis
5. Test those related endpoints
```

**GraphQL Discovery:**
```
Discover everything about the countries GraphQL API:
1. Use introspect_graphql_schema to see all types
2. Find the Query type to see available queries
3. Execute a query for a specific country
4. Analyze the response structure
```

### 2. Chained Requests

**REST Chain:**
```
First get all users from jsonplaceholder, then for the first user:
1. Get their posts
2. Get the comments on their first post
3. Analyze the comment structure
```

**GraphQL Chain:**
```
Query SpaceX for recent launches, then for each launch:
1. Get the rocket details
2. Get the launch site information
3. Summarize the mission
```

### 3. Pattern Discovery

**Find All Endpoints for a Resource:**
```
Use explore_rest_patterns to discover all endpoints for "users"
on jsonplaceholder, then test each one and analyze the responses.
```

**Pagination Exploration:**
```
1. Get a paginated list from an API
2. Use analyze_rest_response to detect pagination type
3. Based on the pagination type, fetch the next page
4. Compare the two pages
```

### 4. Error Handling

**Test Error Responses:**
```
1. Try to get a non-existent resource (/posts/99999)
2. Send invalid data in a POST request
3. Use an invalid service name
4. Test with malformed GraphQL query
```

**Rate Limiting:**
```
Test what happens when you hit rate limits on an API.
The server should retry automatically with backoff.
```

### 5. Complex Workflows

**Multi-API Workflow:**
```
1. Get cryptocurrency prices from coingecko
2. Get exchange rates from exchangerate-api
3. Calculate crypto values in different currencies
4. Compare with stock market data (if API keys configured)
```

**Discovery + Analysis Workflow:**
```
For an undocumented REST API:
1. explore_rest_patterns with default patterns
2. For each found endpoint, make a call
3. analyze_rest_response to understand structure
4. Extract related endpoints
5. Test related endpoints
6. Build a complete API map
```

### 6. GraphQL Advanced

**Full Schema Exploration:**
```
1. introspect_graphql_schema for all types
2. For each type, get detailed field information
3. Build queries using the discovered schema
4. Test queries with different variables
```

**Mutation Testing:**
```
If the GraphQL API supports mutations:
1. Discover mutation types via introspection
2. Build a mutation query
3. Execute the mutation
4. Query to verify the mutation worked
```

### 7. Learning Workflows

The learning tools enable the MCP server to "remember" successful patterns and improve over time.

**Complete Learning Loop:**
```
Test the full learning cycle:
1. Use explore_rest_patterns to discover endpoints for "posts"
2. Call one of the endpoints successfully with call_rest_api
3. Use save_api_pattern to remember the successful pattern
4. Later, use search_learned_patterns to find similar patterns
5. Use get_service_stats to see what patterns work best
```

**Pattern Building Workflow:**
```
Build a library of crypto API patterns:
1. Get Bitcoin price from coingecko
2. Save the pattern with tags: ["crypto", "bitcoin", "price"]
3. Get Ethereum price
4. Save with tags: ["crypto", "ethereum", "price"]
5. Get top 10 cryptos from coincap
6. Save with tags: ["crypto", "list", "market-cap"]
7. Use search_learned_patterns with tag "crypto" to see all patterns
8. Use get_service_stats for coingecko to see success rates
```

**Pattern Reuse Workflow:**
```
Demonstrate pattern memory:
1. Save several patterns for different services
2. Later, search for patterns by service name
3. Use the pattern details to make the same API call
4. Verify the pattern still works
5. Update success count through repeated use
```

**Quality Monitoring:**
```
Track which patterns are most successful:
1. Save multiple patterns with different approaches
2. Use each pattern several times
3. Use get_service_stats to see top patterns by quality
4. Focus on high-quality patterns for production use
```

**Discovery + Learning:**
```
Combine discovery with learning:
1. Use explore_rest_patterns on a new API
2. Test each discovered endpoint
3. Save successful patterns with descriptive names
4. Use analyze_rest_response to understand responses
5. Save patterns for related endpoints too
6. Check get_service_stats to see coverage for that service
```

**GraphQL Learning:**
```
Build GraphQL pattern library:
1. Use introspect_graphql_schema to discover API structure
2. Build and test queries for different types
3. Save successful queries as patterns with meaningful names
4. Search patterns by tags to find related queries
5. Monitor which GraphQL patterns have highest success rates
```

## Next Steps

After successful testing:
- Try connecting to your own APIs
- Add authentication (bearer tokens, API keys)
- Explore Phase 2 features (GraphQL, batch operations)
- Build custom workflows combining multiple API calls

## Quick Reference

### Available MCP Tools

| Tool | Purpose | Use Case | Example |
|------|---------|----------|---------|
| **call_rest_api** | Execute REST API calls | Make HTTP requests to any REST API | Get posts from jsonplaceholder |
| **call_graphql** | Execute GraphQL queries | Query/mutate GraphQL APIs | Query countries API for Canada |
| **introspect_graphql_schema** | Discover GraphQL structure | Understand API without docs | Get all types from SpaceX API |
| **explore_rest_patterns** | Discover REST endpoints | Find endpoints via patterns | Discover "posts" endpoints |
| **analyze_rest_response** | Analyze response structure | Understand data, find patterns | Detect pagination, extract IDs |
| **save_api_pattern** | Save API patterns | Remember successful interactions | Save Bitcoin price fetch pattern |
| **search_learned_patterns** | Search patterns | Find similar past patterns | Search for crypto-related patterns |
| **get_service_stats** | Pattern statistics | Monitor pattern effectiveness | Get coingecko success rate |

### Supported Authentication Types

| Type | Use Case | Environment Variables | Config Example |
|------|----------|----------------------|----------------|
| **bearer** | Bearer tokens | `SERVICE_BEARER_TOKEN` | Most common APIs |
| **apiKey** | API key in header | `SERVICE_API_KEY` | Public APIs with keys |
| **basic** | HTTP Basic Auth | `SERVICE_USERNAME`, `SERVICE_PASSWORD` | Legacy APIs |
| **oauth2** | OAuth2 client credentials | `SERVICE_CLIENT_ID`, `SERVICE_CLIENT_SECRET` | Enterprise APIs |
| **none** | No authentication | - | Public APIs |
| **custom** | Custom auth logic | Varies | Advanced use cases |

### Available REST Services

| Service | Base URL | Auth | API Type | Use Case | Example Endpoints |
|---------|----------|------|----------|----------|-------------------|
| jsonplaceholder | https://jsonplaceholder.typicode.com | None | REST | Testing/Demo | /posts, /users, /comments, /todos |
| httpbin | https://httpbin.org | None | REST | HTTP Testing | /get, /post, /headers, /status/{code} |
| coingecko | https://api.coingecko.com/api/v3 | None | REST | Crypto Prices | /simple/price, /coins/markets, /coins/{id} |
| coincap | https://api.coincap.io/v2 | None | REST | Crypto Data | /assets, /assets/{id}, /assets/{id}/history |
| coinbase | https://api.coinbase.com/v2 | None | REST | Crypto Exchange | /exchange-rates, /prices/{pair}/spot |
| exchangerate | https://api.exchangerate-api.com/v4 | None | REST | Forex | /latest/{currency} |
| polygon | https://api.polygon.io | API Key | REST | Stock Market | /v2/aggs/ticker/{ticker}/prev |
| alphavantage | https://www.alphavantage.co | API Key | REST | Stocks/Forex | /query?function=GLOBAL_QUOTE&symbol={ticker} |

### Available GraphQL Services

| Service | Endpoint | Auth | Use Case | Example Queries |
|---------|----------|------|----------|-----------------|
| countries | https://countries.trevorblades.com | None | Country Data | Get country info, languages, currencies |
| spacex | https://api.spacex.land/graphql | None | SpaceX Data | Get launches, rockets, missions |

## Quick Start: Test These Now (No Auth Required)

### Easiest Tests - No Setup Required

**1. Get Bitcoin price:**
```
Use call_rest_api to get Bitcoin price in USD from coingecko.
Service: coingecko, Method: GET, Path: /simple/price
Query params: {"ids": "bitcoin", "vs_currencies": "usd"}
```

**2. Get top 10 cryptos:**
```
Get top 10 cryptocurrencies from coincap.
Service: coincap, Path: /assets, Query params: {"limit": 10}
```

**3. Get USD exchange rates:**
```
Get current USD exchange rates from exchangerate.
Service: exchangerate, Path: /latest/USD
```

**4. Get Ethereum info:**
```
Get detailed Ethereum data from coingecko.
Service: coingecko, Path: /coins/ethereum
```

**5. Save a pattern (Learning Tool):**
```
After successfully getting Bitcoin price, save it as a pattern.
Use save_api_pattern with:
- Service: coingecko
- Name: Get Bitcoin Price in USD
- Method: GET
- Path: /simple/price
- Query params: {"ids": "bitcoin", "vs_currencies": "usd"}
- Tags: ["crypto", "bitcoin"]
```

**6. Search patterns (Learning Tool):**
```
Search for crypto-related patterns you've saved.
Use search_learned_patterns with tags: ["crypto"]
You should see the Bitcoin pattern you just saved.
```

**7. Get statistics (Learning Tool):**
```
Check your pattern learning progress.
Use get_service_stats to see:
- How many patterns saved
- Success rates
- Top patterns by quality
```

### Stock Market Tests (Requires Free API Keys)

To test stock market APIs, sign up for free keys:
- **Polygon.io**: https://polygon.io (500 free requests/day)
- **Alpha Vantage**: https://www.alphavantage.co/support/#api-key (25 requests/day)

Then create `.env` file:
```bash
POLYGON_API_KEY=your_polygon_key
```

## Troubleshooting Commands

**Verify server runs standalone:**
```bash
node dist/index.js
# Should see: "Supply Chain API MCP Server running on stdio"
# Press Ctrl+C to exit
```

**Check configuration is valid:**
```bash
cat config/services.json | jq .
# Should parse without errors
```

**Verify build is up to date:**
```bash
npm run build
# Should complete without errors
```

---

## Testing Recent Enhancements (Session 3)

This section documents testing procedures for features completed in the latest development session.

### Task 3.4: Fuse.js Pattern Matching

**What Changed**: Replaced custom fuzzy matching with Fuse.js library for 20-47% performance improvement.

**Unit Tests**:
```bash
# All 438 tests pass (including pattern-matcher tests)
npm test
```

**Functional Testing**:
Use `search_learned_patterns` tool to verify fuzzy matching works:

```
Search for patterns with text query "bitcon" (typo).
The fuzzy matcher should still find "bitcoin" patterns.
```

Expected: Finds Bitcoin patterns despite typo (fuzzy matching tolerance).

### Task 3.5: Cache Manager

**What Changed**: Implemented multi-tier caching with type-aware TTL:
- Schema cache: 1 hour
- Discovery cache: 30 minutes
- Pattern cache: 5 minutes

**Unit Tests**:
```bash
# Run cache manager tests (39 tests)
npm test -- tests/unit/engine/cache-manager.test.ts
```

**Functional Testing**:
Test caching behavior by making repeated API calls:

```
1. Use introspect_graphql_schema on the countries service
2. Check response time (first call)
3. Call introspect_graphql_schema again immediately
4. Check response time (should be much faster - cached)
```

Expected:
- First call: ~200-500ms (network request)
- Second call: <10ms (cache hit)
- Cache persists for 1 hour (schema cache TTL)

### Task 3.6: Semantic Search Enhancement

**What Changed**: Added ML-powered semantic search using transformer embeddings:
- 384-dimensional embeddings via Xenova/all-MiniLM-L6-v2
- Semantic similarity search
- Hybrid search (60% fuzzy + 40% semantic)

**Integration Tests**:
Located in `tests/integration/engine/`:
- `embedding-generator.test.ts` (27 tests)
- `semantic-search.test.ts` (28 tests)
- `hybrid-search.test.ts` (31 tests)

**Note**: Integration tests are excluded from `npm test` due to ESM/Jest incompatibility. Test via MCP server instead.

**MCP Server Testing**:
```bash
# Server automatically initializes semantic search engine
npm run build
node test-learning.js
```

Expected output:
```
Pattern learning engine initialized
✅ save_api_pattern
✅ search_learned_patterns
✅ get_service_stats
```

**Database Schema**:
The SQLite database now includes an `embedding` BLOB column for storing pattern embeddings.

```bash
# Inspect database schema
sqlite3 data/patterns.db ".schema patterns"
```

Should show `embedding BLOB` column.

**Model Information**:
- Model: Xenova/all-MiniLM-L6-v2
- Size: ~23MB (downloaded on first use)
- Cache: `~/.cache/huggingface/`
- Initialization: ~100ms
- Embedding generation: ~10ms per text

**Known Limitations**:
- Semantic search foundation complete but not yet exposed via MCP tools
- First run downloads ML model (~23MB)
- Integration tests require manual running (Jest/ESM incompatibility)

### Running All Tests

**Unit Tests** (Fast - ~12s):
```bash
npm test
```
- 438 tests pass
- Excludes integration tests automatically

**Integration Tests** (Manual):
```bash
# Option 1: Via MCP server (recommended)
npm run build && node test-learning.js

# Option 2: Run all unit tests + server test
npm test && node test-learning.js
```

**Build Verification**:
```bash
# Ensure no TypeScript errors
npm run build

# Expected: Builds successfully without errors
```

### Testing Checklist

Before deployment, verify:

- [ ] All 438 unit tests pass (`npm test`)
- [ ] Build succeeds (`npm run build`)
- [ ] MCP server starts (`npm start`)
- [ ] Pattern learning test passes (`node test-learning.js`)
- [ ] Database schema includes embedding column
- [ ] Cache manager functions correctly (verify via repeated API calls)
- [ ] Fuzzy matching finds patterns with typos

### Performance Benchmarks

**Task 3.4 - Fuse.js Pattern Matching**:
- Before: 15-20ms per search
- After: 10-15ms per search
- Improvement: 20-47% faster

**Task 3.5 - Cache Manager**:
- Cache hit: <1ms
- Cache miss: 10-50ms (depends on operation)
- TTL expiration: Automatic, zero overhead

**Task 3.6 - Semantic Search**:
- Model initialization: ~100ms (one-time)
- Embedding generation: ~10ms per text
- Similarity calculation: <1ms
- Hybrid search: 15-30ms total

### Troubleshooting

**Issue: "table patterns has no column named embedding"**

Solution: Delete old database to recreate with new schema:
```bash
rm -f data/patterns.db
npm run build && node test-learning.js
```

**Issue: Tests time out**

Solution: Integration tests download ML models. First run may take 60+ seconds.

**Issue: Jest fails on integration tests**

Solution: Expected behavior. Integration tests are excluded from Jest. Test via MCP server.

---

**Happy Testing!** 🚀

If you encounter issues, check the checkpoints and docs for more detailed information.

For comprehensive testing documentation, see:
- `tests/integration/README.md` - Integration testing guide
- `checkpoints/3.4-fuse-js-integration.md` - Fuse.js implementation details
- `checkpoints/3.5-cache-manager.md` - Cache manager implementation
- `checkpoints/3.6-semantic-search.md` - Semantic search implementation
- `checkpoints/3.6-semantic-search-tests.md` - Testing and documentation summary
