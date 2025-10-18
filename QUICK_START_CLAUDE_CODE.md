# Quick Start: Testing with Claude Code CLI

Ultra-quick guide to test your MCP server with Claude Code CLI in VSCode.

## Step 1: Configure MCP Server via Claude CLI (2 minutes)

Claude Code VSCode extension uses MCP servers configured through the Claude CLI (not VSCode settings).

**Add your MCP server using the Claude CLI:**

```bash
claude mcp add supply-chain-api node /Users/debojyoti.ghosh/code/supply-chain-api-mcp/dist/index.js
```

**Explanation:**
- `supply-chain-api` = server name
- `node` = command to run
- `/Users/debojyoti.ghosh/code/supply-chain-api-mcp/dist/index.js` = argument (the script path)

**Optional: Add with specific scope (user-wide):**

```bash
claude mcp add supply-chain-api node /Users/debojyoti.ghosh/code/supply-chain-api-mcp/dist/index.js --scope user
```

**Verify it was added:**

```bash
claude mcp list
```

You should see your `supply-chain-api` server listed.

## Step 2: Open VSCode with Claude Code Extension

Open VSCode where you have the Claude Code extension installed.

The extension will automatically detect and use MCP servers configured via the CLI.

## Step 3: Test It!

Open Claude Code in VSCode and try these commands:

### Test 1: Get Bitcoin Price (Easiest)
```
Use call_rest_api to get the current Bitcoin price from coingecko.
Service: coingecko
Method: GET
Path: /simple/price
Query params: {"ids": "bitcoin", "vs_currencies": "usd"}
```

### Test 2: Get Top 10 Cryptocurrencies
```
Get the top 10 cryptocurrencies by market cap from coincap.
Service: coincap
Path: /assets
Query params: {"limit": 10}
```

### Test 3: Get USD Exchange Rates
```
Get current USD exchange rates from exchangerate service.
Service: exchangerate
Method: GET
Path: /latest/USD
```

### Test 4: Get Ethereum Details
```
Get detailed information about Ethereum from coingecko.
Service: coingecko
Path: /coins/ethereum
```

## Expected Response

You should see something like:

```json
{
  "success": true,
  "statusCode": 200,
  "data": {
    "bitcoin": {
      "usd": 45123.45
    }
  },
  "headers": { ... },
  "requestDetails": {
    "service": "coingecko",
    "url": "/simple/price",
    "method": "GET",
    "duration": 234,
    "attempts": 1,
    "timestamp": "2025-10-17T..."
  }
}
```

## Available APIs (No Auth Required)

- **coingecko** - Cryptocurrency prices and market data
- **coincap** - Real-time crypto asset data
- **coinbase** - Crypto exchange rates
- **exchangerate** - Foreign exchange (forex) rates
- **jsonplaceholder** - Fake blog API for testing
- **httpbin** - HTTP request testing

## Stock Market APIs (Free API Key Required)

- **polygon** - Stock quotes (get free key: https://polygon.io)
- **alphavantage** - Stock data (get free key: https://www.alphavantage.co/support/#api-key)

To use these, create `.env` file:
```bash
POLYGON_API_KEY=your_key_here
```

## Troubleshooting

**Tool not appearing?**
1. Check VSCode settings.json has the correct path
2. Reload window (Cmd+Shift+P → "Developer: Reload Window")
3. Verify server builds: `npm run build`

**Connection errors?**
1. Test server runs: `node dist/index.js` (should say "Ready to accept requests")
2. Check you have internet connection
3. Try a different API (some may have rate limits)

**Validation errors?**
- Service name must match exactly (lowercase): `coingecko` not `CoinGecko`
- Method must be uppercase: `GET` not `get`
- Check required fields: service, method, path

## More Examples

See [TESTING_GUIDE.md](TESTING_GUIDE.md) for 50+ more examples including:
- POST/PUT/DELETE requests
- Path parameter substitution
- Error handling tests
- Stock market data queries
- Complex query parameters

## What You Can Do

Your MCP server now lets you:
- ✅ Call any REST API from Claude Code CLI
- ✅ Get real-time cryptocurrency prices
- ✅ Get forex exchange rates
- ✅ Query stock market data (with API keys)
- ✅ Automatic retry on failures
- ✅ Detailed error messages
- ✅ Request/response logging

## Next Steps

1. Try the examples above
2. Test with your own APIs by editing `config/services.json`
3. Get free API keys for stock market data
4. Build workflows combining multiple API calls
5. Move to Phase 2 for advanced features (GraphQL, batch operations, etc.)

---

**You're all set!** 🚀 Just paste one of the test commands above into Claude Code and watch it work!
