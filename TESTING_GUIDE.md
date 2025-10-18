# Testing the Supply Chain API MCP Server with Claude Code CLI

This guide shows you how to test the MCP server using **Claude Code CLI** (the VSCode extension) with real public APIs including stock market data.

## Prerequisites

✅ Server built successfully (`npm run build`)
✅ Public APIs configured in `config/services.json`
✅ Claude Code VSCode extension installed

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

## Step 3: Verify the Tool is Available

In Claude Code CLI, you can ask:
```
Do I have access to a tool called call_rest_api?
```

Or simply try to use it directly.

## Step 4: Test with Real APIs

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

## Advanced Testing

Once basic testing works, you can try:

1. **Chain Multiple Requests:**
   ```
   First get all users from jsonplaceholder, then for the first user,
   get all their posts
   ```

2. **Error Handling:**
   ```
   Test what happens when you hit rate limits or timeouts
   ```

3. **Different HTTP Methods:**
   ```
   Test GET, POST, PUT, PATCH, DELETE on jsonplaceholder
   ```

4. **Complex Query Params:**
   ```
   Test with arrays, nested objects, special characters
   ```

## Next Steps

After successful testing:
- Try connecting to your own APIs
- Add authentication (bearer tokens, API keys)
- Explore Phase 2 features (GraphQL, batch operations)
- Build custom workflows combining multiple API calls

## Quick Reference: Available Services

| Service | Base URL | Auth | Use Case | Example Endpoints |
|---------|----------|------|----------|-------------------|
| jsonplaceholder | https://jsonplaceholder.typicode.com | None | Testing/Demo | /posts, /users, /comments, /todos |
| httpbin | https://httpbin.org | None | HTTP Testing | /get, /post, /headers, /status/{code} |
| coingecko | https://api.coingecko.com/api/v3 | None | Crypto Prices | /simple/price, /coins/markets, /coins/{id} |
| coincap | https://api.coincap.io/v2 | None | Crypto Data | /assets, /assets/{id}, /assets/{id}/history |
| coinbase | https://api.coinbase.com/v2 | None | Crypto Exchange | /exchange-rates, /prices/{pair}/spot |
| exchangerate | https://api.exchangerate-api.com/v4 | None | Forex | /latest/{currency} |
| polygon | https://api.polygon.io | API Key | Stock Market | /v2/aggs/ticker/{ticker}/prev |
| alphavantage | https://www.alphavantage.co | API Key | Stocks/Forex | /query?function=GLOBAL_QUOTE&symbol={ticker} |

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

**Happy Testing!** 🚀

If you encounter issues, check the checkpoints and docs for more detailed information.
